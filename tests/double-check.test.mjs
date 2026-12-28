import test from "node:test";
import assert from "node:assert/strict";
import { withDoubleCheck } from "../src/double-check.js";

const j = (errorClass, state = "confirmed") => ({ siteKey: "w1", judgment: { errorClass, state } });
function run(answers, { site = { cropStartFrame40: 10, cropEndFrame40: 30 }, tick = 0 } = {}) {
  const calls = [];
  let t = 0;
  const tilawa = { model: { wordVerifier: { verifyWord: async (s) => { calls.push(s); t += tick; return answers[calls.length - 1] ?? []; } } } };
  withDoubleCheck(tilawa, 1500, () => t);
  return tilawa.model.wordVerifier.verifyWord(site).then((found) => ({ found, calls }));
}

test("الخطأ بيطلع بس إذا تأكد بكل المراجعات", async () => {
  const yes = await run([[j("short_vowel")], [j("short_vowel")], [j("short_vowel")]]);
  assert.equal(yes.found.length, 1);
  assert.equal(yes.calls.length, 3);
  assert.deepEqual([yes.calls[2].cropStartFrame40, yes.calls[2].cropEndFrame40], [8, 32]);
  assert.equal((await run([[j("short_vowel")], []])).found.length, 0);
  assert.equal((await run([[j("short_vowel")], [j("short_vowel")], [j("ghunna")]])).found.length, 0);
});

test("بدون خطأ ما في مراجعة، والبطيء بيكتفي بمراجعة وحدة، والطويل بيضيّق", async () => {
  assert.equal((await run([[]])).calls.length, 1);
  assert.equal((await run([[j("ghunna", "uncertain")]])).calls.length, 1);
  assert.equal((await run([[j("ghunna")], [j("ghunna")]], { tick: 900 })).calls.length, 2);
  const long = await run([[j("ghunna")], []], { site: { cropStartFrame40: 0, cropEndFrame40: 92 } });
  assert.equal(long.calls[1].cropEndFrame40, 91);
});
