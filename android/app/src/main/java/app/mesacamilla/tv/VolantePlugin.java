package app.mesacamilla.tv;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.security.GeneralSecurityException;

/** Los juegos de conducir: el móvil hace de volante. Pasa a la parte web cada posición que llega. */
@CapacitorPlugin(name = "Volante")
public class VolantePlugin extends Plugin implements ServidorVolante.Tele {
    private ServidorVolante servidor;

    @PluginMethod
    public synchronized void abrir(PluginCall call) {
        try {
            if (servidor == null) {
                String ip = MesaLocalPlugin.findIp();
                if (ip.isEmpty()) {
                    call.reject("La tele no está conectada a la red de casa.");
                    return;
                }
                ServidorVolante s = new ServidorVolante(this, ip);
                s.abrir(new File(getContext().getFilesDir(), "volante.p12"));
                servidor = s;
            }
            JSObject r = new JSObject();
            r.put("url", servidor.url());
            call.resolve(r);
        } catch (IOException | GeneralSecurityException e) {
            call.reject("No se pudo abrir la página del volante: " + e.getMessage());
        }
    }

    @PluginMethod
    public synchronized void estado(PluginCall call) {
        if (servidor != null) servidor.estado(call.getString("texto", ""));
        call.resolve();
    }

    @PluginMethod
    public void cerrar(PluginCall call) {
        cerrar();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        cerrar();
    }

    private synchronized void cerrar() {
        if (servidor != null) servidor.cerrar();
        servidor = null;
    }

    @Override
    public void volante(String cuerpo, long t) {
        JSObject ev = new JSObject();
        ev.put("cuerpo", cuerpo);
        ev.put("t", t);
        notifyListeners("volante", ev);
    }

    @Override
    public InputStream archivo(String ruta) throws IOException {
        return getContext().getAssets().open("public/movil" + ruta);
    }
}
