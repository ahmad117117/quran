// قياس كاشف التشكيل بلا متصفح: قرّاء متقنين.
// FP = علامة على كلمة صحيحة (ظلم). TP = علامة على كلمة غيّرنا "المكتوب" تبعها (حركة/حرف/شدة) فصار صوت القارئ غلط بالنسبة إلها.
import { createTilawa } from "@tilawa/core/node";
import * as ort from "onnxruntime-node";
import { createWordVerifier } from "../node_modules/@tilawa/core/dist/runtime/word-verifier.js";
import { ortBackend } from "../node_modules/@tilawa/core/dist/runtime/ort.js";
import { MODEL_REGISTRY } from "../node_modules/@tilawa/core/dist/registry.js";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { withDoubleCheck } from "../src/double-check.js";

const data = JSON.parse(await readFile("www/data.json", "utf8"));
const num = (s, a) => data.ayahs.findIndex((x) => x[0] === s && x[1] === a) + 1;
const rec = process.env.RECITER || "ar.alafasy";
const PASSAGES = [[67, 1, 30], [78, 1, 30], [36, 1, 20], [87, 1, 19], [1, 1, 7], [18, 1, 10], [55, 1, 30]];
const CLASSES = ["short_vowel", "missing_shadda", "madd_natural", "consonant_h_ha", "consonant_ain_hamza", "consonant_sad_sin", "consonant_dad_dal", "consonant_ta_ta", "consonant_qaf_kaf", "consonant_dhal_zay", "consonant_tha_sin", "consonant_zha_dhal", "consonant_kha_ha", "consonant_shin_sin", "qalqalah"];
const base = { minConf: 0.85, articulatoryBelow: 0.08 };
const CONFIGS = {
  now: { ...base, slipNeed: 6, gemProbBelow: 0.18 },          // المنشور حالياً
  gemDefault: { ...base, slipNeed: 6 },                       // بلا عتبة شدة من عنا
  gem03: { ...base, slipNeed: 6, gemProbBelow: 0.03 },
  s5: { ...base, slipNeed: 5 },
  s4: { ...base, slipNeed: 4 },
  c75: { ...base, slipNeed: 6, minConf: 0.75 },
  s5c75: { ...base, slipNeed: 5, minConf: 0.75 },
  s4c75: { ...base, slipNeed: 4, minConf: 0.75 },
  s4c65: { ...base, slipNeed: 4, minConf: 0.65 },
  engine: {},                                                 // افتراضيات المحرك
};

await mkdir("/tmp/a", { recursive: true });
async function audio(n) {
  for (const br of [128, 64]) {
    const r = await fetch(`https://cdn.islamic.network/quran/audio/${br}/${rec}/${n}.mp3`);
    if (!r.ok) continue;
    await writeFile(`/tmp/a/${n}.mp3`, Buffer.from(await r.arrayBuffer()));
    const raw = execFileSync("ffmpeg", ["-loglevel", "error", "-i", `/tmp/a/${n}.mp3`, "-f", "f32le", "-ar", "16000", "-ac", "1", "-"], { maxBuffer: 1 << 28 });
    return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  }
  throw new Error(`ما نزل صوت ${n}`);
}

const spec = MODEL_REGISTRY.verifier;
const got = await fetch("https://tilawa.dev/v3/" + spec.base + spec.file);
if (!got.ok) throw new Error(`كاشف التشكيل ما نزل: ${got.status}`);
const verifier = createWordVerifier(spec, await ortBackend(ort, new Uint8Array(await got.arrayBuffer()), "onnxruntime-node", { executionProviders: ["cpu"] }));
const run = verifier.backend.run.bind(verifier.backend);
const cache = new Map();   // نفس المقطع مع أكتر من إعداد: منشغّل الشبكة مرة وحدة
verifier.backend.run = async (feeds) => {
  const d = feeds.fbank.data;
  let h = 0;
  for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) % 1e12;
  const key = `${d.length}:${h}`;
  if (!cache.has(key)) cache.set(key, await run(feeds));
  return cache.get(key);
};
const plain = verifier.verifyWord.bind(verifier);
const fake = { model: { wordVerifier: { verifyWord: plain } } };
withDoubleCheck(fake);
const checked = fake.model.wordVerifier.verifyWord;
let hook = plain;
const tilawa = await createTilawa({ tier: process.env.TIER || "lite", telemetry: false, wordVerifier: { spec, backend: verifier.backend, release: async () => {}, verifyWord: (...args) => hook(...args) } });

