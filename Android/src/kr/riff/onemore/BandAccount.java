package kr.riff.onemore;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Consumer;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONObject;

/** Keep OAuth and credentials outside the WebView. No arbitrary URL or SQL bridge. */
final class BandAccount {
    private static final String CALLBACK = "kr.riff.onemore://login/callback";
    private static final String ALIAS = "rockband.refresh.v1";
    private final Activity activity;
    private final PatchManager patches;
    private final SharedPreferences prefs;
    private final Consumer<String> notify;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean();
    private String access;
    private long expires;
    private String project = "";
    private String key;
    private volatile String error = "";

    BandAccount(Activity activity, PatchManager patches, Consumer<String> notify) {
        this.activity = activity;
        this.patches = patches;
        this.notify = notify;
        prefs = activity.getSharedPreferences("band-account", 0);
        configure();
    }

    private static String read(InputStream in, int limit) throws Exception {
        if (in == null) return "";
        try (InputStream stream = in) {
            byte[] bytes = new byte[4096];
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            int n;
            while ((n = stream.read(bytes)) != -1) {
                if (out.size() + n > limit) throw new Exception();
                out.write(bytes, 0, n);
            }
            return out.toString("UTF-8");
        }
    }

    // Called again after an OTA reload, even when the Activity has not restarted.
    private synchronized void configure() {
        if (busy.get()) return;
        String url = "", pub = "";
        try {
            JSONObject cfg = new JSONObject(read(patches.openAsset("account.json"), 2048));
            String candidate = cfg.getString("url"), candidateKey = cfg.getString("publishableKey");
            if (candidate.matches("https://[a-z0-9]{20}\\.supabase\\.co")
                    && candidateKey.matches("sb_publishable_[A-Za-z0-9_-]{16,150}")) {
                url = candidate;
                pub = candidateKey;
            }
        } catch (Exception ignored) {}
        if (!url.equals(prefs.getString("project",""))) {
            access = null;
            prefs.edit().clear().putString("project",url).apply();
        }
        project = url;
        key = pub;
    }

    @JavascriptInterface public synchronized String status() {
        configure();
        JSONObject state = new JSONObject();
        try {
            state.put("ready", !project.isEmpty()).put("signed", prefs.contains("refresh"))
                .put("busy",busy.get()).put("error",error);
        } catch (Exception ignored) {}
        return state.toString();
    }

    private String b64(byte[] bytes) {
        return Base64.encodeToString(bytes, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
    }

    private SecretKey secret() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(ALIAS)) return (SecretKey)store.getKey(ALIAS,null);
        KeyGenerator gen = KeyGenerator.getInstance("AES","AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
        return gen.generateKey();
    }

