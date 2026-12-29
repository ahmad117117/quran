// المحادثة مع الدعم (للمستخدم) وقسم "السائل" (للإدارة). كل النصوص textContent، ما في HTML من الرسائل.
import { tell } from "./ui.js";
const el = (tag, text = "", cls = "") => Object.assign(document.createElement(tag), { textContent: text, className: cls });
const when = (d) => new Date(d).toLocaleString("ar", { dateStyle: "short", timeStyle: "short" });
function paint(list, messages, mine) {
  list.replaceChildren(...messages.map((m) => {
    const b = el("div", "", `msg-b ${m.from_admin === mine ? "me" : "them"}`);
    b.append(el("span", m.body), el("small", when(m.created_at)));
    return b;
  }));
  list.scrollTop = list.scrollHeight;
}

export function createSupport({ call, box, button, onRound, busy }) {
  const list = box.querySelector("#chatList"), input = box.querySelector("#noteText"), msg = box.querySelector("#noteMsg");
  const badge = (n) => { button.dataset.n = n || ""; };
  async function sync() {
    if (busy()) return;   // ولا طلب أثناء التسميع
    const open = !box.hidden;
    try {
      const r = await call({ action: "sync", open });
      if (!r) return;
      if (open) paint(list, r.messages, false);
      badge(open ? 0 : r.unread);
      onRound(r.rating_round, r.off_mask);
    } catch { if (open) msg.textContent = "تعذر الاتصال، جرّب بعد شوي."; }
  }
  function open() {
    box.hidden = false;
    msg.textContent = "";
    void sync();
  }
  box.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const message = input.value.trim(), btn = e.submitter;
    if (!message) return;
    btn.disabled = true;
    try {
      if (!(await call({ action: "send", message }))) msg.textContent = "سجّل الدخول أولاً لترسل.";
      else { input.value = ""; msg.textContent = ""; await sync(); }
    } catch { msg.textContent = "ما انبعتت، رسالتك لسا بالمربع. جرّب مرة تانية."; }
    btn.disabled = false;
  });
  setInterval(() => { if (!document.hidden) void sync(); }, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void sync(); });
  return { open, sync };
}

export function createInbox({ request, root }) {
  let current = null;
  const post = (body) => request("", { method: "POST", body: JSON.stringify(body) });
  const fail = (e) => root.replaceChildren(el("p", e.message || "تعذر التحميل"), Object.assign(el("button", "رجوع"), { type: "button", onclick: () => load() }));
  async function thread(t) {
    current = t.user_id;
    try {
      const { messages } = await request(`?thread=${encodeURIComponent(t.user_id)}`);
      if (current !== t.user_id) return;
      const list = el("div", "", "chat-list"), input = el("textarea", "", "field"), send = el("button", "رد", "primary"), back = el("button", "رجوع");
      input.maxLength = 1000; input.rows = 3; send.type = back.type = "button";
      back.onclick = () => load();
      send.onclick = async () => {
        const message = input.value.trim();
        if (!message) return;
        send.disabled = true;
        try { await post({ action: "reply", user_id: t.user_id, message }); await thread(t); }
        catch (e) { send.disabled = false; void tell(e.message, { icon: "📡" }); }
      };
      root.replaceChildren(el("b", t.email), list, input, send, back);
      paint(list, messages, true);
    } catch (e) { fail(e); }
  }
  async function load() {
    current = null;
    try {
      const { threads } = await request("?support=threads");
      if (current) return;
      root.replaceChildren(...threads.map((t) => {
        const b = el("button", "", "thread");
        b.type = "button";
        b.append(el("b", `${t.email}${t.unread ? ` (${t.unread} جديدة)` : ""}`), el("small", `${t.last} · ${when(t.created_at)}`));
        b.onclick = () => thread(t);
        return b;
      }));
      if (!threads.length) root.textContent = "ما في رسائل لسا.";
    } catch (e) { fail(e); }
  }
  return { load, askRating: () => post({ action: "ask_rating" }) };
}
