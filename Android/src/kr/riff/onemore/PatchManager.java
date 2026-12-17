package kr.riff.onemore;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.res.AssetManager;
import android.net.Uri;
import android.os.Build;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONException;
import org.json.JSONObject;

/** HTTPS differential OTA updater. Serves patched files from internal storage with APK asset fallback. */
final class PatchManager {
    interface Listener {
        void onPatchEvent(JSONObject event);
    }

    private static final String PREFS = "rockband_ota";
    private static final String DEFAULT_PATCH_BASE_URL = "https://woongiiit.github.io/rockband";
    private static final String KEY_BASE_URL = "base_url";
    private static final String KEY_ACTIVE_DIR = "active_dir";
    private static final String KEY_ACTIVE_VERSION = "active_version";
    private static final String KEY_ACTIVE_MANIFEST = "active_manifest";
    private static final int TIMEOUT_MS = 10_000;
    private static final int MAX_MANIFEST_BYTES = 2 * 1024 * 1024;
    private static final int MAX_FILE_BYTES = 25 * 1024 * 1024;

    private final Context context;
    private final AssetManager assets;
    private final SharedPreferences prefs;
    private final File patchesRoot;
    private final int nativeVersionCode;
    private final String nativeVersionName;
    private final String defaultBaseUrl;
    private final JSONObject bundledManifest;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean(false);
    private volatile JSONObject pendingRemoteManifest;

    PatchManager(Context context) {
        this.context = context.getApplicationContext();
        this.assets = this.context.getAssets();
        this.prefs = this.context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        this.patchesRoot = new File(this.context.getFilesDir(), "patches");

        int code = 1;
        String name = "0.2.0";
        try {
            PackageInfo info = this.context.getPackageManager().getPackageInfo(this.context.getPackageName(), 0);
            code = Build.VERSION.SDK_INT >= 28 ? (int) info.getLongVersionCode() : info.versionCode;
            if (info.versionName != null && !info.versionName.isEmpty()) name = info.versionName;
        } catch (Exception ignored) {}
        this.nativeVersionCode = code;
        this.nativeVersionName = name;

        String configured = "";
        try {
            JSONObject cfg = new JSONObject(readAssetText("patch-config.json"));
            configured = normalizeBaseUrl(cfg.optString("patchBaseUrl", ""));
        } catch (Exception ignored) {}
        this.defaultBaseUrl = configured.isEmpty() ? DEFAULT_PATCH_BASE_URL : configured;

        JSONObject meta = null;
        try {
            meta = new JSONObject(readAssetText("patch-meta.json"));
        } catch (Exception ignored) {}
        this.bundledManifest = meta;
    }

    void shutdown() {
        executor.shutdownNow();
    }

    String getBaseUrl() {
        String custom = prefs.getString(KEY_BASE_URL, null);
        if (custom != null) return normalizeBaseUrl(custom);
        return defaultBaseUrl;
    }

    JSONObject setBaseUrl(String rawUrl) {
        JSONObject result = new JSONObject();
        try {
            String trimmed = rawUrl == null ? "" : rawUrl.trim();
            if (trimmed.isEmpty()) {
                prefs.edit().remove(KEY_BASE_URL).apply();
                pendingRemoteManifest = null;
                result.put("ok", true);
                result.put("patchBaseUrl", getBaseUrl());
                return result;
            }
            String normalized = normalizeBaseUrl(trimmed);
            if (normalized.isEmpty()) {
                result.put("ok", false);
                result.put("error", "https:// 로 시작하는 올바른 주소를 입력해 주세요.");
                return result;
            }
            prefs.edit().putString(KEY_BASE_URL, normalized).apply();
            pendingRemoteManifest = null;
            result.put("ok", true);
            result.put("patchBaseUrl", normalized);
        } catch (JSONException ignored) {}
        return result;
    }

