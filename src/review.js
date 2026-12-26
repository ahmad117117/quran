/* ---------- مراجعة الأخطاء: الكلمة الغلط + الآية بصوت القارئ ---------- */
// صوت الكلمة المفردة: تسجيل "كلمة بكلمة" من Quran.com (صوت تعليمي واحد، مو صوت القارئ المختار)
// لأن مصدر صوت القرّاء (islamic.network) بيعطي آيات كاملة بس.
const WBW = "https://audio.qurancdn.com/wbw";
// مواضع Quran.com بيعتبرها كلمة وحدة ونص Tanzil (والمحرك) بيعتبرها كلمتين: رقم الكلمة الأولى منهم
const MERGED = { "2:181": 3, "8:6": 4, "13:37": 8, "37:130": 3 };
const p3 = (n) => String(n).padStart(3, "0");
export function wordUrl(s, a, w) {
  const m = MERGED[`${s}:${a}`];
  return `${WBW}/${p3(s)}_${p3(a)}_${p3(m && w > m ? w - 1 : w)}.mp3`;
}

export function createReview({ ayahs, ayahSources, label, num, reciterName, onOpen, onReport, prefetch, applySpeed, myClip }) {
  const au = new Audio();
  let token = 0;      // أي تشغيل جديد أو إيقاف بيلغي اللي قبله
  let abort = null;
  let box = null, items = [], at = 0;

  function stop() {
    token++;
    abort?.();
    au.pause();
    box?.querySelector(".rv-all")?.classList.remove("on");
  }
  // يشغّل أول مصدر بيشتغل. true = خلص للآخر، false = فشل أو انلغى
  function playFirst(sources, my) {
    return new Promise((resolve) => {
      let k = 0, done = false, wd;
      const end = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(wd);
        au.onended = au.onerror = au.onplaying = null;
        if (abort === cancel) abort = null;
        resolve(ok);
      };
      const cancel = () => end(false);
      const next = () => {
        if (done) return;
        if (my !== token || k >= sources.length) return end(false);
        const id = k;
        au.onended = () => end(true);
        au.onerror = () => { if (k === id + 1) next(); };
        au.src = sources[k++];
        clearTimeout(wd);
        wd = setTimeout(next, 6000);   // مصدر معلّق: منجرّب اللي بعده
        au.onplaying = () => clearTimeout(wd);
        applySpeed(au);
        au.play()?.catch?.(() => { if (k === id + 1) next(); });
      };
      abort = cancel;
      next();
    });
  }
  const msg = (x) => { const m = box?.querySelector(".rv-msg"); if (m) m.textContent = x; };
  async function playWord(i, w, my = (stop(), token)) {
    const v = ayahs[i];
    msg("");
    const ok = await playFirst([wordUrl(v.s, v.a, w)], my);
    if (!ok && my === token) msg("تعذّر تشغيل الكلمة وحدها (بدها نت). استمع للآية كاملة.");
    return ok;
  }
  async function playAyah(i, my = (stop(), token)) {
    msg("");
    const src = await ayahSources(i);
    if (my !== token) { src.free(); return false; }
    const ok = await playFirst(src.urls, my);
    src.free();
    if (!ok && my === token) msg("تعذّر تشغيل الآية. تأكد من النت أو نزّل السورة.");
    return ok;
  }
  // كلمة ثم آيتها
  async function playItem(it, my) {
    for (const w of it.words.slice(0, 5)) { await playWord(it.i, w.w, my); if (my !== token) return; }
    await playAyah(it.i, my);
  }
  async function playAll() {
    const btn = box.querySelector(".rv-all");
    if (btn.classList.contains("on")) return stop();
    stop();
    const my = token;
    btn.classList.add("on");
    for (let k = at; k < items.length; k++) {
      at = k; paint();
      await playItem(items[k], my);
      if (my !== token) return;
      await new Promise((r) => setTimeout(r, 700));
      if (my !== token) return;
    }
    btn.classList.remove("on");
  }

  function paint() {
    const it = items[at], v = ayahs[it.i];
    box.querySelector(".rv-pos").textContent = `${num(at + 1)} / ${num(items.length)}`;
    box.querySelector(".rv-ref").textContent = `${label(v.s)} · ${num(v.a)}`;
    const marks = new Map(it.words.map((w) => [w.w, w.kind]));
    const text = box.querySelector(".rv-text");
    text.replaceChildren(...v.words.flatMap((word, j) => {
      const s = document.createElement("span");
      s.textContent = word;
      s.className = marks.get(j + 1) || "";
      s.onclick = () => { void playWord(it.i, j + 1); };
      return [s, " "];
    }));
    text.querySelector("span[class]:not([class=''])")?.scrollIntoView({ block: "nearest" });
    box.querySelector(".rv-note").textContent = it.note || "";
    box.querySelector(".rv-word").hidden = !it.words.length;
    box.querySelector(".rv-said").replaceChildren(...it.words.filter((w) => w.kind !== "stop").map((w) => {
      const row = document.createElement("div"), t = document.createElement("span"), b = document.createElement("button");
      t.textContent = `الصح: ${v.words[w.w - 1]}${w.why ? ` — ${w.why}` : ""}${w.heard ? ` — التطبيق سمع: ${w.heard}` : ""}`;
      b.type = "button";
      b.textContent = w.reported ? "تم" : "قلتها صح";
      b.disabled = !!w.reported;
      b.onclick = async () => {
        b.disabled = true;
        const res = await onReport(it.i, w);
        w.reported = res !== null;   // false = محفوظ بالطابور وبينبعت لما يرجع النت
        b.disabled = w.reported;
        b.textContent = res === true ? "وصلنا، شكراً" : res === false ? "محفوظ وبينبعت بعدين" : "سجّل الدخول لترسل";
      };
      row.append(t, b);
      const url = myClip(it.i, w.w);
      if (url) {
        const me = document.createElement("button");
        me.type = "button"; me.textContent = "🎙️ راجع كلامي";
        me.onclick = () => { stop(); void playFirst([url()], token); };
        row.append(me);
      }
      return row;
    }));
    box.querySelector(".rv-prev").disabled = at === 0;
    box.querySelector(".rv-next").disabled = at === items.length - 1;
  }
  function go(d) { stop(); at = Math.min(items.length - 1, Math.max(0, at + d)); paint(); void playAyah(items[at].i); }

  function close() {
    stop();
    box?.remove();
    box = null;
  }
  // list: [{ i: فهرس الآية، words: [{ w, kind: "bad" | "tash" | "stop" }], note }]
  function open(list, start = 0) {
    if (!list.length) return;
    close();
    onOpen?.();
    items = list; at = start;
    box = document.createElement("div");
    box.id = "review";
    box.innerHTML = `<div class="rv-sheet" role="dialog" aria-modal="true" aria-label="مراجعة الأخطاء">
      <div class="rv-head"><b>مراجعة أخطائي</b><span class="rv-pos"></span><button type="button" class="rv-x" aria-label="إغلاق">✕</button></div>
      <div class="rv-ref"></div>
      <div class="rv-text" dir="rtl"></div>
      <small class="rv-note"></small>
      <div class="rv-said"></div>
      <small class="rv-hint">اضغط على أي كلمة لتسمعها وحدها</small>
      <div class="rv-msg" role="status"></div>
      <div class="rv-row">
        <button type="button" class="rv-word">🔤 الكلمة الغلط</button>
        <button type="button" class="rv-ayah primary">🔊 الآية بصوت <span></span></button>
      </div>
      <div class="rv-row">
        <button type="button" class="rv-prev">السابق</button>
        <button type="button" class="rv-all">▶ راجع الكل</button>
        <button type="button" class="rv-next">التالي</button>
      </div>
    </div>`;
    const q = (c) => box.querySelector(c);
    q(".rv-ayah span").textContent = reciterName();
    q(".rv-x").onclick = close;
    box.onclick = (e) => { if (e.target === box) close(); };
    q(".rv-word").onclick = async () => {
      stop();
      const my = token, it = items[at];
      for (const w of it.words.slice(0, 5)) { await playWord(it.i, w.w, my); if (my !== token) return; }
    };
    q(".rv-ayah").onclick = () => { void playAyah(items[at].i); };
    q(".rv-prev").onclick = () => go(-1);
    q(".rv-next").onclick = () => go(1);
    q(".rv-all").onclick = () => { void playAll(); };
    document.body.append(box);
    paint();
    void playItem(items[at], (stop(), token));
  }
  // ضغطة على كلمة غلط بالصفحة: الكلمة وحدها ثم آيتها بصوت القارئ
  async function hear(i, w) {
    stop();
    const my = token;
    await playWord(i, w, my);
    if (my === token) await playAyah(i, my);
  }
  return { open, close, stop, hear };
}
