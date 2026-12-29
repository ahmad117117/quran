import test from "node:test";
import assert from "node:assert/strict";
import { createSurahStats } from "../src/surah-stats.js";

test("معلومات السورة: مرات التسميع والأخطاء وحالة الآيات", () => {
  const mem = new Map(), store = { get: (k) => mem.get(k) ?? null, set: (k, v) => mem.set(k, v) };
  const stats = createSurahStats({ store, ayahs: [{ s: 1 }, { s: 1 }, { s: 2 }, { s: 2 }, { s: 2 }], now: () => 7 });
  assert.equal(stats.get(2).n, 0);
  assert.equal(stats.get(2).left, 3);
  stats.record(2, { ayat: [2, 3], wrong: [3], bad: 2, tash: 1 });
  stats.record(2, { ayat: [4], bad: 1, again: true });   // صفحة تانية بنفس التسميع
  assert.deepEqual(stats.get(2), { n: 1, bad: 3, tash: 1, lastBad: 4, last: 7, good: 2, review: 1, left: 0, total: 3 });
  stats.record(2, { ayat: [3] });
  assert.deepEqual([stats.get(2).n, stats.get(2).lastBad, stats.get(2).review], [2, 0, 0]);
});