const SWAP = { "س": "ص", "ص": "س", "ت": "ط", "ط": "ت", "ذ": "ز", "ز": "ذ", "ه": "ح", "ح": "ه", "ق": "ك", "ك": "ق", "د": "ض", "ض": "د", "ث": "س", "ع": "ء" };
const VOWEL = { a: "i", i: "u", u: "a" };
const isVowel = (c) => "aiuAIU".includes(c);
function mutate(index, wi) {
  const { start, end } = index.words[wi];
  const w = index.phonemes.slice(start, end);
  const at = [...w.keys?.() ?? Array(w.length).keys()].filter((i) => i > 0 && i < w.length - 1);
  const pick = {
    vowel: at.filter((i) => VOWEL[w[i]]),
    letter: at.filter((i) => SWAP[w[i]]),
    shadda: at.filter((i) => !isVowel(w[i]) && /[aiu]/.test(w[i - 1]) && isVowel(w[i + 1]) && index.aux.gem[start + i] !== "1"),
  };
  const order = ["vowel", "letter", "shadda"];
  for (let k = 0; k < 3; k++) {
    const type = order[(wi + k) % 3];
    const list = pick[type];
    if (!list.length) continue;
    const i = list[wi % list.length], ref = start + i;
    if (type === "shadda") {
      const gem = typeof index.aux.gem === "string" ? index.aux.gem.slice(0, ref) + "1" + index.aux.gem.slice(ref + 1) : Object.assign([...index.aux.gem], { [ref]: "1" });
      return { type, index: { ...index, aux: { ...index.aux, gem } } };
    }
    const to = type === "vowel" ? VOWEL[w[i]] : SWAP[w[i]];
    const phonemes = index.phonemes.slice(0, ref) + to + index.phonemes.slice(ref + 1);
    return { type, index: { ...index, phonemes } };
  }
  return null;
}
const family = { vowel: (c) => c === "short_vowel", letter: (c) => c.startsWith("consonant_"), shadda: (c) => c === "missing_shadda" };

const score = Object.fromEntries(Object.keys(CONFIGS).flatMap((k) => [k, k + "+dc"]).map((k) => [k, { fp: {}, tp: { vowel: 0, letter: 0, shadda: 0 } }]));
const tried = { vowel: 0, letter: 0, shadda: 0 };
let words = 0;
hook = async (site, slice, frames, index, cfg) => {
  cache.clear();
  words++;
  const m = mutate(index, site.wi);
  if (m) tried[m.type]++;
  const sure = (list) => list.filter((j) => j.judgment.state === "confirmed" && CLASSES.includes(j.judgment.errorClass));
  for (const [key, c] of Object.entries(CONFIGS)) {
    for (const [name, verify] of [[key, plain], [key + "+dc", checked]]) {
      for (const j of sure(await verify(site, slice, frames, index, c))) score[name].fp[j.judgment.errorClass] = (score[name].fp[j.judgment.errorClass] || 0) + 1;
      if (m && sure(await verify({ ...site, isExactForm: () => false }, slice, frames, m.index, c)).some((j) => family[m.type](j.judgment.errorClass))) score[name].tp[m.type]++;
    }
  }
  return [];
};

for (const [s, from, to] of PASSAGES) {
  const session = tilawa.startMemorization({ surah: s, fromAyah: from, toAyah: to }, { confirm: { after: "delay", ms: 600 }, minConfidence: 0.7, pronunciation: { classes: CLASSES } });
  for (let a = from; a <= to; a++) {
    const pcm = await audio(num(s, a));
    for (let i = 0; i < pcm.length; i += 1600) await session.pushAudio(pcm.subarray(i, i + 1600), 16000);
  }
  await session.end();
  session.dispose?.();
  console.log("سورة", s, "كلمات مفحوصة لهلق", words);
}
console.log("RESULT", JSON.stringify({ rec, words, tried, score }));
