package app.mesacamilla.tv;

import android.view.WindowManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Solo la ventana visible de la partida necesita permanecer encendida. */
@CapacitorPlugin(name = "Pantalla")
public class PantallaPlugin extends Plugin {
    @PluginMethod
    public void partida(PluginCall call) {
        boolean activa = Boolean.TRUE.equals(call.getBoolean("activa"));
        getActivity().runOnUiThread(() -> {
            int flag = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON;
            if (activa) getActivity().getWindow().addFlags(flag);
            else getActivity().getWindow().clearFlags(flag);
            call.resolve();
        });
    }
}
