package app.mesacamilla.tv;

import android.content.res.AssetManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Servidor local de «Cada uno con su móvil». La tele hace de servidor en la red de casa: sin
 * Internet, sin servicios externos y sin instalar nada en los móviles.
 *
 * Solo hace de cartero: sirve la página del móvil (assets/public/movil, nada más) y pasa cada
 * petición /v1/… a la parte web de la tele, que es la única que decide (sesiones, cartones,
 * jugadas). Espera su respuesta y la devuelve. Así toda la lógica vive en un solo sitio y se prueba
 * igual en el ordenador.
 */
@CapacitorPlugin(name = "MesaLocal")
public class MesaLocalPlugin extends Plugin {

    /** Puerto preferido: fijo, para que una recarga del móvil vuelva al mismo sitio. */
    private static final int PORT = 8787;
    private static final int MAX_HEADER = 8 * 1024;
    private static final int MAX_BODY = 16 * 1024;
    private static final long WAIT_MS = 35_000;

    private ServerSocket server;
    private Thread acceptThread;
    private ThreadPoolExecutor pool;
    private String ip = "";
    private final AtomicLong ids = new AtomicLong();
    private final Map<String, CompletableFuture<String[]>> waiting = new ConcurrentHashMap<>();

    @PluginMethod
    public void start(PluginCall call) {
        try {
            synchronized (this) {
                ip = findIp();
                if (server == null || server.isClosed()) open();
            }
            JSObject r = new JSObject();
            r.put("ip", ip);
            r.put("port", server.getLocalPort());
            r.put("url", ip.isEmpty() ? "" : "http://" + ip + ":" + server.getLocalPort() + "/");
            call.resolve(r);
        } catch (IOException e) {
            call.reject("No se pudo abrir el servidor local: " + e.getMessage());
        }
    }

    @PluginMethod
    public void respond(PluginCall call) {
        String id = call.getString("id", "");
        CompletableFuture<String[]> f = waiting.remove(id);
        if (f != null) f.complete(new String[] { String.valueOf(call.getInt("status", 200)), call.getString("body", "") });
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        close();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        close();
    }

    private void open() throws IOException {
        ServerSocket s = new ServerSocket();
        s.setReuseAddress(true);
        try {
            s.bind(new InetSocketAddress(PORT), 16);
        } catch (IOException busy) {
            s.close();
            s = new ServerSocket();
            s.setReuseAddress(true);
            s.bind(new InetSocketAddress(0), 16);
        }
        server = s;
        // Cada móvil tiene siempre una petición esperando cambios (hasta 20 s). Un ThreadPoolExecutor
        // con cola solo crea hilos por encima del mínimo cuando la cola se llena: con mínimo 4, el
        // quinto móvil se quedaba en la portada verde porque su página esperaba en la cola detrás de
        // las esperas de los demás. Ahora hay 48 hilos desde el principio (se apagan si sobran).
        pool = new ThreadPoolExecutor(48, 48, 30, TimeUnit.SECONDS, new LinkedBlockingQueue<>(64));
        pool.allowCoreThreadTimeOut(true);
        final ServerSocket srv = s;
        acceptThread = new Thread(() -> {
            while (!srv.isClosed()) {
                try {
                    Socket c = srv.accept();
                    try {
                        pool.execute(() -> serve(c));
                    } catch (RuntimeException full) {
                        quiet(c);
                    }
                } catch (IOException e) {
                    // Cerrado: fin del bucle.
                }
            }
        }, "mesa-local");
        acceptThread.setDaemon(true);
        acceptThread.start();
    }

    private synchronized void close() {
        try {
            if (server != null) server.close();
        } catch (IOException ignored) {
        }
        server = null;
        if (pool != null) pool.shutdownNow();
        pool = null;
        for (CompletableFuture<String[]> f : waiting.values()) f.complete(new String[] { "503", "" });
        waiting.clear();
    }

