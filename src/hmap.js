// خريطة الحفظ: آخر نتيجة تسميع لكل آية، محفوظة على الجهاز بس. g = صح، b = فيها خطأ، . = لسا
export function createMap({ store, ayahs, name, num }) {
  const read = () => { try { return JSON.parse(store.get("hmap")) || {}; } catch { return {}; } };
  const count = {}, first = {};
  ayahs.forEach((v, i) => { count[v.s] = (count[v.s] || 0) + 1; first[v.s] ??= i; });
  function add(clean, bad) {
    const m = read(), wrong = new Set(bad);
    for (const i of new Set([...clean, ...bad])) {
      const s = ayahs[i].s, k = i - first[s], x = (m[s] || ".".repeat(count[s])).split("");
      x[k] = wrong.has(i) ? "b" : "g";
      m[s] = x.join("");
    }
    store.set("hmap", JSON.stringify(m));
  }
  function open() {
    const m = read(), box = document.createElement("div");
    box.id = "hmap";
    box.innerHTML = `<div class="card" role="dialog" aria-modal="true"><b>خريطة الحفظ</b>
      <small><i class="ok"></i> متقن <i class="rev"></i> بدها مراجعة <i class="part"></i> ناقصة <i></i> لسا</small>
      <div class="hm-grid"></div><p class="hm-info" role="status">اضغط على سورة لتشوف تفاصيلها</p><button type="button">إغلاق</button></div>`;
    const info = box.querySelector(".hm-info");
    box.querySelector(".hm-grid").append(...Object.keys(count).map(Number).map((s) => {
      const x = m[s] || "", good = x.split("g").length - 1, bad = x.split("b").length - 1;
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = name(s);
      b.className = bad ? "rev" : good === count[s] ? "ok" : good ? "part" : "";
      b.onclick = () => { info.textContent = `${name(s)}: متقن ${num(good)} · بدها مراجعة ${num(bad)} · من ${num(count[s])} آية`; };
      return b;
    }));
    box.querySelector(".card > button").onclick = () => box.remove();
    addEventListener("hashchange", () => box.remove(), { once: true });
    document.body.append(box);
  }
  return { add, open };
}
