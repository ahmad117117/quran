// مقارنة المحرك الحالي 2.5.1 (بإعدادات التطبيق) مع 3.1.0 على قرّاء متقنين، بصوت نظيف وبصوت «جوال».
// جولة «صح»: المكتوب متل ما هو، فأي علامة = ظلم. جولة «غلط»: منغيّر المكتوب (حركة/حرف/شدة) لكلمة من كل ٣،
// فصوت القارئ بيصير غلط بالنسبة إلها، وأي علامة عليها = مسكها.
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const ENGINE = process.env.ENGINE || "2.5.1";
const V6 = !ENGINE.startsWith("2.");
const rec = process.env.RECITER || "ar.alafasy";
const PASSAGES = [[67, 1, 30], [78, 1, 30], [36, 1, 20], [87, 1, 19], [1, 1, 7], [18, 1, 10], [55, 1, 30]];
const CLASSES = ["short_vowel", "madd_natural", "missing_shadda", "consonant_h_ha", "consonant_ain_hamza", "consonant_sad_sin", "consonant_dad_dal",
  "consonant_ta_ta", "consonant_qaf_kaf", "consonant_dhal_zay", "consonant_tha_sin", "consonant_zha_dhal", "consonant_kha_ha", "consonant_shin_sin",
  ...(V6 ? ["consonant_other"] : [])];
const APP = { slipNeed: 5, minConf: 0.85, agreeShare: 0.6, gemRatioBelow: 0.78, articulatoryBelow: 0.08, maddShortByClass: { 3: 1.6, 4: 2.5, 5: null, 7: 1.6 } };

const data = JSON.parse(await readFile("www/data.json", "utf8"));
const num = (s, a) => data.ayahs.findIndex((x) => x[0] === s && x[1] === a) + 1;
const inPassage = (s, a) => PASSAGES.some(([ps, f, t]) => ps === s && a >= f && a <= t);

/* ---------- تغليط المكتوب ---------- */
const SWAP = { "س": "ص", "ص": "س", "ت": "ط", "ط": "ت", "ذ": "ز", "ز": "ذ", "ه": "ح", "ح": "ه", "ق": "ك", "ك": "ق", "د": "ض", "ض": "د", "ث": "س", "ع": "ء" };
const VOWEL = { a: "i", i: "u", u: "a" };
const isVowel = (c) => "aiuAIUāīū".includes(c);
const isConsonant = (c) => /[\u0621-\u064A]/.test(c);
function mutateWord(w, gem, n) {
  const at = [...w].map((_, i) => i).filter((i) => i > 0 && i < w.length - 1);
  const pick = {
    vowel: at.filter((i) => VOWEL[w[i]]),
    letter: at.filter((i) => SWAP[w[i]]),
    shadda: at.filter((i) => isConsonant(w[i]) && /[aiu]/.test(w[i - 1]) && isVowel(w[i + 1]) && gem[i] !== "1"),
  };
  const order = ["vowel", "letter", "shadda"];
  for (let k = 0; k < 3; k++) {
    const type = order[(n + k) % 3], list = pick[type];
    if (!list.length) continue;
    const i = list[n % list.length];
    if (type === "shadda") return { type, w, gem: gem.slice(0, i) + "1" + gem.slice(i + 1) };
    const w2 = w.slice(0, i) + (type === "vowel" ? VOWEL[w[i]] : SWAP[w[i]]) + w.slice(i + 1);
    const before = w.slice(i - 1, i + 2), after = w2.slice(i - 1, i + 2);
    return { type, w: w2, gem, fix: (form) => form.replace(before, after) };
  }
  return null;
}
const splice = (s, at, part) => s.slice(0, at) + part + s.slice(at + part.length);

