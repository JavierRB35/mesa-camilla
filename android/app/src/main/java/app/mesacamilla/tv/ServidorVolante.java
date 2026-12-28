package app.mesacamilla.tv;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Servidor de los juegos de conducir. Sirve la página del volante por http (se abre sin avisos: explica
 * el aviso y deja conducir con el dedo) y por https (la única en la que el móvil da su inclinación).
 *
 * A diferencia de `MesaLocalPlugin`, las conexiones no se cierran tras cada petición: el móvil manda
 * la posición del volante decenas de veces por segundo y abrir una conexión cifrada cada vez costaría
 * más que todo lo demás. Sin dependencias de Android: se prueba en el ordenador.
 */
final class ServidorVolante {
    interface Tele {
        /** Posición del volante, tal como la manda el móvil, y cuándo llegó. */
        void volante(String cuerpo, long t);

        /** Archivo de la página del móvil; IOException si no existe. */
        InputStream archivo(String ruta) throws IOException;
    }

    private static final int PUERTO = 8790;
    private static final int PUERTO_SEGURO = 8791;
    private static final int MAX_CABECERA = 8 * 1024;
    private static final int MAX_CUERPO = 1024;
    private static final int OCIOSA_MS = 60_000;

    private final Tele tele;
    private final Set<Socket> abiertas = ConcurrentHashMap.newKeySet();
    private final ExecutorService hilos = new ThreadPoolExecutor(0, 80, 30, TimeUnit.SECONDS, new SynchronousQueue<>());
    private ServerSocket normal;
    private ServerSocket seguro;
    private final String ip;
    /** Lo que la tele cuenta a los móviles (JSON): va en la respuesta de cada envío. */
    private volatile byte[] estado = new byte[0];

    ServidorVolante(Tele tele, String ip) {
        this.tele = tele;
        this.ip = ip;
    }

    void abrir(File certificado) throws IOException, GeneralSecurityException {
        try {
            normal = escuchar(new ServerSocket(), new ServerSocket(), PUERTO);
            javax.net.ssl.SSLServerSocketFactory f = Certificado.contexto(certificado, ip).getServerSocketFactory();
            seguro = escuchar(f.createServerSocket(), f.createServerSocket(), PUERTO_SEGURO);
        } catch (IOException | GeneralSecurityException e) {
            cerrar();
            throw e;
        }
        atender(normal, "volante-http");
        atender(seguro, "volante-https");
    }

    void estado(String texto) {
        estado = texto.getBytes(StandardCharsets.UTF_8);
    }

    String url() {
        return "http://" + ip + ":" + normal.getLocalPort() + "/";
    }

    String urlSegura() {
        return "https://" + ip + ":" + seguro.getLocalPort() + "/";
    }

    /** La página normal pregunta a la segura si este móvil ya aceptó el aviso. */
    private String origenSeguro() {
        return "https://" + ip + ":" + seguro.getLocalPort();
    }

    void cerrar() {
        cerrar(normal);
        cerrar(seguro);
        for (Socket s : abiertas) cerrar(s);
        hilos.shutdownNow();
    }

    /** Puerto fijo si está libre; si no, el que haya. */
    private static ServerSocket escuchar(ServerSocket s, ServerSocket otro, int puerto) throws IOException {
        s.setReuseAddress(true);
        try {
            s.bind(new InetSocketAddress(puerto), 16);
            cerrar(otro);
            return s;
        } catch (IOException ocupado) {
            cerrar(s);
            otro.bind(new InetSocketAddress(0), 16);
            return otro;
        }
    }

    private void atender(ServerSocket srv, String nombre) {
        Thread t = new Thread(() -> {
            while (!srv.isClosed()) {
                try {
                    Socket c = srv.accept();
                    try {
                        hilos.execute(() -> servir(c));
                    } catch (RuntimeException lleno) {
                        cerrar(c);
                    }
                } catch (IOException e) {
                    // Cerrado: fin del bucle.
                }
            }
        }, nombre);
        t.setDaemon(true);
        t.start();
    }

    private void servir(Socket c) {
        abiertas.add(c);
        try (Socket sock = c) {
            sock.setTcpNoDelay(true);
            sock.setSoTimeout(OCIOSA_MS);
            boolean cifrada = sock instanceof javax.net.ssl.SSLSocket;
            InputStream in = new BufferedInputStream(sock.getInputStream(), 2048);
            OutputStream out = sock.getOutputStream();
            while (peticion(in, out, cifrada)) {
                // Una petición tras otra por la misma conexión.
            }
        } catch (IOException ignored) {
            // El móvil se ha ido, o ha rechazado el certificado.
        } finally {
            abiertas.remove(c);
        }
    }