    String getCurrentVersion() {
        String activeDir = prefs.getString(KEY_ACTIVE_DIR, null);
        if (activeDir != null && new File(patchesRoot, activeDir).isDirectory()) {
            String v = prefs.getString(KEY_ACTIVE_VERSION, null);
            if (v != null && !v.isEmpty()) return v;
        }
        if (bundledManifest != null) {
            String v = bundledManifest.optString("version", "");
            if (!v.isEmpty()) return v;
        }
        return nativeVersionName;
    }

    JSONObject getInfo() {
        JSONObject info = new JSONObject();
        try {
            info.put("currentVersion", getCurrentVersion());
            info.put("nativeVersionCode", nativeVersionCode);
            info.put("nativeVersionName", nativeVersionName);
            info.put("patchBaseUrl", getBaseUrl());
            info.put("busy", busy.get());
        } catch (JSONException ignored) {}
        return info;
    }

    InputStream openAsset(String relativePath) throws IOException {
        if (!isSafeRelativePath(relativePath)) {
            throw new IOException("Invalid asset path");
        }
        String activeDirName = prefs.getString(KEY_ACTIVE_DIR, null);
        if (activeDirName != null && !activeDirName.isEmpty()) {
            File baseDir = new File(patchesRoot, activeDirName);
            if (baseDir.isDirectory()) {
                File target = resolveInside(baseDir, relativePath);
                if (target != null && target.isFile()) {
                    return new FileInputStream(target);
                }
            }
        }
        return assets.open(relativePath);
    }

    void checkForUpdate(boolean manual, Listener listener) {
        if (!busy.compareAndSet(false, true)) return;
        executor.execute(() -> {
            try {
                String baseUrl = getBaseUrl();
                if (baseUrl.isEmpty()) {
                    emit(listener, event("unconfigured").put("manual", manual));
                    return;
                }
                emit(listener, event("checking").put("manual", manual));
                JSONObject remote = fetchManifest(baseUrl);
                String latestVersion = remote.optString("version", "").trim();
                JSONObject remoteFiles = remote.optJSONObject("files");
                if (latestVersion.isEmpty() || remoteFiles == null || remoteFiles.length() == 0) {
                    throw new IOException("패치 정보(manifest.json) 형식이 올바르지 않습니다.");
                }
                int minNative = remote.optInt("minNativeVersionCode", 1);
                if (minNative > nativeVersionCode) {
                    pendingRemoteManifest = null;
                    emit(listener, event("apk_required")
                            .put("manual", manual)
                            .put("currentVersion", getCurrentVersion())
                            .put("latestVersion", latestVersion)
                            .put("minNativeVersionCode", minNative)
                            .put("nativeVersionCode", nativeVersionCode)
                            .put("notes", remote.optString("notes", "")));
                    return;
                }

                JSONObject localManifest = getCurrentManifest();
                List<String> changed = computeChangedFiles(localManifest, remoteFiles);
                long downloadBytes = 0;
                for (String path : changed) {
                    JSONObject entry = remoteFiles.optJSONObject(path);
                    if (entry != null) downloadBytes += Math.max(0L, entry.optLong("size", 0L));
                }

                String currentVersion = getCurrentVersion();
                if (changed.isEmpty() && currentVersion.equals(latestVersion)) {
                    pendingRemoteManifest = null;
                    emit(listener, event("up_to_date")
                            .put("manual", manual)
                            .put("currentVersion", currentVersion)
                            .put("latestVersion", latestVersion));
                    return;
                }

                pendingRemoteManifest = remote;
                emit(listener, event("available")
                        .put("manual", manual)
                        .put("currentVersion", currentVersion)
                        .put("latestVersion", latestVersion)
                        .put("notes", remote.optString("notes", ""))
                        .put("changedCount", changed.size())
                        .put("totalFiles", remoteFiles.length())
                        .put("downloadBytes", downloadBytes));
            } catch (Exception e) {
                emit(listener, safeError(e.getMessage(), manual));
            } finally {
                busy.set(false);
            }
        });
    }

