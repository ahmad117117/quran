import { createTilawa, prepareMicrophone } from "@tilawa/core/web";
import { Browser } from "@capacitor/browser";

const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};

/* ---------- البيانات ---------- */
const data = await (await fetch("data.json")).json();
const ayahs = data.ayahs.map(([s, a, text]) => ({ s, a, words: text.split(" ") }));
const firstOfSurah = {};
const cnt = {};
const pageOf = [];
ayahs.forEach((v, i) => { firstOfSurah[v.s] ??= i; cnt[v.s] = v.a; });
for (let p = 0; p < 604; p++)
  for (let i = data.pages[p] - 1; i < data.pages[p + 1] - 1; i++) pageOf[i] = p + 1;

const EN = ["Al-Fatihah","Al-Baqarah","Ali 'Imran","An-Nisa","Al-Ma'idah","Al-An'am","Al-A'raf","Al-Anfal","At-Tawbah","Yunus","Hud","Yusuf","Ar-Ra'd","Ibrahim","Al-Hijr","An-Nahl","Al-Isra","Al-Kahf","Maryam","Ta-Ha","Al-Anbiya","Al-Hajj","Al-Mu'minun","An-Nur","Al-Furqan","Ash-Shu'ara","An-Naml","Al-Qasas","Al-'Ankabut","Ar-Rum","Luqman","As-Sajdah","Al-Ahzab","Saba","Fatir","Ya-Sin","As-Saffat","Sad","Az-Zumar","Ghafir","Fussilat","Ash-Shura","Az-Zukhruf","Ad-Dukhan","Al-Jathiyah","Al-Ahqaf","Muhammad","Al-Fath","Al-Hujurat","Qaf","Adh-Dhariyat","At-Tur","An-Najm","Al-Qamar","Ar-Rahman","Al-Waqi'ah","Al-Hadid","Al-Mujadila","Al-Hashr","Al-Mumtahanah","As-Saff","Al-Jumu'ah","Al-Munafiqun","At-Taghabun","At-Talaq","At-Tahrim","Al-Mulk","Al-Qalam","Al-Haqqah","Al-Ma'arij","Nuh","Al-Jinn","Al-Muzzammil","Al-Muddaththir","Al-Qiyamah","Al-Insan","Al-Mursalat","An-Naba","An-Nazi'at","'Abasa","At-Takwir","Al-Infitar","Al-Mutaffifin","Al-Inshiqaq","Al-Buruj","At-Tariq","Al-A'la","Al-Ghashiyah","Al-Fajr","Al-Balad","Ash-Shams","Al-Layl","Ad-Duha","Ash-Sharh","At-Tin","Al-'Alaq","Al-Qadr","Al-Bayyinah","Az-Zalzalah","Al-'Adiyat","Al-Qari'ah","At-Takathur","Al-'Asr","Al-Humazah","Al-Fil","Quraysh","Al-Ma'un","Al-Kawthar","Al-Kafirun","An-Nasr","Al-Masad","Al-Ikhlas","Al-Falaq","An-Nas"];

const RECITERS = [
  ["ar.alafasy", "مشاري العفاسي", "Mishary Alafasy"],
  ["ar.husary", "محمود خليل الحصري", "Mahmoud Khalil Al-Husary"],
  ["ar.minshawi", "محمد صديق المنشاوي", "Mohamed Siddiq Al-Minshawi"],
  ["ar.abdulbasitmurattal", "عبد الباسط عبد الصمد", "Abdul Basit Abdus Samad"],
  ["ar.abdurrahmaansudais", "عبد الرحمن السديس", "Abdurrahman As-Sudais"],
  ["ar.saoodshuraym", "سعود الشريم", "Saud Ash-Shuraim"],
  ["ar.hudhaify", "علي الحذيفي", "Ali Al-Hudhaify"],
  ["ar.mahermuaiqly", "ماهر المعيقلي", "Maher Al-Muaiqly"],
  ["ar.shaatree", "أبو بكر الشاطري", "Abu Bakr Ash-Shatri"],
  ["ar.ahmedajamy", "أحمد العجمي", "Ahmed Al-Ajmi"],
  ["ar.muhammadayyoub", "محمد أيوب", "Muhammad Ayyoub"],
  ["ar.muhammadjibreel", "محمد جبريل", "Muhammad Jibreel"],
];

