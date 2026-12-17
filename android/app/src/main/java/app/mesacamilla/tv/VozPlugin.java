package app.mesacamilla.tv;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

/**
 * Voz narradora con el motor de voz del sistema (la speechSynthesis de la WebView no es fiable en
 * Android TV). Todo lo que dice aparece también escrito en el panel.
 */
@CapacitorPlugin(name = "Voz")
public class VozPlugin extends Plugin {

    private TextToSpeech tts;
    private boolean ready = false;

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            if (status == TextToSpeech.SUCCESS) {
                int r = tts.setLanguage(new Locale("es", "ES"));
                if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) r = tts.setLanguage(new Locale("es"));
                ready = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
                pickBestVoice();
            }
        });
    }

    /** De las voces en español de España instaladas, la de más calidad que no necesita Internet. */
    private void pickBestVoice() {
        try {
            Voice best = null;
            for (Voice v : tts.getVoices()) {
                Locale l = v.getLocale();
                if (!"es".equals(l.getLanguage()) || v.isNetworkConnectionRequired()) continue;
                if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                int score = v.getQuality() + ("ES".equals(l.getCountry()) ? 1000 : 0);
                int bestScore = best == null ? -1 : best.getQuality() + ("ES".equals(best.getLocale().getCountry()) ? 1000 : 0);
                if (score > bestScore) best = v;
            }
            if (best != null) tts.setVoice(best);
        } catch (Exception ignored) {
            // Si el motor no deja elegir, se queda la voz por defecto en español.
        }
    }

    @PluginMethod
    public void decir(PluginCall call) {
        String text = call.getString("texto", "");
        float vol = call.getFloat("volumen", 1f);
        if (!ready || tts == null || text.isEmpty()) {
            JSObject r = new JSObject();
            r.put("ok", false);
            call.resolve(r);
            return;
        }
        Bundle p = new Bundle();
        p.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, vol)));
        tts.setSpeechRate(0.95f);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, p, "mc" + System.currentTimeMillis());
        JSObject r = new JSObject();
        r.put("ok", true);
        call.resolve(r);
    }

    @PluginMethod
    public void callar(PluginCall call) {
        if (tts != null) tts.stop();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
    }
}