// ref-v3 (محرك 2.5.1): نص الآية وحدة، والكلمات بينها «|»
function mutateV3(ref, muts) {
  const out = structuredClone(ref);
  let count = 0;
  for (const ay of out.ayahs) {
    if (!inPassage(ay.s, ay.a)) continue;
    ay.w.forEach((_, i) => {
      if (count++ % 3 !== 1) return;
      const start = ay.o[i], end = i + 1 < ay.o.length ? ay.o[i + 1] - 1 : ay.p.length;
      const m = mutateWord(ay.p.slice(start, end), ay.aux.gem.slice(start, end), Math.floor(count / 3));
      if (!m) return;
      muts.set(`${ay.s}:${ay.a}:${i + 1}`, m.type);
      ay.p = splice(ay.p, start, m.w);
      ay.aux.gem = splice(ay.aux.gem, start, m.gem);
      if (m.fix) {
        ay.waqf[i] = ay.waqf[i].map(m.fix);
        ay.iso[i] = ay.iso[i].map(m.fix);
        if (i === ay.w.length - 1 && ay.we) ay.we = m.fix(ay.we);
      }
    });
  }
  return out;
}
// ref-v6 (محرك 3.x): قاموس كلمات مشترك، فمننسخ مدخل الكلمة قبل ما نغيّره
function mutateV6(ref, muts) {
  const out = structuredClone(ref);
  let count = 0;
  for (const row of out.packedAyahs) {
    const [s, a, words] = row;
    if (!inPassage(s, a)) continue;
    words.forEach((di, i) => {
      if (count++ % 3 !== 1) return;
      const e = structuredClone(out.dict[di]);
      const m = mutateWord(e[1], e[2] || "0".repeat(e[1].length), Math.floor(count / 3));
      if (!m) return;
      muts.set(`${s}:${a}:${i + 1}`, m.type);
      e[1] = m.w;
      e[2] = m.gem;
      if (m.fix) {
        if (Array.isArray(e[7])) e[7] = e[7].map(m.fix);
        if (Array.isArray(e[8])) e[8] = e[8].map(m.fix);
        if (i === words.length - 1 && row[3]) row[3] = m.fix(row[3]);
      }
      words[i] = out.dict.push(e) - 1;
    });
  }
  return out;
}

const coreDir = V6 ? `${process.env.V6_DIR}/node_modules/@tilawa/core` : "node_modules/@tilawa/core";
const reference = JSON.parse(await readFile(`${coreDir}/assets/${V6 ? "ref-v6-45" : "ref-v3"}.json`, "utf8"));
const muts = new Map();
const wrong = (V6 ? mutateV6 : mutateV3)(reference, muts);
const total = data.ayahs.filter(([s, a]) => inPassage(s, a)).length;
const tried = {};
for (const t of muts.values()) tried[t] = (tried[t] || 0) + 1;
console.log("آيات", total, "كلمات مغلّطة", JSON.stringify(tried));
if (process.env.DRY) process.exit(0);

/* ---------- المحرك ---------- */
const scores = new Map();   // `سورة:آية:كلمة|صنف` ← قوة الدليل (للتجربة على عتبات أصرم)
let make;
if (V6) {
  const { createTilawa } = await import(pathToFileURL(`${coreDir}/dist/node.js`).href);
  make = (ref) => createTilawa({ tier: "lite", telemetry: false, reference: ref, cacheDir: "/tmp/tilawa-v6" });
} else {
  // ملفات v3 انشالت من الموقع: منعطي المحرك النسخة يلي نزّلها scripts/build.mjs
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
  const ort = await import("onnxruntime-node");
  const { withDoubleCheck } = await import("../src/double-check.js");
  const spec = MODEL_REGISTRY.verifier;
  const backend = await ortBackend(ort, new Uint8Array(await readFile(`www/v3/${spec.base}${spec.file}`)), "onnxruntime-node", { executionProviders: ["cpu"] });
  const verifier = createWordVerifier(spec, backend);
  const plain = verifier.verifyWord.bind(verifier);
  let seen;
  const fake = { model: { wordVerifier: { verifyWord: async (...args) => {
    const found = await plain(...args);
    for (const j of found) {
      const k = `${j.siteKey}|${j.judgment.errorClass}`;
      // الشدة: أكبر احتمال «في شدة» بين المراجعات. الحركة: أضعف دليل بينها
      const v = j.judgment.errorClass === "missing_shadda" ? 1 - j.judgment.score : j.judgment.score;
      const old = seen.get(k);
      seen.set(k, old === undefined ? v : (j.judgment.errorClass === "missing_shadda" ? Math.max : Math.min)(old, v));
    }
    return found;
  } } } };
  withDoubleCheck(fake);
  const verifyWord = async (site, slice, frames, index, cfg) => {
    seen = new Map();
    const found = await fake.model.wordVerifier.verifyWord(site, slice, frames, index, cfg);
    const w = index.words[site.wi];
    for (const j of found) {
      const v = seen.get(`${j.siteKey}|${j.judgment.errorClass}`);
      scores.set(`${w.surah}:${w.ayah}:${w.word}|${j.judgment.errorClass}`, v);
    }
    return found;
  };
  make = (ref) => createTilawa({ tier: "lite", telemetry: false, reference: ref, wordVerifier: { spec, backend, release: async () => {}, verifyWord } });
}