/* ---------- اللغة ---------- */
const STR = {
  ar: {
    app: "رَتِّل مع الآغا | تلاوة وتدبر", sub: "سمّع من حفظك وتلقَّ تصحيحاً فورياً",
    surahs: "السور", juz: "الأجزاء", pages: "الصفحات", search: "ابحث…",
    resume: (x) => `متابعة: ${x}`, navQuran: "المصحف", navDl: "التحميلات", navSet: "الإعدادات",
    surahWord: "سورة", juzWord: "الجزء", pageWord: "صفحة", ayahsWord: "آية", meccan: "مكية", medinan: "مدنية",
    prev: "السابق", next: "التالي", updateTitle: "في نسخة جديدة من التطبيق", updateBtn: "حدّث",
    menu: "القائمة", acctNote: "الحساب على هذا الجهاز", acctSection: "الحساب", acctTitleNew: "إنشاء حساب", acctTitleLogin: "تسجيل الدخول",
    acctName: "اسم المستخدم", acctPass: "كلمة السر", acctPass2: "أعد كتابة كلمة السر", acctCreate: "إنشاء الحساب", acctLogin: "دخول",
    acctRemember: "تذكرني على هذا الجهاز", acctForgot: "نسيت كلمة السر؟", acctResetConfirm: "رح يتحذف الحساب الحالي وبتنشئ حساب جديد. تكمّل؟",
    errName: "اكتب اسم المستخدم", errShortPass: "كلمة السر لازم تكون 6 أحرف على الأقل", errMismatch: "كلمتا السر مو متطابقتين",
    errWrong: "اسم المستخدم أو كلمة السر غلط", errLocked: (s) => `محاولات كتير. جرّب بعد ${s} ثانية`,
    acctCurrent: "كلمة السر الحالية", acctNew: "كلمة السر الجديدة", acctChange: "تغيير كلمة السر", acctChanged: "تم تغيير كلمة السر ✓", acctLogout: "تسجيل الخروج",
    idle: "اضغط المايك وابدأ القراءة، أو المس آية لتبدأ منها",
    startFrom: (a) => `البداية من الآية ${a} — اضغط المايك أو ▶`,
    preparing: "عم يجهز المحرك…", listening: (n) => `عم يسمعك… الأخطاء: ${n}`,
    micDenied: "لازم تسمح للتطبيق باستعمال المايك", err: (m) => `خطأ: ${m}`,
    doneMistakes: (n) => `انتهى. الأخطاء: ${n} (بالأحمر)`, doneClean: "انتهى. ما في أخطاء مؤكدة 👍",
    stopMicFirst: "أوقف المايك أولاً", playing: "استماع… اضغط ⏸ للإيقاف", playDone: "انتهى الاستماع",
    audioFail: "تعذّر تشغيل الصوت. تأكد من النت، أو نزّل السورة من التحميلات للاستماع بدون نت",
    dlProgress: (d, n) => `تنزيل… ${d} / ${n}`, dlDone: "تم التنزيل ✓ صار يشتغل بدون نت", dlStopped: "توقف التنزيل",
    dlFail: "فشل التنزيل. تأكد من النت وجرّب مرة ثانية", dlStorage: (m) => `خطأ بالتخزين: ${m}`,
    downloads: "التحميلات", settings: "الإعدادات", reciter: "القارئ",
    summary: (c, b, tot) => `السور المنزّلة لهذا القارئ: ${c} / ${num(114)}\nحجمها: ${b}\nكل التحميلات على الجهاز: ${tot}`,
    dlAll: "تنزيل الكل", stopAll: "إيقاف", delAll: "حذف المنزَّل",
    confirmAll: "رح ينزّل القرآن كامل لهذا القارئ، وممكن يوصل لمئات الميغابايت. تكمّل؟",
    confirmDelAll: "تحذف كل تحميلات هذا القارئ؟", confirmDel: (x) => `تحذف تحميل سورة ${x}؟`,
    notDl: "غير منزّلة", dlDoneLabel: "منزّلة ✓", partial: (c, n) => `${c} / ${n} آية`, mb: "ميغا",
    offlineHint: "الأصوات المنزّلة تشتغل بدون إنترنت.",
    language: "اللغة", theme: "المظهر", themeAuto: "تلقائي", themeLight: "فاتح", themeDark: "داكن",
    textSize: "حجم الخط",
    credits: "النص: Tanzil · محرك التسميع: Tilawa · الصوت: alquran.cloud",
  },
  en: {
    app: "Rattil with Al-Agha | Recitation & Reflection", sub: "Recite from memory and get instant correction",
    surahs: "Surahs", juz: "Juz", pages: "Pages", search: "Search…",
    resume: (x) => `Continue: ${x}`, navQuran: "Quran", navDl: "Downloads", navSet: "Settings",
    surahWord: "Surah", juzWord: "Juz", pageWord: "Page", ayahsWord: "ayahs", meccan: "Meccan", medinan: "Medinan",
    prev: "Previous", next: "Next", updateTitle: "A new version is available", updateBtn: "Update",
    menu: "Menu", acctNote: "Account stored on this device", acctSection: "Account", acctTitleNew: "Create account", acctTitleLogin: "Sign in",
    acctName: "Username", acctPass: "Password", acctPass2: "Repeat password", acctCreate: "Create account", acctLogin: "Sign in",
    acctRemember: "Remember me on this device", acctForgot: "Forgot password?", acctResetConfirm: "The current account will be deleted and you can create a new one. Continue?",
    errName: "Enter a username", errShortPass: "Password must be at least 6 characters", errMismatch: "Passwords do not match",
    errWrong: "Wrong username or password", errLocked: (s) => `Too many attempts. Try again in ${s}s`,
    acctCurrent: "Current password", acctNew: "New password", acctChange: "Change password", acctChanged: "Password changed ✓", acctLogout: "Sign out",
    idle: "Tap the mic and start reciting, or tap an ayah to start from it",
    startFrom: (a) => `Starting from ayah ${a} — tap the mic or ▶`,
    preparing: "Preparing the engine…", listening: (n) => `Listening… mistakes: ${n}`,
    micDenied: "Please allow the app to use the microphone", err: (m) => `Error: ${m}`,
    doneMistakes: (n) => `Done. Mistakes: ${n} (in red)`, doneClean: "Done. No confirmed mistakes 👍",
    stopMicFirst: "Stop the mic first", playing: "Playing… tap ⏸ to stop", playDone: "Playback finished",
    audioFail: "Couldn't play audio. Check your connection, or download the surah in Downloads for offline listening",
    dlProgress: (d, n) => `Downloading… ${d} / ${n}`, dlDone: "Downloaded ✓ works offline now", dlStopped: "Download stopped",
    dlFail: "Download failed. Check your connection and try again", dlStorage: (m) => `Storage error: ${m}`,
    downloads: "Downloads", settings: "Settings", reciter: "Reciter",
    summary: (c, b, tot) => `Surahs downloaded for this reciter: ${c} / ${num(114)}\nSize: ${b}\nAll downloads on this device: ${tot}`,
    dlAll: "Download all", stopAll: "Stop", delAll: "Delete downloads",
    confirmAll: "This will download the whole Quran for this reciter, possibly several hundred MB. Continue?",
    confirmDelAll: "Delete all downloads for this reciter?", confirmDel: (x) => `Delete the download of ${x}?`,
    notDl: "not downloaded", dlDoneLabel: "Downloaded ✓", partial: (c, n) => `${c} / ${n} ayahs`, mb: "MB",
    offlineHint: "Downloaded audio plays without internet.",
    language: "Language", theme: "Appearance", themeAuto: "Auto", themeLight: "Light", themeDark: "Dark",
    textSize: "Text size",
    credits: "Text: Tanzil · Engine: Tilawa · Audio: alquran.cloud",
  },
};
let lang = store.get("lang") === "en" ? "en" : "ar";
const t = (k, ...a) => { const v = STR[lang][k] ?? STR.ar[k] ?? k; return typeof v === "function" ? v(...a) : v; };
const num = (n) => n.toLocaleString(lang === "ar" ? "ar-EG" : "en", { useGrouping: false });
const fmt = (b) => `${(b / 1048576).toLocaleString(lang === "ar" ? "ar-EG" : "en", { maximumFractionDigits: 1 })} ${t("mb")}`;
const sname = (i) => (lang === "ar" ? data.surahs[i - 1] : EN[i - 1]);
const titleOf = (v) => (v.type === "p" ? `${t("pageWord")} ${num(v.n)}` : `${t("surahWord")} ${sname(v.n)}`);
const key = (r) => `${r.surah}:${r.ayah}:${r.word}`;
const norm = (s) => s.replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLowerCase();
const icon = (el, name) => el.querySelector("use").setAttribute("href", `#i-${name}`);