    /** Atiende una petición. Devuelve si la conexión puede seguir abierta. */
    private boolean peticion(InputStream in, OutputStream out, boolean cifrada) throws IOException {
        String cabecera = leerCabecera(in);
        if (cabecera == null) return false;
        String[] lineas = cabecera.split("\r\n");
        String[] primera = lineas[0].split(" ");
        if (primera.length < 3) return false;
        Map<String, String> h = new HashMap<>();
        for (int i = 1; i < lineas.length; i++) {
            int k = lineas[i].indexOf(':');
            if (k > 0) h.put(lineas[i].substring(0, k).trim().toLowerCase(Locale.ROOT), lineas[i].substring(k + 1).trim());
        }
        int largo;
        try {
            largo = Integer.parseInt(h.getOrDefault("content-length", "0"));
        } catch (NumberFormatException e) {
            return false;
        }
        if (largo < 0 || largo > MAX_CUERPO || h.containsKey("transfer-encoding")) return false;
        byte[] cuerpo = new byte[largo];
        for (int n = 0; n < largo; ) {
            int r = in.read(cuerpo, n, largo - n);
            if (r < 0) return false;
            n += r;
        }
        String metodo = primera[0];
        String ruta = primera[1];
        int q = ruta.indexOf('?');
        if (q >= 0) ruta = ruta.substring(0, q);
        boolean sigue = !"close".equalsIgnoreCase(h.get("connection"));

        if (ruta.equals("/v1/volante")) {
            if ("POST".equals(metodo)) {
                // Solo la propia página (mismo origen).
                String origen = h.get("origin");
                if (origen != null && !origen.equals((cifrada ? "https://" : "http://") + h.get("host"))) {
                    responder(out, 403, "text/plain", new byte[0], false, sigue);
                    return sigue;
                }
                tele.volante(new String(cuerpo, StandardCharsets.UTF_8), System.currentTimeMillis());
                byte[] e = estado;
                if (e.length == 0) responder(out, 204, null, e, false, sigue);
                else responder(out, 200, "application/json; charset=utf-8", e, false, sigue);
            } else {
                byte[] b = ("{\"segura\":\"" + urlSegura() + "\"}").getBytes(StandardCharsets.UTF_8);
                responder(out, 200, "application/json; charset=utf-8", b, false, sigue);
            }
            return sigue;
        }
        if (ruta.equals("/")) ruta = "/volante.html";
        String tipo = tipoDe(ruta);
        byte[] datos = null;
        if ("GET".equals(metodo) && tipo != null && !ruta.contains("..") && !ruta.contains("//")) {
            try (InputStream a = tele.archivo(ruta)) {
                datos = leerTodo(a);
            } catch (IOException noEsta) {
                // 404 abajo.
            }
        }
        if (datos == null) responder(out, 404, "text/plain", new byte[0], false, sigue);
        else responder(out, 200, tipo, datos, ruta.startsWith("/assets/"), sigue);
        return sigue;
    }

    private static String tipoDe(String p) {
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".js")) return "text/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        return null;
    }

    private void responder(OutputStream out, int estado, String tipo, byte[] cuerpo, boolean guardar, boolean sigue) throws IOException {
        StringBuilder sb = new StringBuilder(256);
        sb.append("HTTP/1.1 ").append(estado).append(estado == 200 ? " OK" : estado == 204 ? " No Content" : " Error").append("\r\n");
        sb.append("Connection: ").append(sigue ? "keep-alive" : "close").append("\r\n");
        sb.append("Cache-Control: ").append(guardar ? "public, max-age=31536000, immutable" : "no-store").append("\r\n");
        if (estado != 204) {
            sb.append("Content-Type: ").append(tipo).append("\r\n");
            sb.append("Content-Length: ").append(cuerpo.length).append("\r\n");
            sb.append("X-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n");
            if (tipo.startsWith("text/html"))
                sb.append("Content-Security-Policy: default-src 'self'; connect-src 'self' ").append(origenSeguro()).append("; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'\r\n");
        }
        sb.append("\r\n");
        // Todo de una vez: en dos escrituras serían dos paquetes.
        ByteArrayOutputStream b = new ByteArrayOutputStream(sb.length() + cuerpo.length);
        b.write(sb.toString().getBytes(StandardCharsets.US_ASCII));
        b.write(cuerpo);
        out.write(b.toByteArray());
        out.flush();
    }

    private static String leerCabecera(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream(512);
        int seguidos = 0; // letras de \r\n\r\n ya vistas
        while (b.size() < MAX_CABECERA) {
            int x = in.read();
            if (x < 0) return null;
            b.write(x);
            if (x == (seguidos % 2 == 0 ? '\r' : '\n')) seguidos++;
            else seguidos = x == '\r' ? 1 : 0;
            if (seguidos == 4) return b.toString("ISO-8859-1").trim();
        }
        return null;
    }

    private static byte[] leerTodo(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] trozo = new byte[16 * 1024];
        int r;
        while ((r = in.read(trozo)) > 0) b.write(trozo, 0, r);
        return b.toByteArray();
    }

    private static void cerrar(java.io.Closeable c) {
        try {
            if (c != null) c.close();
        } catch (IOException ignored) {
        }
    }
}
