package kr.riff.onemore;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.Locale;
import org.json.JSONObject;

/** Portrait shell. Serves active OTA patch from internal storage with APK asset fallback. */
public final class BandActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView game;
    private FrameLayout frame;
    private PatchManager patchManager;
    private BandAccount account;

    @SuppressWarnings("deprecation")
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        patchManager = new PatchManager(this);
        frame = new FrameLayout(this);
        game = new WebView(this);
        game.setBackgroundColor(0xff1b1134);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setVerticalScrollBarEnabled(false);
        game.setHorizontalScrollBarEnabled(false);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        game.setWebViewClient(new GameAssets(patchManager));
        game.addJavascriptInterface(new PatchBridge(), "BandUpdater");
        account = new BandAccount(this, patchManager, payload -> runOnUiThread(() -> {
            if (!isDestroyed()) game.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('bandaccount',{detail:" + payload + "}))", null);
        }));
        game.addJavascriptInterface(account, "BandAccount");
        account.receive(getIntent());

        // Lay out the entire viewport inside the safe area. WebView padding alone
        // does not reliably move fixed-position CSS on cutout displays.
        if (Build.VERSION.SDK_INT >= 30) {
            if (Build.VERSION.SDK_INT < 35) getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        frame.addView(game);
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::gameBack);
        }
        game.loadUrl("https://" + HOST + "/index.html");
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        account.receive(intent);
    }

    @SuppressWarnings("deprecation")
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller == null) return;
            controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    private void gameBack() {
        game.evaluateJavascript("typeof window.bandBack === 'function' && window.bandBack() === true",
                consumed -> {
                    if (!"true".equals(consumed) && !isDestroyed()) moveTaskToBack(true);
                });
    }

    private void dispatchPatchEvent(JSONObject payload) {
        final String js = "window.__bandPatchEvent && window.__bandPatchEvent(" + payload.toString() + ");";
        runOnUiThread(() -> {
            if (game != null && !isDestroyed()) {
                game.evaluateJavascript(js, null);
            }
        });
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { gameBack(); }

    @Override protected void onPause() {
        game.evaluateJavascript("window.dispatchEvent(new Event('bandpause'))", null);
        game.onPause();
        game.pauseTimers();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        game.resumeTimers();
        game.onResume();
        game.evaluateJavascript("window.dispatchEvent(new Event('bandresume'))", null);
    }

    @Override protected void onDestroy() {
        account.shutdown();
        if (patchManager != null) patchManager.shutdown();
        frame.removeView(game);
        game.destroy();
        super.onDestroy();
    }

    private final class PatchBridge {
        @JavascriptInterface public String getInfo() {
            return patchManager.getInfo().toString();
        }

        @JavascriptInterface public void checkForUpdate(boolean manual) {
            patchManager.checkForUpdate(manual, BandActivity.this::dispatchPatchEvent);
        }

        @JavascriptInterface public void startPatch() {
            patchManager.startPatch(BandActivity.this::dispatchPatchEvent);
        }

        @JavascriptInterface public void reloadApp() {
            runOnUiThread(() -> {
                if (game != null && !isDestroyed()) {
                    game.clearCache(true);
                    game.loadUrl("https://" + HOST + "/index.html");
                }
            });
        }
    }

    private static final class GameAssets extends WebViewClient {
        private final PatchManager patchManager;
        GameAssets(PatchManager patchManager) { this.patchManager = patchManager; }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            String path = url.getPath();
            if (!"https".equals(url.getScheme()) || !HOST.equals(url.getAuthority())
                    || !"GET".equals(request.getMethod()) || path == null || !path.startsWith("/")
                    || path.contains("..") || path.contains("\\") || path.indexOf(0) >= 0) {
                return missing();
            }
            String name = path.substring(1);
            String type = mime(name.toLowerCase(Locale.ROOT));
            try {
                return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null,
                        200, "OK", Collections.singletonMap("Cache-Control", "no-store"), patchManager.openAsset(name));
            } catch (IOException e) {
                return missing();
            }
        }

        private static WebResourceResponse missing() {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    null, new ByteArrayInputStream(new byte[0]));
        }

        private static String mime(String name) {
            switch (name.substring(name.lastIndexOf('.') + 1)) {
                case "html": return "text/html";
                case "css": return "text/css";
                case "js": case "mjs": return "text/javascript";
                case "json": return "application/json";
                case "svg": return "image/svg+xml";
                case "png": return "image/png";
                case "webp": return "image/webp";
                case "jpg": case "jpeg": return "image/jpeg";
                case "avif": return "image/avif";
                case "woff": return "font/woff";
                case "woff2": return "font/woff2";
                case "ttf": return "font/ttf";
                case "otf": return "font/otf";
                case "mp3": return "audio/mpeg";
                case "ogg": return "audio/ogg";
                case "wav": return "audio/wav";
                default: return "application/octet-stream";
            }
        }
    }
}