let view = null;          // { type: "p"|"s", n }
let segments = [];        // مقاطع المعروض: كل مقطع داخل سورة واحدة
let startAt = null;       // الآية التي لمسها المستخدم
let screen = "home";

/* ---------- الفهرس ---------- */
let tab = "surahs";
let query = "";
function showList() {
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  let items;
  if (tab === "surahs")
    items = data.surahs.map((ar, i) => ({
      n: i + 1, label: sname(i + 1), hash: `#/s/${i + 1}`,
      sub: `${num(cnt[i + 1])} ${t("ayahsWord")} · ${data.meccan?.[i] ? t("meccan") : t("medinan")}`,
      hay: norm(ar) + " " + EN[i].toLowerCase() + " " + (i + 1),
    }));
  else if (tab === "juz")
    items = data.juz.map((id, i) => ({
      n: i + 1, label: `${t("juzWord")} ${num(i + 1)}`, hash: `#/p/${pageOf[id - 1]}`,
      sub: `${sname(ayahs[id - 1].s)} · ${t("pageWord")} ${num(pageOf[id - 1])}`, hay: String(i + 1),
    }));
  else
    items = Array.from({ length: 604 }, (_, i) => ({
      n: i + 1, label: `${t("pageWord")} ${num(i + 1)}`, hash: `#/p/${i + 1}`,
      sub: sname(ayahs[data.pages[i] - 1].s), hay: String(i + 1),
    }));
  const q = norm(query.trim());
  if (q) items = items.filter((x) => x.hay.includes(q));
  $("list").replaceChildren(...items.map((x) => {
    const b = document.createElement("button");
    b.className = "card-row";
    b.innerHTML = `<span class="badge"></span><span class="meta"><b></b><small></small></span>`;
    b.querySelector(".badge").textContent = num(x.n);
    b.querySelector("b").textContent = x.label;
    b.querySelector("small").textContent = x.sub;
    b.onclick = () => { location.hash = x.hash; };
    return b;
  }));
}

function renderHome() {
  showList();
  const last = store.get("last");
  $("resume").hidden = !last;
  if (last) {
    const [ty, i] = last.split("/").slice(1);
    $("resume").textContent = t("resume", titleOf({ type: ty, n: +i }));
    $("resume").onclick = () => { location.hash = last; };
  }
}