/* ---------- الصوت ---------- */
await mkdir("/tmp/a", { recursive: true });
const decode = (file, filter) => {
  const raw = execFileSync("ffmpeg", ["-loglevel", "error", "-i", file, ...(filter ? ["-af", filter] : []), "-f", "f32le", "-ar", "16000", "-ac", "1", "-"], { maxBuffer: 1 << 28 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
};
// «جوال»: مجال أضيق وصدى غرفة خفيف وضجة 20dB تحت الصوت (ثابتة، نفسها للمحرّكين)
function addNoise(pcm, seed) {
  let rms = 0;
  for (const x of pcm) rms += x * x;
  const level = Math.sqrt(rms / pcm.length) * 0.1 * Math.sqrt(3);
  let r = seed >>> 0 || 1;
  return pcm.map((x) => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return x + (r / 2147483648 - 1) * level; });
}
const cache = new Map();
async function audio(n, phone) {
  const file = `/tmp/a/${n}.mp3`;
  if (!cache.has(n)) {
    let ok = false;
    for (const br of [128, 64]) {
      const r = await fetch(`https://cdn.islamic.network/quran/audio/${br}/${rec}/${n}.mp3`);
      if (!r.ok) continue;
      await writeFile(file, Buffer.from(await r.arrayBuffer()));
      ok = true;
      break;
    }
    if (!ok) throw new Error(`ما نزل صوت ${n}`);
    cache.set(n, true);
  }
  return phone ? addNoise(decode(file, "highpass=f=100,lowpass=f=6000,aecho=0.8:0.7:30:0.25"), n) : decode(file);
}

async function pass(ref, phone) {
  const tilawa = await make(ref);
  const last = new Map(), confirmed = new Set();
  let words = 0;
  for (const [s, from, to] of PASSAGES) {
    const session = tilawa.startMemorization({ surah: s, fromAyah: from, toAyah: to },
      { confirm: { after: "delay", ms: 600 }, minConfidence: 0.7, pronunciation: V6 ? { classes: CLASSES } : { ...APP, classes: CLASSES } });
    session.subscribe((e) => {
      if (e.type !== "checker" || !e.location) return;
      const k = `${e.location.surah}:${e.location.ayah}:${e.location.word}`;
      if (CLASSES.includes(e.errorClass)) { if (e.state === "confirmed") confirmed.add(`${k}|${e.errorClass}`); }
      else last.set(e.id, { k, e });
    });
    for (let a = from; a <= to; a++) {
      const pcm = await audio(num(s, a), phone);
      words += data.ayahs[num(s, a) - 1][2].split(" ").length;
      for (let i = 0; i < pcm.length; i += 1600) await session.pushAudio(pcm.subarray(i, i + 1600), 16000);
    }
    await session.end();
    session.dispose?.();
  }
  await tilawa.dispose();
  // أخطاء الحفظ (أحمر بالتطبيق) متل ما التطبيق بيحسبها
  const mem = new Set([...last.values()].filter(({ e }) => e.state === "confirmed" || (e.state === "suspected" && e.due && (e.confidence ?? 1) >= 0.7)).map(({ k }) => k));
  return { words, pron: [...confirmed].map((x) => x.split("|")), mem };
}

const family = { vowel: (c) => c === "short_vowel" || c === "vowel_length", letter: (c) => c.startsWith("consonant_"), shadda: (c) => c === "missing_shadda" };
const inc = (o, k) => (o[k] = (o[k] || 0) + 1);
const result = { engine: ENGINE, rec, tried };
for (const condition of ["clean", "phone"]) {
  const phone = condition === "phone";
  // جولة «صح»
  scores.clear();
  const good = await pass(reference, phone);
  const fp = {}, fpWords = [];
  for (const [k, cls] of good.pron) { inc(fp, cls); if (cls === "missing_shadda") fpWords.push(k); }
  const fpScores = good.pron.map(([k, cls]) => [cls, scores.get(`${k}|${cls}`)]).filter((x) => x[1] !== undefined);
  // جولة «غلط»
  scores.clear();
  const bad = await pass(wrong, phone);
  const caught = {}, caughtAny = {}, tpScores = [];
  for (const [key, type] of muts) {
    const hits = bad.pron.filter(([k, cls]) => k === key && family[type](cls));
    if (hits.length) inc(caught, type);
    if (hits.length || bad.mem.has(key) || bad.pron.some(([k]) => k === key)) inc(caughtAny, type);
    for (const [k, cls] of hits) { const v = scores.get(`${k}|${cls}`); if (v !== undefined) tpScores.push([cls, v]); }
  }
  result[condition] = { words: good.words, fp, memFP: good.mem.size, caught, caughtAny, fpWords, fpScores, tpScores };
  console.log(condition, JSON.stringify({ words: good.words, fp, memFP: good.mem.size, caught, caughtAny }));
}
console.log("RESULT", JSON.stringify(result));
