// لنسخة التجربة بس: بيعرض السرعة، وبيقارن المحرك الأصلي بالقديم على نفس صوتك.
import { ortBackend as wasmBackend } from "../node_modules/@tilawa/core/dist/runtime/ort.js";

const models = [];
let box, label, held = false;   // نتيجة الفحص بتضل ظاهرة

function paint(text) {
  if (!box) {
    box = document.createElement("div");
    box.style.cssText = "position:fixed;z-index:99999;left:6px;bottom:6px;max-width:92vw;background:#000c;color:#fff;font:12px sans-serif;padding:6px 8px;border-radius:8px;direction:rtl";
    label = document.createElement("div");
    const b = document.createElement("button");
    b.textContent = "افحص الدقة";
    b.onclick = () => void check();
    box.append(label, b);
    document.body.append(box);
  }
  label.textContent = text;
}

// الحالات بتبلّش أصفار، وبعدين كل تشغيلة بتاخد يلي طلع من قبلها
async function replay(backend, m) {
  const copy = (o) => Object.fromEntries(Object.entries(o).map(([k, t]) => [k, t.data.ref ? t : { ...t, data: t.data.slice() }]));
  let states = m.zero, ms = 0;
  const outs = [];
  for (const x of m.inputs) {
    const a = performance.now();
    const out = await backend.run(copy({ ...x, ...states }));
    ms += performance.now() - a;
    states = Object.fromEntries(Object.keys(m.zero).map((k) => [k, out[k.replace("state_in_", "state_out_")]]));
    outs.push(out);
  }
  return { outs, ms: ms / m.inputs.length };
}
function best(a, at, n) {
  let j = 0;
  for (let i = 1; i < n; i++) if (a[at + i] > a[at + j]) j = i;
  return j;
}
async function check() {
  held = true;
  const lines = [];
  try {
    for (const m of models) {
      if (!m.native || !m.inputs.length) continue;
      paint("عم يفحص… استنى");
      const old = await wasmBackend(m.ort, m.bytes.slice(), "onnxruntime-web/wasm", { executionProviders: ["wasm"] });
      const a = await replay(m.native, m), b = await replay(old, m);
      await old.release();
      let frames = 0, diff = 0, max = 0;
      const main = m.main ? "stream_phonemes" : "verifier_phonemes";
      a.outs.forEach((o, i) => {
        const x = o[main].data, y = b.outs[i][main].data, v = o[main].dims.at(-1);
        for (let at = 0; at < x.length; at += v) { frames++; if (best(x, at, v) !== best(y, at, v)) diff++; }
        for (const k of Object.keys(o)) {
          if (k.startsWith("state_out_") || o[k].type !== "float32") continue;
          const p = o[k].data, q = b.outs[i][k].data;
          for (let j = 0; j < p.length; j++) max = Math.max(max, Math.abs(/_phonemes$|^vad_probs$/.test(k) ? Math.exp(p[j]) - Math.exp(q[j]) : p[j] - q[j]));
        }
      });
      lines.push(`${m.main ? "التسميع" : "التشكيل"}: اختلف ${diff} من ${frames} · أكبر فرق ${max.toFixed(4)} · أصلي ${a.ms.toFixed(0)}ms / قديم ${b.ms.toFixed(0)}ms`);
    }
    paint(lines.join(" | ") || "سمّع شوي بالأول وبعدين افحص");
  } catch (e) { paint(`فشل الفحص: ${e?.message || e}`); }
}

export function nativeTest(ort, bytes, backend, why) {
  const native = !!backend.threads;
  const m = { ort, bytes, native: native ? backend : null, inputs: [], zero: {}, main: false };
  models.push(m);
  paint(native ? `محرك أصلي · ${backend.threads} أنوية` : `محرك قديم ${why}`);
  let total = 0, count = 0, warm = false;
  return {
    ...backend,
    async run(feeds) {
      // ننسخ قبل التشغيل: الـ Worker بياخد البايتات وما بترجع
      if (!warm) {   // أول تشغيلة تسخين بأصفار: منها منعرف شكل الحالات
        warm = true;
        m.main = !!feeds.fbank;   // نموذج التحقق ما إلو تسخين ولا حالات
        if (m.main) for (const [k, t] of Object.entries(feeds)) if (k !== "fbank") m.zero[k] = { type: t.type, dims: t.dims, data: t.data.slice() };
        return backend.run(feeds);
      }
      if (m.inputs.length < (m.main ? 40 : 10)) {
        const keep = {};
        for (const [k, t] of Object.entries(feeds)) if (!(k in m.zero)) keep[k] = { type: t.type, dims: t.dims, data: t.data.slice() };
        m.inputs.push(keep);
      }
      const a = performance.now();
      const out = await backend.run(feeds);
      const ms = performance.now() - a;
      if (m.main) {
        total += ms; count++;
        if (count >= 5) {
          if (!held) paint(`${native ? `أصلي · ${backend.threads} أنوية` : "قديم"} · ${(total / count).toFixed(0)}ms لكل 320ms صوت`);
          total = count = 0;
        }
      }
      return out;
    },
  };
}