/* ---------- التنقل بين الشاشات ---------- */
function route() {
  const h = location.hash;
  const m = h.match(/^#\/(p|s)\/(\d+)$/);
  const n = m && +m[2];
  view = m && n >= 1 && n <= (m[1] === "p" ? 604 : 114) ? { type: m[1], n } : null;
  startAt = null;
  screen = view ? "reader" : h === "#/downloads" ? "downloads" : h === "#/settings" ? "settings" : "home";
  for (const s of ["home", "downloads", "settings", "reader"]) $(s).hidden = s !== screen;
  const reading = screen === "reader";
  document.body.classList.toggle("reading", reading);
  $("bar").hidden = $("back").hidden = $("hide").hidden = !reading;
  $("hlogo").hidden = reading;
  $("menuBtn").hidden = reading;
  document.body.classList.remove("menu");
  document.querySelectorAll("#drawer [data-go]").forEach((b) =>
    b.classList.toggle("on", b.dataset.go === (screen === "downloads" ? "#/downloads" : screen === "settings" ? "#/settings" : "")));
  scrollTo(0, 0);
  if (reading) return renderReader();
  $("title").textContent = screen === "downloads" ? t("downloads") : screen === "settings" ? t("settings") : t("app");
  if (screen === "home") renderHome();
  else if (screen === "downloads") renderDownloads();
}

/* ---------- القارئ ---------- */
function renderReader() {
  store.set("last", location.hash);
  $("title").textContent = titleOf(view);
  const [from, to] = viewRange();
  segments = [];
  const box = $("text");
  box.replaceChildren();
  const add = (cls, text) => {
    const d = document.createElement("div");
    d.className = cls; d.textContent = text; box.append(d);
  };
  for (let i = from; i < to; i++) {
    const v = ayahs[i];
    let seg = segments.at(-1);
    if (!seg || seg.surah !== v.s) {
      segments.push((seg = { surah: v.s, fromAyah: v.a, toAyah: v.a }));
      if (v.a === 1) {
        add("surah-head", `سورة ${data.surahs[v.s - 1]}`);
        if (v.s !== 1 && v.s !== 9) add("basmala", ayahs[0].words.join(" "));
      }
    }
    seg.toAyah = v.a;
    v.words.forEach((w, j) => {
      const el = document.createElement("span");
      el.className = "w";
      el.textContent = w;
      el.dataset.k = `${v.s}:${v.a}:${j + 1}`;
      el.onclick = () => pick(v);
      box.append(el, " ");
    });
    const end = document.createElement("span");
    end.className = "num";
    end.textContent = `﴿${v.a.toLocaleString("ar-EG", { useGrouping: false })}﴾ `;
    box.append(end);
  }
  setStatus(t("idle"));
  refreshDlBtn();
}

const wordEl = (r) => $("text").querySelector(`[data-k="${key(r)}"]`);
const setStatus = (x) => { $("status").textContent = x; };

function pick(v) {
  if (run) return;
  startAt = { surah: v.s, ayah: v.a };
  $("text").querySelectorAll(".start").forEach((e) => e.classList.remove("start"));
  $("text").querySelectorAll(`[data-k^="${v.s}:${v.a}:"]`).forEach((e) => e.classList.add("start"));
  setStatus(t("startFrom", num(v.a)));
}

function viewRange() {
  if (view.type === "p") return [data.pages[view.n - 1] - 1, data.pages[view.n] - 1];
  return [firstOfSurah[view.n], firstOfSurah[view.n + 1] ?? ayahs.length];
}

/* ---------- الصفّارة ---------- */
let audio;
function alarm() {
  audio ??= new AudioContext();
  audio.resume();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "square";
  osc.frequency.value = 880;
  gain.gain.value = 0.25;
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.25);
  navigator.vibrate?.(300);
  document.body.classList.remove("flash");
  void document.body.offsetWidth;
  document.body.classList.add("flash");
}

/* ---------- التسميع ---------- */
let engine = null;
let run = null;   // جلسة التسميع الحالية
let busy = false;

function loadEngine() {
  engine ??= createTilawa({
    assetBase: new URL("v3/", location.href).href,   // كل الملفات من داخل التطبيق
    wasmPaths: new URL("v3/runtime/ort/", location.href).href,
    tier: __TIER__,
    telemetry: false,
    storage: { get: async () => null, put: async () => {}, delete: async () => {}, keys: async () => [] },
  }).catch((e) => { engine = null; throw e; });
  return engine;
}

async function start() {
  if (busy || run) return;
  stopPlay();
  busy = true;
  const prepared = prepareMicrophone();   // لازم تكون مباشرة داخل ضغطة الزر
  audio ??= new AudioContext();
  const hash = location.hash;
  try {
    setStatus(t("preparing"));
    const tilawa = await loadEngine();
    if (location.hash !== hash) return prepared.release();
    let index = 0;
    let fromAyah = segments[0].fromAyah;
    if (startAt) {
      index = segments.findIndex((s) => s.surah === startAt.surah);
      fromAyah = startAt.ayah;
    }
    $("text").querySelectorAll(".cur,.bad,.warn,.shown,.start").forEach((e) => e.classList.remove("cur", "bad", "warn", "shown", "start"));
    await listen(tilawa, index, fromAyah, new Map(), prepared);
  } catch (e) {
    prepared.release();
    setStatus(e?.reason === "denied" ? t("micDenied") : t("err", e?.message || e));
  } finally {
    busy = false;
  }
}

async function listen(tilawa, index, fromAyah, mistakes, prepared) {
  const seg = segments[index];
  const session = tilawa.startMemorization(
    { surah: seg.surah, fromAyah, toAyah: seg.toAyah },
    { confirm: { after: "next-word" }, minConfidence: 0 },
  );
  const lastAyah = ayahs[firstOfSurah[seg.surah] + seg.toAyah - 1];
  const me = { session, index, mistakes, mic: null, timer: null };

  session.subscribe((e) => {
    if (e.type === "position") {
      const w = e.observed[0]?.word;
      if (!w || e.state !== "locked") return;
      const el = wordEl(w);
      if (!el) return;
      $("text").querySelector(".cur")?.classList.remove("cur");
      el.classList.add("cur");
      // أظهر كل الكلمات حتى الكلمة الحالية (لوضع الإخفاء)
      for (const x of $("text").querySelectorAll(".w")) {
        const [s, a] = x.dataset.k.split(":").map(Number);
        if (s === seg.surah && a >= fromAyah) x.classList.add("shown");
        if (x === el) break;
      }
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      // وصل لآخر كلمة بالمقطع
      if (w.ayah === seg.toAyah && w.word === lastAyah.words.length && !me.timer)
        me.timer = setTimeout(() => finish(me, true), 2500);
    } else if (e.type === "checker") {
      const el = wordEl(e.location);
      if (e.state === "confirmed" || e.state === "suspected") {
        if (!mistakes.has(e.id)) alarm();
        mistakes.set(e.id, el);
        el?.classList.add("bad");
        el?.classList.remove("warn");
      } else if (e.state === "resolved" || e.state === "uncertain") {
        mistakes.delete(e.id);
        el?.classList.remove("bad", "warn");
      }
      if (run === me) setStatus(t("listening", num(mistakes.size)));
    }
  });

  run = me;
  try {
    me.mic = await tilawa.listen(session, { prepared });
  } catch (err) {
    run = null;
    session.dispose();
    throw err;
  }
  if (run !== me) return me.mic.stop();
  $("mic").classList.add("on");
  setStatus(t("listening", num(mistakes.size)));
  navigator.wakeLock?.request("screen").then((l) => { me.lock = l; }, () => {});
}

