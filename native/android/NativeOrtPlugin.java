package com.tasmee.quran;

// تشغيل نموذج التسميع بمكتبة ONNX الأصلية (أكتر من نواة) بدل WebAssembly جوّا الـ WebView.
// نفس ملف النموذج تماماً. حالات النموذج (state_out_*) بتضل هون، وما بيمرّ على الجسر إلا الصوت والنتيجة.
import ai.onnxruntime.*;
import android.util.Base64;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.nio.*;
import java.security.MessageDigest;
import java.util.*;

@CapacitorPlugin(name = "NativeOrt")
public class NativeOrtPlugin extends Plugin {
    private final Map<String, OrtSession> sessions = new HashMap<>();
    // نتيجة كل تشغيلة فيها حالات لسا ما انستعملت. الجلسات المتروكة منسكّر أقدمها
    private final LinkedHashMap<String, OrtSession.Result> kept = new LinkedHashMap<>();
    private int next = 0;

    @PluginMethod
    public void create(PluginCall call) {
        if (android.os.Build.VERSION.SDK_INT < 24) { call.reject("android < 7"); return; }
        try {
            String want = call.getString("sha256");
            int threads = threads();
            if (!sessions.containsKey(want)) {
                byte[] bytes = findModel(want);
                if (bytes == null) { call.reject("model not in apk"); return; }
                try (OrtSession.SessionOptions o = new OrtSession.SessionOptions()) {
                    o.setIntraOpNumThreads(threads);
                    o.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
                    sessions.put(want, OrtEnvironment.getEnvironment().createSession(bytes, o));
                }
            }
            JSObject r = new JSObject();
            r.put("id", want);
            r.put("threads", threads);
            call.resolve(r);
        } catch (Throwable e) { call.reject(String.valueOf(e)); }
    }

    @PluginMethod
    public void run(PluginCall call) {
        List<OnnxTensor> made = new ArrayList<>();
        Set<String> used = new HashSet<>();
        try {
            OrtSession session = sessions.get(call.getString("id"));
            if (session == null) { call.reject("no session"); return; }
            JSArray feeds = call.getArray("feeds");
            Map<String, OnnxTensor> in = new HashMap<>();
            for (int i = 0; i < feeds.length(); i++) {
                org.json.JSONObject f = feeds.getJSONObject(i);
                String name = f.getString("name");
                if (f.has("ref")) {
                    String[] ref = f.getString("ref").split("/", 2);
                    OrtSession.Result old = kept.get(ref[0]);
                    if (old == null) throw new IllegalStateException("state expired");
                    in.put(name, (OnnxTensor) old.get(ref[1]).get());
                    used.add(ref[0]);
                } else {
                    org.json.JSONArray d = f.getJSONArray("dims");
                    long[] dims = new long[d.length()];
                    for (int k = 0; k < dims.length; k++) dims[k] = d.getLong(k);
                    OnnxTensor t = tensor(f.getString("type"), Base64.decode(f.getString("data"), Base64.NO_WRAP), dims);
                    made.add(t);
                    in.put(name, t);
                }
            }
            OrtSession.Result out = session.run(in);
            String key = "s" + (++next);
            boolean keep = false;
            JSObject res = new JSObject();
            for (Map.Entry<String, OnnxValue> e : out) {
                OnnxTensor t = (OnnxTensor) e.getValue();
                TensorInfo info = t.getInfo();
                JSObject o = new JSObject();
                o.put("type", typeName(info.type));
                JSArray dims = new JSArray();
                for (long x : info.getShape()) dims.put(x);
                o.put("dims", dims);
                if (e.getKey().startsWith("state_out_")) {
                    keep = true;
                    o.put("ref", key + "/" + e.getKey());
                } else {
                    ByteBuffer b = t.getByteBuffer();
                    byte[] bytes = new byte[b.remaining()];
                    b.get(bytes);
                    o.put("data", Base64.encodeToString(bytes, Base64.NO_WRAP));
                }
                res.put(e.getKey(), o);
            }
            if (keep) kept.put(key, out); else out.close();
            for (String k : used) close(k);
            while (kept.size() > 8) close(kept.keySet().iterator().next());
            call.resolve(res);
        } catch (Throwable e) {
            call.reject(String.valueOf(e));
        } finally {
            for (OnnxTensor t : made) t.close();
        }
    }

    private void close(String key) {
        OrtSession.Result r = kept.remove(key);
        if (r != null) r.close();
    }

    private static OnnxTensor tensor(String type, byte[] bytes, long[] dims) throws OrtException {
        OrtEnvironment env = OrtEnvironment.getEnvironment();
        ByteBuffer b = ByteBuffer.allocateDirect(bytes.length).order(ByteOrder.nativeOrder());
        b.put(bytes).rewind();
        if (type.equals("float32")) return OnnxTensor.createTensor(env, b.asFloatBuffer(), dims);
        if (type.equals("int64")) return OnnxTensor.createTensor(env, b.asLongBuffer(), dims);
        if (type.equals("int32")) return OnnxTensor.createTensor(env, b.asIntBuffer(), dims);
        throw new IllegalArgumentException("type " + type);
    }

    private static String typeName(OnnxJavaType t) {
        if (t == OnnxJavaType.FLOAT) return "float32";
        if (t == OnnxJavaType.INT64) return "int64";
        if (t == OnnxJavaType.INT32) return "int32";
        throw new IllegalArgumentException("type " + t);
    }

    // النموذج موجود أصلاً بملفات التطبيق؛ منلاقيه ببصمته
    private byte[] findModel(String sha) throws Exception {
        String root = "public/v3/models";
        for (String name : getContext().getAssets().list(root))
            for (String version : getContext().getAssets().list(root + "/" + name))
                // الأساسي اسمو model.onnx ونموذج التحقق verifier.onnx
                for (String file : getContext().getAssets().list(root + "/" + name + "/" + version)) {
                    if (!file.endsWith(".onnx")) continue;
                    ByteArrayOutputStream all = new ByteArrayOutputStream();
                    try (InputStream s = getContext().getAssets().open(root + "/" + name + "/" + version + "/" + file)) {
                        byte[] part = new byte[1 << 16];
                        for (int n; (n = s.read(part)) > 0; ) all.write(part, 0, n);
                    }
                    byte[] bytes = all.toByteArray();
                    StringBuilder hex = new StringBuilder();
                    for (byte x : MessageDigest.getInstance("SHA-256").digest(bytes)) hex.append(String.format("%02x", x & 255));
                    if (hex.toString().equals(sha)) return bytes;
                }
        return null;
    }

    // خيوط بعدد الأنوية القوية بس: إشراك الضعيفة بيخلّي الكل يستنى الأبطأ
    private static int threads() {
        int cores = Runtime.getRuntime().availableProcessors();
        List<Long> freq = new ArrayList<>();
        for (int i = 0; i < cores; i++)
            try (BufferedReader r = new BufferedReader(new FileReader("/sys/devices/system/cpu/cpu" + i + "/cpufreq/cpuinfo_max_freq"))) {
                freq.add(Long.parseLong(r.readLine().trim()));
            } catch (Exception ignored) { }
        int big = 0;
        if (!freq.isEmpty()) {
            long min = Collections.min(freq);
            for (long f : freq) if (f > min) big++;
        }
        if (big == 0) big = cores / 2;
        return Math.max(1, Math.min(4, big));
    }
}