    void startPatch(Listener listener) {
        if (!busy.compareAndSet(false, true)) return;
        executor.execute(() -> {
            File stagingDir = null;
            try {
                String baseUrl = getBaseUrl();
                if (baseUrl.isEmpty()) {
                    throw new IOException("패치 서버 주소가 설정되지 않았습니다.");
                }
                JSONObject remote = pendingRemoteManifest != null ? pendingRemoteManifest : fetchManifest(baseUrl);
                String latestVersion = remote.optString("version", "").trim();
                JSONObject remoteFiles = remote.optJSONObject("files");
                if (latestVersion.isEmpty() || remoteFiles == null || remoteFiles.length() == 0) {
                    throw new IOException("패치 정보 형식이 올바르지 않습니다.");
                }
                int minNative = remote.optInt("minNativeVersionCode", 1);
                if (minNative > nativeVersionCode) {
                    throw new IOException("새 APK 설치가 필요한 업데이트입니다.");
                }

                if (!patchesRoot.exists() && !patchesRoot.mkdirs()) {
                    throw new IOException("저장 공간을 준비할 수 없습니다.");
                }
                long stamp = System.currentTimeMillis();
                stagingDir = new File(patchesRoot, "staging-" + stamp);
                if (!stagingDir.mkdirs()) {
                    throw new IOException("임시 패치 폴더를 만들 수 없습니다.");
                }

                JSONObject localManifest = getCurrentManifest();
                List<String> allPaths = new ArrayList<>();
                List<String> toDownload = new ArrayList<>();
                long totalDownloadBytes = 0;

                Iterator<String> keys = remoteFiles.keys();
                while (keys.hasNext()) {
                    String rel = keys.next();
                    if (!isSafeRelativePath(rel)) {
                        throw new IOException("허용되지 않은 파일 경로가 포함되어 있습니다: " + rel);
                    }
                    JSONObject entry = remoteFiles.getJSONObject(rel);
                    String sha = entry.optString("sha256", "").toLowerCase(Locale.ROOT);
                    if (!sha.matches("^[0-9a-f]{64}$")) {
                        throw new IOException("파일 해시 정보가 올바르지 않습니다: " + rel);
                    }
                    allPaths.add(rel);
                    if (!hasLocalMatch(localManifest, rel, sha)) {
                        toDownload.add(rel);
                        totalDownloadBytes += Math.max(0L, entry.optLong("size", 0L));
                    }
                }

                emit(listener, event("progress")
                        .put("doneFiles", 0)
                        .put("totalFiles", toDownload.size())
                        .put("downloadedBytes", 0)
                        .put("totalBytes", totalDownloadBytes)
                        .put("currentFile", ""));

                long downloadedBytes = 0;
                int doneDownloads = 0;
                for (String rel : allPaths) {
                    JSONObject entry = remoteFiles.getJSONObject(rel);
                    String expectedSha = entry.getString("sha256").toLowerCase(Locale.ROOT);
                    File dest = resolveInside(stagingDir, rel);
                    if (dest == null) throw new IOException("잘못된 대상 경로: " + rel);
                    File parent = dest.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) {
                        throw new IOException("폴더 생성 실패: " + rel);
                    }

                    if (!toDownload.contains(rel) && copyLocalIfHashMatches(rel, expectedSha, dest)) {
                        continue;
                    }

                    long bytes = downloadAndVerify(baseUrl + "/" + encodePath(rel), expectedSha, dest);
                    downloadedBytes += bytes;
                    doneDownloads++;
                    emit(listener, event("progress")
                            .put("doneFiles", doneDownloads)
                            .put("totalFiles", toDownload.size())
                            .put("downloadedBytes", downloadedBytes)
                            .put("totalBytes", totalDownloadBytes)
                            .put("currentFile", rel));
                }

                String safeVersion = latestVersion.replaceAll("[^0-9A-Za-z._-]", "_");
                String finalDirName = "v-" + safeVersion + "-" + stamp;
                File finalDir = new File(patchesRoot, finalDirName);
                if (!stagingDir.renameTo(finalDir)) {
                    throw new IOException("패치 폴더 적용에 실패했습니다.");
                }
                stagingDir = null;

                prefs.edit()
                        .putString(KEY_ACTIVE_DIR, finalDirName)
                        .putString(KEY_ACTIVE_VERSION, latestVersion)
                        .putString(KEY_ACTIVE_MANIFEST, remote.toString())
                        .commit();
                pendingRemoteManifest = null;
                pruneOldPatches(finalDirName);

                emit(listener, event("ready")
                        .put("version", latestVersion)
                        .put("downloadedFiles", doneDownloads));
            } catch (Exception e) {
                if (stagingDir != null) deleteRecursively(stagingDir);
                emit(listener, safeError(e.getMessage(), true));
            } finally {
                busy.set(false);
            }
        });
    }

    private JSONObject getCurrentManifest() {
        String activeDir = prefs.getString(KEY_ACTIVE_DIR, null);
        if (activeDir != null && new File(patchesRoot, activeDir).isDirectory()) {
            String raw = prefs.getString(KEY_ACTIVE_MANIFEST, null);
            if (raw != null) {
                try { return new JSONObject(raw); } catch (JSONException ignored) {}
            }
        }
        return bundledManifest;
    }

    private List<String> computeChangedFiles(JSONObject localManifest, JSONObject remoteFiles) throws JSONException {
        JSONObject localFiles = localManifest != null ? localManifest.optJSONObject("files") : null;
        List<String> changed = new ArrayList<>();
        Iterator<String> keys = remoteFiles.keys();
        while (keys.hasNext()) {
            String rel = keys.next();
            if (!isSafeRelativePath(rel)) continue;
            JSONObject remoteEntry = remoteFiles.getJSONObject(rel);
            String remoteSha = remoteEntry.optString("sha256", "").toLowerCase(Locale.ROOT);
            JSONObject localEntry = localFiles != null ? localFiles.optJSONObject(rel) : null;
            String localSha = localEntry != null ? localEntry.optString("sha256", "").toLowerCase(Locale.ROOT) : "";
            if (!remoteSha.equals(localSha)) {
                changed.add(rel);
            }
        }
        return changed;
    }

    private boolean hasLocalMatch(JSONObject localManifest, String rel, String expectedSha) {
        if (localManifest == null) return false;
        JSONObject localFiles = localManifest.optJSONObject("files");
        if (localFiles == null) return false;
        JSONObject entry = localFiles.optJSONObject(rel);
        return entry != null && expectedSha.equalsIgnoreCase(entry.optString("sha256", ""));
    }

    private boolean copyLocalIfHashMatches(String rel, String expectedSha, File dest) {
        try (InputStream in = openAsset(rel); FileOutputStream out = new FileOutputStream(dest)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) {
                md.update(buf, 0, n);
                out.write(buf, 0, n);
            }
            if (expectedSha.equals(toHex(md.digest()))) {
                return true;
            }
        } catch (Exception ignored) {}
        dest.delete();
        return false;
    }

    private JSONObject fetchManifest(String baseUrl) throws IOException, JSONException {
        HttpURLConnection conn = openHttps(baseUrl + "/manifest.json");
        try {
            int code = conn.getResponseCode();
            if (code != 200) throw new IOException("패치 서버 응답 오류 (HTTP " + code + ")");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = conn.getInputStream()) {
                byte[] buf = new byte[8192];
                int n;
                int total = 0;
                while ((n = in.read(buf)) > 0) {
                    total += n;
                    if (total > MAX_MANIFEST_BYTES) throw new IOException("manifest.json 크기가 너무 큽니다.");
                    out.write(buf, 0, n);
                }
            }
            return new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
        } finally {
            conn.disconnect();
        }
    }

    private long downloadAndVerify(String urlStr, String expectedSha, File dest) throws IOException {
        HttpURLConnection conn = openHttps(urlStr);
        try {
            int code = conn.getResponseCode();
            if (code != 200) throw new IOException("파일 다운로드 실패 (HTTP " + code + ")");
            MessageDigest md;
            try {
                md = MessageDigest.getInstance("SHA-256");
            } catch (NoSuchAlgorithmException e) {
                throw new IOException(e);
            }
            long total = 0;
            try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(dest)) {
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) > 0) {
                    total += n;
                    if (total > MAX_FILE_BYTES) throw new IOException("패치 파일 크기가 허용 한도를 넘었습니다.");
                    md.update(buf, 0, n);
                    out.write(buf, 0, n);
                }
            }
            String actualSha = toHex(md.digest());
            if (!expectedSha.equals(actualSha)) {
                dest.delete();
                throw new IOException("패치 파일 무결성 검증에 실패했습니다.");
            }
            return total;
        } finally {
            conn.disconnect();
        }
    }

    private HttpURLConnection openHttps(String urlStr) throws IOException {
        URL url = new URL(urlStr);
        if (!"https".equalsIgnoreCase(url.getProtocol())) {
            throw new IOException("HTTPS 주소만 지원합니다.");
        }
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(TIMEOUT_MS);
        conn.setReadTimeout(TIMEOUT_MS);
        conn.setUseCaches(false);
        conn.setRequestProperty("Cache-Control", "no-cache");
        return conn;
    }

    private void pruneOldPatches(String keepDirName) {
        File[] children = patchesRoot.listFiles();
        if (children == null) return;
        for (File child : children) {
            if (!child.getName().equals(keepDirName)) {
                deleteRecursively(child);
            }
        }
    }

    private String readAssetText(String name) throws IOException {
        try (InputStream in = assets.open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private static JSONObject event(String type) throws JSONException {
        return new JSONObject().put("type", type);
    }

    private static JSONObject safeError(String message, boolean manual) {
        JSONObject obj = new JSONObject();
        try {
            obj.put("type", "error");
            obj.put("manual", manual);
            obj.put("message", (message == null || message.trim().isEmpty())
                    ? "업데이트 서버에 연결할 수 없습니다." : message);
        } catch (JSONException ignored) {}
        return obj;
    }

    private static void emit(Listener listener, JSONObject payload) {
        if (listener != null) listener.onPatchEvent(payload);
    }

    static String normalizeBaseUrl(String raw) {
        if (raw == null) return "";
        String s = raw.trim();
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        if (s.isEmpty()) return "";
        Uri uri = Uri.parse(s);
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getHost().isEmpty()) {
            return "";
        }
        return s;
    }

    private static boolean isSafeRelativePath(String path) {
        if (path == null || path.isEmpty() || path.startsWith("/") || path.endsWith("/")) return false;
        if (path.contains("..") || path.contains("\\") || path.indexOf(0) >= 0) return false;
        return true;
    }

    private static File resolveInside(File baseDir, String relativePath) {
        try {
            File target = new File(baseDir, relativePath);
            String baseCanonical = baseDir.getCanonicalPath() + File.separator;
            String targetCanonical = target.getCanonicalPath();
            return targetCanonical.startsWith(baseCanonical) ? target : null;
        } catch (IOException e) {
            return null;
        }
    }

    private static String encodePath(String rel) {
        String[] parts = rel.split("/");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) sb.append('/');
            sb.append(Uri.encode(parts[i]));
        }
        return sb.toString();
    }

    private static String toHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(Character.forDigit((b >> 4) & 0xF, 16));
            sb.append(Character.forDigit(b & 0xF, 16));
        }
        return sb.toString();
    }

    private static void deleteRecursively(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) deleteRecursively(child);
            }
        }
        file.delete();
    }
}