async function finish(me = run, completed = false) {
  if (!me || run !== me) return;
  run = null;
  clearTimeout(me.timer);
  $("mic").classList.remove("on");
  me.lock?.release().catch(() => {});
  await me.mic?.stop();
  me.session.dispose();
  if (completed && me.index + 1 < segments.length) {
    // الصفحة فيها أكثر من سورة: كمّل للسورة التالية
    const next = me.index + 1;
    return listen(await loadEngine(), next, segments[next].fromAyah, me.mistakes)
      .catch((e) => setStatus(t("err", e.message)));
  }
  setStatus(me.mistakes.size ? t("doneMistakes", num(me.mistakes.size)) : t("doneClean"));
}

/* ---------- التخزين المحلي للصوت ---------- */
const CDN = "https://cdn.islamic.network/quran/audio";
const BITRATES = [64, 128];   // نجرّب الأخف أولاً
const urlOf = (rec, n, br) => `${CDN}/${br}/${rec}/${n}.mp3`;

const idb = new Promise((res) => {
  try {
    const r = indexedDB.open("audio", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("a");
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  } catch { res(null); }
});
const dbReq = async (mode, fn) => {
  const db = await idb;
  if (!db) throw new Error("storage unavailable");
  return new Promise((res, rej) => {
    const tx = db.transaction("a", mode);
    const q = fn(tx.objectStore("a"));
    tx.oncomplete = () => res(q?.result);
    tx.onerror = tx.onabort = () => rej(tx.error);
  });
};
const dbGet = (k) => dbReq("readonly", (o) => o.get(k)).catch(() => null);
const dbPut = (k, v) => dbReq("readwrite", (o) => o.put(v, k));
async function dbScan(range) {
  const db = await idb;
  const sizes = new Map();
  if (!db) return sizes;
  return new Promise((res) => {
    const q = db.transaction("a").objectStore("a").openCursor(range);
    q.onsuccess = () => {
      const c = q.result;
      if (!c) return res(sizes);
      sizes.set(String(c.key), c.value?.size || 0);
      c.continue();
    };
    q.onerror = () => res(sizes);
  });
}
const sizeCache = {};   // القارئ → Map(رقم الآية العام → الحجم)
async function sizesOf(rec) {
  if (!sizeCache[rec]) {
    const raw = await dbScan(IDBKeyRange.bound(`${rec}:`, `${rec}:\uffff`));
    sizeCache[rec] = new Map([...raw].map(([k, v]) => [+k.split(":")[1], v]));
  }
  return sizeCache[rec];
}
async function dbTotal() {
  let sum = 0;
  for (const v of (await dbScan()).values()) sum += v;
  return sum;
}
async function dbDelete(rec, nums) {
  const db = await idb;
  if (!db) return;
  await new Promise((res) => {
    const tx = db.transaction("a", "readwrite");
    const o = tx.objectStore("a");
    nums.forEach((n) => o.delete(`${rec}:${n}`));
    tx.oncomplete = tx.onerror = tx.onabort = res;
  });
  const sizes = await sizesOf(rec);
  nums.forEach((n) => sizes.delete(n));
}

/* ---------- القرّاء ---------- */
const currentReciter = () => (RECITERS.some((r) => r[0] === store.get("reciter")) ? store.get("reciter") : RECITERS[0][0]);
function fillReciters() {
  document.querySelectorAll("select.reciter").forEach((sel) => {
    sel.replaceChildren(...RECITERS.map(([id, ar, en]) => new Option(lang === "ar" ? ar : en, id)));
    sel.value = currentReciter();
    sel.onchange = () => setReciter(sel.value);
  });
}
function setReciter(id) {
  store.set("reciter", id);
  document.querySelectorAll("select.reciter").forEach((s) => { s.value = id; });
  stopPlay();
  refreshDlBtn();
  if (screen === "downloads") renderDownloads();
}

/* ---------- الاستماع ---------- */
const pa = new Audio();
let playing = null;
function setPlayUI(on) { icon($("play"), on ? "pause" : "play"); $("play").classList.toggle("on", on); }
function markPlaying(v) {
  $("text").querySelectorAll(".play").forEach((e) => e.classList.remove("play"));
  const els = $("text").querySelectorAll(`[data-k^="${v.s}:${v.a}:"]`);
  els.forEach((e) => e.classList.add("play"));
  els[0]?.scrollIntoView({ block: "center", behavior: "smooth" });
}
function stopPlay() {
  const me = playing;
  playing = null;
  pa.onended = pa.onerror = null;
  pa.pause();
  me?.abort?.();
  setPlayUI(false);
  $("text").querySelectorAll(".play").forEach((e) => e.classList.remove("play"));
}
async function playOne(i, me) {
  markPlaying(ayahs[i]);
  const rec = currentReciter();
  const blob = await dbGet(`${rec}:${i + 1}`);
  const local = blob ? URL.createObjectURL(blob) : null;
  return new Promise((resolve) => {
    me.abort = () => resolve(false);
    let tried = 0;
    const next = () => (tried < BITRATES.length ? urlOf(rec, i + 1, BITRATES[tried++]) : null);
    pa.onended = () => { if (local) URL.revokeObjectURL(local); resolve(true); };
    pa.onerror = () => {
      const u = local ? null : next();
      if (u) { pa.src = u; pa.play().catch(() => {}); return; }
      setStatus(t("audioFail"));
      resolve(false);
    };
    pa.src = local || next();
    pa.play().catch(() => {});
  });
}
async function togglePlay() {
  if (run) return setStatus(t("stopMicFirst"));
  if (playing) return stopPlay();
  const [from, to] = viewRange();
  let i = from;
  if (startAt) i = Math.max(from, Math.min(to - 1, firstOfSurah[startAt.surah] + startAt.ayah - 1));
  const me = (playing = {});
  setPlayUI(true);
  setStatus(t("playing"));
  for (; i < to && playing === me; i++) if (!(await playOne(i, me))) break;
  if (playing === me) { stopPlay(); setStatus(t("playDone")); } else if (playing === null) setPlayUI(false);
}

/* ---------- التنزيل ---------- */
let job = null;        // { rec, surah, stop, done, total }
let allCtl = null;     // تنزيل كل السور

async function fetchAyah(rec, n) {
  for (const br of BITRATES) {
    try { const r = await fetch(urlOf(rec, n, br)); if (r.ok) return await r.blob(); } catch {}
  }
  return null;
}

function surahStat(rec, s) {
  const sizes = sizeCache[rec] || new Map();
  let c = 0, b = 0;
  for (let i = 0; i < cnt[s]; i++) {
    const z = sizes.get(firstOfSurah[s] + i + 1);
    if (z != null) { c++; b += z; }
  }
  return { c, b };
}

async function startJob({ rec, surah = null, from, to }) {
  if (job) return "busy";
  const sizes = await sizesOf(rec);
  const todo = [];
  for (let i = from; i < to; i++) if (!sizes.has(i + 1)) todo.push(i);
  const me = (job = { rec, surah, stop: false, done: 0, total: todo.length });
  refreshDlBtn();
  if (surah) updateRow(surah);
  let failed = false, error = null, next = 0;
  const worker = async () => {
    while (!me.stop && !failed) {
      const j = next++;
      if (j >= todo.length) return;
      const i = todo[j];
      const blob = await fetchAyah(rec, i + 1);
      if (!blob) { failed = true; return; }
      try { await dbPut(`${rec}:${i + 1}`, blob); } catch (e) { failed = true; error = e; return; }
      sizes.set(i + 1, blob.size);
      me.done++;
      if (screen === "reader") setStatus(t("dlProgress", num(me.done), num(me.total)));
      if (screen === "downloads") updateRow(ayahs[i].s);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  job = null;
  refreshDlBtn();
  if (screen === "downloads") { for (const s of new Set(todo.map((i) => ayahs[i].s))) updateRow(s); updateSummary(); }
  if (error) setStatus(t("dlStorage", error?.message || error));
  return failed ? "fail" : me.stop ? "stopped" : "ok";
}

async function refreshDlBtn() {
  const b = $("dl");
  if (job) { icon(b, "stop"); b.classList.add("on"); b.classList.remove("done"); return; }
  b.classList.remove("on");
  if (!view) return;
  const sizes = await sizesOf(currentReciter());
  const [from, to] = viewRange();
  let all = true;
  for (let i = from; i < to; i++) if (!sizes.has(i + 1)) { all = false; break; }
  b.classList.toggle("done", all);
  icon(b, all ? "check" : "download");
}

$("dl").onclick = async () => {
  if (job) { job.stop = true; return; }
  const [from, to] = viewRange();
  const r = await startJob({ rec: currentReciter(), from, to });
  if (r === "ok") setStatus(t("dlDone"));
  else if (r === "stopped") setStatus(t("dlStopped"));
  else if (r === "fail") setStatus(t("dlFail"));
};

/* ---------- شاشة التحميلات ---------- */
function fillRow(d, s) {
  const rec = currentReciter();
  const st = surahStat(rec, s);
  const active = job && job.surah === s && job.rec === rec;
  const complete = st.c === cnt[s];
  d.classList.toggle("done", complete);
  d.classList.toggle("busy", !!active);
  d.querySelector(".badge").textContent = num(s);
  d.querySelector("b").textContent = sname(s);
  d.querySelector("small").textContent = active ? t("dlProgress", num(job.done), num(job.total))
    : complete ? `${t("dlDoneLabel")} · ${fmt(st.b)}`
    : st.c ? `${t("partial", num(st.c), num(cnt[s]))} · ${fmt(st.b)}`
    : `${num(cnt[s])} ${t("ayahsWord")} · ${t("notDl")}`;
  icon(d.querySelector("button"), active ? "stop" : complete ? "trash" : "download");
  d.querySelector(".bar").style.width = active && job.total ? `${(100 * job.done) / job.total}%` : "0";
}
function updateRow(s) {
  const d = document.querySelector(`.dl-row[data-s="${s}"]`);
  if (d) fillRow(d, s);
}
function dlRow(s) {
  const d = document.createElement("div");
  d.className = "dl-row";
  d.dataset.s = s;
  d.innerHTML = `<span class="badge"></span><div class="meta"><b></b><small></small></div><button><svg><use href="#i-download"/></svg></button><i class="bar"></i>`;
  d.querySelector("button").onclick = () => onRow(s);
  fillRow(d, s);
  return d;
}
async function renderDownloads() {
  await sizesOf(currentReciter());
  if (screen !== "downloads") return;
  $("dlList").replaceChildren(...Array.from({ length: 114 }, (_, k) => dlRow(k + 1)));
  updateSummary();
}
async function updateSummary() {
  const rec = currentReciter();
  await sizesOf(rec);
  let full = 0, bytes = 0;
  for (let s = 1; s <= 114; s++) { const st = surahStat(rec, s); bytes += st.b; if (st.c === cnt[s]) full++; }
  const total = await dbTotal();
  if (screen !== "downloads") return;
  $("dlSummary").textContent = t("summary", num(full), fmt(bytes), fmt(total));
  $("dlAll").textContent = allCtl ? t("stopAll") : t("dlAll");
}
async function onRow(s) {
  const rec = currentReciter();
  if (job) { if (job.surah === s) job.stop = true; return; }
  const st = surahStat(rec, s);
  if (st.c === cnt[s]) {
    if (!confirm(t("confirmDel", sname(s)))) return;
    await dbDelete(rec, Array.from({ length: cnt[s] }, (_, i) => firstOfSurah[s] + i + 1));
    updateRow(s); updateSummary(); refreshDlBtn();
    return;
  }
  await startJob({ rec, surah: s, from: firstOfSurah[s], to: firstOfSurah[s] + cnt[s] });
  updateRow(s);
}
$("dlAll").onclick = async () => {
  if (allCtl) { allCtl.stop = true; if (job) job.stop = true; return; }
  if (job || !confirm(t("confirmAll"))) return;
  const rec = currentReciter();
  const ctl = (allCtl = { stop: false });
  updateSummary();
  for (let s = 1; s <= 114 && !ctl.stop; s++) {
    if (surahStat(rec, s).c === cnt[s]) continue;
    const r = await startJob({ rec, surah: s, from: firstOfSurah[s], to: firstOfSurah[s] + cnt[s] });
    if (r === "fail" || r === "busy") break;
  }
  allCtl = null;
  updateSummary();
};
$("delAll").onclick = async () => {
  if (job || !confirm(t("confirmDelAll"))) return;
  const rec = currentReciter();
  await dbDelete(rec, [...(await sizesOf(rec)).keys()]);
  renderDownloads();
  refreshDlBtn();
};

/* ---------- الإعدادات ---------- */
const seg = (el, opts, cur, set) =>
  el.replaceChildren(...opts.map(([v, label]) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.classList.toggle("on", v === cur);
    b.onclick = () => set(v);
    return b;
  }));
function buildSegs() {
  seg($("segLang"), [["ar", "العربية"], ["en", "English"]], lang, (v) => { lang = v; store.set("lang", v); applyLang(); });
  seg($("segTheme"), [["auto", t("themeAuto")], ["light", t("themeLight")], ["dark", t("themeDark")]],
    store.get("theme") || "auto", (v) => { store.set("theme", v); applyTheme(); buildSegs(); });
}
const applyTheme = () => { document.documentElement.dataset.theme = store.get("theme") || "auto"; };
const setSize = (px) => {
  px = Math.min(48, Math.max(20, px));
  document.documentElement.style.setProperty("--size", `${px}px`);
  $("sizeRange").value = px;
  store.set("size", px);
};
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-i]").forEach((el) => { el.textContent = t(el.dataset.i); });
  document.querySelectorAll("[data-ph]").forEach((el) => { el.placeholder = t(el.dataset.ph); });
  document.title = t("app");
  fillReciters();
  buildSegs();
  renderAuth();
  route();
}

