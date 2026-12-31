// بديل ortBackend تبع المحرك (البناء بيوصله): على أندرويد بيشغّل النموذج أصلياً، وبأي مشكلة بيرجع للطريقة القديمة.
import { ortBackend as wasmBackend } from "../node_modules/@tilawa/core/dist/runtime/ort.js";
import { nativeTest } from "./native-test.js";

const plugin = () => {
  const c = globalThis.Capacitor;
  return c?.getPlatform?.() === "android" && c.isPluginAvailable?.("NativeOrt") ? c.Plugins.NativeOrt : null;
};
const TYPES = { float32: Float32Array, int64: BigInt64Array, int32: Int32Array };

export function toBase64(a) {
  const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let s = "";
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return btoa(s);
}
export function fromBase64(s, type) {
  const bin = atob(s), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new TYPES[type](u.buffer);
}

async function nativeBackend(p, model, name) {
  const sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", model))].map((x) => x.toString(16).padStart(2, "0")).join("");
  const { id, threads } = await p.create({ sha256: sha });
  return {
    name,   // نفس الاسم، حتى ما يتغيّر شي بمعلومات المحرك
    threads,
    async run(feeds) {
      const list = Object.entries(feeds).map(([n, t]) => (t.data.ref
        ? { name: n, ref: t.data.ref }
        : { name: n, type: t.type, dims: t.dims, data: toBase64(t.data) }));
      const out = await p.run({ id, feeds: list });
      const res = {};
      for (const [k, t] of Object.entries(out))
        res[k] = { type: t.type, dims: t.dims, data: t.ref ? { ref: t.ref } : fromBase64(t.data, t.type) };
      return res;
    },
    async release() {},   // الجلسة الأصلية بتضل جاهزة للمرة الجاية
  };
}

// الـ Worker تبع onnxruntime-web بياخد البايتات يلي منبعتها (transfer) وما بترجع. محرك 3.x بيبعت قطعة
// من مخزن الصوت تبعو، فبلا نسخة بيتفرّغ المخزن وما بيعود يسمع شي ("detached ArrayBuffer").
export const copyFeeds = (b) => ({ ...b, run: (feeds) => b.run(Object.fromEntries(Object.entries(feeds).map(([k, t]) => [k, { ...t, data: t.data.slice() }]))) });

export async function ortBackend(ort, model, name, options) {
  const copy = __NATIVE_TEST__ ? model.slice() : null;   // الـ Worker بياخد البايتات وما بترجع
  const p = plugin();
  let backend = null, why = "";
  if (p) {
    try { backend = await nativeBackend(p, model, name); }
    catch (e) { why = String(e?.message || e); console.warn("[native] رجعنا للمحرك القديم", why); }
  }
  backend ??= copyFeeds(await wasmBackend(ort, model, name, options));
  return __NATIVE_TEST__ ? nativeTest(ort, copy, backend, why) : backend;
}
