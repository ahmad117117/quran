// نسخة التشخيص بس (DIAG=1): منعرض على الشاشة شو عم يصير لما يعلق التسميع،
// ومنحفظ الصوت يلي وصل للمحرك مع سجلّ الأحداث بملف واحد (rattil-diag.wav). ما في شي بينبعت لحالو.
const MAX_AUDIO = 10 * 60 * 16000;

// ملف WAV (16kHz) وفيه السجلّ بمقطع إضافي اسمه rlog (مشغّلات الصوت بتتجاهلو)
export function wavWithLog(parts, log) {
  const samples = parts.reduce((n, p) => n + p.length, 0);
  const text = new TextEncoder().encode(JSON.stringify(log));
  const size = 44 + samples * 2 + 8 + text.length + (text.length % 2);
  const out = new ArrayBuffer(size);
  const v = new DataView(out);
  const str = (at, s) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, size - 8, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, samples * 2, true);
  let at = 44;
  for (const p of parts) for (let i = 0; i < p.length; i++, at += 2) v.setInt16(at, p[i], true);
  str(at, "rlog"); v.setUint32(at + 4, text.length, true);
  new Uint8Array(out).set(text, at + 8);
  return new Uint8Array(out);
}

// منلفّ pushAudio: منعرف قديش صوت وصل، وقديش تعالج، وإذا المحرك رمى خطأ (المكتبة بتكتبو بالكونسول بس)
export function wrapSession(session, st) {
  const push = session.pushAudio.bind(session);
  session.pushAudio = (pcm, rate) => {
    if (st.in < MAX_AUDIO) st.parts.push(Int16Array.from(pcm, (x) => Math.max(-1, Math.min(1, x)) * 32767));
    const n = pcm.length;
    st.in += n;
    return push(pcm, rate).then(
      (events) => { st.done += n; return events; },
      (err) => { st.error ??= String(err?.stack || err?.message || err); st.errorAt ??= st.in / 16000; throw err; },
    );
  };
}

const messages = [];   // أخطاء وتحذيرات الصفحة
let hooked = false, current = null, box = null;

function hook() {
  if (hooked) return;
  hooked = true;
  const note = (kind, args) => { messages.push(`${kind}: ${args.map((a) => String(a?.stack || a?.message || a)).join(" ")}`.slice(0, 600)); if (messages.length > 100) messages.shift(); };
  for (const kind of ["error", "warn"]) {
    const original = console[kind].bind(console);
    console[kind] = (...args) => { note(kind, args); original(...args); };
  }
  addEventListener("error", (e) => note("window", [e.message]));
  addEventListener("unhandledrejection", (e) => note("promise", [e.reason]));
}

function panel() {
  if (box) return box;
  box = document.createElement("div");
  box.id = "diag";
  Object.assign(box.style, { position: "fixed", left: "8px", top: "70px", zIndex: "9999", background: "#222", color: "#fff", font: "12px/1.7 system-ui", padding: "6px 10px", borderRadius: "8px", direction: "rtl", maxWidth: "260px", opacity: "0.92" });
  const line = document.createElement("div");
  const error = document.createElement("div");
  Object.assign(error.style, { color: "#ff8a80", direction: "ltr", wordBreak: "break-all" });
  const save = document.createElement("button");
  save.type = "button";
  save.textContent = "💾 احفظ تقرير";
  Object.assign(save.style, { marginTop: "4px", padding: "2px 10px", borderRadius: "6px", border: "0", cursor: "pointer" });
  save.onclick = () => {
    const st = current;
    const url = URL.createObjectURL(new Blob([wavWithLog(st.parts, {
      meta: st.meta, in: st.in / 16000, done: st.done / 16000, error: st.error, errorAt: st.errorAt,
      events: st.events, ticks: st.ticks, messages,
    })], { type: "audio/wav" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "rattil-diag.wav";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  box.append(line, error, save);
  box.line = line;
  box.error = error;
  document.body.append(box);
  return box;
}

export function diagAttach(session, meta) {
  hook();
  if (current) clearInterval(current.timer);
  const st = current = { parts: [], in: 0, done: 0, error: null, errorAt: null, events: [], ticks: [], pos: "-", ended: false,
    meta: { ...meta, cores: navigator.hardwareConcurrency, isolated: self.crossOriginIsolated, agent: navigator.userAgent, at: new Date().toISOString() } };
  wrapSession(session, st);
  session.subscribe((e) => {
    st.events.push({ ...e, heardAt: +(st.in / 16000).toFixed(2) });
    if (st.events.length > 6000) st.events.shift();
    const w = e.type === "position" && e.observed?.[0]?.word;
    if (w) st.pos = `${w.surah}:${w.ayah}:${w.word} ${e.state}`;
  });
  session.onEnded?.(() => { st.ended = true; });
  const ui = panel();
  let lastIn = 0, quiet = 0, ticks = 0;
  const update = () => {
    const heard = st.in / 16000, lag = (st.in - st.done) / 16000;
    const recording = document.getElementById("mic")?.classList.contains("on");
    quiet = st.in === lastIn ? quiet + 1 : 0;
    lastIn = st.in;
    const state = st.error ? "⛔ المحرك تعطّل"
      : st.ended ? (recording ? "⛔ الجلسة انتهت لحالها" : "وقّفت التسميع")
      : quiet >= 3 ? "⚠ ما عم يوصل صوت للمحرك"
      : lag > 2 ? `⚠ الجهاز متأخر ${lag.toFixed(0)}ث`
      : "المحرك شغّال";
    ui.line.textContent = `${state} · صوت ${heard.toFixed(0)}ث · ${st.pos}`;
    ui.error.textContent = st.error ? st.error.split("\n")[0].slice(0, 160) : "";
    if (!st.ended && ticks++ < 900) st.ticks.push({ s: ticks, heard: +heard.toFixed(1), lag: +lag.toFixed(2), cur: document.querySelector("#text .cur")?.dataset.k ?? null, status: document.querySelector("#status")?.textContent });
    if (st.ended && !recording) clearInterval(st.timer);
  };
  st.timer = setInterval(update, 1000);
  update();
}