/* ---------- الأزرار ---------- */
function go(delta) {
  if (!view) return;
  const max = view.type === "p" ? 604 : 114;
  const n = Math.min(max, Math.max(1, view.n + delta));
  location.replace(`#/${view.type}/${n}`);
}
$("mic").onclick = () => (run ? finish() : start());
$("play").onclick = togglePlay;
$("back").onclick = () => { location.hash = ""; };
$("prev").onclick = () => go(-1);
$("next").onclick = () => go(1);
$("bigger").onclick = () => setSize((+store.get("size") || 28) + 2);
$("smaller").onclick = () => setSize((+store.get("size") || 28) - 2);
$("sizeRange").oninput = (e) => setSize(+e.target.value);
$("hide").onclick = () => {
  const on = $("text").classList.toggle("hiding");
  $("hide").classList.toggle("on", on);
  icon($("hide"), on ? "eyeoff" : "eye");
};
$("q").oninput = (e) => { query = e.target.value; showList(); };
document.querySelectorAll("#tabs button").forEach((b) => { b.onclick = () => { tab = b.dataset.tab; showList(); }; });
document.querySelectorAll("#drawer [data-go]").forEach((b) => { b.onclick = () => { document.body.classList.remove("menu"); if (location.hash === b.dataset.go || (!location.hash && !b.dataset.go)) return route(); location.hash = b.dataset.go; }; });
$("menuBtn").onclick = () => document.body.classList.add("menu");
$("scrim").onclick = () => document.body.classList.remove("menu");
addEventListener("hashchange", () => { finish(); stopPlay(); route(); });

