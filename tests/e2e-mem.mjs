// مقارنة كشف أخطاء الحفظ (الأحمر بالتطبيق) والسرعة بين 2.5.1 و 3.x على قرّاء متقنين، بصوت نظيف وبصوت «جوال».
//  clean : القراءة متل ما هي. أي علامة حمرا = ظلم.
//  mutA/B: منغيّر المكتوب: كلمة غير (wrong)، كلمة زيادة بالمكتوب = القارئ نسيها (omit)، كلمة ناقصة من المكتوب = القارئ زادها (add).
//  skip  : منشيل صوت آية من كل خمسة. jump: منشيل صوت ٥ آيات ورا بعض.
//  repeat: منعيد صوت آية من كل أربعة (إعادة صحيحة، ما لازم تنحسب).
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert";

const ENGINE = process.env.ENGINE || "2.5.1";
const V6 = !ENGINE.startsWith("2.");
const rec = process.env.RECITER || "ar.alafasy";
const PASSAGES = [[67, 1, 30], [78, 1, 30], [36, 1, 20], [87, 1, 19], [1, 1, 7], [18, 1, 10], [55, 1, 30]];
const CLASSES = ["short_vowel", "madd_natural", "missing_shadda", "consonant_h_ha", "consonant_ain_hamza", "consonant_sad_sin", "consonant_dad_dal",
  "consonant_ta_ta", "consonant_qaf_kaf", "consonant_dhal_zay", "consonant_tha_sin", "consonant_zha_dhal", "consonant_kha_ha", "consonant_shin_sin",
  ...(V6 ? ["consonant_other"] : [])];
const APP = { slipNeed: 6, minConf: 0.85, agreeShare: 0.6, gemRatioBelow: 0.78, articulatoryBelow: 0.08, maddShortByClass: { 3: 1.6, 4: 2.5, 5: null, 7: 1.6 } };
// متل التطبيق تماماً
const PRON_CLASSES = new Set(["short_vowel", "long_vowel", "vowel_length", "missing_shadda", "madd_natural", "tafkheem", "ghunna", "qalqalah"]);
const isPron = (c) => !!c && (PRON_CLASSES.has(c) || c.startsWith("consonant_"));
const isRed = (e) => !isPron(e.errorClass) && (e.state === "confirmed" || (e.state === "suspected" && e.due && (e.confidence ?? 1) >= 0.7));

const data = JSON.parse(await readFile(process.env.DATA_PATH || "www/data.json", "utf8"));
const num = (s, a) => data.ayahs.findIndex((x) => x[0] === s && x[1] === a) + 1;
const coreDir = V6 ? `${process.env.V6_DIR}/node_modules/@tilawa/core` : "node_modules/@tilawa/core";
const reference = JSON.parse(await readFile(process.env.REF_PATH || `${coreDir}/assets/${V6 ? "ref-v6-45" : "ref-v3"}.json`, "utf8"));

/* ---------- كلمات الآية بالمرجعين ---------- */
const ayahOf = V6 ? (ref, s, a) => ref.packedAyahs.find((r) => r[0] === s && r[1] === a) : (ref, s, a) => ref.ayahs.find((x) => x.s === s && x.a === a);
const getWords = V6 ? (row) => [...row[2]] : (ay) => ay.w.map((w, i) => {
  const start = ay.o[i], end = i + 1 < ay.o.length ? ay.o[i + 1] - 1 : ay.p.length;
  return { w, p: ay.p.slice(start, end), aux: Object.fromEntries(Object.entries(ay.aux).map(([k, v]) => [k, v.slice(start, end)])), waqf: ay.waqf[i], wm: ay.wm[i], iso: ay.iso[i] };
});
const setWords = V6 ? (row, list) => { row[2] = list; } : (ay, list) => {
  let at = 0;
  ay.o = list.map((x) => { const o = at; at += x.p.length + 1; return o; });
  ay.w = list.map((x) => x.w);
  ay.p = list.map((x) => x.p).join("|");
  for (const k of Object.keys(ay.aux)) ay.aux[k] = list.map((x) => x.aux[k]).join("0");
  ay.waqf = list.map((x) => x.waqf);
  ay.wm = list.map((x) => x.wm);
  ay.iso = list.map((x) => x.iso);
};
const textOf = V6 ? (ref, idx) => ref.dict[idx][0] : (ref, x) => x.w;

