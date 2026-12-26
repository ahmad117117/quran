// فرع تجربة المحرك 3.0.0: فحوص المحرك القديم (كلمة منطوطة وإعادة آية) انشالت مؤقتاً لأنها مبنية على ref-v3.
// لازم تنكتب من جديد قبل اعتماد المحرك.
import test from "node:test";
import assert from "node:assert";
import { isBehind, isCoherent, gate } from "../src/follow.js";

test("قرارات الرجوع", () => {
  const at = (ayahNo, word) => ({ surah: 67, ayah: ayahNo, word });
  assert.ok(isBehind(at(5, 3), at(2, 1)));
  assert.ok(!isBehind(at(5, 3), at(5, 4)));
  assert.ok(isCoherent(at(2, 3), at(3, 1)));
  assert.equal(gate(6001, 4005, 2001), "drop");
  assert.equal(gate(6001, 4005, 4005), "hold");
});
