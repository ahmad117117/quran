// فحص قبل النشر: الإعادة ما بتعلّم خطأ، والكلمة المنطوطة بتنكشف (محرك حقيقي + فونيمات مصنّعة، بدون صوت)
import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { createEngine, loadReferenceIndex } from "@tilawa/core";
import { isBehind, isCoherent, gate, skippedWords, clipStart, jumpedAhead, frontier } from "../src/follow.js";

const asset = JSON.parse(readFileSync(new URL("../node_modules/@tilawa/core/assets/ref-v6-45.json", import.meta.url)));
const reference = loadReferenceIndex(asset);
const tokens = asset.inventory.compact_tokens;   // المعرّف = الترتيب + 1 ، و 0 فراغ
const engine = createEngine({ reference, model: { frameMs: 40, blankId: 0, tokens: [...tokens], backend: { name: "test" },
  manifest: { schema: 3, inventory: reference.inventoryId, frameMs: 40, vocabSize: tokens.length + 1, tokens, stateShapes: [] } } });
const ids = Object.fromEntries([...tokens].map((c, i) => [c, i + 1]));
const ayah = (a) => reference.words.filter((w) => w.surah === 67 && w.ayah === a)
  .map((w, i, all) => ({ p: reference.phonemes.slice(w.start, w.end), end: i === all.length - 1 }));

function recite(words) {
  const s = engine.startMemorization({ surah: 67, fromAyah: 1, toAyah: 8 }, { confirm: { after: "delay", ms: 600 }, minConfidence: 0.7 });
  const bad = new Map();
  let f = 0;
  const see = (events) => events.forEach((e) => {
    if (e.type !== "checker") return;
    const k = `${e.location.ayah}:${e.location.word}`;
    if (e.state === "confirmed" || (e.state === "suspected" && e.due)) bad.set(e.id, k);
    else bad.delete(e.id);
  });
  const push = (p, n) => {
    const out = [], probs = [];
    for (let i = 0; i < n; i++) { out.push(p && i < 2 ? ids[p] : 0); probs.push(1); }
    see(s.pushEvidence({ inventory: reference.inventoryId, frameMs: 40, decodedTo: f + n,
      phonemes: p ? [{ p, start: f, end: f + 1, conf: 0.99 }] : [], posteriors: { k: 1, startFrame: f, nFrames: n, ids: out, probs } }));
    f += n;
  };
  for (const w of words) { for (const p of w.p) push(p, 3); if (w.end) push(null, 15); }
  see(s.endEvidence());
  return [...bad.values()];
}

test("تلاوة صحيحة", () => assert.deepEqual(recite([...ayah(1), ...ayah(2), ...ayah(3)]), []));
test("إعادة الآية اللي قبل", () => assert.deepEqual(recite([...ayah(1), ...ayah(2), ...ayah(1), ...ayah(2), ...ayah(3)]), []));
test("كلمة منطوطة بتنكشف", () => assert.ok(recite([...ayah(1), ...ayah(2).filter((_, i) => i !== 1), ...ayah(3), ...ayah(4)]).includes("2:2")));
test("قرارات الرجوع", () => {
  const at = (ayahNo, word) => ({ surah: 67, ayah: ayahNo, word });
  assert.ok(isBehind(at(5, 3), at(2, 1)));
  assert.ok(!isBehind(at(5, 3), at(5, 4)));
  assert.ok(isCoherent(at(2, 3), at(3, 1)));
  assert.equal(gate(6001, 4005, 2001), "drop");
  assert.equal(gate(6001, 4005, 4005), "hold");
});

test("السبر: النطّ بيرجّع الكلمات المنطوطة، والتقدّم العادي لا", () => {
  assert.deepEqual(skippedWords(3, 4), []);
  assert.deepEqual(skippedWords(3, 8), []);
  assert.deepEqual(skippedWords(3, 10), [4, 5, 6, 7, 8, 9]);
  assert.deepEqual(skippedWords(-1, 2), []);
  assert.deepEqual(skippedWords(10, 2), []);
});

test("التسميع: النطّ من آية لآية ما بينلحق، والتقدّم العادي وتأخّر المحرك بينلحقوا", () => {
  const at = (ayah, word) => ({ surah: 67, ayah, word });
  assert.ok(jumpedAhead(at(3, 2), at(5, 1), 2));    // تخطّى آية كاملة
  assert.ok(jumpedAhead(at(3, 2), at(4, 4), 9));    // من نص الآية لنص اللي بعدها
  assert.ok(!jumpedAhead(at(3, 7), at(4, 2), 3));   // تأخّر كم كلمة
  assert.ok(!jumpedAhead(at(3, 1), at(3, 9), 7));   // جوّا نفس الآية
  assert.ok(!jumpedAhead(at(5, 1), at(3, 1), -9));  // رجوع لورا
  assert.ok(!jumpedAhead(null, at(3, 1), 0));
});

test("راجع كلامي: يبلّش قبل الغلط بكم كلمة", () => {
  const s = 16000;
  assert.equal(clipStart([9 * s, 8 * s, 7 * s, 6 * s], 10 * s), 7 * s - 8000);
  assert.equal(clipStart([], 10 * s), 6 * s);            // ما في توقيت
  assert.equal(clipStart([9 * s, 8 * s, 2 * s], 60 * s), 56 * s);   // توقيت قديم (رجعة)
  assert.equal(clipStart([], s), 0);
});

test("الرجوع لمكان انقرأ وبعدين التكملة من محلو مو نطّ", () => {
  const at = (ayah, word) => ({ surah: 67, ayah, word });
  const front = frontier(at(1, 2), at(3, 18));   // المؤشر رجع لأول السورة، والقارئ كان واصل لآخر الآية ٣
  assert.deepEqual(front, at(3, 18));
  assert.ok(!jumpedAhead(front, at(3, 17), -2));
  assert.ok(!jumpedAhead(front, at(4, 1), 0));
  assert.ok(jumpedAhead(front, at(6, 1), 21));   // مكان ما وصلو: لسا نطّ
  assert.deepEqual(frontier(at(3, 4), at(3, 2)), at(3, 4));
  assert.deepEqual(frontier(at(3, 4), null), at(3, 4));
  assert.equal(frontier(null, at(3, 4)), null);
});