/* ---------- خطة التغليط (نفسها للمحرّكين: بتعتمد على نص الكلمات بس) ---------- */
const bare = (w) => w.replace(/[^\u0621-\u064A\u0671]/g, "");
const dist = (a, b) => {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
};
const list = PASSAGES.flatMap(([s, from, to]) => Array.from({ length: to - from + 1 }, (_, k) => ({ s, a: from + k, words: data.ayahs[num(s, from + k) - 1][2].split(" ") })));
const pool = list.flatMap((ay) => ay.words.slice(1, -1).map((w, k) => ({ s: ay.s, a: ay.a, i: k + 1, b: bare(w) }))).filter((d) => d.b.length >= 3 && d.b.length <= 6);
function plan(rot) {
  const out = new Map();
  let c = 0;
  for (const ay of list) {
    const n = ay.words.length;
    if (n < 4) continue;
    const type = ["wrong", "omit", "add"][(c + rot) % 3];
    const i = 1 + ((c * 3 + rot) % (n - 2));
    const near = [i - 1, i, i + 1].map((j) => bare(ay.words[j]));
    let donor;
    for (let k = 0; k < pool.length && !donor; k++) {
      const d = pool[(c * 37 + rot * 101 + k) % pool.length];
      if (!(d.s === ay.s && d.a === ay.a) && near.every((x) => dist(x, d.b) >= 2)) donor = d;
    }
    c++;
    // الكلمة المكررة جنب حالها ما بتنلقط زيادتها أصلاً
    if (type === "add" && (near[1] === near[0] || near[1] === near[2])) continue;
    out.set(`${ay.s}:${ay.a}`, { s: ay.s, a: ay.a, i, type, donor });
  }
  return out;
}
function mutate(muts) {
  const out = structuredClone(reference);
  for (const m of muts.values()) {
    const row = ayahOf(out, m.s, m.a);
    const words = getWords(row);
    assert.equal(words.map((x) => textOf(out, x)).join(" "), data.ayahs[num(m.s, m.a) - 1][2], "نص المرجع غير نص التطبيق");
    const donor = getWords(ayahOf(reference, m.donor.s, m.donor.a))[m.donor.i];
    if (m.type === "wrong") words[m.i] = donor;
    if (m.type === "omit") words.splice(m.i, 0, donor);
    if (m.type === "add") words.splice(m.i, 1);
    setWords(row, words);
  }
  return out;
}
const plans = { mutA: plan(0), mutB: plan(1) };

if (process.env.DRY) {
  // فحص ذاتي: تفكيك وتركيب آية بدون تغيير لازم يرجّع نفس الشي
  for (const ay of list) {
    const row = structuredClone(ayahOf(reference, ay.s, ay.a));
    setWords(row, getWords(row));
    assert.deepStrictEqual(row, ayahOf(reference, ay.s, ay.a), `${ay.s}:${ay.a}`);
  }
  for (const [name, p] of Object.entries(plans)) {
    const n = {};
    for (const m of p.values()) n[m.type] = (n[m.type] || 0) + 1;
    mutate(p);
    console.log(name, JSON.stringify(n), JSON.stringify([...p.values()].slice(0, 3).map((m) => [m.s, m.a, m.i, m.type, m.donor.b])));
  }
  process.exit(0);
}

/* ---------- المحرك (خيط واحد، مع قياس وقت كل نموذج) ---------- */
const speed = { stream: { ms: 0, calls: 0 }, verifier: { ms: 0, calls: 0 } };
const ort = V6 ? createRequire(resolve(`${coreDir}/package.json`))("onnxruntime-node") : createRequire(resolve("package.json"))("onnxruntime-node");
const realCreate = ort.InferenceSession.create.bind(ort.InferenceSession);
ort.InferenceSession.create = async (model, o) => {
  const session = await realCreate(model, { ...o, intraOpNumThreads: 1, interOpNumThreads: 1 });
  // النموذج الأساسي هو يلي حجمه فوق 20 ميجا (المكتبة ممكن تمرّر مسار بدل البايتات)
  const kind = (typeof model === "string" ? (await stat(model)).size : model.byteLength) > 20e6 ? "stream" : "verifier";
  const run = session.run.bind(session);
  session.run = async (...args) => {
    const t = performance.now();
    const out = await run(...args);
    speed[kind].ms += performance.now() - t;
    speed[kind].calls++;
    return out;
  };
  return session;
};