/* ---------- الحساب وتسجيل الدخول ---------- */
// الحساب محفوظ على الجهاز فقط (كلمة السر بتتخزن مشفّرة بـ PBKDF2 ولا تنحفظ نصاً)
const enc = new TextEncoder();
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const ITER = 200000;
async function hashPass(pass, salt, iter = ITER) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, key, 256)));
}
const getAcct = () => { try { return JSON.parse(store.get("acct")); } catch { return null; } };
async function saveAcct(name, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  store.set("acct", JSON.stringify({ name, salt: b64(salt), hash: await hashPass(pass, salt), iter: ITER }));
}
async function verifyPass(pass) {
  const a = getAcct();
  return !!a && (await hashPass(pass, unb64(a.salt), a.iter)) === a.hash;
}
const retext = (el) => { el.textContent = t(el.dataset.i); };
function lockWait() { return Math.ceil(((+store.get("lockUntil") || 0) - Date.now()) / 1000); }
// يسجّل محاولة غلط؛ بعد 5 محاولات ينتظر 30 ثانية
function failAttempt() {
  const f = (+store.get("fails") || 0) + 1;
  if (f >= 5) { store.set("fails", "0"); store.set("lockUntil", String(Date.now() + 30000)); return t("errLocked", 30); }
  store.set("fails", String(f));
  return t("errWrong");
}
function renderAuth() {
  const a = getAcct();
  const create = !a;
  $("authTitle").dataset.i = create ? "acctTitleNew" : "acctTitleLogin";
  $("authGo").dataset.i = create ? "acctCreate" : "acctLogin";
  retext($("authTitle")); retext($("authGo"));
  $("authName").readOnly = !create;
  if (!create) $("authName").value = a.name;
  $("authPass2").hidden = !create;
  $("authForgot").hidden = create;
  $("authPass").autocomplete = create ? "new-password" : "current-password";
  $("authMsg").textContent = "";
  if (a) {
    $("dName").textContent = a.name;
    $("dAvatar").textContent = [...a.name][0] || "";
    $("acctNameShow").textContent = a.name;
  }
}
function unlock(remember) {
  store.set("sess", remember ? "1" : "");
  document.documentElement.classList.remove("locked");
  $("authPass").value = $("authPass2").value = "";
  renderAuth();
}
function logout() {
  store.set("sess", "");
  document.body.classList.remove("menu");
  finish(); stopPlay();
  document.documentElement.classList.add("locked");
  renderAuth();
}
$("authForm").onsubmit = async (e) => {
  e.preventDefault();
  const msg = $("authMsg");
  const wait = lockWait();
  if (wait > 0) return void (msg.textContent = t("errLocked", wait));
  const pass = $("authPass").value;
  if (!getAcct()) {
    const name = $("authName").value.trim();
    if (!name) return void (msg.textContent = t("errName"));
    if (pass.length < 6) return void (msg.textContent = t("errShortPass"));
    if (pass !== $("authPass2").value) return void (msg.textContent = t("errMismatch"));
    await saveAcct(name, pass);
  } else if (!(await verifyPass(pass))) {
    return void (msg.textContent = failAttempt());
  }
  store.set("fails", "0");
  unlock($("authRemember").checked);
};
$("authForgot").onclick = () => {
  if (!confirm(t("acctResetConfirm"))) return;
  store.set("acct", ""); store.set("sess", ""); $("authName").value = "";
  renderAuth();
};
$("authLang").onclick = () => { lang = lang === "ar" ? "en" : "ar"; store.set("lang", lang); applyLang(); };
$("logoutBtn").onclick = logout;
$("logoutBtn2").onclick = logout;
$("pwGo").onclick = async () => {
  const m = $("pwMsg");
  m.classList.remove("ok");
  const wait = lockWait();
  if (wait > 0) return void (m.textContent = t("errLocked", wait));
  const next = $("pwNew").value;
  if (!(await verifyPass($("pwCur").value))) return void (m.textContent = failAttempt());
  if (next.length < 6) return void (m.textContent = t("errShortPass"));
  if (next !== $("pwNew2").value) return void (m.textContent = t("errMismatch"));
  await saveAcct(getAcct().name, next);
  store.set("fails", "0");
  $("pwCur").value = $("pwNew").value = $("pwNew2").value = "";
  m.classList.add("ok");
  m.textContent = t("acctChanged");
};

