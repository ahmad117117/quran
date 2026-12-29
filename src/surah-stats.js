// معلومات كل سورة (بتطلع بالكبسة الطويلة عليها): كم مرة سمّعتها وأخطاءك فيها. محفوظة على الجهاز بس.
//  - sstat: لكل سورة {n: مرات التسميع، bad: أخطاء الحفظ، tash: أخطاء التشكيل، last: آخر مرة، lastBad}
//  - hmap: آخر نتيجة لكل آية (g = صح، b = فيها خطأ، . = لسا)
export function createSurahStats({ store, ayahs, now = () => Date.now() }) {
  const load = (key) => { try { return JSON.parse(store.get(key)) || {}; } catch { return {}; } };
  const count = {}, first = {};
  ayahs.forEach((v, i) => { count[v.s] = (count[v.s] || 0) + 1; first[v.s] ??= i; });

  // ayat = الآيات اللي قرأها، wrong = اللي فيها خطأ، again = تكملة لنفس التسميع (صفحة تانية)
  function record(s, { ayat = [], wrong = [], bad = 0, tash = 0, again = false }) {
    const map = load("hmap"), x = (map[s] || ".".repeat(count[s])).split(""), bads = new Set(wrong);
    for (const i of new Set([...ayat, ...wrong])) x[i - first[s]] = bads.has(i) ? "b" : "g";
    map[s] = x.join("");
    store.set("hmap", JSON.stringify(map));
    const all = load("sstat"), v = all[s] || { n: 0, bad: 0, tash: 0, lastBad: 0 };
    all[s] = { n: v.n + (again ? 0 : 1), bad: v.bad + bad, tash: v.tash + tash, lastBad: (again ? v.lastBad : 0) + bad + tash, last: now() };
    store.set("sstat", JSON.stringify(all));
  }
  function get(s) {
    const x = load("hmap")[s] || "", good = x.split("g").length - 1, review = x.split("b").length - 1;
    return { n: 0, bad: 0, tash: 0, lastBad: 0, last: 0, ...load("sstat")[s], good, review, left: count[s] - good - review, total: count[s] };
  }
  return { record, get };
}