let make;
if (V6) {
  const { createTilawa } = await import(pathToFileURL(resolve(`${coreDir}/dist/node.js`)).href);
  make = (ref) => createTilawa({ tier: "lite", telemetry: false, reference: ref, cacheDir: "/tmp/tilawa-v6" });
} else {
  const real = globalThis.fetch;
  globalThis.fetch = async (url, o) => {
    const rel = String(url).match(/^https:\/\/tilawa\.dev\/v3\/(.+)$/)?.[1];
    if (rel) { try { return new Response(await readFile(`www/v3/${rel}`)); } catch {} }
    return real(url, o);
  };
  const { createTilawa } = await import("@tilawa/core/node");
  const { MODEL_REGISTRY } = await import("../node_modules/@tilawa/core/dist/registry.js");
  const { createWordVerifier } = await import("../node_modules/@tilawa/core/dist/runtime/word-verifier.js");
  const { ortBackend } = await import("../node_modules/@tilawa/core/dist/runtime/ort.js");
  const { withDoubleCheck } = await import("../src/double-check.js");
  const spec = MODEL_REGISTRY.verifier;
  const backend = await ortBackend(ort, new Uint8Array(await readFile(`www/v3/${spec.base}${spec.file}`)), "onnxruntime-node", { executionProviders: ["cpu"] });
  const verifier = withDoubleCheck(createWordVerifier(spec, backend));
  make = (ref) => createTilawa({ tier: "lite", telemetry: false, reference: ref, wordVerifier: { spec, backend, release: async () => {}, verifyWord: verifier.verifyWord.bind(verifier) } });
}