applyTheme();
setSize(+store.get("size") || 28);
applyLang();


/* ---------- التحديث ---------- */
// بعد كل بناء على GitHub بينزل إصدار جديد (Release). التطبيق بيفحصه عند الفتح، وإذا في أحدث بيطلع شريط "حدّث"
// والتحديث بينزّل فوق النسخة القديمة بدون حذف (نفس التوقيع + رقم إصدار أكبر)
$("ver").textContent = __BUILD__ !== "0" ? `v${__VERSION__} (${__BUILD__})` : "";
async function checkUpdate() {
  if (!__REPO__ || __BUILD__ === "0" || /Electron/.test(navigator.userAgent)) return;
  try {
    const r = await fetch(`https://api.github.com/repos/${__REPO__}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
    if (!r.ok) return;
    const rel = await r.json();
    const n = Number(String(rel.tag_name).replace(/\D/g, ""));
    const apk = rel.assets?.find((a) => /\.apk$/i.test(a.name));
    if (!apk || !(n > Number(__BUILD__))) return;
    $("update").hidden = false;
    $("updateBtn").onclick = async () => {
      try { await Browser.open({ url: apk.browser_download_url }); } catch { window.open(apk.browser_download_url, "_blank"); }
    };
    $("updateX").onclick = () => { $("update").hidden = true; };
  } catch {}
}
checkUpdate();
