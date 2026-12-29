import { ask, tell } from "./ui.js";
import { DEFAULT_TIME, askPermission, reminderSupported, syncReminder } from "./reminder.js";
/* ---------- الورد اليومي: خطة بالصفحات + أيام المواظبة (محفوظة على الجهاز) ---------- */
export const MIN_PER_PAGE = 2;   // تقدير تقريبي لقراءة صفحة
const MAX_PPD = 60;
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayNum = (k) => Math.round(Date.parse(`${k}T00:00:00Z`) / 86400000);
const keyOf = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const EMPTY = { plan: null, day: "", base: 0, heard: [], streak: 0, last: "", rest: 0, done: [] };
const clampPpd = (n) => Math.min(MAX_PPD, Math.max(1, Math.round(+n) || 1));

// صفحات الخطة بالترتيب. rev = من الأجزاء الأخيرة (عمّ) رجوعاً، وصفحات الجزء نفسه بتضل بترتيبها
export function planPages(plan, juzStartPage) {
  const juz = [];
  for (let j = plan.from; j <= plan.to; j++) juz.push(j);
  if (plan.rev) juz.reverse();
  return juz.flatMap((j) => {
    const a = juzStartPage[j - 1], b = j < 30 ? juzStartPage[j] - 1 : 604;
    return Array.from({ length: b - a + 1 }, (_, k) => a + k);
  });
}
// بداية يوم جديد: ورد اليوم بيبلّش من آخر صفحة وصلت لها
export function load(raw, today) {
  let s = {};
  try { s = JSON.parse(raw) || {}; } catch {}
  s = { ...EMPTY, ...s };
  if (!Array.isArray(s.done)) s.done = [];
  if (!Array.isArray(s.heard)) s.heard = [];
  const p = s.plan;
  if (!p || !(p.from >= 1 && p.to <= 30 && p.from <= p.to)) s.plan = null;
  else { p.ppd = clampPpd(p.ppd); p.pos = Math.max(0, Math.round(+p.pos) || 0); }
  if (s.day !== today) { s.day = today; s.base = s.plan?.pos || 0; }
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
export const target = (s, total) => Math.min(total, s.base + s.plan.ppd);
// الآيات المسمَّعة: الصفحة بتنحسب لما تنسمع كل آياتها
export function hear(s, ids, pages, ayatOf, today) {
  if (!s.plan || !ids.length) return s;
  const heard = new Set([...s.heard, ...ids.map(Number)]);
  while (s.plan.pos < pages.length) {
    const ay = ayatOf(pages[s.plan.pos]);
    if (!ay.every((i) => heard.has(i))) break;
    ay.forEach((i) => heard.delete(i));
    s.plan.pos++;
  }
  s.heard = [...heard].slice(-1500);
  if (s.plan.pos >= target(s, pages.length)) complete(s, today);
  return s;
}
export function finishToday(s, total, today) {
  s.plan.pos = Math.max(s.plan.pos, target(s, total));
  return complete(s, today);
}

export function createWird({ store, num, root, juzStartPage, pageOf, onChange = () => {} }) {
  const read = () => load(store.get("wird"), dayKey());
  const time = () => (/^\d\d:\d\d$/.test(store.get("remind") || "") ? store.get("remind") : "");   // فاضي = مطفي
  const pageAyat = new Map();
  pageOf.forEach((p, i) => { if (!pageAyat.has(p)) pageAyat.set(p, []); pageAyat.get(p).push(i); });
  const ayatOf = (p) => pageAyat.get(p) || [];
  let editing = false;

  const count = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${num(n)} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`);
  const pagesTxt = (n) => count(n, "صفحة واحدة", "صفحتين", "صفحات", "صفحة");
  const daysTxt = (n) => count(n, "يوم واحد", "يومين", "أيام", "يوم");
  const estimate = (left, ppd) => {
    const days = Math.ceil(left / ppd);
    const months = Math.round(days / 30);
    const end = new Date(); end.setDate(end.getDate() + days - 1);
    return `بتخلّص خلال <b>${daysTxt(days)}</b>${days >= 60 ? ` (حوالي ${count(months, "شهر", "شهرين", "أشهر", "شهر")})` : ""}، يعني تقريباً بتاريخ ${end.toLocaleDateString("ar-u-ca-gregory", { day: "numeric", month: "long", year: "numeric" })}<br>ووقتك كل يوم حوالي ${count(ppd * MIN_PER_PAGE, "دقيقة", "دقيقتين", "دقائق", "دقيقة")}`;
  };

  function sync(s = read()) {
    const off = !s.plan || s.plan.pos >= planPages(s.plan, juzStartPage).length;
    void syncReminder({ time: off ? "" : time(), doneToday: s.last >= dayKey() });
  }
  const save = (s) => { store.set("wird", JSON.stringify(s)); sync(s); paint(); onChange(); };

  function paintSetup(s) {
    const p = s.plan || { from: 1, to: 30, rev: false, ppd: 5 };
    const whole = p.from === 1 && p.to === 30;
    const opts = (sel) => Array.from({ length: 30 }, (_, k) => `<option value="${k + 1}"${k + 1 === sel ? " selected" : ""}>الجزء ${num(k + 1)}</option>`).join("");
    const radio = (name, value, on, text) => `<label class="wd-opt"><input type="radio" name="${name}" value="${value}"${on ? " checked" : ""}><span>${text}</span></label>`;
    root.innerHTML = `<form class="wd-setup">
      <section class="card"><b>شو بدك تقرأ؟</b>
        ${radio("scope", "all", whole, "القرآن كاملاً")}
        ${radio("scope", "juz", !whole, "أجزاء محددة")}
        <div class="wd-row wd-juz"><label>من <select name="from">${opts(p.from)}</select></label><label>إلى <select name="to">${opts(p.to)}</select></label></div>
      </section>
      <section class="card"><b>من وين بتحب تبلّش؟</b>
        ${radio("dir", "fwd", !p.rev, "بالترتيب (من البقرة)")}
        ${radio("dir", "rev", p.rev, "من الآخر (من جزء عمّ)")}
        <small class="wd-first"></small>
      </section>
      <section class="card"><b>كم صفحة باليوم؟</b>
        <div class="wd-chips">${[1, 2, 5, 10, 20].map((n) => `<button type="button" data-n="${n}">${num(n)}</button>`).join("")}</div>
        <label class="wd-row">أو اكتب العدد <input class="wd-num" name="ppd" type="number" min="1" max="${MAX_PPD}" inputmode="numeric" value="${p.ppd}"></label>
      </section>
      <section class="card wd-est" aria-live="polite"></section>
      <button class="primary sabr-go" type="submit">ابدأ وردي</button>
      ${s.plan ? `<button class="wd-link" type="button" data-a="cancel">إلغاء</button>` : ""}
    </form>`;
    const f = root.querySelector("form");
    const current = () => {
      const all = f.elements.scope.value === "all";
      const a = all ? 1 : +f.elements.from.value, b = all ? 30 : +f.elements.to.value;
      return { from: Math.min(a, b), to: Math.max(a, b), rev: f.elements.dir.value === "rev", ppd: clampPpd(f.elements.ppd.value) };
    };
    const refresh = () => {
      const plan = current(), pages = planPages(plan, juzStartPage);
      f.querySelector(".wd-juz").hidden = f.elements.scope.value === "all";
      f.querySelector(".wd-first").textContent = `أول صفحة: ${num(pages[0])}`;
      f.querySelector(".wd-est").innerHTML = `<b>${pagesTxt(pages.length)}</b><p>${estimate(pages.length, plan.ppd)}</p>`;
      f.querySelectorAll("[data-n]").forEach((x) => x.classList.toggle("on", +x.dataset.n === plan.ppd));
    };
    f.oninput = f.onchange = refresh;
    f.onclick = (e) => {
      const { n, a } = e.target.dataset;
      if (n) { f.elements.ppd.value = n; refresh(); }
      if (a === "cancel") { editing = false; paint(); }
    };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const n = current(), cur = read(), old = cur.plan;
      // إذا ما تغيّر المقدار ولا الترتيب، بس عدد الصفحات: منكمّل من نفس المكان
      const same = old && old.from === n.from && old.to === n.to && old.rev === n.rev;
      if (old && !same && old.pos && !(await ask("تغيير المقدار أو الترتيب بيبلّش الخطة من أولها. متابعة؟", { icon: "📖" }))) return;
      cur.plan = { ...n, pos: same ? old.pos : 0 };
      if (!same) { cur.base = 0; cur.heard = []; }
      editing = false;
      if (cur.plan.pos >= target(cur, planPages(n, juzStartPage).length) && cur.plan.pos > cur.base) complete(cur, dayKey());
      save(cur);
    };
    refresh();
  }

  function paintPlan(s) {
    const today = dayKey(), plan = s.plan, pages = planPages(plan, juzStartPage), total = pages.length;
    const pos = Math.min(plan.pos, total), goal = target(s, total);
    const finished = pos >= total, done = !finished && pos >= goal;
    const streak = streakNow(s, today);
    const week = Array.from({ length: 7 }, (_, k) => {
      const d = keyOf(dayNum(today) - 6 + k);
      const name = new Date(`${d}T12:00:00`).toLocaleDateString("ar", { weekday: "narrow" });
      return `<span class="${s.done.includes(d) ? "on" : ""}${d === today ? " today" : ""}">${name}</span>`;
    }).join("");
    const list = pages.slice(s.base, goal).map((p, k) =>
      `<a href="#/p/${p}" class="${s.base + k < pos ? "on" : ""}">صفحة ${num(p)}${s.base + k < pos ? " ✓" : ""}</a>`).join("");
    const range = plan.from === 1 && plan.to === 30 ? "القرآن كاملاً" : plan.from === plan.to ? `الجزء ${num(plan.from)}` : `الأجزاء ${num(plan.from)} – ${num(plan.to)}`;
    root.innerHTML = `
      <section class="card wird${done || finished ? " done" : ""}">
        <div class="wd-head"><b>${finished ? "ختمت خطتك، تقبّل الله 🤍" : done ? "تم ورد اليوم، تقبّل الله ✓" : "ورد اليوم"}</b><span>🔥 ${daysTxt(streak)}</span></div>
        ${finished ? "" : `<div class="wd-pages">${list}</div>`}
        ${done || finished ? "" : `<button class="primary sabr-go" type="button" data-a="today">قرأت ورد اليوم</button>`}
        <div class="wd-week">${week}</div>
        ${s.rest ? "<small>عندك يوم راحة</small>" : ""}
      </section>
      <section class="card">
        <div class="wd-head"><b>${range}</b><span>${num(Math.floor((pos / total) * 100))}٪</span></div>
        <div class="wd-track"><div style="width:${(pos / total) * 100}%"></div></div>
        <small>قرأت ${num(pos)} من ${num(total)} صفحة · ${pagesTxt(plan.ppd)} باليوم</small>
        ${finished ? "" : `<p class="wd-left">${estimate(total - pos, plan.ppd)}</p>`}
        <div class="row-btns"><button type="button" data-a="edit">${finished ? "ختمة جديدة" : "تعديل الخطة"}</button></div>
      </section>
      ${reminderSupported() ? `<section class="card wd-remind">
        <div class="wd-row">
          <label><input type="checkbox"${time() ? " checked" : ""}> ذكّرني بالورد كل يوم</label>
          <input type="time" value="${time() || DEFAULT_TIME}"${time() ? "" : " hidden"}>
        </div>
        ${window.desktop ? "<small>على الكمبيوتر بيوصلك التنبيه بس إذا التطبيق مفتوح.</small>" : ""}
      </section>` : ""}`;
    root.onclick = async (e) => {
      const a = e.target.dataset.a;
      // للي بيقرأ بدون مايك
      if (a === "today" && (await ask("خلّصت ورد اليوم؟", { icon: "🌙" }))) save(finishToday(read(), total, dayKey()));
      if (a === "edit") {
        editing = true;
        if (finished) { const c = read(); c.plan = null; c.heard = []; c.base = 0; editing = false; save(c); }
        else paint();
      }
    };
    const box = root.querySelector(".wd-remind input[type=checkbox]");
    if (box) {
      box.onchange = async () => {
        const on = box.checked;
        if (on && !(await askPermission())) await tell("الإشعارات مسكّرة. فعّلها للتطبيق من إعدادات الجهاز.", { icon: "🔔" });
        else store.set("remind", on ? DEFAULT_TIME : "");
        sync(); paint();
      };
      root.querySelector("input[type=time]").onchange = (e) => {
        if (e.target.value) store.set("remind", e.target.value);
        sync(); paint();
      };
    }
  }

  function paint() {
    const s = read();
    root.onclick = null;
    if (!s.plan || editing) paintSetup(s); else paintPlan(s);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { sync(); if (!root.hidden && !editing && read().plan) paint(); } });
  sync();
  return {
    paint: () => { editing = false; paint(); },
    streak: () => { const s = read(), today = dayKey(); return { days: streakNow(s, today), today: s.last === today }; },
    add: (ids) => {
      const s = read();
      if (!s.plan || !ids.length) return;
      save(hear(s, ids, planPages(s.plan, juzStartPage), ayatOf, dayKey()));
    },
  };
}