/* ---------- الصوت ---------- */
await mkdir("/tmp/a", { recursive: true });
const decode = (file, filter) => {
  const raw = execFileSync("ffmpeg", ["-loglevel", "error", "-i", file, ...(filter ? ["-af", filter] : []), "-f", "f32le", "-ar", "16000", "-ac", "1", "-"], { maxBuffer: 1 << 28 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
};
function addNoise(pcm, seed) {
  let rms = 0;
  for (const x of pcm) rms += x * x;
  const level = Math.sqrt(rms / pcm.length) * 0.1 * Math.sqrt(3);
  let r = seed >>> 0 || 1;
  return pcm.map((x) => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return x + (r / 2147483648 - 1) * level; });
}
const cache = new Map();
async function audio(n, phone) {
  const key = `${n}${phone ? "p" : ""}`;
  if (!cache.has(key)) {
    const file = `/tmp/a/${n}.mp3`;
    let ok = false;
    for (const br of [128, 64]) {
      const r = await fetch(`https://cdn.islamic.network/quran/audio/${br}/${rec}/${n}.mp3`);
      if (!r.ok) continue;
      await writeFile(file, Buffer.from(await r.arrayBuffer()));
      ok = true;
      break;
    }
    if (!ok) throw new Error(`ما نزل صوت ${n}`);
    cache.set(key, phone ? addNoise(decode(file, "highpass=f=100,lowpass=f=6000,aecho=0.8:0.7:30:0.25"), n) : decode(file));
  }
  return cache.get(key);
}

// ترتيب تشغيل الآيات بكل سيناريو
function playlist(scenario, from, to) {
  const all = Array.from({ length: to - from + 1 }, (_, k) => from + k);
  if (scenario === "skip") return { play: all.filter((_, k) => !(k % 5 === 2 && k < all.length - 1)), dropped: all.filter((_, k) => k % 5 === 2 && k < all.length - 1).map((a) => [a]) };
  if (scenario === "jump") return all.length >= 15 ? { play: all.filter((_, k) => k < 6 || k > 10), dropped: [all.slice(6, 11)] } : null;
  if (scenario === "repeat") return { play: all.flatMap((a, k) => (k % 4 === 1 ? [a, a] : [a])), dropped: [] };
  return { play: all, dropped: [] };
}

async function pass(scenario, phone, measure) {
  const muts = plans[scenario];
  const tilawa = await make(muts ? mutate(muts) : reference);
  if (measure) for (const x of Object.values(speed)) x.ms = x.calls = 0;
  const flags = [], dropped = [];
  let words = 0, seconds = 0, wall = 0;
  for (const [s, from, to] of PASSAGES) {
    const pl = playlist(scenario, from, to);
    if (!pl) continue;
    const session = tilawa.startMemorization({ surah: s, fromAyah: from, toAyah: to },
      { confirm: { after: "delay", ms: 600 }, minConfidence: 0.7, pronunciation: V6 ? { classes: CLASSES } : { ...APP, classes: CLASSES } });
    const last = new Map();
    session.subscribe((e) => { if (e.type === "checker" && e.location) last.set(e.id, e); });
    for (const a of pl.play) {
      const pcm = await audio(num(s, a), phone);
      words += data.ayahs[num(s, a) - 1][2].split(" ").length;
      seconds += pcm.length / 16000;
      const t = performance.now();
      for (let i = 0; i < pcm.length; i += 1600) await session.pushAudio(pcm.subarray(i, i + 1600), 16000);
      wall += performance.now() - t;
    }
    const t = performance.now();
    await session.end();
    wall += performance.now() - t;
    session.dispose?.();
    for (const e of last.values()) flags.push(e);
    for (const d of pl.dropped) dropped.push(d.map((a) => `${s}:${a}`));
  }
  await tilawa.dispose();
  return { flags, dropped, words, seconds, wall };
}

function score(scenario, r) {
  const red = r.flags.filter(isRed);
  const orange = r.flags.filter((e) => isPron(e.errorClass) && e.state === "confirmed");
  const key = (e) => `${e.location.surah}:${e.location.ayah}`;
  const out = { words: r.words };
  const muts = plans[scenario];
  if (muts) {
    const tried = {}, caught = {}, caughtAny = {}, cls = {};
    const near = (e, m) => e.location.surah === m.s && e.location.ayah === m.a && Math.abs(e.location.word - 1 - m.i) <= (m.type === "add" ? 1 : 0);
    for (const m of muts.values()) {
      tried[m.type] = (tried[m.type] || 0) + 1;
      const hit = red.filter((e) => near(e, m));
      if (hit.length) { caught[m.type] = (caught[m.type] || 0) + 1; cls[`${m.type}>${hit[0].errorClass}`] = (cls[`${m.type}>${hit[0].errorClass}`] || 0) + 1; }
      if (hit.length || orange.some((e) => near(e, m))) caughtAny[m.type] = (caughtAny[m.type] || 0) + 1;
    }
    // ظلم: علامة حمرا بعيدة أكتر من كلمة عن كل تغيير
    const falseRed = red.filter((e) => { const m = muts.get(key(e)); return !m || Math.abs(e.location.word - 1 - m.i) > 1; });
    return { ...out, tried, caught, caughtAny, cls, falseRed: falseRed.length };
  }
  if (scenario === "skip" || scenario === "jump") {
    const gone = new Set(r.dropped.flat());
    return { ...out, events: r.dropped.length, detected: r.dropped.filter((d) => red.some((e) => d.includes(key(e)))).length, falseRed: red.filter((e) => !gone.has(key(e))).length };
  }
  return { ...out, falseRed: red.length, falseOrange: orange.length, list: red.slice(0, 20).map((e) => `${key(e)}:${e.location.word} ${e.errorClass}`) };
}

const result = { engine: ENGINE, rec };
const RUNS = process.env.SPEED ? [["clean", ["clean"]]] : [["clean", ["clean", "mutA", "mutB", "skip", "jump", "repeat"]], ["phone", ["clean", "mutA", "skip", "repeat"]]];
for (const [condition, scenarios] of RUNS) {
  result[condition] = {};
  for (const scenario of scenarios) {
    const measure = condition === "clean" && scenario === "clean";
    const r = await pass(scenario, condition === "phone", measure);
    result[condition][scenario] = score(scenario, r);
    console.log(condition, scenario, JSON.stringify(result[condition][scenario]));
    if (measure) {
      const s = r.seconds;
      result.speed = { audioSec: Math.round(s), totalMsPerSec: +(r.wall / s).toFixed(1), streamMsPerSec: +(speed.stream.ms / s).toFixed(1), verifierMsPerSec: +(speed.verifier.ms / s).toFixed(1),
        streamCalls: speed.stream.calls, streamMsPerCall: +(speed.stream.ms / speed.stream.calls).toFixed(1), verifierCalls: speed.verifier.calls, verifierMsPerCall: +(speed.verifier.ms / (speed.verifier.calls || 1)).toFixed(1) };
      console.log("speed", JSON.stringify(result.speed));
    }
  }
}
console.log("RESULT", JSON.stringify(result));