    private void remember(JSONObject session) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE,secret());
        c.updateAAD(project.getBytes(StandardCharsets.UTF_8));
        String encrypted = b64(c.doFinal(session.getString("refresh_token").getBytes(StandardCharsets.UTF_8)));
        access = session.getString("access_token");
        expires = System.currentTimeMillis() + (session.getLong("expires_in")-60)*1000;
        prefs.edit().putString("refresh",encrypted).putString("iv",b64(c.getIV())).apply();
    }

    private void forget() {
        access = null;
        prefs.edit().remove("refresh").remove("iv").remove("verifier").remove("until").apply();
    }

    private void ensureSession() throws Exception {
        if (access != null && System.currentTimeMillis() < expires) return;
        String refresh;
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE,secret(),new GCMParameterSpec(128,Base64.decode(prefs.getString("iv",""),Base64.URL_SAFE)));
            c.updateAAD(project.getBytes(StandardCharsets.UTF_8));
            refresh = new String(c.doFinal(Base64.decode(prefs.getString("refresh",""),Base64.URL_SAFE)),StandardCharsets.UTF_8);
        } catch (Exception e) { forget(); throw new Exception("login_required"); }
        remember(post("/auth/v1/token?grant_type=refresh_token",new JSONObject().put("refresh_token",refresh),false));
    }

    private JSONObject post(String path, JSONObject body, boolean signed) throws Exception {
        HttpURLConnection conn = (HttpURLConnection)new URL(project + path).openConnection();
        try {
            conn.setInstanceFollowRedirects(false);
            conn.setUseCaches(false);
            conn.setConnectTimeout(7000);
            conn.setReadTimeout(10000);
            conn.setRequestMethod("POST");
            conn.setRequestProperty("apikey",key);
            conn.setRequestProperty("Content-Type","application/json");
            if (signed) conn.setRequestProperty("Authorization","Bearer " + access);
            conn.setDoOutput(true);
            try (OutputStream out = conn.getOutputStream()) {
                out.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                String msg = read(conn.getErrorStream(),32768);
                if (code == 401 || (!signed && code == 400)) {
                    forget();
                    throw new Exception("login_required");
                }
                for (String name : new String[]{"name_taken","bad_name","bad_record","login_required"})
                    if (msg.contains(name)) throw new Exception(name);
                throw new Exception("network");
            }
            String raw = read(conn.getInputStream(),131072);
            return raw.isEmpty() ? new JSONObject() : new JSONObject(raw);
        } finally { conn.disconnect(); }
    }

    private void login() throws Exception {
        byte[] bytes = new byte[48];
        new SecureRandom().nextBytes(bytes);
        String verifier = b64(bytes);
        String challenge = b64(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
        prefs.edit().putString("verifier",verifier).putLong("until",System.currentTimeMillis()+600000).apply();
        Uri url = Uri.parse(project + "/auth/v1/authorize").buildUpon().appendQueryParameter("provider","kakao")
            .appendQueryParameter("redirect_to",CALLBACK).appendQueryParameter("code_challenge",challenge)
            .appendQueryParameter("code_challenge_method","s256").build();
        activity.startActivity(new Intent(Intent.ACTION_VIEW,url).addCategory(Intent.CATEGORY_BROWSABLE));
    }

    void receive(Intent intent) {
        Uri uri = intent.getData();
        if (uri == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || !uri.isHierarchical()
                || !CALLBACK.equals(uri.buildUpon().clearQuery().fragment(null).build().toString())
                || prefs.getLong("until",0) < System.currentTimeMillis() || !prefs.contains("verifier")) return;
        String code = uri.getQueryParameter("code");
        if (code == null || !code.matches("[A-Za-z0-9_-]{12,256}")) {
            error = "cancelled";
            notify.accept("{\"action\":\"login\",\"error\":\"cancelled\"}");
            return;
        }
        enqueue("exchange",code);
    }

    @JavascriptInterface public boolean request(String action, String value) {
        if (!("login".equals(action) || "logout".equals(action) || "board".equals(action)
                || "submit".equals(action) || "leave".equals(action)) || value == null || value.length()>2048) return false;
        return enqueue(action,value);
    }

    private synchronized boolean enqueue(String action, String value) {
        if (project.isEmpty() || !busy.compareAndSet(false,true)) return false;
        error = "";
        worker.execute(() -> {
            JSONObject event = new JSONObject();
            try {
                event.put("action",action);
                if ("login".equals(action)) {
                    if (prefs.contains("refresh")) throw new Exception();
                    login();
                } else if ("exchange".equals(action)) {
                    String verifier = prefs.getString("verifier",null);
                    prefs.edit().remove("verifier").remove("until").apply();
                    if (verifier == null) throw new Exception("login_required");
                    remember(post("/auth/v1/token?grant_type=pkce",new JSONObject()
                        .put("auth_code",value).put("code_verifier",verifier),false));
                } else if ("logout".equals(action)) {
                    try {
                        ensureSession();
                        post("/auth/v1/logout?scope=local",new JSONObject(),true);
                    } catch (Exception ignored) {} finally { forget(); }
                } else {
                    ensureSession();
                    event.put("data",post("/rest/v1/rpc/rb_"+action,new JSONObject(value),true));
                }
            } catch (Exception e) {
                String msg = e.getMessage();
                error = msg != null && msg.matches("name_taken|bad_name|bad_record|login_required") ? msg : "network";
                try { event.put("error",error); } catch (Exception ignored) {}
            } finally {
                busy.set(false);
                notify.accept(event.toString());
            }
        });
        return true;
    }

    void shutdown() { worker.shutdownNow(); }
}
