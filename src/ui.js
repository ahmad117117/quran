// رسائل التأكيد والقوائم المنسدلة الملوّنة بدل تبع المتصفح الافتراضية.
const en = () => document.documentElement.lang === "en";
const el = (tag, cls = "", text = "") => Object.assign(document.createElement(tag), { className: cls, textContent: text });

// بديل confirm/alert: بترجّع Promise<boolean>. بدون زر إلغاء (no: null) بتصير رسالة تنبيه
export function ask(message, { yes, no, danger = false, icon } = {}) {
  return new Promise((done) => {
    const box = el("div", `pop ask${danger ? " danger" : ""}`), card = el("div", "card pop-card"), btns = el("div", "pop-btns");
    card.setAttribute("role", "alertdialog");
    card.setAttribute("aria-modal", "true");
    const ok = el("button", "primary", yes ?? (no === null ? (en() ? "OK" : "تمام") : en() ? "Yes" : "إي، متابعة"));
    ok.type = "button";
    btns.append(ok);
    const end = (value) => { document.removeEventListener("keydown", key); removeEventListener("hashchange", leave); box.remove(); done(value); };
    const key = (e) => { if (e.key === "Escape") end(false); };
    const leave = () => end(false);
    ok.onclick = () => end(true);
    if (no !== null) {
      const cancel = el("button", "", no ?? (en() ? "Cancel" : "إلغاء"));
      cancel.type = "button";
      cancel.onclick = () => end(false);
      btns.append(cancel);
    }
    card.append(el("i", "pop-icon", icon ?? (danger ? "⚠️" : no === null ? "💬" : "❓")), el("p", "", message), btns);
    box.append(card);
    box.onclick = (e) => { if (e.target === box) end(false); };
    document.addEventListener("keydown", key);
    addEventListener("hashchange", leave);
    document.body.append(box);
    ok.focus();
  });
}
export const tell = (message, options) => ask(message, { ...options, no: null });

// أي <select> بالتطبيق بينعرض كزر ملوّن بيفتح نافذة الاختيار تبعنا. الـ select بيضل هو مصدر القيمة.
const CHEVRON = '<svg class="pb-chev" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
function enhance(select, openPicker) {
  // .reciter و .rsel إلهن نوافذ خاصة
  if (select.dataset.enhanced || select.matches(".reciter, .rsel")) return;
  select.dataset.enhanced = "1";
  const button = el("button", `pickbtn sel-btn ${select.className}`);
  button.type = "button";
  button.innerHTML = `<span class="pb-name"></span>${CHEVRON}`;
  const title = () => select.getAttribute("aria-label")
    || [...(select.closest("label")?.childNodes || [])].filter((n) => n !== select && n !== button).map((n) => n.textContent).join(" ").trim();
  const paint = () => {
    button.querySelector(".pb-name").textContent = select.selectedOptions[0]?.textContent || "";
    button.disabled = select.disabled;
    button.setAttribute("aria-label", `${title()}: ${button.textContent}`);
  };
  // القيمة المحطوطة من الكود ما بتطلّع حدث، فمنلتقطها من هون
  const value = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(select, "value", { configurable: true, get() { return value.get.call(this); }, set(v) { value.set.call(this, v); paint(); } });
  button.onclick = () => {
    const items = Array.from(select.options, (o) => ({ value: o.value, label: o.textContent }));
    openPicker({
      title: title(), items, value: select.value,
      grid: items.every((i) => i.label.length <= 4),
      onPick: (v) => {
        select.value = v;
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
      },
    });
  };
  select.style.display = "none";
  select.after(button);
  select.addEventListener("change", paint);
  new MutationObserver(paint).observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "selected", "aria-label"] });
  paint();
}
export function colorSelects(openPicker, root = document.body) {
  const scan = () => root.querySelectorAll("select:not([data-enhanced])").forEach((s) => enhance(s, openPicker));
  new MutationObserver(scan).observe(root, { childList: true, subtree: true });
  scan();
}
