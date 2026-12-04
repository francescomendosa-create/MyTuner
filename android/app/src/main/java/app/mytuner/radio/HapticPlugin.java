package app.mytuner.radio;

import android.os.Build;
import android.view.HapticFeedbackConstants;
import android.webkit.WebView;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Feedback aptico di sistema (rispetta l'impostazione «vibrazione al tocco» del dispositivo).
 * kind: "tick" = scatto manopola/cursore, "tap" = pulsante, "confirm" = conferma (power, memoria).
 */
@CapacitorPlugin(name = "Haptic")
public class HapticPlugin extends Plugin {

    @PluginMethod(returnType = PluginMethod.RETURN_NONE)
    public void perform(PluginCall call) {
        final int constant = constantFor(call.getString("kind", "tap"));
        final WebView web = getBridge() != null ? getBridge().getWebView() : null;
        if (web == null) return;
        web.post(() -> {
            try { web.performHapticFeedback(constant); } catch (Exception ignored) { }
        });
    }

    private static int constantFor(String kind) {
        if ("tick".equals(kind)) {
            return Build.VERSION.SDK_INT >= 34
                ? HapticFeedbackConstants.SEGMENT_FREQUENT_TICK
                : HapticFeedbackConstants.CLOCK_TICK;
        }
        if ("confirm".equals(kind)) {
            return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? HapticFeedbackConstants.CONFIRM
                : HapticFeedbackConstants.LONG_PRESS;
        }
        return HapticFeedbackConstants.VIRTUAL_KEY;
    }
}