    /** IPv4 de la red de casa: primero cable, luego wifi, luego cualquiera privada. */
    private static String findIp() {
        String best = "";
        int bestScore = -1;
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback() || ni.isVirtual()) continue;
                String name = ni.getName().toLowerCase(Locale.ROOT);
                if (name.startsWith("tun") || name.startsWith("ppp") || name.startsWith("rmnet")) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress() || a.isLinkLocalAddress()) continue;
                    int score = a.isSiteLocalAddress() ? 10 : 1;
                    if (name.startsWith("eth")) score += 3;
                    else if (name.startsWith("wlan")) score += 2;
                    if (score > bestScore) {
                        bestScore = score;
                        best = a.getHostAddress();
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return best;
    }

    // ---------- HTTP mínimo (una petición por conexión) ----------

    private void serve(Socket c) {
        try (Socket sock = c) {
            sock.setSoTimeout(15_000);
            InputStream in = sock.getInputStream();
            String head = readHead(in);
            if (head == null) return;
            String[] lines = head.split("\r\n");
            String[] first = lines[0].split(" ");
            if (first.length < 3) {
                send(sock, 400, "text/plain", "".getBytes(), false);
                return;
            }
            String method = first[0];
            String target = first[1];
            Map<String, String> h = new HashMap<>();
            for (int i = 1; i < lines.length; i++) {
                int k = lines[i].indexOf(':');
                if (k > 0) h.put(lines[i].substring(0, k).trim().toLowerCase(Locale.ROOT), lines[i].substring(k + 1).trim());
            }
            int len = 0;
            try {
                len = Integer.parseInt(h.getOrDefault("content-length", "0"));
            } catch (NumberFormatException ignored) {
            }
            if (len < 0 || len > MAX_BODY) {
                send(sock, 413, "text/plain", "".getBytes(), false);
                return;
            }
            byte[] body = readN(in, len);
            String path = target;
            String query = "";
            int q = target.indexOf('?');
            if (q >= 0) {
                path = target.substring(0, q);
                query = target.substring(q + 1);
            }
            // Solo peticiones de la propia página (mismo origen).
            String origin = h.get("origin");
            String host = h.getOrDefault("host", "");
            if ("POST".equals(method) && origin != null && !origin.equals("http://" + host)) {
                send(sock, 403, "text/plain", "".getBytes(), false);
                return;
            }
            if (path.startsWith("/v1/")) {
                api(sock, method, path, query, h.getOrDefault("authorization", ""), new String(body, StandardCharsets.UTF_8));
                return;
            }
            if (!"GET".equals(method) && !"HEAD".equals(method)) {
                send(sock, 405, "text/plain", "".getBytes(), false);
                return;
            }
            asset(sock, path);
        } catch (IOException ignored) {
        }
    }

    private void api(Socket sock, String method, String path, String query, String auth, String body) throws IOException {
        String id = String.valueOf(ids.incrementAndGet());
        CompletableFuture<String[]> f = new CompletableFuture<>();
        waiting.put(id, f);
        JSObject ev = new JSObject();
        ev.put("id", id);
        ev.put("method", method);
        ev.put("path", path);
        ev.put("query", query);
        ev.put("auth", auth);
        ev.put("body", body);
        notifyListeners("request", ev);
        String[] r;
        try {
            r = f.get(WAIT_MS, TimeUnit.MILLISECONDS);
        } catch (Exception e) {
            waiting.remove(id);
            r = new String[] { "504", "" };
        }
        int status = 500;
        try {
            status = Integer.parseInt(r[0]);
        } catch (NumberFormatException ignored) {
        }
        byte[] out = r[1] == null ? new byte[0] : r[1].getBytes(StandardCharsets.UTF_8);
        send(sock, status, "application/json; charset=utf-8", status == 204 ? new byte[0] : out, false);
    }

    private void asset(Socket sock, String path) throws IOException {
        if (path.equals("/") || path.isEmpty()) path = "/index.html";
        if (path.contains("..") || path.contains("\\") || path.contains("//")) {
            send(sock, 404, "text/plain", "".getBytes(), false);
            return;
        }
        String type = typeOf(path);
        if (type == null) {
            send(sock, 404, "text/plain", "".getBytes(), false);
            return;
        }
        AssetManager am = getContext().getAssets();
        byte[] data;
        try (InputStream a = am.open("public/movil" + path)) {
            data = readAll(a);
        } catch (IOException missing) {
            send(sock, 404, "text/plain", "".getBytes(), false);
            return;
        }
        // Los archivos con huella en el nombre (assets/…) se pueden guardar; la página, no.
        send(sock, 200, type, data, path.startsWith("/assets/"));
    }

    private static String typeOf(String p) {
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".js")) return "text/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".ico")) return "image/x-icon";
        if (p.endsWith(".webmanifest")) return "application/manifest+json";
        return null;
    }

    private static void send(Socket sock, int status, String type, byte[] body, boolean cache) throws IOException {
        StringBuilder sb = new StringBuilder();
        sb.append("HTTP/1.1 ").append(status).append(' ').append(reason(status)).append("\r\n");
        sb.append("Connection: close\r\n");
        sb.append("Content-Type: ").append(type).append("\r\n");
        sb.append("Content-Length: ").append(body.length).append("\r\n");
        sb.append("Cache-Control: ").append(cache ? "public, max-age=31536000, immutable" : "no-store").append("\r\n");
        sb.append("X-Content-Type-Options: nosniff\r\n");
        sb.append("Referrer-Policy: no-referrer\r\n");
        if (type.startsWith("text/html"))
            sb.append("Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'\r\n");
        sb.append("\r\n");
        OutputStream out = sock.getOutputStream();
        out.write(sb.toString().getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    private static String reason(int s) {
        switch (s) {
            case 200: return "OK";
            case 202: return "Accepted";
            case 204: return "No Content";
            case 400: return "Bad Request";
            case 401: return "Unauthorized";
            case 403: return "Forbidden";
            case 404: return "Not Found";
            case 405: return "Method Not Allowed";
            case 409: return "Conflict";
            case 410: return "Gone";
            case 413: return "Payload Too Large";
            case 503: return "Service Unavailable";
            case 504: return "Gateway Timeout";
            default: return "Status";
        }
    }

    private static String readHead(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int state = 0;
        while (b.size() < MAX_HEADER) {
            int x = in.read();
            if (x < 0) return null;
            b.write(x);
            // Fin de cabeceras: \r\n\r\n
            if ((state == 0 || state == 2) && x == '\r') state++;
            else if ((state == 1 || state == 3) && x == '\n') state++;
            else state = x == '\r' ? 1 : 0;
            if (state == 4) return b.toString("ISO-8859-1").trim();
        }
        return null;
    }

    private static byte[] readN(InputStream in, int n) throws IOException {
        byte[] b = new byte[n];
        int off = 0;
        while (off < n) {
            int r = in.read(b, off, n - off);
            if (r < 0) break;
            off += r;
        }
        return b;
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16 * 1024];
        int r;
        while ((r = in.read(buf)) > 0) b.write(buf, 0, r);
        return b.toByteArray();
    }

    private static void quiet(Socket c) {
        try {
            c.close();
        } catch (IOException ignored) {
        }
    }
}
