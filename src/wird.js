import { DEFAULT_TIME, askPermission, reminderSupported, syncReminder } from "./reminder.js";
/* ---------- الورد اليومي وأيام المواظبة (محفوظة على الجهاز) ---------- */
export const GOALS = [5, 10, 20, 50];   // آيات باليوم
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayNum = (k) => Math.round(Date.parse(`${k}T00:00:00Z`) / 86400000);
const keyOf = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const EMPTY = { goal: 10, day: "", count: 0, streak: 0, last: "", rest: 0, done: [] };

// بداية يوم جديد بتصفّر عدّاد آيات اليوم
export function load(raw, today) {
  let s = {};
  try { s = JSON.parse(raw) || {}; } catch {}
  s = { ...EMPTY, ...s };
  if (!GOALS.includes(s.goal)) s.goal = EMPTY.goal;
  if (!Array.isArray(s.done)) s.done = [];
  if (s.day !== today) { s.day = today; s.count = 0; }
  return s;
}
const gap = (s, today) => (s.last ? dayNum(today) - dayNum(s.last) : Infinity);
// السلسلة الحالية: بتضل إذا آخر إنجاز اليوم أو مبارح، أو فات يوم واحد وعندك يوم راحة
export function streakNow(s, today) {
  const g = gap(s, today);
  return g <= 1 || (g === 2 && s.rest) ? s.streak : 0;
}
export function complete(s, today) {
  const g = gap(s, today);
  if (g <= 0) return s;   // انحسب اليوم من قبل (أو ساعة الجهاز رجعت لورا)
  if (g === 1) s.streak++;
  else if (g === 2 && s.rest) { s.rest = 0; s.streak++; }
  else { s.streak = 1; s.rest = 0; }
  if (s.streak % 7 === 0) s.rest = 1;
  s.last = today;
  s.done = [...s.done, today].slice(-14);
  return s;
}
export function add(s, ayat, today) {
  if (ayat > 0) s.count += ayat;
  if (s.count >= s.goal) complete(s, today);
  return s;
}

export function createWird({ store, num, anchor }) {
  const card = document.createElement("section");
  card.className = "card wird";
  anchor.before(card);
  const read = () => load(store.get("wird"), dayKey());
  const time = () => (/^\d\d:\d\d$/.test(store.get("remind") || "") ? store.get("remind") : "");   // فاضي = مطفي
  const save = (s) => { store.set("wird", JSON.stringify(s)); paint(); };

  function paint() {
    const today = dayKey(), s = read();
    const streak = streakNow(s, today), done = s.last >= today;
    const count = done ? Math.max(s.count, s.goal) : s.count;
    const week = Array.from({ length: 7 }, (_, k) => {
      const d = keyOf(dayNum(today) - 6 + k);
      const name = new Date(`${d}T12:00:00`).toLocaleDateString("ar", { weekday: "narrow" });
      return `<span class="${s.done.includes(d) ? "on" : ""}${d === today ? " today" : ""}">${name}</span>`;
    }).join("");
    card.classList.toggle("done", done);
    card.innerHTML = `<div class="wd-head"><b>وردي اليومي</b><span>🔥 ${streak === 1 ? "يوم واحد" : streak === 2 ? "يومين" : `${num(streak)} ${streak >= 3 && streak <= 10 ? "أيام" : "يوم"}`}</span></div>
      <div class="wd-track"><div style="width:${Math.min(100, (count / s.goal) * 100)}%"></div></div>
      <small>${done ? "تم ورد اليوم، تقبّل الله ✓" : `قرأت ${num(s.count)} من ${num(s.goal)} آيات`}${s.rest ? " · عندك يوم راحة" : ""}</small>
      <div class="wd-week">${week}</div>
      <div class="wd-row">
        <label>المقدار <select>${GOALS.map((g) => `<option value="${g}"${g === s.goal ? " selected" : ""}>${num(g)} آيات</option>`).join("")}</select></label>
        <button type="button"${done ? " hidden" : ""}>قرأت وردي</button>
      </div>
      ${reminderSupported() ? `<div class="wd-row wd-remind">
        <label><input type="checkbox"${time() ? " checked" : ""}> ذكّرني بالورد</label>
        <input type="time" value="${time() || DEFAULT_TIME}"${time() ? "" : " hidden"}>
      </div>` : ""}`;
    const box = card.querySelector(".wd-remind input[type=checkbox]");
    if (box) {
      box.onchange = async () => {
        const on = box.checked;
        if (on && !(await askPermission())) alert("الإشعارات مسكّرة. فعّلها للتطبيق من إعدادات الموبايل.");
        else store.set("remind", on ? DEFAULT_TIME : "");
        paint();
      };
      card.querySelector("input[type=time]").onchange = (e) => {
        if (e.target.value) store.set("remind", e.target.value);
        paint();
      };
    }
    void syncReminder({ time: time(), doneToday: done });
    card.querySelector("select").onchange = (e) => {
      const n = read();
      n.goal = +e.target.value;
      save(add(n, 0, dayKey()));
    };
    // للي بيقرأ من المصحف بدون مايك
    card.querySelector("button").onclick = () => {
      if (!confirm("خلّصت ورد اليوم؟")) return;
      save(complete(read(), dayKey()));
    };
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) paint(); });
  paint();
  return { paint, add: (ayat) => { if (ayat > 0) save(add(read(), ayat, dayKey())); } };
}
