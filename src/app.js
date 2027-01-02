import { isBehind, isCoherent, gate, skippedWords, clipStart, jumpedAhead, frontier } from "./follow.js";
import { createFlags, createReporter, FEATURES } from "./flags.js";
import { createSupport, createInbox } from "./support.js";
import { ask, tell, colorSelects } from "./ui.js";
import { createSurahStats } from "./surah-stats.js";
import { diagAttach } from "./diag.js";
import { liveUpdate, otaStaged, applyOta, appReady } from "./update.js";
import { createWird } from "./wird.js";
import { createReview } from "./review.js";
import { createFeedback } from "./feedback.js";
import { createTilawa, prepareMicrophone } from "@tilawa/core/web"; 
import { Browser } from "@capacitor/browser";
import { Share } from "@capacitor/share";
import * as A from "./auth.js";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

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
    app: "رتل مع الاغا", sub: "سمّع من حفظك وتلقَّ تصحيحاً فورياً",
    surahs: "السور", juz: "الأجزاء", pages: "الصفحات", search: "ابحث…",
    resume: (x) => `متابعة: ${x}`, navQuran: "المصحف", navDl: "التحميلات", navWird: "الورد اليومي", navSet: "الإعدادات",
    surahWord: "سورة", juzWord: "الجزء", pageWord: "صفحة", ayahsWord: "آية", meccan: "مكية", medinan: "مدنية",
    prev: "السابق", next: "التالي", updateTitle: "في نسخة جديدة من التطبيق", updateBtn: "حدّث",
    menu: "القائمة", acctSection: "الحساب", acctTitleNew: "إنشاء حساب", acctTitleLogin: "تسجيل الدخول",
    acctName: "اسم المستخدم", acctPass: "كلمة السر", acctPass2: "أعد كتابة كلمة السر", acctLogin: "دخول",
    acctRemember: "تذكرني على هذا الجهاز", acctForgot: "نسيت كلمة السر؟", spamNote: "إذا لم يصلك الرمز تحقق من الرسائل غير المرغوب فيها (Spam).",
    errShortPass: "كلمة السر لازم تكون 6 أحرف على الأقل", errMismatch: "كلمتا السر مو متطابقتين",
    errWrong: "اسم المستخدم أو كلمة السر غلط", 
    acctCurrent: "كلمة السر الحالية", acctNew: "كلمة السر الجديدة", acctChange: "تغيير كلمة السر", acctChanged: "تم تغيير كلمة السر ✓", acctLogout: "تسجيل الخروج",
    tashTitle: "كشف أخطاء التشكيل والنطق",tashHint: "«تشكيل» يفحص الفتحة والكسرة والضمة والشدة والمد والأحرف المتشابهة (ق/ك، س/ص، ت/ط…). «تجويد» (الغنة والقلقلة والتفخيم) قيد الصيانة. اللون البرتقالي يعني ملاحظة، وهو مساعد للتدريب وليس بديلاً عن المعلّم.",
    tashOff: "مطفي", tashVowels: "تشكيل", tashFull: "تجويد",
    more: "عرض المزيد", myMistakes: "كل أخطائي", errMem: "خطأ حفظ", errMemWrong: "قلت الكلمة غلط", errOmitted: "نسيت الكلمة", errAdded: "زدت كلام هون", errSkipped: "نطّيت الكلمة", tashShort: "خطأ في الحركة (فتحة/كسرة/ضمة)", tashLong: "خطأ في المد أو حرف العلة", tashShadda: "الشدة ناقصة", tashMadd: "المد أقصر من اللازم", tashGhunna: "الغنة", tashQalqala: "القلقلة", tashTafkheem: "التفخيم/الترقيق", tashGeneric: "خطأ في النطق", tashLvlTitle: "دقة كشف التشكيل", tashLvlSharp: "حاد", tashLvlNormal: "عادي", tashLvlCalm: "هادي",
    tashLvlHint: "«حاد» بيلقط أخطاء أكتر بس ممكن يغلّط أحياناً. «هادي» ما بيحكم إلا لما يكون متأكد. «عادي» بينهم. غيّر وجرّب بقراءتك.", navShare: "مشاركة التطبيق",
    tashMaddDetail: (h, w) => `مدّيته ≈ ${h} حركة والمطلوب ${w}`, tashMissing: (x) => `نقصت: ${x}`, tashExtra: (x) => `زيادة: ${x}`, tashSwap: (got, want) => `قلت ${got} بدل ${want}`,
    tashCount: (n) => `${n} ملاحظة تشكيل`,
    pickFrom: "ابدأ من آية", pickTo: "وقّف عند آية", pickSearch: "ابحث…", pickNone: "ما في نتائج", tashNoVerifier: "كشف التشكيل متوقف: نموذج التحقق ما انحمّل (جرّب إعادة التشغيل مع النت)",
    sensTitle: "سرعة كشف الغلط",sensHint: "سريع: بيزمّر أول ما يشك. متوازن: بيزمّر لما يتأكد شوي. دقيق: بيزمّر بعد التأكيد الكامل، أبطأ وأضمن.",
    sensFast: "سريع", sensMid: "متوازن", sensSlow: "دقيق", sensSaved: "تم حفظ سرعة كشف الخطأ، وتُطبّق على جلسة التسميع التالية.", sensNext: "سيتم تطبيق السرعة الجديدة بعد إيقاف التسميع وبدء جلسة جديدة.",
    micFind: "ابحث بالقراءة", findListen: "اقرأ آية وبدي أدلّك عليها… (اضغط الزر للإلغاء)", findStopLbl: "إيقاف البحث", findPrep: "عم يجهز المحرك…",
    jumpMsg: "⚠ انتقلت لآية ثانية! رجّع لمكانك", errNow: "فوراً", errEnd: "بعد الإيقاف", errModeNext: "الوضع الجديد بينطبق من جلسة التسميع الجاية.",
    errNowHint: "الأخطاء بتظهر وقت ما تغلط.", errEndHint: "الأخطاء بتظهر كلها بعد ما توقف التسميع.",
    listeningEnd: "عم يسمعك… بقلك أخطاءك بعد ما توقف",
    findTimeout: "تأخر تجهيز البحث. أوقفنا المحاولة؛ جرّب مرة ثانية.", findCancelled: "تم إلغاء البحث بالقراءة.",
    wrongReading: "تنبيه: ابتعدت القراءة عن المقطع المحدد. أبقينا التحديد بمكانه حتى لا نقفز إلى آية متشابهة.",
    startTimeout: "تأخر تشغيل محرك التسميع. أوقفنا المحاولة؛ تحقق من الاتصال أو أعد المحاولة.",
    startCancelled: "تم إلغاء تجهيز التسميع.",
    findDone: (s, a) => `لقيتها: ${s} آية ${a}`, 
    gSetSub: "حسابك جاهز. عيّن كلمة سر لتقدر تدخل فيها كمان بدون جوجل", skipPw: "لاحقاً",
    fontColor: "لون الخط", fontColorReset: "الافتراضي", allahRed: "اسم الجلالة بالأحمر", allahRedHint: "يلوّن «الله» وما التصق به مثل «والله» و«بالله» بلون أحمر غامق",
    compat: "وضع التوافق للجوالات الضعيفة", compatHint: "بيخلّي التسميع أخف وأسرع (بيفحص على فترات أبعد وبيوقف تنبيه الانتقال لسورة تانية). أخطاء الحفظ والتشكيل بتضل تنكشف. شغّله إذا التسميع بطيء أو بيعلّق.", compatTash: "فحص التشكيل والتجويد بوضع التوافق", compatTashHint: "إذا الجوال لسا بيعلّق، طفّيه",
    idle: "اضغط المايك وابدأ القراءة، أو المس آية لتبدأ منها",
    startFrom: (a) => `البداية من الآية ${a} — اضغط المايك أو ▶`,
    preparing: "عم يجهز المحرك…", listening: (n) => `عم يسمعك… الأخطاء: ${n}`,
    micDenied: "يلزم السماح للتطبيق باستخدام الميكروفون", err: (m) => `خطأ: ${m}`,
    doneMistakes: (n) => `انتهى. الأخطاء: ${n} (بالأحمر)`, doneClean: "انتهى. ما في أخطاء مؤكدة 👍",
    stopMicFirst: "أوقف المايك أولاً", playing: "استماع… اضغط ⏸ للإيقاف", playDone: "انتهى الاستماع",
    audioFail: "تعذّر تشغيل الصوت. تأكد من النت، أو نزّل السورة من التحميلات للاستماع بدون نت",
    dlProgress: (d, n) => `تنزيل… ${d} / ${n}`, dlDone: "تم التنزيل ✓ صار يشتغل بدون نت", dlStopped: "توقف التنزيل",
    dlFail: "فشل التنزيل. تأكد من النت وجرّب مرة ثانية", dlStorage: (m) => `خطأ بالتخزين: ${m}`,
    downloads: "التحميلات", settings: "الإعدادات", reciter: "القارئ", speed: "سرعة التلاوة",
    summary: (c, b, tot) => `السور المنزّلة لهذا القارئ: ${c} / ${num(114)}\nحجمها: ${b}\nكل التحميلات على الجهاز: ${tot}`,
    dlAll: "تنزيل الكل", stopAll: "إيقاف", delAll: "حذف المنزَّل",
    confirmAll: "رح ينزّل القرآن كامل لهذا القارئ، وممكن يوصل لمئات الميغابايت. تكمّل؟",
    confirmDelAll: "تحذف كل تحميلات هذا القارئ؟", confirmDel: (x) => `تحذف تحميل سورة ${x}؟`,
    notDl: "غير منزّلة", dlDoneLabel: "منزّلة ✓", partial: (c, n) => `${c} / ${n} آية`, mb: "ميغا",
    offlineHint: "الأصوات المنزّلة تشتغل بدون إنترنت.",
    language: "اللغة", theme: "المظهر", themeAuto: "تلقائي", themeLight: "فاتح", themeDark: "داكن",
    textSize: "حجم الخط",
    resumeAt: (s, a) => `متابعة: ${s} · آية ${a}`,
    rangeFrom: "من آية", rangeTo: "إلى آية", markHere: "علّم هون", forceTitle: "لازم تحدّث التطبيق", forceText: "في إصدار جديد ضروري. حدّث حتى تقدر تكمّل.", autoNext: "قلب الصفحة تلقائياً", autoNextOn: "لما تخلّص الصفحة بننتقل للتالية لحالنا. انتظر الإشارة وكمّل.", autoNextOff: "الانتقال التلقائي مطفي",
    rangeStatus: (a, b) => `النطاق: من ${a} إلى ${b} — اضغط المايك أو ▶`,
    marked: (a) => `تم وضع علامة القراءة عند الآية ${a} 🔖`, unmarked: "تمت إزالة العلامة",
    autoMark: "علامة القراءة التلقائية", autoMarkHint: "بتنحط لحالها عند آخر آية وصلت لها لما توقف التسميع أو الاستماع",
    noAcct: "بدون حساب", email: "البريد الإلكتروني", loginByCode: "الدخول بكود التحقق",
    sendCode: "إرسال الكود", verify: "تأكيد", codePh: "كود التحقق", resend: "إعادة إرسال الكود",
    resendIn: (s) => `إعادة الإرسال بعد ${s} ثانية`, codeResent: "تم إرسال الكود من جديد",
    codeSent: (e) => `أرسلنا كود التحقق إلى ${e}`, or: "أو", google: "المتابعة بحساب جوجل",
    createAcct: "إنشاء حساب جديد", authBackTxt: "رجوع", gWait: "كمّل تسجيل الدخول بالمتصفح…",
    titleReset: "استعادة كلمة السر", titleCode: "الدخول بكود التحقق", titleCodeEnter: "أدخل كود التحقق", titleSetPw: "عيّن كلمة السر",
    subSignup: "اكتب بريدك وبنبعتلك كود تحقق", subReset: "اكتب بريدك وبنبعتلك كود لتعيين كلمة سر جديدة",
    subCode: "اكتب بريدك وبنبعتلك كود للدخول", subSet: "آخر خطوة: اختار اسم وكلمة سر لحسابك", savePass: "حفظ ودخول",
    errEmail: "اكتب بريد إلكتروني صحيح", errCode: "الكود غلط أو انتهت صلاحيته", errNet: "ما في اتصال بالنت",
    errRate: "طلبات كتير. استنى شوي وجرّب من جديد", errSame: "كلمة السر الجديدة نفس القديمة",
    errDesktopOld: "دخول جوجل على الكمبيوتر بدو آخر نسخة من التطبيق", errGTimeout: "انتهى وقت الانتظار. جرّب مرة ثانية", errGCancel: "تم إلغاء الدخول بجوجل. جرّب مرة ثانية",    navSabr: "السبر", sabrIntro: "اختر الأجزاء أو السورة وعدد الأخطاء المسموح بها. في السبر الصوتي يتلو الشيخ آيةً وتُكمل أنت بصوتك، فيستمع التطبيق إليك ويحتسب أخطاءك ثم يعرض النتيجة من ١٠٠.",
    sabrScope: "المقطع المطلوب", sabrJuzMode: "الأجزاء", sabrFromJuz: "من الجزء", sabrToJuz: "إلى الجزء", sabrFromPage: "من الصفحة", sabrToPage: "إلى الصفحة",
    sabrScopeInfo: (n, p1, p2) => `يضمّ المقطع ${num(n)} آية، من الصفحة ${p1} إلى الصفحة ${p2}`, sabrMist: "عدد الأخطاء المسموح بها", sabrMistHint: "إذا تجاوزت أخطاؤك هذا العدد فلن تُعدّ ناجحًا.",
    sabrStop: "إنهاء السبر عند تجاوز الأخطاء المسموحة", sabrStopHint: "يتوقف السبر فور تجاوز الحدّ المسموح، وتُحتسب الأسئلة المتبقية خاطئة.",
    sabrCount: "عدد الأسئلة", sabrStart: "ابدأ السبر", sabrErrFew: "المقطع قصير جداً، يُرجى توسيع النطاق",
    sabrQNext: "ما الآية التي تلي هذه الآية؟", sabrQPrev: "ما الآية التي تسبق هذه الآية؟", sabrQComplete: "أكمل الآية", sabrQSurah: "في أي سورة وردت هذه الآية؟",
    sabrQ: (i, n) => `السؤال ${num(i)} من ${num(n)}`, sabrMistCount: (w, a) => `الأخطاء: ${num(w)} من ${num(a)}`, sabrEnd: "إنهاء", sabrConfirmEnd: "هل تريد إنهاء السبر؟ لن تُحفظ النتيجة.",
    sabrRight: "إجابة صحيحة", sabrWrong: "إجابة غير صحيحة — الإجابة الصحيحة باللون الأخضر", sabrOver: "تجاوزتَ عدد الأخطاء المسموح به، وقد انتهى السبر.", sabrNextQ: "السؤال التالي", sabrSeeResult: "عرض النتيجة",
    sabrOutOf: "من ١٠٠", sabrPass: "اجتزتَ الاختبار بنجاح", sabrFail: "لم تجتز الاختبار، يُرجى المحاولة مرة أخرى",
    sabrStatRight: "صحيحة", sabrStatWrong: "خاطئة", sabrStatSkipped: "لم تُطرح", sabrStatAllowed: "المسموح",
    sabrEarly: (n) => `انتهى السبر مبكراً، واحتُسبت الأسئلة المتبقية (${num(n)}) أخطاءً.`,
    sabrReview: "الأسئلة التي أخطأت فيها", sabrYourAns: "إجابتك", sabrCorrectAns: "الإجابة الصحيحة", sabrAgain: "إعادة السبر", sabrNew: "سبر جديد",
    sabrKindLbl: "نوع السبر", sabrKindVoice: "صوتي 🎤", sabrKindMcq: "اختيار من متعدد",
    sabrKindVoiceHint: "يتلو الشيخ آيةً وتُكمل أنت بصوتك. يتطلب ذلك ميكروفونًا.", sabrKindMcqHint: "أسئلة بخيارات للإجابة، دون حاجة إلى ميكروفون.",
    sabrSurahMode: "سورة", sabrSurah: "اختر السورة", sabrPagesQ: "من أي صفحة إلى أي صفحة؟",
    sabrPagesHint: (lo, hi) => `الصفحات المتاحة: من ${lo} إلى ${hi}. اترك القيم كما هي لتشمل كل الأجزاء المختارة.`,
    sabrReciter: "الشيخ (القارئ)", sabrQLen: "مستوى الصعوبة",
    sabrQShort: "سهل", sabrQMid: "متوسط", sabrQLong: "صعب",
    sabrQLenHint: (k) => ({ short: "تُكمل بعد الشيخ نحو ٦ إلى ٨ أسطر.", mid: "تُكمل بعد الشيخ نحو ثلاثة أرباع الصفحة إلى صفحة.", long: "تُكمل بعد الشيخ نحو صفحة ونصف إلى صفحتين." }[k]),
    sabrPrepMic: "جارٍ تجهيز الميكروفون…", sabrVQ: "استمع إلى الشيخ ثم أكمل التلاوة",
    sabrVLoad: "جارٍ تجهيز المحرك…", sabrVPrompt: "استمع إلى الشيخ…", sabrVListen: "أكمل التلاوة", holdHint: "اضغط مطوّلاً على السورة لتشوف معلوماتها", siTimes: "مرات التسميع", siBad: "أخطاء الحفظ", siTash: "أخطاء التشكيل", siGood: "آيات متقنة", siReview: "بدها مراجعة", siLeft: "لسا ما قرأتها", siNever: "لسا ما سمّعت من هالسورة", siLastBad: (d, n, c) => `آخر تسميع ${d}: فيه ${c === 1 ? "غلطة وحدة" : c === 2 ? "غلطتين" : c <= 10 ? `${n} أخطاء` : `${n} غلطة`}`, siLastClean: (d) => `آخر تسميع ${d}: بدون أخطاء 🌟`, siOpen: "افتح السورة", siClose: "إغلاق", hintBtn: "💡 نسيت شو بعدها", hintUsed: "انكشف يلي بعدها وانحسبت غلطة", errHint: "طلبت تذكير", jumpStay: (w) => `⚠ نطّيت! ارجع وكمّل من بعد «${w}»`, jumpStayStart: "⚠ نطّيت! ابدأ من أول المقطع", sabrVSkip: "⚠️ خطأ: تجاوزتَ كلمات. ارجع إلى موضع وقوفك", sabrVEnded: "انتهى السؤال",
    sabrVMeta: (w) => `المطلوب تلاوة نحو ${num(w)} كلمة`,
    sabrReplay: "إعادة السؤال", sabrDone: "انتهيت", sabrSkip: "لا أعرف",
    sabrAudioFail: "تعذّر تشغيل الصوت. هذه الآية مكتوبة، أكمل ما بعدها:",
    sabrVClean: "أحسنت، أكملت المقطع دون أخطاء",
    sabrVMistN: (n) => `عدد أخطائك في هذا السؤال: ${num(n)}`,
    sabrVPartial: (p) => `توقفت قبل الإتمام (قرأت ${num(p)}٪ من المطلوب)`,
    sabrVWords: "الكلمات التي أخطأت فيها:", sabrVStoppedAt: "توقفتَ عند:", sabrVAt: (p) => `تلوتَ ${num(p)}٪`,
    sabrStatDone: "أسئلة مكتملة", sabrStatMist: "الأخطاء",
    sabrMicFail: (e) => `تعذّر تشغيل الميكروفون: ${e}`,
  },
  en: {
    app: "رتل مع الاغا", sub: "Recite from memory and get instant correction",
    surahs: "Surahs", juz: "Juz", pages: "Pages", search: "Search…",
    resume: (x) => `Continue: ${x}`, navQuran: "Quran", navDl: "Downloads", navWird: "Daily Wird", navSet: "Settings",
    surahWord: "Surah", juzWord: "Juz", pageWord: "Page", ayahsWord: "ayahs", meccan: "Meccan", medinan: "Medinan",
    prev: "Previous", next: "Next", updateTitle: "A new version is available", updateBtn: "Update",
    menu: "Menu", acctSection: "Account", acctTitleNew: "Create account", acctTitleLogin: "Sign in",
    acctName: "Username", acctPass: "Password", acctPass2: "Repeat password", acctLogin: "Sign in",
    acctRemember: "Remember me on this device", acctForgot: "Forgot password?", spamNote: "If the code doesn’t arrive, check your spam folder.",
    errShortPass: "Password must be at least 6 characters", errMismatch: "Passwords do not match",
    errWrong: "Wrong username or password", 
    acctCurrent: "Current password", acctNew: "New password", acctChange: "Change password", acctChanged: "Password changed ✓", acctLogout: "Sign out",
    tashTitle: "Diacritics & pronunciation check",tashHint: "“Diacritics” checks vowels, shadda, madd and look-alike letters. “Tajweed” (ghunna, qalqalah, tafkheem) is under maintenance. Orange marks a note; it is a training aid, not a substitute for a teacher.",
    tashOff: "Off", tashVowels: "Diacritics", tashFull: "Tajweed",
    more: "Show more", myMistakes: "All my mistakes", errMem: "Memorization mistake", errMemWrong: "Wrong word", errOmitted: "Word left out", errAdded: "Extra words here", errSkipped: "Word skipped", tashShort: "Wrong short vowel", tashLong: "Wrong long vowel / madd letter", tashShadda: "Missing shadda", tashMadd: "Madd held too short", tashGhunna: "Ghunna", tashQalqala: "Qalqalah", tashTafkheem: "Tafkheem / tarqeeq", tashGeneric: "Pronunciation mistake", tashLvlTitle: "Diacritics check strictness", tashLvlSharp: "Sharp", tashLvlNormal: "Normal", tashLvlCalm: "Calm",
    tashLvlHint: "“Sharp” catches more vowel slips but may over-flag. “Calm” only flags when very sure. “Normal” sits in between. Try them with your recitation.", navShare: "Share the app",
    tashMaddDetail: (h, w) => `held ≈ ${h} counts, needed ${w}`, tashMissing: (x) => `missing: ${x}`, tashExtra: (x) => `extra: ${x}`, tashSwap: (got, want) => `said ${got} instead of ${want}`,
    tashCount: (n) => `${n} pronunciation note(s)`,
    pickFrom: "Start from ayah", pickTo: "Stop at ayah", pickSearch: "Search…", pickNone: "No results", tashNoVerifier: "Diacritics check is off: the verifier model did not load (restart with internet)",
    sensTitle: "Mistake detection speed",sensHint: "Fast: alerts at the first doubt. Balanced: alerts once fairly sure. Precise: alerts only after full confirmation; slower but surer.",
    sensFast: "Fast", sensMid: "Balanced", sensSlow: "Precise", sensSaved: "Mistake detection speed saved and will apply to the next recitation session.", sensNext: "The new speed will apply after stopping and starting a new recitation session.",
    micFind: "Find by reciting", findListen: "Recite an ayah and I'll find it… (tap the button to cancel)", findStopLbl: "Stop search", findPrep: "Preparing the engine…",
    jumpMsg: "⚠ You jumped to another ayah! Go back to your place", errNow: "Instantly", errEnd: "After stop", errModeNext: "The new mode applies from the next recitation session.",
    errNowHint: "Mistakes show up as soon as you make them.", errEndHint: "All mistakes are shown after you stop reciting.",
    listeningEnd: "Listening… I'll show your mistakes when you stop", findTimeout: "Search setup took too long. The attempt was stopped; please try again.",
    wrongReading: "Notice: the recitation moved away from the selected passage. The highlight is held to avoid jumping to a similar ayah.",
    findDone: (s, a) => `Found: ${s} ayah ${a}`, 
    gSetSub: "Your account is ready. Set a password so you can also sign in without Google", skipPw: "Later",
    fontColor: "Text colour", fontColorReset: "Default", allahRed: "Name of Allah in red", allahRedHint: "Colours “Allah” and attached forms like “wallah” and “billah” dark red",
    compat: "Compatibility mode for slower phones", compatHint: "Makes reciting lighter and faster (checks less often and turns off the wrong-surah alert). Memorization and harakat mistakes are still caught. Turn it on if reciting lags or freezes.", compatTash: "Harakat and tajweed checks in compatibility mode", compatTashHint: "Turn off if the phone still freezes",
    idle: "Tap the mic and start reciting, or tap an ayah to start from it",
    startFrom: (a) => `Starting from ayah ${a} — tap the mic or ▶`,
    preparing: "Preparing the engine…", listening: (n) => `Listening… mistakes: ${n}`,
    startTimeout: "Recitation setup took too long. Please check your connection and try again.",
    startCancelled: "Recitation setup cancelled.", findCancelled: "Recitation search cancelled.",
    micDenied: "Please allow the app to use the microphone", err: (m) => `Error: ${m}`,
    doneMistakes: (n) => `Done. Mistakes: ${n} (in red)`, doneClean: "Done. No confirmed mistakes 👍",
    stopMicFirst: "Stop the mic first", playing: "Playing… tap ⏸ to stop", playDone: "Playback finished",
    audioFail: "Couldn't play audio. Check your connection, or download the surah in Downloads for offline listening",
    dlProgress: (d, n) => `Downloading… ${d} / ${n}`, dlDone: "Downloaded ✓ works offline now", dlStopped: "Download stopped",
    dlFail: "Download failed. Check your connection and try again", dlStorage: (m) => `Storage error: ${m}`,
    downloads: "Downloads", settings: "Settings", reciter: "Reciter", speed: "Playback speed",
    summary: (c, b, tot) => `Surahs downloaded for this reciter: ${c} / ${num(114)}\nSize: ${b}\nAll downloads on this device: ${tot}`,
    dlAll: "Download all", stopAll: "Stop", delAll: "Delete downloads",
    confirmAll: "This will download the whole Quran for this reciter, possibly several hundred MB. Continue?",
    confirmDelAll: "Delete all downloads for this reciter?", confirmDel: (x) => `Delete the download of ${x}?`,
    notDl: "not downloaded", dlDoneLabel: "Downloaded ✓", partial: (c, n) => `${c} / ${n} ayahs`, mb: "MB",
    offlineHint: "Downloaded audio plays without internet.",
    language: "Language", theme: "Appearance", themeAuto: "Auto", themeLight: "Light", themeDark: "Dark",
    textSize: "Text size",
    resumeAt: (s, a) => `Continue: ${s} · ayah ${a}`,
    rangeFrom: "From ayah", rangeTo: "To ayah", markHere: "Bookmark", forceTitle: "Update required", forceText: "A required new version is available. Update to continue.", autoNext: "Auto page turn", autoNextOn: "Moves to the next page when you finish. Wait for the signal, then continue.", autoNextOff: "Auto page turn is off",
    rangeStatus: (a, b) => `Range: ${a} to ${b} — tap the mic or ▶`,
    marked: (a) => `Reading bookmark set at ayah ${a} 🔖`, unmarked: "Bookmark removed",
    autoMark: "Automatic reading bookmark", autoMarkHint: "Placed at the last ayah you reached when you stop reciting or listening",
    noAcct: "No account", email: "Email", loginByCode: "Sign in with a code",
    sendCode: "Send code", verify: "Verify", codePh: "Verification code", resend: "Resend code",
    resendIn: (s) => `Resend in ${s}s`, codeResent: "Code sent again",
    codeSent: (e) => `We sent a verification code to ${e}`, or: "or", google: "Continue with Google",
    createAcct: "Create a new account", authBackTxt: "Back", gWait: "Finish signing in in the browser…",
    titleReset: "Reset password", titleCode: "Sign in with a code", titleCodeEnter: "Enter the code", titleSetPw: "Set your password",
    subSignup: "Enter your email and we'll send you a code", subReset: "Enter your email and we'll send a code to set a new password",
    subCode: "Enter your email and we'll send you a sign-in code", subSet: "Last step: choose a name and a password", savePass: "Save and continue",
    errEmail: "Enter a valid email", errCode: "The code is wrong or has expired", errNet: "No internet connection",
    errRate: "Too many requests. Wait a bit and try again", errSame: "The new password is the same as the old one",
    errDesktopOld: "Google sign-in on desktop needs the latest app version", errGTimeout: "Timed out. Please try again", errGCancel: "Google sign-in was cancelled. Try again",    navSabr: "Quiz", sabrIntro: "Pick juz or a surah and how many mistakes are allowed. In the voice quiz the Sheikh recites an ayah and you continue aloud; the app listens, counts your mistakes and gives your score out of 100.",
    sabrScope: "Section to be tested", sabrJuzMode: "Juz", sabrFromJuz: "From juz", sabrToJuz: "To juz", sabrFromPage: "From page", sabrToPage: "To page",
    sabrScopeInfo: (n, p1, p2) => `${num(n)} ayahs · pages ${p1} to ${p2}`, sabrMist: "Mistakes allowed", sabrMistHint: "If your mistakes go over this number, you don't pass.",
    sabrStop: "End the quiz when mistakes run out", sabrStopHint: "Stops as soon as you exceed the allowed mistakes; unanswered questions count as wrong.",
    sabrCount: "Number of questions", sabrStart: "Start the quiz", sabrErrFew: "This section is too short, widen the range a bit",
    sabrQNext: "Which ayah comes after this one?", sabrQPrev: "Which ayah comes before this one?", sabrQComplete: "Complete the ayah", sabrQSurah: "Which surah is this ayah from?",
    sabrQ: (i, n) => `Question ${num(i)} of ${num(n)}`, sabrMistCount: (w, a) => `Mistakes: ${num(w)} / ${num(a)}`, sabrEnd: "End", sabrConfirmEnd: "End the quiz? The result won't be saved.",
    sabrRight: "Correct 👍", sabrWrong: "Wrong ✗ — the right answer is in green", sabrOver: "You went over the allowed mistakes. The quiz is over.", sabrNextQ: "Next question", sabrSeeResult: "See the result",
    sabrOutOf: "out of 100", sabrPass: "Passed 🎉", sabrFail: "Not passed, try again",
    sabrStatRight: "Correct", sabrStatWrong: "Wrong", sabrStatSkipped: "Not asked", sabrStatAllowed: "Allowed",
    sabrEarly: (n) => `The quiz stopped early; ${num(n)} question(s) were not asked and count as wrong.`,
    sabrReview: "Questions you missed", sabrYourAns: "Your answer", sabrCorrectAns: "Correct", sabrAgain: "Retake", sabrNew: "New quiz",
    sabrKindLbl: "Quiz type", sabrKindVoice: "Voice 🎤", sabrKindMcq: "Multiple choice",
    sabrKindVoiceHint: "The Sheikh recites an ayah and you continue aloud. Needs a microphone.", sabrKindMcqHint: "Questions with answers to pick from, no microphone.",
    sabrSurahMode: "Surah", sabrSurah: "Choose the surah", sabrPagesQ: "From which page to which page?",
    sabrPagesHint: (lo, hi) => `Available pages: ${lo} to ${hi}. Leave as is to cover all the chosen juz.`,
    sabrReciter: "Sheikh (reciter)", sabrQLen: "Difficulty",
    sabrQShort: "Easy", sabrQMid: "Medium", sabrQLong: "Hard",
    sabrQLenHint: (k) => ({ short: "After the Sheikh recites, you continue about 4 to 5 lines.", mid: "After the Sheikh recites, you continue half to three quarters of a page.", long: "After the Sheikh recites, you continue a page or more (up to a page and a half)." })[k],
    sabrPrepMic: "Preparing the microphone…", sabrVQ: "The Sheikh recites, you continue",
    sabrVLoad: "Preparing the engine…", sabrVPrompt: "🎧 Listen to the Sheikh…", sabrVListen: "🎤 Continue reciting", holdHint: "Press and hold a surah to see your stats", siTimes: "Times recited", siBad: "Memorization mistakes", siTash: "Harakat mistakes", siGood: "Ayahs mastered", siReview: "Need review", siLeft: "Not recited yet", siNever: "You have not recited this surah yet", siLastBad: (d, n, c) => `Last recited ${d}: ${n} ${c === 1 ? "mistake" : "mistakes"}`, siLastClean: (d) => `Last recited ${d}: no mistakes 🌟`, siOpen: "Open surah", siClose: "Close", hintBtn: "💡 What comes next?", hintUsed: "Next words shown, counted as a mistake", errHint: "Asked for a hint", jumpStay: (w) => `⚠ You jumped! Continue from after “${w}”`, jumpStayStart: "⚠ You jumped! Start from the beginning of the passage", sabrVSkip: "⚠️ Mistake: you skipped words. Go back to where you were", sabrVEnded: "Question finished",
    sabrVMeta: (w) => `You need to recite about ${num(w)} words`,
    sabrReplay: "🔁 Replay", sabrDone: "✅ Done", sabrSkip: "I don't know",
    sabrAudioFail: "Couldn't play the Sheikh's audio. Here is the ayah in text; continue after it:",
    sabrVClean: "Well done, you recited it with no mistakes 👍",
    sabrVMistN: (n) => `${num(n)} mistake(s) in this question ✗`,
    sabrVPartial: (p) => `You stopped early (recited ${num(p)}% of what was needed) ✗`,
    sabrVWords: "Words you got wrong:", sabrVStoppedAt: "You stopped at:", sabrVAt: (p) => `Recited ${num(p)}%`,
    sabrStatDone: "Completed", sabrStatMist: "Mistakes",
    sabrMicFail: (e) => `Microphone failed: ${e}`,
  },
};
let lang = store.get("lang") === "en" ? "en" : "ar";
const t = (k, ...a) => { const v = STR[lang][k] ?? STR.ar[k] ?? STR.en[k] ?? k; return typeof v === "function" ? v(...a) : v; };
const num = (n) => n.toLocaleString(lang === "ar" ? "ar-EG" : "en", { useGrouping: false });
const fmt = (b) => `${(b / 1048576).toLocaleString(lang === "ar" ? "ar-EG" : "en", { maximumFractionDigits: 1 })} ${t("mb")}`;
const sname = (i) => (lang === "ar" ? data.surahs[i - 1] : EN[i - 1]);
const titleOf = (v) => (v.type === "p" ? `${t("pageWord")} ${num(v.n)}` : `${t("surahWord")} ${sname(v.n)}`);
const key = (r) => `${r.surah}:${r.ayah}:${r.word}`;
const norm = (s) => s
  .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
  .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
  .replace(/\s+/g, " ").toLowerCase();
const ALLAH = /^[وفءا]{0,2}[بت]?ا?لله$/;
const isAllah = (w) => ALLAH.test(norm(w).replace(/[\u06D6-\u06ED]/g, ""));
const allahOn = () => store.get("allah") === "1";
const inkColor = () => store.get("ink") || "";
const applyLook = () => {
  const r = document.documentElement.style;
  if (inkColor()) r.setProperty("--qink", inkColor()); else r.removeProperty("--qink");
  document.documentElement.classList.toggle("allah-red", allahOn());
};
const autoMark = () => store.get("automark") !== "0";
const getMark = () => { try { return JSON.parse(store.get("mark")); } catch { return null; } };   // { i: فهرس الآية, h: رابط العرض }
const viewHash = () => (view ? `#/${view.type}/${view.n}` : "");
function setMark(i, h) { store.set("mark", JSON.stringify({ i, h })); paintMark(); }
function clearMark() { store.set("mark", ""); paintMark(); }
const icon = (el, name) => el.querySelector("use").setAttribute("href", `#i-${name}`);

let view = null;          // { type: "p"|"s", n }
let segments = [];        // مقاطع المعروض: كل مقطع داخل سورة واحدة
let rng = { from: 0, to: 0 };   // نطاق الاستماع/التسميع (ترقيم الآيات العام، من 0)
let jump = null;                // آية نقفز لها بعد فتح القارئ (متابعة من العلامة)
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
    const held = tab === "surahs" ? onHold(b, () => showSurahInfo(x.n)) : null;
    b.onclick = () => { if (!held?.()) location.hash = x.hash; };
    return b;
  }));
  $("holdHint").hidden = tab !== "surahs";
}

// كبسة طويلة (أو كليك يمين). بترجّع دالة بتقول إذا الكبسة كانت طويلة، حتى ما تنفتح كمان
function onHold(el, fn) {
  let timer = 0, x = 0, y = 0, done = false;
  const stop = () => clearTimeout(timer);
  const fire = () => { stop(); if (done) return; done = true; navigator.vibrate?.(30); fn(); };
  el.addEventListener("pointerdown", (e) => { stop(); done = false; x = e.clientX; y = e.clientY; if (!e.button) timer = setTimeout(fire, 500); });
  el.addEventListener("pointermove", (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); });
  for (const name of ["pointerup", "pointerleave", "pointercancel"]) el.addEventListener(name, stop);
  el.addEventListener("contextmenu", (e) => { e.preventDefault(); fire(); });
  return () => { const was = done; done = false; return was; };
}

function showSurahInfo(n) {
  $("surahInfo")?.remove();
  const v = surahStats.get(n), box = document.createElement("div");
  box.id = "surahInfo";
  box.className = "pop";
  box.innerHTML = `<div class="card pop-card" role="dialog" aria-modal="true"><h3></h3><small></small><div class="stat-grid"></div><p></p>
    <div class="pop-btns"><button type="button" class="primary"></button><button type="button"></button></div></div>`;
  box.querySelector("h3").textContent = `${t("surahWord")} ${sname(n)}`;
  box.querySelector("small").textContent = `${num(v.total)} ${t("ayahsWord")} · ${data.meccan?.[n - 1] ? t("meccan") : t("medinan")}`;
  box.querySelector(".stat-grid").append(...[
    ["#2b7fc4", v.n, "siTimes"], ["#d0586e", v.bad, "siBad"], ["#c08a1e", v.tash, "siTash"],
    ["#1f9d62", v.good, "siGood"], ["#e0701c", v.review, "siReview"], ["#8a5cc7", v.left, "siLeft"],
  ].map(([color, value, label]) => {
    const d = document.createElement("div");
    d.style.setProperty("--c", color);
    d.innerHTML = "<b></b><span></span>";
    d.querySelector("b").textContent = num(value);
    d.querySelector("span").textContent = t(label);
    return d;
  }));
  const day = v.last && new Date(v.last).toLocaleDateString(lang === "ar" ? "ar" : "en", { day: "numeric", month: "long" });
  box.querySelector("p").textContent = !day ? t("siNever") : v.lastBad ? t("siLastBad", day, num(v.lastBad), v.lastBad) : t("siLastClean", day);
  const [open, close] = box.querySelectorAll("button");
  open.textContent = t("siOpen");
  close.textContent = t("siClose");
  open.onclick = () => { box.remove(); location.hash = `#/s/${n}`; };
  close.onclick = () => box.remove();
  box.onclick = (e) => { if (e.target === box) box.remove(); };
  addEventListener("hashchange", () => box.remove(), { once: true });
  document.body.append(box);
}

function renderHome() {
  showList();
  const last = store.get("last");
  const mk = getMark();
  const goMark = mk && ayahs[mk.i] && /^#\/(p|s)\/\d+$/.test(mk.h || "");
  $("resume").hidden = !(goMark || last);
  if (goMark) {
    $("resume").textContent = t("resumeAt", sname(ayahs[mk.i].s), num(ayahs[mk.i].a));
    $("resume").onclick = () => { jump = mk.i; location.hash = mk.h; };
  } else if (last) {
    const [ty, i] = last.split("/").slice(1);
    $("resume").textContent = t("resume", titleOf({ type: ty, n: +i }));
    $("resume").onclick = () => { location.hash = last; };
  }
}

/* ---------- لوحة الإدارة داخل التطبيق ---------- */
const ADMIN_EMAILS = new Set(["shrktalagha1@gmail.com"]);
let adminPage = 1;
let adminRequestSeq = 0;
const isAdminAccount = () => ADMIN_EMAILS.has(String(A.user()?.email || "").toLowerCase());
let adminMsgTimer = 0;
const adminMsg = (message = "", kind = "") => {
  const el = $("adminMessage");
  if (!el) return;
  clearTimeout(adminMsgTimer);
  if (kind === "ok") adminMsgTimer = setTimeout(() => { el.textContent = ""; }, 4000);
  el.textContent = message;
  el.classList.toggle("error", kind === "error");
  el.classList.toggle("ok", kind === "ok");
};
const adminDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString(lang === "ar" ? "ar" : "en");
};
async function adminRequest(path = "", options = {}) {
  if (!isAdminAccount()) throw new Error("هذا الحساب غير مخوّل للوصول إلى لوحة الإدارة.");
  const accessToken = await A.token();
  if (!accessToken) throw new Error("انتهت جلسة الدخول. سجّل الدخول من جديد.");
  const response = await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/admin-api${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const messages = {
      origin_not_allowed: "مصدر التطبيق غير مسموح في إعدادات وظيفة الإدارة. حدّث وظائف Supabase أولاً.",
      forbidden: "هذا الحساب غير مخوّل من الخادم.",
      unauthorized: "انتهت جلسة الدخول. سجّل الدخول من جديد.",
      users_unavailable: "تعذر قراءة حسابات Supabase Auth.",
      stats_unavailable: "تعذر قراءة إحصائيات الاستخدام. تحقق من ترحيل قاعدة البيانات.",
      app_stats_unavailable: "جدول أحداث التطبيق غير مهيأ بعد. نفّذ ترحيل app analytics وانشر وظائف Supabase.",
      admin_account_protected: "لا يمكن تعطيل حساب إداري.",
      cannot_change_own_status: "لا يمكنك تعطيل حسابك الشخصي.",
      user_not_found: "الحساب غير موجود.",
      password_reset_failed: "تعذر إرسال رابط إعادة كلمة المرور.",
      update_failed: "تعذر تغيير حالة الحساب.",
      invalid_request: "طلب غير صالح.",
      reset_failed: "تعذر تصفير الإحصائيات.",
      server_error: "خطأ في الخادم. يبدو أن نسخة وظيفة الإدارة (admin-api) المنشورة قديمة؛ أعد نشرها من لوحة Supabase.",
    };
    const base = messages[data.error] || `تعذر تنفيذ الطلب (${response.status}).`;
    throw new Error(data.detail ? `${base}\n(${String(data.detail).slice(0, 160)})` : base);
  }
  return data;
}
function addAdminStat(target, label, value) {
  const card = document.createElement("div");
  card.className = "admin-stat";
  const number = document.createElement("b");
  number.textContent = Number(value || 0).toLocaleString(lang === "ar" ? "ar" : "en");
  const caption = document.createElement("span");
  caption.textContent = label;
  card.append(number, caption);
  target.append(card);
}
function sumAdminStats(rows, type) {
  return (rows || []).filter((x) => x.event_type === type).reduce((n, x) => n + Number(x.total || 0), 0);
}
async function loadAdminData() {
  if (!isAdminAccount()) { location.hash = ""; return; }
  const seq = ++adminRequestSeq;
  const refresh = $("adminRefresh");
  if (refresh) refresh.disabled = true;
  adminMsg("جارٍ تحميل الإحصائيات والحسابات…");
  try {
    const q = adminQuery();
    const data = await adminRequest(`?page=${adminPage}${q ? `&q=${encodeURIComponent(q)}` : ""}`);
    if (seq !== adminRequestSeq || screen !== "admin") return;

    void inbox.load();
    renderAdminFlags(data.off_mask);
    renderForce(data.min_build);
    const account = data.account_stats || {};
    const accountBox = $("adminStats");
    accountBox.replaceChildren();
    addAdminStat(accountBox, "إجمالي الحسابات المسجلة", account.total);
    if (Number.isInteger(data.deleted_accounts)) {
      addAdminStat(accountBox, "كل من سجّل من الأول", account.total + data.deleted_accounts);
      addAdminStat(accountBox, "حذفوا حسابهم", data.deleted_accounts);
    }
    addAdminStat(accountBox, "الحسابات المفعّلة", account.active);
    addAdminStat(accountBox, "الحسابات المعطّلة", account.disabled);
    addAdminStat(accountBox, "حسابات سُجّلت آخر 30 يوماً", account.registered_30d);
    addAdminStat(accountBox, "حسابات دخلت آخر 30 يوماً", account.signed_in_30d);

    const appStats = data.app_stats || [];
    const appSummary = data.app_summary || [];
    const eventSummary = (type) => appSummary.find((x) => x.event_type === type) || { total: 0, unique_users: 0 };
    const appBox = $("adminAppStats");
    appBox.replaceChildren();
    addAdminStat(appBox, "مرات فتح التطبيق", eventSummary("app_open").total);
    addAdminStat(appBox, "حسابات فتحت التطبيق", eventSummary("app_open").unique_users);
    addAdminStat(appBox, "مرات الدخول الناجح", eventSummary("login_success").total);
    addAdminStat(appBox, "حسابات سجلت دخولاً", eventSummary("login_success").unique_users);
    addAdminStat(appBox, "مرات تسجيل الخروج", eventSummary("logout").total);
    addAdminStat(appBox, "حسابات سجلت خروجاً", eventSummary("logout").unique_users);
    addAdminStat(appBox, "إغلاقات التطبيق المسجّلة", eventSummary("app_exit").total);
    addAdminStat(appBox, "حسابات أغلقت التطبيق", eventSummary("app_exit").unique_users);
    addAdminStat(appBox, "مرات الانتقال للخلفية", sumAdminStats(appStats, "app_background"));

    const siteStats = data.stats || [];
    const num = (v) => v == null ? "—" : Number(v).toLocaleString(lang === "ar" ? "ar" : "en");
    const kpis = $("adminKpis");
    kpis.replaceChildren();
    for (const [icon, label, value] of [
      ["👥", "أشخاص دخلوا الموقع", data.visitors],
      ["👁️", "زيارات الموقع", sumAdminStats(siteStats, "page_view")],
      ["⬇️", "ضغطات التنزيل", sumAdminStats(siteStats, "download_click")],
      ["✅", "حسابات مسجلة", account.total],
    ]) {
      const card = document.createElement("div");
      card.innerHTML = `<i>${icon}</i><b>${num(value)}</b><span>${label}</span>`;
      kpis.append(card);
    }
    const bars = $("adminDownloadsByVersion");
    bars.replaceChildren();
    const all = sumAdminStats(siteStats, "download_click");
    for (const [platform, label] of [["android", "أندرويد"], ["windows", "ويندوز"]]) {
      const n = sumAdminStats(siteStats.filter((x) => x.platform === platform), "download_click");
      const row = document.createElement("div");
      row.innerHTML = `<span>${label}</span><progress max="${all || 1}" value="${n}"></progress><b>${num(n)}</b>`;
      bars.append(row);
    }

    const body = $("adminUsers");
    body.replaceChildren();
    for (const u of data.users || []) {
      const row = document.createElement("tr");
      const cells = [[u.name, u.email].filter(Boolean).join("\n") || "—", adminDate(u.created_at), adminDate(u.last_sign_in_at), u.disabled ? "معطّل" : "نشط", u.confirmed ? "مؤكّد" : "غير مؤكّد"];
      const labels = ["الحساب", "سجّل", "آخر دخول", "الحالة", "التأكيد"];
      for (const [i, value] of cells.entries()) {
        const cell = document.createElement("td");
        cell.dataset.label = labels[i];
        cell.textContent = value;
        row.append(cell);
      }
      const actions = document.createElement("td");
      actions.className = "actions";
      const statusButton = document.createElement("button");
      const disabled = !!u.disabled;
      statusButton.textContent = disabled ? "إعادة التفعيل" : "تعطيل";
      statusButton.className = disabled ? "primary" : "danger";
      statusButton.disabled = !!u.is_admin;
      statusButton.title = u.is_admin ? "حساب إداري محمي" : "";
      statusButton.addEventListener("click", async () => {
        statusButton.disabled = true;
        try {
          await adminRequest("", { method: "POST", body: JSON.stringify({ action: "set_user_status", user_id: u.id, status: disabled ? "active" : "disabled" }) });
          await loadAdminData();
        } catch (e) { adminMsg(e.message, "error"); statusButton.disabled = false; }
      });
      actions.append(statusButton);
      row.append(actions);
      body.append(row);
    }
    filterAdminRows();
    renderFeedback(data.feedback);
    $("adminPage").textContent = `الصفحة ${data.page} · ${Number(account.total || 0).toLocaleString(lang === "ar" ? "ar" : "en")} حساب`;
    $("adminPrev").disabled = adminPage <= 1;
    $("adminNext").disabled = !!q || (data.users || []).length < (data.perPage || 100);
    adminMsg("تم تحديث البيانات.", "ok");
  } catch (error) {
    if (seq === adminRequestSeq) adminMsg(error.message || "تعذر تحميل لوحة الإدارة.", "error");
  } finally {
    if (refresh) refresh.disabled = false;
  }
}
// الفلترة الفورية للصفحة الظاهرة، وبعدها البحث على الخادم بكل الحسابات
const adminQuery = () => $("adminSearch").value.trim().toLowerCase();
function filterAdminRows() {
  const q = adminQuery();
  for (const row of $("adminUsers").rows) row.hidden = !row.cells[0].textContent.toLowerCase().includes(q);
}
let adminSearchTimer = null;
$("adminSearch").addEventListener("input", () => {
  filterAdminRows();
  clearTimeout(adminSearchTimer);
  adminSearchTimer = setTimeout(() => { adminPage = 1; void loadAdminData(); }, 600);
});
// سطر بقائمة التقييمات أو الملاحظات
function feedbackItem(f, title) {
  const item = document.createElement("div");
  item.className = `fb-item ${f.kind}`;
  const head = document.createElement("b"), text = document.createElement("p"), meta = document.createElement("small");
  head.textContent = title;
  text.textContent = f.message || "";
  meta.textContent = [f.email, adminDate(f.created_at), f.platform, f.version].filter(Boolean).join(" · ");
  item.append(head, ...(f.message ? [text] : []), meta);
  return item;
}
const stars = (n) => `${"★".repeat(n)}${"☆".repeat(5 - n)}`;
function renderRatings(list) {
  const sum = $("adminRateSum"), box = $("adminRatings");
  const rows = (list || []).filter((f) => f.kind === "rating" && f.rating >= 1 && f.rating <= 5);
  // المعدّل من آخر تقييم لكل شخص (الأحدث بالأول)
  const latest = new Map();
  for (const f of rows) if (!latest.has(f.email)) latest.set(f.email, f.rating);
  const all = [...latest.values()];
  sum.replaceChildren();
  if (all.length) {
    const avg = all.reduce((a, b) => a + b, 0) / all.length;
    const head = document.createElement("div");
    head.className = "rate-head";
    head.innerHTML = "<b></b><span></span><small></small>";
    head.querySelector("b").textContent = avg.toFixed(1);
    head.querySelector("span").textContent = stars(Math.round(avg));
    head.querySelector("small").textContent = `من ${all.length} شخص`;
    const bars = document.createElement("div");
    bars.className = "admin-bars";
    for (const n of [5, 4, 3, 2, 1]) {
      const count = all.filter((x) => x === n).length, row = document.createElement("div");
      row.innerHTML = `<span>${n} ★</span><progress max="${all.length}" value="${count}"></progress><b>${count}</b>`;
      bars.append(row);
    }
    sum.append(head, bars);
  }
  box.replaceChildren(...rows.map((f) => feedbackItem(f, stars(f.rating))));
  if (!rows.length) box.textContent = list ? "ما في تقييمات لسا." : "جدول الملاحظات غير مهيأ. نفّذ ملف 202612230001_app_feedback.sql وانشر الوظائف.";
}
function renderFeedback(list) {
  renderRatings(list);
  const box = $("adminFeedback");
  box.replaceChildren();
  // ملخص "قلتها صح": المكان وعدد الأشخاص (من آخر 100 رسالة)
  const spots = new Map();
  for (const f of list || []) {
    const [tag, spot, speed] = String(f.message || "").split(" | ");
    if (tag !== "✅ بلاغ صح") continue;
    const k = `${spot} (${speed})`;
    spots.set(k, (spots.get(k) || new Set()).add(f.email));
  }
  if (spots.size) {
    const p = document.createElement("p");
    p.textContent = "بلاغات «قلتها صح» (سورة:آية:كلمة): " + [...spots].sort((a, b) => b[1].size - a[1].size).slice(0, 10).map(([k, v]) => `${k} × ${v.size}`).join("، ");
    box.append(p);
  }
  const notes = (list || []).filter((f) => f.kind !== "rating");
  if (!notes.length) {
    box.textContent = list ? "ما في ملاحظات لسا." : "جدول الملاحظات غير مهيأ. نفّذ ملف 202612230001_app_feedback.sql وانشر الوظائف.";
    return;
  }
  box.append(...notes.map((f) => feedbackItem(f, String(f.message || "").startsWith("⚠") ? "عطل" : "ملاحظة")));
}
$("adminTabs").addEventListener("click", (e) => {
  const tabName = e.target.closest("button")?.dataset.tab;
  if (!tabName) return;
  for (const b of $("adminTabs").children) b.classList.toggle("on", b.dataset.tab === tabName);
  for (const pane of document.querySelectorAll("#admin .admin-pane")) pane.hidden = pane.dataset.pane !== tabName;
});
function renderAdminFlags(mask) {
  const root = $("adminFlags");
  if (!Number.isInteger(mask)) { root.textContent = "نفّذ ملف 202612240001_support.sql وانشر الوظائف."; return; }
  root.replaceChildren(...FEATURES.map(([, label], i) => {
    const row = document.createElement("label"), box = document.createElement("input");
    row.className = "remember";
    box.type = "checkbox";
    box.checked = !(mask & (1 << i));
    box.onchange = async () => {
      const next = box.checked ? mask & ~(1 << i) : mask | (1 << i);
      try {
        await adminRequest("", { method: "POST", body: JSON.stringify({ action: "set_off", mask: next }) });
        renderAdminFlags(next);
        adminMsg(`${label}: ${box.checked ? "شغّالة" : "متوقفة"}`);
      } catch (e) { box.checked = !box.checked; adminMsg(e.message); }
    };
    row.append(box, label);
    return row;
  }));
}
function renderForce(value) {
  const ready = Number.isInteger(value);
  $("forceOn").disabled = $("forceOff").disabled = !ready;
  $("forceState").textContent = !ready ? "انشر وظيفتي admin-api و track-event أولاً." : value > 0 ? `الإجبار شغّال: كل نسخة أقدم من ${value} لازم تحدّث.` : "الإجبار مطفي.";
}
async function setForce(build) {
  await adminRequest("", { method: "POST", body: JSON.stringify({ action: "force_update", build }) });
  renderForce(build);
}
$("forceOn").addEventListener("click", async () => {
  try {
    // الأصغر بين المنصتين، حتى ما نقفل منصة ما إلها إصدار بهالرقم
    const build = Math.min(await publishedBuild("android"), await publishedBuild("windows"));
    if (!build) throw new Error("ما قدرت أعرف آخر إصدار منشور.");
    if (!(await ask(`رح تنقفل كل النسخ الأقدم من ${build} لحد ما تحدّث. متأكد؟`, { danger: true }))) return;
    await setForce(build);
    adminMsg("انطلب التحديث من الجميع.", "ok");
  } catch (e) { adminMsg(e.message, "error"); }
});
$("forceOff").addEventListener("click", async () => {
  try { await setForce(0); adminMsg("انلغى الإجبار.", "ok"); } catch (e) { adminMsg(e.message, "error"); }
});
const inbox = createInbox({ request: adminRequest, root: $("adminInbox") });
$("adminAskRate").addEventListener("click", async () => {
  if (!(await ask("رح تطلع رسالة التقييم لكل المستخدمين مرة وحدة. متأكد؟", { icon: "⭐" }))) return;
  try {
    await inbox.askRating();
    $("askRateState").textContent = "انطلب ✔ رح تطلع الرسالة لكل مستخدم لما يفتح الصفحة الرئيسية (خلال دقيقة تقريباً).";
    adminMsg("انطلب التقييم من المستخدمين.", "ok");
    void support.sync();   // منطلعها عندك كمان حتى تشوفها
  } catch (e) { $("askRateState").textContent = e.message; adminMsg(e.message, "error"); }
});
$("adminRefresh").addEventListener("click", () => { void loadAdminData(); });
$("adminReset").addEventListener("click", async () => {
  if (!(await ask("رح تنحذف كل إحصائيات التطبيق والموقع المسجلة (فتح التطبيق، الدخول، الخروج، الزيارات، نقرات التنزيل) ويبدأ العدّ من الصفر.\nالحسابات نفسها ما بتتأثر.\nما في رجعة. كمّل؟", { danger: true }))) return;
  const btn = $("adminReset");
  btn.disabled = true;
  try {
    const r = await adminRequest("", { method: "POST", body: JSON.stringify({ action: "reset_stats", confirm: "reset" }) });
    await loadAdminData();
    adminMsg(`تم التصفير: ${Number(r.deleted?.app_events || 0)} حدث تطبيق و ${Number(r.deleted?.site_events || 0)} حدث موقع انحذفوا. العدّ بدأ من جديد.`, "ok");
  } catch (e) { adminMsg(e.message, "error"); }
  finally { btn.disabled = false; }
});
$("adminPrev").addEventListener("click", () => { adminPage = Math.max(1, adminPage - 1); void loadAdminData(); });
$("adminNext").addEventListener("click", () => { adminPage++; void loadAdminData(); });

/* تسجيل أحداث استخدام التطبيق: الخادم يستخرج user_id من JWT ولا يثق بمعرّف يرسله العميل. */
let appOpenRecorded = false;
function appPlatform() {
  if (/Android/i.test(navigator.userAgent)) return "android";
  if (/Windows|Electron/i.test(navigator.userAgent)) return "windows";
  return "other";
}
async function trackAppEvent(event_type, tokenOverride = null) {
  if (!A.user() || !SUPABASE_URL || !SUPABASE_KEY) return;
  try {
    const accessToken = tokenOverride || await A.token();
    if (!accessToken) return;
    await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/track-event`, {
      method: "POST",
      keepalive: true,
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "app", event_type, platform: appPlatform(), version: `${__VERSION__} (${__BUILD__})` }),
    });
  } catch { /* لا نوقف التطبيق بسبب فشل تسجيل إحصائية */ }
}
function recordAppOpen() {
  if (appOpenRecorded) return;
  appOpenRecorded = true;
  void trackAppEvent("app_open");
}

/* ---------- التنقل بين الشاشات ---------- */
function route() {
  const h = location.hash;
  const m = h.match(/^#\/(p|s)\/(\d+)$/);
  const n = m && +m[2];
  view = m && n >= 1 && n <= (m[1] === "p" ? 604 : 114) ? { type: m[1], n } : null;
  screen = view ? "reader" : h === "#/downloads" ? "downloads" : h === "#/settings" ? "settings" : h === "#/rights" ? "rights" : h === "#/admin" ? "admin" : h === "#/sabr" ? "sabr" : h === "#/wird" ? "wird" : "home";
  if (screen === "admin" && !isAdminAccount()) { location.hash = ""; screen = "home"; view = null; }
  for (const s of ["home", "downloads", "settings", "rights", "reader", "admin", "sabr", "wird"]) $(s).hidden = s !== screen;
  const reading = screen === "reader";
  document.body.classList.toggle("reading", reading);
  $("bar").hidden = $("back").hidden = $("hide").hidden = !reading;
  $("hlogo").hidden = reading;
  $("menuBtn").hidden = reading;
  document.body.classList.remove("menu");
  document.querySelectorAll("#drawer [data-go]").forEach((b) =>
    b.classList.toggle("on", b.dataset.go === (screen === "downloads" ? "#/downloads" : screen === "settings" ? "#/settings" : screen === "admin" ? "#/admin" : screen === "sabr" ? "#/sabr" : screen === "wird" ? "#/wird" : "")));
  scrollTo(0, 0);
  if (reading) return renderReader();
  $("title").textContent = screen === "wird" ? t("navWird") : screen === "downloads" ? t("downloads") : screen === "settings" ? t("settings") : screen === "rights" ? "الحقوق والرخص" : screen === "admin" ? "لوحة الإدارة" : screen === "sabr" ? t("navSabr") : t("app");
  if (screen === "home") renderHome();
  else if (screen === "downloads") renderDownloads();
  else if (screen === "rights") void renderRights();
  else if (screen === "sabr") renderSabr();
  else if (screen === "wird") wird.paint();
  else if (screen === "admin") void loadAdminData();
  paintStreak();
}

async function renderRights() {
  const box = $("licText");
  if (box.textContent) return;
  try {
    const r = await fetch("licenses.txt");
    if (!r.ok) throw new Error(String(r.status));
    box.textContent = await r.text();
  } catch { box.textContent = "تعذّر تحميل نصوص الرخص."; }
}

/* ---------- القارئ ---------- */
function renderReader() {
  store.set("last", location.hash);
  $("title").textContent = titleOf(view);
  const [from, to] = viewRange();
  rng = { from, to: to - 1 };
  const box = $("text");
  hideResult();
  box.replaceChildren();
  const add = (cls, text) => {
    const d = document.createElement("div");
    d.className = cls; d.textContent = text; box.append(d);
  };
  let curSurah = 0;
  for (let i = from; i < to; i++) {
    const v = ayahs[i];
    if (v.s !== curSurah) {
      curSurah = v.s;
      if (v.a === 1) {
        add("surah-head", `سورة ${data.surahs[v.s - 1]}`);
        if (v.s !== 1 && v.s !== 9) add("basmala", ayahs[0].words.join(" "));
      }
    }
    v.words.forEach((w, j) => {
      const el = document.createElement("span");
      el.className = isAllah(w) ? "w allah" : "w";
      el.textContent = w;
      el.dataset.k = `${v.s}:${v.a}:${j + 1}`;
      el.dataset.x = i;
      el.onclick = () => {
        pick(v, i);
        if (run || busy || finishing || !el.matches(".bad, .tash, .warn")) return;
        stopPlay();
        setStatus(`🔊 «${el.textContent.trim()}» ثم الآية`);
        void review.hear(i, j + 1);
      };
      const sp = document.createElement("span");
      sp.className = "sp"; sp.textContent = " ";
      box.append(el, sp);
    });
    const end = document.createElement("span");
    end.className = "num";
    end.dataset.x = i;
    end.textContent = `﴿${v.a.toLocaleString("ar-EG", { useGrouping: false })}﴾`;
    box.append(end, " ");
  }
  fillRange(from, to);
  paintAutoNext();
  setStatus(t("idle"));
  refreshDlBtn();
  if (jump != null) {
    const i = jump;
    jump = null;
    if (i >= from && i < to) {
      pick(ayahs[i], i);
      $("text").querySelector(`.num[data-x="${i}"]`)?.scrollIntoView({ block: "center" });
    }
  }
}

const wordEl = (r) => $("text").querySelector(`[data-k="${key(r)}"]`);

/* ---------- متابعة القارئ أثناء التسميع ---------- */
// الكلمة اللي عم تنقرا بتضل بنص المساحة الظاهرة (بين العنوان وشريط الأزرار السفلي)
function centerWord(el) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const top = $("top").getBoundingClientRect().bottom, bottom = $("bar").getBoundingClientRect().top;
  const d = (r.top + r.bottom) / 2 - (top + bottom) / 2;
  if (Math.abs(d) > r.height / 2) scrollBy({ top: d, behavior: "smooth" });   // بس لما ينزل السطر، بدون رجفة مع كل كلمة
}
// أثناء التسميع منضيف فراغ فوق وتحت، حتى أول سطر وآخر سطر كمان يوصلوا لنص الصفحة
function setReciting(on) {
  paintHint();
  if (document.body.classList.contains("reciting") === on) return;
  const anchor = $("text").querySelector(".cur") || $("text").querySelector(".w:not(.out)");
  const before = anchor?.getBoundingClientRect().top;
  document.body.classList.toggle("reciting", on);
  if (anchor) scrollBy(0, anchor.getBoundingClientRect().top - before);   // النص ما بينط من مكانه
}
// الانتقال التلقائي للصفحة التالية: اختياري، وبس بعرض الصفحات ولما المقطع بيوصل لآخر الصفحة
const autoNext = () => store.get("autonext") === "1";
const canAdvance = () => autoNext() && view?.type === "p" && view.n < 604 && rng.to === viewRange()[1] - 1;
function paintAutoNext() {
  const b = $("autoNextBtn");
  b.hidden = view?.type !== "p";
  b.classList.toggle("on", autoNext());
  b.setAttribute("aria-pressed", String(autoNext()));
}
const setStatus = (x) => {
  $("status").textContent = x;
  $("moreBtn").hidden = !(carried?.items.length || $("text").querySelector(".w.bad, .w.tash"));
};

/* ---------- نطاق الاستماع والتسميع (من آية إلى آية) ---------- */
function fillRange(from, to) {
  const multi = ayahs[from].s !== ayahs[to - 1].s;   // الصفحة فيها أكثر من سورة: نكتب اسم السورة
  for (const id of ["rFrom", "rTo"])
    $(id).replaceChildren(...Array.from({ length: to - from }, (_, k) => {
      const v = ayahs[from + k];
      return new Option(multi ? `${sname(v.s)} ${num(v.a)}` : num(v.a), from + k);
    }));
  syncRange();
}
function syncRange() {
  $("rFrom").value = rng.from;
  $("rTo").value = rng.to;
  $("rFromV").textContent = $("rFrom").selectedOptions[0]?.textContent || "-";
  $("rToV").textContent = $("rTo").selectedOptions[0]?.textContent || "-";
  for (const el of $("text").querySelectorAll("[data-x]")) {
    el.classList.toggle("out", +el.dataset.x < rng.from || +el.dataset.x > rng.to);
    if (el.classList.contains("num")) {
      el.classList.toggle("rfrom", +el.dataset.x === rng.from);
      el.classList.toggle("rto", +el.dataset.x === rng.to);
    }
  }
  paintMark();
}
function lockRange() { $("rFrom").disabled = $("rTo").disabled = !!(run || busy || finishing); }
function rangeSegments() {   // مقاطع النطاق: كل مقطع داخل سورة واحدة
  const out = [];
  for (let i = rng.from; i <= rng.to; i++) {
    const v = ayahs[i];
    let seg = out.at(-1);
    if (!seg || seg.surah !== v.s) out.push((seg = { surah: v.s, fromAyah: v.a, toAyah: v.a }));
    seg.toAyah = v.a;
  }
  return out;
}
function onRangeChange(which) {
  if (run || busy) return syncRange();
  rng.from = +$("rFrom").value;
  rng.to = +$("rTo").value;
  if (rng.from > rng.to) { if (which === "from") rng.to = rng.from; else rng.from = rng.to; }
  syncRange();
  $("text").querySelectorAll(".start").forEach((e) => e.classList.remove("start"));
  const label = (id) => $(id).selectedOptions[0]?.textContent || "";
  setStatus(t("rangeStatus", label("rFrom"), label("rTo")));
}

/* ---------- علامة "وين وصلت" ---------- */
function paintMark() {
  if (!view) return;
  $("text").querySelectorAll(".num.mark").forEach((e) => e.classList.remove("mark"));
  const m = getMark();
  if (m) $("text").querySelector(`.num[data-x="${m.i}"]`)?.classList.add("mark");
  $("markBtn").classList.toggle("on", !!m && m.i === rng.from);
}

function pick(v, i = firstOfSurah[v.s] + v.a - 1) {
  if (run || busy) return;
  rng.from = i;
  if (rng.to < i) rng.to = viewRange()[1] - 1;
  syncRange();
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
// قوة الصفارة: عادي / عالي / أعلى. بنمرّر الصوت على ضاغط (compressor) حتى يصير أعلى بدون تشويش مزعج.
const HORN = { mid: 1.6, loud: 3.2, max: 6 };
const hornLevel = () => "loud";
let master = null;
function hornOut() {
  if (!master || master.ctx !== audio) {
    const comp = audio.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 6; comp.ratio.value = 10; comp.attack.value = 0.002; comp.release.value = 0.2;
    const g = audio.createGain();
    g.connect(comp).connect(audio.destination);
    master = { ctx: audio, g };
  }
  master.g.gain.value = HORN[hornLevel()];
  return master.g;
}
function tone(freq, duration, offset = 0, volume = 0.2, wave = "square") {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audio || audio.state === "closed") audio = new Ctx();
    if (audio.state === "suspended") audio.resume().catch(() => {});
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const startAt = audio.currentTime + offset;
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, startAt);
    gain.gain.setValueAtTime(volume, startAt);
    gain.gain.setValueAtTime(volume, startAt + duration * 0.7);   // نثبّت القوة أغلب المدة بدل ما تخفت فوراً
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
    osc.connect(gain).connect(hornOut());
    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
    osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch {} };
  } catch { /* فشل الصوت لا يجوز أن يوقف التسميع */ }
}
// حركة لما القارئ ينتقل لآية غير الآية المطلوبة: اهتزاز للنص + إطار أحمر + شريط تنبيه
let jumpTimer = null;
function jumpEffect() {
  const text = $("text");
  text.classList.remove("shake");
  document.body.classList.remove("jumpflash");
  void text.offsetWidth;
  text.classList.add("shake");
  document.body.classList.add("jumpflash");
  const banner = $("jumpBanner");
  banner.hidden = false;
  clearTimeout(jumpTimer);
  jumpTimer = setTimeout(() => {
    banner.hidden = true;
    text.classList.remove("shake");
    document.body.classList.remove("jumpflash");
  }, 2600);
}
let lastAlarm = 0;
function alarm(kind = "normal") {
  if (kind !== "surah" && performance.now() - lastAlarm < 1500) return;
  lastAlarm = performance.now();
  if (kind === "tash") {
    // زمّارة التشكيل: نغمتان قصيرتان ناعمتان صاعدتان، تختلفان عن صفارة الخطأ وعن صفارة القفز
    tone(660, 0.16, 0, 0.8, "triangle");
    tone(990, 0.22, 0.2, 0.8, "triangle");
    try { navigator.vibrate?.([70, 60, 70]); } catch {}
    return;
  }
  if (kind === "surah") {
    // زمرة "سورة تانية": أربع نقرات عالية سريعة
    for (let i = 0; i < 4; i++) tone(i % 2 ? 700 : 1400, 0.14, i * 0.18, 0.9);
    try { navigator.vibrate?.([120, 60, 120, 60, 120, 60, 400]); } catch {}
    return;
  }
  if (kind === "wrong") {
    // صفارتان منخفضتان مختلفتان عن صفارة الخطأ العادي: تنبيه استمرار القراءة خارج الموضع.
    tone(520, 0.25, 0, 0.9);
    tone(360, 0.3, 0.28, 0.9);
    tone(260, 0.35, 0.62, 0.9);
    try { navigator.vibrate?.([200, 80, 200, 80, 200]); } catch {}
  } else {
    tone(880, 0.5, 0, 0.9);
    try { navigator.vibrate?.(300); } catch {}
  }
  document.body.classList.remove("flash");
  void document.body.offsetWidth;
  document.body.classList.add("flash");
  setTimeout(() => document.body.classList.remove("flash"), 650);
}

/* ---------- التسميع ---------- */
let engine = null;
let engineController = null;
let ortModulePromise = null;
const getOrt = () => {
  if (!ortModulePromise) {
    ortModulePromise = import("onnxruntime-web/all").catch((err) => {
      ortModulePromise = null; // يسمح بإعادة المحاولة بعد فشل تحميل ملف المكتبة
      throw err;
    });
  }
  return ortModulePromise;
};
let run = null;   // جلسة التسميع الحالية
let busy = false;
let finishing = false; // يمنع بدء جلسة جديدة أثناء تحرير المايك أو الانتقال للسورة التالية

// وضع التوافق للجوالات الضعيفة: بنشيل الحمل التقيل فوق النموذج الأساسي، وكشف أخطاء الحفظ والتشكيل بيضل متل ما هو.
//  - بدون مراقب السورة (جلسة تانية بتشغّل النموذج مرة تانية على نفس الصوت)
//  - التتبّع وفحص الأخطاء كل 320ms (وتيرة خرج النموذج) بدل كل 40ms
//  - وإذا لسا بيعلّق: المستخدم بيقدر يوقّف فحص التشكيل والتجويد كمان (خيار لحاله)
const compatOn = () => store.get("compat") === "1";
const compatNoTash = () => store.get("compatnotash") === "1";
const compatPolicy = () => (compatOn() ? { evidenceMs: 320 } : {});

function loadEngine() {
  if (engine) return engine;
  // تحميل ONNX عند أول حاجة للمحرك فقط. التخزين الافتراضي للـ SDK يحتفظ بالنموذج بين مرات التشغيل.
  const controller = new AbortController();
  engineController = controller;
  let timedOut = false;
  const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 90000);
  // الفشل بينتسجّل لهالإصدار بس، وبس إذا التشغيل بدون proxy نجح (انقطاع النت مثلاً ما لازم يطفي الـ Worker للأبد)
  const useProxy = store.get("noproxy") !== __BUILD__;
  const make = async (proxy) => {
    const ort = await getOrt();
    if (controller.signal.aborted) throw new DOMException("Engine loading aborted", "AbortError");
    try { ort.env.wasm.proxy = proxy; } catch {}
    // WebAssembly متعدد الخيوط يحتاج بيئة معزولة و SharedArrayBuffer.
    // في WebView غير المعزول نستخدم خيطاً واحداً لتقليل مشاكل الذاكرة والتجمّد.
    // المكتبة بترجّع العدد لـ 1 إذا ما مررناه لها بخيار threads. بناخد نص الأنوية (بحد أقصى 4) وبنترك الباقي للواجهة.
    const hw = Number(navigator.hardwareConcurrency) || 2;
    const threads = self.crossOriginIsolated ? Math.max(1, Math.min(4, Math.floor(hw / 2))) : 1;
    return createTilawa({
      assetBase: new URL("v3/", location.href).href,
      wasmPaths: new URL("v3/runtime/ort/", location.href).href,
      tier: __TIER__,
      threads,
      telemetry: false,
      signal: controller.signal,
    });
  };
  const attempt = make(useProxy).catch(async (firstError) => {
    if (controller.signal.aborted) {
      if (engine === attempt) engine = null;
      if (timedOut) throw new Error(t("startTimeout"));
      throw firstError;
    }
    if (useProxy) {
      try {
        const instance = await make(false);
        store.set("noproxy", __BUILD__);
        return instance;
      }
      catch (fallbackError) { if (engine === attempt) engine = null; throw fallbackError; }
    }
    if (engine === attempt) engine = null;
    throw firstError;
  });
  engine = attempt;
  // إذا التطبيق تسكّر بنص التحميل (ذاكرة قليلة) العلامة بتضل، ومنبلّغ عنها المرة الجاية
  store.set("engineLoading", "1");
  addEventListener("pagehide", () => store.set("engineLoading", ""), { once: true });
  attempt.then(() => store.set("engineLoading", ""), (e) => { store.set("engineLoading", ""); if (!controller.signal.aborted || timedOut) report("engine", e); });
  attempt.finally(() => {
    clearTimeout(timeout);
    if (engineController === controller) engineController = null;
  }).catch(() => {});
  return attempt;
}

async function resetEngine() {
  const old = engine;
  const controller = engineController;
  engine = null;
  engineController = null;
  try { controller?.abort(); } catch {}
  try { const instance = await old; instance?.dispose?.(); } catch {}
}

// تجهيز المحرك مسبقاً (أندرويد + لابتوب) بعد ظهور الواجهة، كي لا ينتظر المستخدم أول ضغطة على المايك.
// نؤجل التحميل حتى يصبح المتصفح خاملاً، ولا نبدأه إذا كان التطبيق بالخلفية.
let engineWarmupScheduled = false;
function scheduleEngineWarmup() {
  if (engineWarmupScheduled || document.documentElement.classList.contains("locked") || document.visibilityState !== "visible") return;
  engineWarmupScheduled = true;
  const warm = () => {
    if (document.visibilityState !== "visible") { engineWarmupScheduled = false; return; }
    loadEngine().catch(() => { engineWarmupScheduled = false; });
  };
  const desktop = /Electron/.test(navigator.userAgent);   // على اللابتوب نجهّز المحرك فوراً أول ما يفتح التطبيق
  if ("requestIdleCallback" in window) requestIdleCallback(warm, { timeout: desktop ? 1200 : 7000 });
  else setTimeout(warm, desktop ? 300 : 2500);
}


/* ---------- البحث بالقراءة (المايك) ---------- */
let finder = null;
const setFindLabel = (on) => { const b = $("findBtn").querySelector("span"); if (b) b.textContent = t(on ? "findStopLbl" : "micFind"); };
async function stopFind() {
  const f = finder;
  if (!f) return;
  finder = null;
  clearTimeout(f.timer);
  $("findBtn").classList.remove("on");
  setFindLabel(false);
  try { await f.mic?.stop(); } catch {}
  try { f.session?.dispose(); } catch {}
  try { f.prepared?.release?.(); } catch {}
}
function followsForFind(previous, next) {
  if (!previous) return true;
  if (previous.surah !== next.surah) return false;
  if (previous.ayah === next.ayah) {
    const d = next.word - previous.word;
    return d >= 1 && d <= 5; // نسمح بفقد كم كلمة، لا بقفزة واسعة إلى موضع مشابه
  }
  if (next.ayah === previous.ayah + 1) {
    const prevAyah = ayahs[firstOfSurah[previous.surah] + previous.ayah - 1];
    return !!prevAyah && previous.word >= Math.max(1, prevAyah.words.length - 2) && next.word <= 3;
  }
  return false;
}
async function startFind() {
  if (flags.off("voiceSearch")) { const out = $("findMsg"); out.hidden = false; out.textContent = "البحث بالصوت متوقف مؤقتاً للصيانة"; return; }
  if (finder) {
    await stopFind();
    const out = $("findMsg");
    out.hidden = false;
    out.textContent = t("findCancelled");
    return;
  }
  if (run || busy) return setStatus(t("stopMicFirst"));
  stopPlay();
  const f = (finder = { prepared: null, mic: null, session: null, timer: null, hits: [] });
  $("findBtn").classList.add("on");
  setFindLabel(true);
  const out = $("findMsg");
  out.hidden = false;
  out.textContent = t("findPrep");
  // المهلة تبدأ من لحظة الضغط وتشمل تحميل المحرك وفتح المايك، لا بعدهما فقط.
  f.timer = setTimeout(() => {
    if (finder !== f) return;
    void stopFind();
    out.textContent = t("findTimeout");
  }, 60000);
  try {
    f.prepared = prepareMicrophone(); // استدعاء مباشر من ضغطة المستخدم لطلب الإذن بشكل صحيح
    const tilawa = await loadEngine();
    if (finder !== f) return;
    const session = (f.session = tilawa.startFreeRecitation({ confirm: { after: "delay", ms: 1500 }, minConfidence: 0.5, ...compatPolicy() }));
    const go = (s) => {
      if (finder !== f) return;
      const idx = firstOfSurah[s.surah] + s.ayah - 1;
      clearTimeout(f.timer);
      stopFind().then(() => {
        out.textContent = t("findDone", sname(s.surah), num(s.ayah));
        jump = idx;
        const h = `#/p/${pageOf[idx]}`;
        if (location.hash === h) route(); else location.hash = h;
      });
    };
    f.go = go;
    session.subscribe((e) => {
      if (finder !== f || e.type !== "position") return;
      const c = e.observed?.[0];
      // رسالة واضحة: بنعرض أقرب تخمين عشان تعرف إنه عم يسمعك
      out.textContent = c?.word && e.state === "locked" ? `${t("findListen")}  ${sname(c.word.surah)} ${num(c.word.ayah)}؟` : t("findListen");
      if (e.state !== "locked" || !c?.word) return;
      if (Number.isFinite(c.confidence) && c.confidence < 0.5) return;
      const prev = f.hits.at(-1)?.word;
      // قد يرسل المحرك الموضع نفسه عبر عدة إطارات صوتية؛ تجاهل التكرار بدلاً من تصفير التسلسل.
      if (prev && prev.surah === c.word.surah && prev.ayah === c.word.ayah && prev.word === c.word.word) return;
      if (!followsForFind(prev, c.word)) f.hits = [];
      f.hits.push({ word: c.word, start: c.span?.start || c.word });
      if (f.hits.length > 5) f.hits.shift();
      // ننتقل فوراً عند أول موضع مؤكد (locked) بثقة كافية، نفس التخمين اللي بيظهر للمستخدم.
      go(f.hits.at(-1).start);
    });
    f.mic = await tilawa.listen(session, { prepared: f.prepared });
    if (finder !== f) { try { await f.mic.stop(); } catch {} return; }
    out.textContent = t("findListen");
  } catch (err) {
    // لا تستبدل رسالة انتهاء المهلة برسالة خطأ متأخرة بعد أن أوقف المستخدم البحث.
    if (finder === f) {
      await stopFind();
      out.textContent = err?.reason === "denied" ? t("micDenied") : t("err", err?.message || err);
    }
  }
}

let pendingStart = null;
async function start() {
  if (busy || run || finishing) return;
  if (finder) await stopFind();
  stopPlay();
  review.close(); closeMistakes();
  hideResult();
  carried = null;
  busy = true;
  lockRange();
  segments = rangeSegments();
  const hash = location.hash;
  let prepared = null;
  let micOwnsPrepared = false;
  let startTimer = null;
  let rejectCancel;
  let cancelled = false;
  const cancelPromise = new Promise((_, reject) => { rejectCancel = reject; });
  const pending = {
    cancel() {
      if (cancelled) return;
      cancelled = true;
      rejectCancel(Object.assign(new Error(t("startCancelled")), { code: "START_CANCELLED" }));
    },
  };
  pendingStart = pending;
  $("mic").classList.add("on"); // أثناء التحضير يتحول الزر إلى إيقاف/إلغاء
  try {
    prepared = prepareMicrophone(); // يجب استدعاؤه مباشرة ضمن ضغطة المستخدم
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx && (!audio || audio.state === "closed")) audio = new Ctx();
    } catch {}
    setStatus(t("preparing"));
    const timeoutPromise = new Promise((_, reject) => {
      startTimer = setTimeout(() => reject(Object.assign(new Error(t("startTimeout")), { code: "START_TIMEOUT" })), 60000);
    });
    const tilawa = await Promise.race([loadEngine(), cancelPromise, timeoutPromise]);
    clearTimeout(startTimer);
    if (pendingStart === pending) pendingStart = null;
    if (location.hash !== hash) return;
    const index = 0;
    const fromAyah = segments[0].fromAyah;
    $("text").querySelectorAll(".cur,.bad,.warn,.shown,.start,.hinted,.veiled").forEach((e) => e.classList.remove("cur", "bad", "warn", "shown", "start", "hinted", "veiled"));
    await listen(tilawa, index, fromAyah, new Map(), prepared);
    micOwnsPrepared = run !== null;
  } catch (e) {
    if (e?.code === "START_CANCELLED") setStatus(t("startCancelled"));
    else if (e?.code === "START_TIMEOUT") setStatus(t("startTimeout"));
    else setStatus(e?.reason === "denied" ? t("micDenied") : t("err", e?.message || e));
  } finally {
    clearTimeout(startTimer);
    if (pendingStart === pending) pendingStart = null;
    if (!micOwnsPrepared) { try { prepared?.release?.(); } catch {} }
    if (!run) $("mic").classList.remove("on");
    busy = false;
    lockRange();
  }
}

// سرعة التأكيد: كم نستنى قبل ما نحكم إنه غلط (بدل الانتظار للكلمة التالية)
// مهلة قصيرة كتير = بيتأكّد الخطأ قبل ما المحرك يتراجع عنه، فبيعلّم الصح غلط
const SENS = { fast: { ms: 400, c: 0.65 }, mid: { ms: 600, c: 0.7 }, slow: { ms: 900, c: 0.75 } };
// وضع عرض الأخطاء: now = فوراً وقت ما تغلط، end = كلها بعد ما توقف التسميع
const flags = createFlags({ store, base: __DL_BASE__, build: __BUILD__ });
const report = createReporter({ store, build: __BUILD__, submit: (body) => feedback.submit(body) });
addEventListener("error", (e) => { if (e.error) report("error", e.error); });
addEventListener("unhandledrejection", (e) => { if (e.reason?.name !== "AbortError" && e.reason?.name !== "NotAllowedError") report("promise", e.reason); });
const errMode = () => (store.get("errmode") === "end" ? "end" : "now");
const sens = () => (SENS[store.get("sens")] ? store.get("sens") : "mid");   // الافتراضي: متوسط (أقل إنذارات كاذبة)
// long_vowel و vowel_length (مد بدل حركة أو العكس) مشالين عمداً: كانوا يطلعوا كتير على قراءة صحيحة.
// كشف التشكيل (Pronunciation Mode): off = مطفي، vowels = الحركات والشدة والمدود، letters = + الحروف المتشابهة، full = + التجويد (غنة/قلقلة/تفخيم)
const PRON = {
  vowels: ["short_vowel", "madd_natural", "missing_shadda"],
  letters: ["short_vowel", "madd_natural", "missing_shadda", "consonant_h_ha", "consonant_ain_hamza", "consonant_sad_sin", "consonant_dad_dal", "consonant_ta_ta", "consonant_qaf_kaf", "consonant_dhal_zay", "consonant_tha_sin", "consonant_zha_dhal", "consonant_kha_ha", "consonant_shin_sin", "consonant_other"],
};
// التشكيل (مع الشدة) شغّال دائماً. التجويد (غنة/قلقلة/تفخيم) قيد الصيانة: لرجوعه خلّيها false، واختيار المستخدم القديم محفوظ
const TAJWEED_MAINT = true;
const tajweedOn = () => !TAJWEED_MAINT && (store.get("tajweed") || (store.get("tash") === "full" ? "on" : "off")) === "on";
const tashMode = () => ((compatOn() && compatNoTash()) || flags.off("tashkeel") ? "off" : tajweedOn() ? "full" : "vowels");
// المحرك بيحمّل نموذج التحقق (2.2MB) بصمت وإذا فشل بيكمّل بدونه، وساعتها فحص الحركات/الشدة بيطلّع أخطاء كاذبة.
// فنفعّل التشكيل بس إذا النموذج فعلاً محمّل.
// عتبات متحفّظة: ما منعلن خطأ تشكيل أو تجويد إلا لما المحرك يكون واثق. ما بتأثر على السرعة.
// تنبيه (محرك 3.x): المحرك الجديد إلو بوابة حكم معايَرة من صاحبو، وما بياخد من هون غير الأصناف (classes).
// يعني أرقام TASH و TASH_LVL ما إلها أثر بهالنسخة.
const TASH = {
  // القيم مقيسة على ٤ قرّاء متقنين (٣٧٠٠ كلمة، tests/e2e-verify.mjs بفرع test-audio)
  slipNeed: 6,             // كم لازم الصوت المسموع يتفوّق على المكتوب. مقيس: ٦ بدل ٥ نزّلت ظلم الحركات والحروف من ٣٠ لـ١١ (٧٤٠٠ كلمة، tests/e2e-compare.mjs)
  minConf: 0.85,           // الافتراضي 0.75
  agreeShare: 0.6,         // الافتراضي 0.5: الفحصين لازم يتفقوا أكتر قبل ما نعلن خطأ
  // ما منحط gemProbBelow: قيمة المحرك الداخلية أصرم للحروف الطويلة وأول الكلمة (عَمَّ، كَلَّا)، ولما كنا نحط 0.18 كانت تطلع الشدة غلط كتير
  gemRatioBelow: 0.78,     // الافتراضي 0.85
  articulatoryBelow: 0.08, // غنة/قلقلة/تفخيم، الافتراضي 0.2: الأقل = أخطاء أقل
  // المد القصير بينحسب بس إذا قصير بوضوح، والعارض للسكون (5) جائز قصره فما منحكم عليه
  maddShortByClass: { 3: 1.6, 4: 2.5, 5: 0, 7: 1.6 },
};
// حدّة الكشف: "عادي" هي العتبات المتحفّظة فوق (الافتراضي)، "حاد" بيلقط أكثر، "هادي" بيحكم بس لما يكون متأكد
const TASH_LVL = { sharp: { slipNeed: 4, minConf: 0.65 }, normal: TASH, calm: { ...TASH, slipNeed: 7.5 } };
const tashLevel = () => (TASH_LVL[store.get("tashlvl")] ? store.get("tashlvl") : "normal");
// حروف صعبة على القارئ (لثغة مثلاً): ما منحاسبه عليها
const HARD = { "ر": "رغويلء", "س": "سثشص", "ص": "صسث", "ذ": "ذدزظ", "ث": "ثسفت", "ق": "قكءغ", "غ": "غرخ", "ظ": "ظزذض", "ض": "ضدظ" };
// رموز المحرك 3.x فيها أشكال للحرف نفسه (مفخّم، غنّة، قلقلة): منرجّعها لحرفها
const PH_BASE = { "ɫ": "ل", "ʀ": "ر", "ŋ": "ن", "ɱ": "م", Q: "ق", T: "ط", B: "ب", J: "ج", D: "د" };
const plainPh = (s) => (typeof s === "string" ? s.replace(/[|§]/g, "").replace(/[ɫʀŋɱQTBJD]/g, (c) => PH_BASE[c]) : s);
const hardSet = () => new Set([...(store.get("hard") || "")].filter((c) => HARD[c]));
function forgiven(e, word = "") {
  const hard = hardSet();
  if (e.errorClass === "tafkheem" && hard.has("ر") && word.includes("ر")) return true;
  const want = plainPh(e.expected), got = plainPh(e.observed);
  if (!want || !got || ![...want].some((c) => hard.has(c))) return false;
  const re = want.replace(/(.)\1*/gu, (run, c) => (hard.has(c) ? `[${HARD[c]}]*` : run.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  return new RegExp(`^${re}$`, "u").test(got);
}
// خيارات الفحص اللي بيقدر المستخدم يشيلها
const TASH_OPTS = [
  ["harakat", "الحركات والشدة", "Vowels & shadda"],
  ["muttasil", "المد المتصل", "Muttasil madd"],
  ["lazim", "المد اللازم", "Lazim madd"],
  ["aarid", "المد العارض للسكون", "Aarid madd"],
  ["letters", "الحروف المتشابهة", "Similar letters"],
  ["ghunna", "الغنة", "Ghunna", true],
  ["qalqalah", "القلقلة", "Qalqalah", true],
  ["tafkheem", "التفخيم والترقيق", "Tafkheem", true],
];
const tashSkip = () => { try { return new Set(JSON.parse(store.get("tashskip")) ?? ["aarid", "tafkheem", "ghunna", "qalqalah"]); } catch { return new Set(["aarid", "tafkheem", "ghunna", "qalqalah"]); } };
function pronPolicy(full) {
  const off = tashSkip();
  const level = TASH_LVL[tashLevel()];
  const group = (c) => c.startsWith("consonant_") ? "letters" : c === "short_vowel" || c === "missing_shadda" ? "harakat" : c;
  const classes = [...PRON.letters, ...(full ? ["ghunna", "qalqalah", "tafkheem"] : [])].filter((c) => !off.has(group(c)));
  const by = { ...level.maddShortByClass };
  if (off.has("muttasil")) by[3] = by[7] = null;
  if (off.has("lazim")) by[4] = null;
  if (off.has("aarid")) by[5] = null; else delete by[5];
  return { ...level, classes, maddShortByClass: by };
}
const hasVerifier = (tilawa) => !!tilawa?.model?.verifier;
const policyFor = (tilawa) => {
  const p = { confirm: { after: "delay", ms: SENS[sens()].ms }, minConfidence: SENS[sens()].c, ...compatPolicy() };
  const m = tashMode();
  if (m !== "off" && hasVerifier(tilawa)) {
    p.pronunciation = pronPolicy(m === "full");
  }
  return p;
};
// رموز المحرك: a/i/u حركات قصيرة، ā/ī/ū مدود. بنقارن المكتوب بالمسموع ونحكي الفرق بالعربي.
const PH_NAME = { a: "فتحة", i: "كسرة", u: "ضمة", "ā": "مد بالألف", "ī": "مد بالياء", "ū": "مد بالواو" };
const phName = (x) => [...x].map((c) => PH_NAME[c] || c).join(" ");
function tashDetail(e) {
  try {
    if (e.madd) {
      const { held, expected: ex, direction } = e.madd;
      if (direction !== "short" || !Number.isFinite(held)) return "";
      const want = ex.min === ex.max ? num(ex.min) : `${num(ex.min)}–${num(ex.max)}`;
      return t("tashMaddDetail", num(Math.round(held * 10) / 10), want);
    }
    // بالشدة المسموع بيجي مع الكلمات المجاورة، فالمقارنة بتطلع غلط: منكتفي باسم الخطأ
    if (["ghunna", "qalqalah", "tafkheem", "missing_shadda"].includes(e.errorClass)) return "";
    let a = plainPh(e.expected);
    const b = plainPh(e.observed);
    if (typeof a !== "string" || typeof b !== "string") return "";
    // عند الوقف بتسقط حركة آخر الكلمة: مو فرق
    if (/[aiu]$/.test(a) && !/[aiu]$/.test(b)) a = a.slice(0, -1);
    if (a === b) return "";
    let pre = 0;
    while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
    let suf = 0;
    while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
    if (e.errorClass?.startsWith("consonant_")) {
      const at = [...a].findIndex((c, i) => c !== b[i]);
      return at < 0 || !b[at] ? "" : t("tashSwap", `«${b[at]}»`, `«${a[at]}»`);
    }
    const marks = (x) => x.replace(/[^aiuāīū]/g, "");
    const want = marks(a.slice(pre, a.length - suf)), got = marks(b.slice(pre, b.length - suf));
    if (want === got) return "";
    if (!got) return t("tashMissing", phName(want));
    if (!want) return t("tashExtra", phName(got));
    return t("tashSwap", phName(got), phName(want));
  } catch { return ""; }
}
const TASH_BEEP = true;   // زمّارة خاصة بخطأ التشكيل (نغمتان ناعمتان) إضافةً للتلوين البرتقالي
const tashText = (cls, detail) => detail || t(TASH_LABEL[cls] ?? "tashGeneric");
function markTash(me, id, cls, el, detail = "") {
  if (!el) return;
  el.classList.add("tash");
  el.title = tashText(cls, detail);
  (me.tash ??= new Map()).set(id, el);
}
const PRON_CLASSES = new Set(["short_vowel", "long_vowel", "vowel_length", "missing_shadda", "madd_natural", "tafkheem", "ghunna", "qalqalah"]);
const isOmission = (c) => c === "skipped_passage" || c === "omitted_word";
const isPron = (c) => !!c && (PRON_CLASSES.has(c) || c.startsWith("consonant_"));
const TASH_LABEL = { short_vowel: "tashShort", long_vowel: "tashLong", vowel_length: "tashLong", missing_shadda: "tashShadda", madd_natural: "tashMadd", ghunna: "tashGhunna", qalqalah: "tashQalqala", tafkheem: "tashTafkheem" };
// ترتيب الكلمة داخل المصحف (للمقارنة بين المواقع)
const wordPos = (w) => (firstOfSurah[w.surah] + w.ayah - 1) * 1000 + w.word;
const inSeg = (w, seg, fromAyah) => w && w.surah === seg.surah && w.ayah >= fromAyah && w.ayah <= seg.toAyah;
function followsReading(previous, next, maxWords = 10) {
  if (!previous) return true;
  if (!next || previous.surah !== next.surah) return false;
  if (previous.ayah === next.ayah) {
    const d = next.word - previous.word;
    return d >= -1 && d <= maxWords;
  }
  if (next.ayah === previous.ayah + 1) {
    const prevAyah = ayahs[firstOfSurah[previous.surah] + previous.ayah - 1];
    return !!prevAyah && previous.word >= Math.max(1, prevAyah.words.length - 2) && next.word <= 3;
  }
  return false;
}
function noteWrongPosition(me, word) {
  const now = performance.now();
  const d = me.drift;
  const continues = d && d.surah === word.surah && d.ayah === word.ayah &&
    word.word >= d.word - 1 && word.word <= d.word + 10;
  if (continues) {
    d.word = word.word;
    d.count++;
  } else {
    me.drift = { surah: word.surah, ayah: word.ayah, word: word.word, count: 1, startedAt: now, lastAlarmAt: 0 };
  }
  const drift = me.drift;
  // لا نصدر صفارة القفز من تخمين واحد؛ يلزم استمرار متماسك لعدة كلمات.
  if (drift.count >= 3 && now - drift.startedAt >= 500 && now - drift.lastAlarmAt >= 3500) {
    alarm("wrong");
    jumpEffect();
    drift.lastAlarmAt = now;
    setStatus(t("wrongReading"));
  }
}

// كلمات المقطع بالترتيب (من آية البداية)
const meWords = (me) => (me.words ??= [...$("text").querySelectorAll(".w")].filter((x) => {
  const [s, a] = x.dataset.k.split(":").map(Number);
  return s === me.seg.surah && a >= me.fromAyah && a <= me.seg.toAyah;
}));

// القارئ نطّ: منضل واقفين محلنا. غلطة وحدة على أول كلمة تركها (بتضل مخفية لحد ما يقراها) وصفّارة كل شوي لحد ما يرجع
function noteJump(me) {
  const now = performance.now();
  if (me.jumped && now - me.jumpAt < 6000) return;
  const words = meWords(me), last = frontier(me.reached, me.far), at = last ? words.indexOf(wordEl(last)) : -1;
  const el = words[at + 1];
  if (!me.jumped && el && !el.classList.contains("bad")) {
    el.dataset.err = "skipped_passage";
    el.classList.add("veiled");
    if (me.errMode === "end") me.log.set(`skip:${el.dataset.k}`, { state: "confirmed", el });
    else { el.classList.add("bad"); me.mistakes.set(`skip:${el.dataset.k}`, el); }
  }
  me.jumped = true;
  me.jumpAt = now;
  if (me.errMode === "end") return;
  alarm("wrong");
  jumpEffect();
  setStatus(at >= 0 ? t("jumpStay", words[at].textContent.trim()) : t("jumpStayStart"));
}

// "نسيت شو بعدها": بيكشف الكلمتين الجايين وبتنحسب غلطة
function hintNext() {
  const me = run;
  if (!me || me.timer) return;
  const words = meWords(me), at = me.reached ? words.indexOf(wordEl(me.reached)) : -1;
  const from = Math.max(at + 1, me.hintTo || 0);
  const next = words.slice(from, from + 2);
  if (!next.length) return;
  for (let i = me.shownTo ?? 0; i < from; i++) words[i].classList.add("shown");
  me.shownTo = Math.max(me.shownTo ?? 0, from);
  me.hintTo = from + next.length;
  for (const x of next) x.classList.add("hinted");
  const el = next[0];
  el.classList.remove("veiled", "warn");
  if (!el.classList.contains("bad")) {
    el.dataset.err = "hint";
    el.classList.add("bad");
    me.mistakes.set(`hint:${el.dataset.k}`, el);
  }
  centerWord(next.at(-1));
  setStatus(t("hintUsed"));
}

// زر التلميح: بس وقت التسميع والنص مخفي
function paintHint() { $("hintBtn").hidden = !(run && $("text").classList.contains("hiding")); }

// مراقب تاني بيسمع نفس الصوت على كل المصحف: إذا القارئ انتقل لسورة تانية بيزمّر زمرة خاصة
function watchSurah(tilawa, me, seg) {
  if (compatOn() || flags.off("surahWatch")) return;
  try {
    const watch = tilawa.startFreeRecitation({ confirm: { after: "delay", ms: 1500 }, minConfidence: 0.65 });
    let other = 0, count = 0;
    watch.subscribe((e) => {
      if (e.type !== "position" || e.state !== "locked" || run !== me || me.timer) return;
      const w = e.observed?.[0]?.word;
      if (!w) return;
      // البسملة مشتركة بين السور، ما منعتبرها انتقال
      if (w.surah === seg.surah || (w.surah === 1 && w.ayah === 1) || (w.surah === 27 && w.ayah === 30)) { count = 0; return; }
      count = w.surah === other ? count + 1 : 1;
      other = w.surah;
      // آيات متشابهة: ما منزمّر إذا القارئ لسا ماشي صح بالمقطع
      if (count < 4 || performance.now() - (me.lastProgress || 0) < 3000) return;
      count = 0;
      alarm("surah");
      jumpEffect();
      setStatus(`${t("wrongReading").split(":")[0]}: ${t("surahWord")} ${sname(w.surah)}`);
    });
    // المراقب نموذج تاني بيضاعف الحمل، وهو ما بيزمّر إلا إذا القارئ واقف عن التقدّم.
    // فطول ما القراءة ماشية منحتفظ بآخر 3 ثواني صوت بس، وأول ما توقف 1.5 ثانية منعطيه ياهم ومنشغّله،
    // فبيعرف وين صار القارئ بنفس سرعة ما لو كان شغّال طول الوقت.
    const recent = [];
    let recentLen = 0;
    const feed = (pcm) => { watch.pushAudio(pcm, 16000).catch(() => {}); };
    const off = me.session.onAudio((audio) => {
      if (performance.now() - (me.lastProgress || 0) < 1500) {
        recent.push(audio.slice());
        recentLen += audio.length;
        while (recent.length && recentLen - recent[0].length >= 3 * 16000) recentLen -= recent.shift().length;
        return;
      }
      if (recentLen) {
        const past = new Float32Array(recentLen);
        let at = 0;
        for (const part of recent) { past.set(part, at); at += part.length; }
        recent.length = 0;
        recentLen = 0;
        feed(past);
      }
      feed(audio.slice());
    });
    me.session.onEnded(() => { off(); watch.dispose(); });
  } catch (err) { console.warn("[watch] surah watcher unavailable", err); }
}

async function listen(tilawa, index, fromAyah, mistakes, prepared, keepClips = false) {
  const seg = segments[index];
  const session = tilawa.startMemorization(
    { surah: seg.surah, fromAyah, toAyah: seg.toAyah },
    policyFor(tilawa),
  );
  // نسخة التشخيص بس (DIAG=1)
  if (__DIAG__) diagAttach(session, { surah: seg.surah, fromAyah, toAyah: seg.toAyah, compat: compatOn(), tash: tashMode() });
  const lastAyah = ayahs[firstOfSurah[seg.surah] + seg.toAyah - 1];
  const me = { session, index, mistakes, seg, fromAyah, mic: null, timer: null, viewHash: viewHash(), reached: null, far: null, drift: null, lastConfirmedAt: 0, errMode: errMode(), log: new Map() };

  if (!mistakes.size && !keepClips) clips.clear();
  const rec = { parts: [], len: 0, words: new Map() };   // words: امتى وصل لكل كلمة
  const offRec = session.onAudio((a) => {
    if (rec.len > 10 * 60 * 16000) return;   // حد 10 دقايق
    rec.parts.push(Int16Array.from(a, (x) => Math.max(-1, Math.min(1, x)) * 32767));
    rec.len += a.length;
  });
  session.onEnded?.(() => offRec());
  const held = new Map();   // أخطاء على كلمات لسا ما وصلها القارئ
  const onEvent = (e) => {
    if (e.type === "checker" && forgiven(e, wordEl(e.location)?.textContent)) e = { ...e, state: "resolved" };
    if (e.type === "checker" && inSeg(e.location, seg, fromAyah)) {
      held.delete(e.id);
      const k = wordEl(e.location)?.dataset.k;
      if (k && e.state !== "resolved" && clips.get(k)?.rec !== rec) clips.set(k, { rec, at: rec.len });
      if (e.state !== "resolved" && e.state !== "uncertain") {
        const g = gate(wordPos(e.location), me.far ? wordPos(me.far) : 0, me.reached ? wordPos(me.reached) : 0);
        if (g === "hold") held.set(e.id, e);
        if (g !== "now") return;
      }
    }
    if (e.type === "position") {
      const c = e.observed?.[0];
      const w = c?.word;
      if (!w || e.state !== "locked") return; // لا نتبع التخمينات الملتبسة أو غير المثبّتة
      // الرجوع لآيات قبل نقطة البداية (نفس السورة) إعادة مو غلط
      if (!inSeg(w, seg, fromAyah)) { if (w.surah === seg.surah && w.ayah < fromAyah) me.drift = null; else noteWrongPosition(me, w); return; }
      // تتبّع القارئ: إذا الموضع الجديد بيكمّل القراءة (لقدّام لحد 10 كلمات) منقبله مباشرة، حتى لو المحرك لسا
      // "متوقع" كلمة قبله (القارئ غلط/نطّ كلمات وكمّل). الأخطاء نفسها بيعلنها checker، فما في داعي نوقف المؤشر.
      const prev = me.reached;
      let rewound = false;
      const list = meWords(me);
      const front = frontier(prev, me.far);
      const between = front ? list.indexOf(wordEl(w)) - list.indexOf(wordEl(front)) - 1 : 0;
      if (isBehind(prev, w)) {
        // إعادة (لأي مسافة لورا): بدون صفارة أبداً، ومنلحق القارئ بعد قراءتين متتابعتين.
        me.drift = null;
        const same = isCoherent(me.cand, w);
        me.cand = { surah: w.surah, ayah: w.ayah, word: w.word, count: same ? me.cand.count + 1 : 1, from: same ? me.cand.from ?? w : w };
        if (me.cand.count < 2) return;
        // الرجوع لآية قبل: لازم نشوفو عم يتقدّم، لأنو كلمة وحدة مكررة (متل «الذي») ممكن المحرك يلقطها من آية تانية
        if (w.ayah < prev.ayah && w.ayah === me.cand.from.ayah && w.word === me.cand.from.word) return;
        rewound = true;
        held.clear();
      } else if (jumpedAhead(front, w, between)) {
        // نطّ من آية لآية: ما منلحقه. بعد ٣ قراءات متماسكة منزمّر ومنستنى يرجع.
        me.drift = null;
        me.cand = { surah: w.surah, ayah: w.ayah, word: w.word, count: isCoherent(me.cand, w) ? me.cand.count + 1 : 1 };
        if (me.cand.count >= 3) { held.clear(); noteJump(me); }
        return;
      } else if (!followsReading(prev, w, 10)) {
        // الآية اللي بعدها قبل ما يخلص الحالية بكم كلمة (غالباً تأخّر من المحرك)، أو قفزة قصيرة جوّا الآية
        const c = me.cand;
        const coherent = c && c.surah === w.surah && c.ayah === w.ayah && w.word >= c.word && w.word - c.word <= 4;
        me.cand = coherent ? { ...c, word: w.word, count: c.count + 1 } : { surah: w.surah, ayah: w.ayah, word: w.word, count: 1 };
        if (me.cand.count < (prev && w.ayah === prev.ayah ? 2 : 3)) return;
        rewound = w.ayah < prev.ayah || (w.ayah === prev.ayah && w.word < prev.word - 1);
      } else {
        rewound = !!prev && w.ayah === prev.ayah && w.word < prev.word - 1;
      }
      if (me.jumped && me.errMode !== "end") setStatus(t("listening", num(mistakes.size)));   // رجع لمحله
      me.jumped = false;
      me.cand = null;
      // لما القارئ يعيد الآية: نشيل علامات "مشكوك فيها" القديمة (البرتقالية/المنقطة)، الأخطاء المؤكدة بتضل لحد ما يصححها المحرك.
      if (rewound) for (const [id, x] of mistakes) if (x?.classList.contains("warn") && !x.classList.contains("bad")) { x.classList.remove("warn"); mistakes.delete(id); }
      if (rewound && me.tash) for (const [id, x] of me.tash) {
        const [s2, a2, w2] = x.dataset.k.split(":").map(Number);
        if (s2 === w.surah && (a2 > w.ayah || (a2 === w.ayah && w2 >= w.word))) { x.classList.remove("tash"); x.removeAttribute("title"); me.tash.delete(id); }
      }
      me.drift = null;
      me.lastProgress = performance.now();
      const el = wordEl(w);
      if (!el) return;
      me.reached = w;
      if (!rec.words.has(el.dataset.k)) rec.words.set(el.dataset.k, rec.len);
      if (!me.far || wordPos(w) > wordPos(me.far)) me.far = w;
      for (const [id, x] of held) if (wordPos(x.location) <= wordPos(me.far)) { held.delete(id); onEvent(x); }
      $("text").querySelector(".cur")?.classList.remove("cur");
      el.classList.add("cur");
      const at = meWords(me).indexOf(el);
      if (at >= 0) {
        // بلّش من نص المقطع: ما منكشف اللي ما قراه
        me.shownTo ??= at > 4 ? at : 0;
        // الحالية بتضل مخفية: المحرك ممكن يسبق القارئ، فلو كشفناها بيعرف أول الآية الجاية قبل ما يقولها
        for (let i = me.shownTo; i < at; i++) me.words[i].classList.add("shown");
        me.shownTo = Math.max(me.shownTo, at);
      }
      centerWord(el);
      if (w.ayah === seg.toAyah && w.word === lastAyah.words.length && !me.timer)
        // مع الانتقال التلقائي منقصّر الانتظار، حتى ما يسبق القارئ الصفحة الجديدة
        me.timer = setTimeout(() => finish(me, true), index + 1 >= segments.length && canAdvance() ? 1200 : 2500);
    } else if (e.type === "checker") {
      if (!inSeg(e.location, seg, fromAyah)) return;
      const el = wordEl(e.location);
      // أحكام التشكيل/النطق بتجي من المحرك مرة وحدة: confirmed أو uncertain، وما بتتحوّل لـ resolved بعدين.
      // قبل كانت بتمرّ على منطق أخطاء الحفظ، فكانت: بتتلوّن أحمر (bad) وتنحسب خطأ حفظ وتضل بعد ما القارئ يصحّح،
      // وحكم uncertain كان يمسح علامة خطأ حفظ حقيقية عن نفس الكلمة. هلأ بنعالجها لحالها: برتقالي فقط.
      if (isPron(e.errorClass)) {
        if (e.state !== "confirmed") return;
        const detail = tashDetail(e);
        if (me.errMode === "end") { me.log.set(e.id, { state: "confirmed", pron: e.errorClass, detail, el }); return; }
        markTash(me, e.id, e.errorClass, el, detail);
        if (TASH_BEEP) alarm("tash");
        if (run === me) setStatus(`${el ? `«${el.textContent.trim()}»: ` : ""}${tashText(e.errorClass, detail)}`);
        return;
      }
      if (el?.classList.contains("hinted") || el?.classList.contains("veiled")) return;   // محسوبة من قبل
      // وأثناء النطّ ما منحكم على الكلمات اللي ما وصلها
      if (me.jumped && me.far && wordPos(e.location) > wordPos(me.far)) return;
      // وضع "بعد الإيقاف": نسجّل بصمت (بدون صفارة ولا تلوين) وبنعرض الأخطاء كلها لما توقف
      mistakes.delete(`skip:${el?.dataset.k}`);
      if (el) { el.dataset.heard = e.observed || ""; el.dataset.err = e.errorClass || ""; }
      if (me.errMode === "end") {
        me.log.set(e.id, { state: e.state, due: e.due === true, el });
        return;
      }
      if (e.state === "suspected" && e.due && (e.confidence ?? 1) >= 0.7) {
        // حذف كلمة/مقطع: القارئ كمّل بعدها، فنعتبره خطأ فوراً بدل ما نستنى لآخر التسميع
        if (!mistakes.has(e.id)) alarm(e.errorClass === "skipped_passage" ? "wrong" : "normal");
        mistakes.set(e.id, el);
        el?.classList.add("bad");
        el?.classList.remove("warn");
      } else if (e.state === "confirmed") {
        if (!mistakes.has(e.id)) {
          const now = performance.now();
          const repeated = me.lastConfirmedAt && now - me.lastConfirmedAt <= 5000;
          alarm(e.errorClass === "skipped_passage" || repeated ? "wrong" : "normal");
          me.lastConfirmedAt = now;
        }
        mistakes.set(e.id, el);
        el?.classList.add("bad");
        el?.classList.remove("warn");
      } else if (e.state === "resolved" || e.state === "uncertain") {
        mistakes.delete(e.id);
        el?.classList.remove("bad", "warn");
      }
      if (run === me) setStatus(t("listening", num(mistakes.size)));
    }
  };
  session.subscribe(onEvent);

  run = me;
  watchSurah(tilawa, me, seg);
  try {
    me.mic = await tilawa.listen(session, { prepared });
  } catch (err) {
    run = null;
    session.dispose();
    throw err;
  }
  if (run !== me) return me.mic.stop();
  lockRange();
  $("mic").classList.add("on");
  setReciting(true);
  if (index === 0) centerWord($("text").querySelector(`.w[data-x="${rng.from}"]`));
  setStatus(me.errMode === "end" ? t("listeningEnd") : t("listening", num(mistakes.size)));
  if (tashMode() !== "off" && !hasVerifier(tilawa)) { console.warn("[tash] word verifier not loaded; pronunciation check disabled"); setStatus(t("tashNoVerifier")); }
  navigator.wakeLock?.request("screen").then((l) => { me.lock = l; }, () => {});
}

// وضع "بعد الإيقاف": بنعرض كل الأخطاء المؤكدة دفعة وحدة، وبننزل لأول خطأ
function flushDeferred(me) {
  if (me.errMode !== "end" || !me.log?.size) return;
  let first = null;
  for (const [id, x] of me.log) {
    if (x.pron) { markTash(me, id, x.pron, x.el, x.detail); continue; }
    if (!(x.state === "confirmed" || (x.state === "suspected" && x.due))) continue;
    me.mistakes.set(id, x.el);
    x.el?.classList.add("bad");
    x.el?.classList.remove("warn");
    if (x.el && (!first || first.compareDocumentPosition(x.el) & Node.DOCUMENT_POSITION_PRECEDING)) first = x.el;
  }
  me.log.clear();
  first?.scrollIntoView({ block: "center", behavior: "smooth" });
}

async function finish(me = run, completed = false) {
  if (!me || run !== me || finishing) return;
  // اقفل بدء جلسة ثانية طوال تحرير المايك أو الانتقال بين السور.
  finishing = true;
  run = null;
  for (const x of $("text").querySelectorAll(".w.veiled")) x.classList.remove("veiled");   // بالنتيجة بتبين
  if (me.reached) wordEl(me.reached)?.classList.add("shown");   // المايك رح يسكّر: منكشف آخر كلمة وصلها
  const ayat = recitedAyat(), found = readerMistakes();   // قبل ما تتغيّر الصفحة
  clearTimeout(me.timer);
  $("mic").classList.add("on");
  lockRange();
  try {
    try { await me.lock?.release?.(); } catch {}
    try { await me.mic?.stop?.(); } catch {}
    const advance = completed && me.index + 1 >= segments.length && me.viewHash === viewHash() && canAdvance();
    if (!advance && !(completed && me.index + 1 < segments.length)) setReciting(false);
    if (me.errMode === "end") await new Promise((r) => setTimeout(r, 300));   // نستنى آخر قرارات المحرك قبل ما نعرض الأخطاء
    try { flushDeferred(me); } catch {}
    // إذا ترك الصفحة، منسجّل الأخطاء اللي أخدناها قبل ما تتغيّر
    try { recordSurah(me, ayat, location.hash === me.viewHash ? readerMistakes() : found); } catch (e) { console.warn("[stats]", e); }
    try { me.session?.dispose?.(); } catch {}
    if (me.reached && autoMark()) setMark(firstOfSurah[me.reached.surah] + me.reached.ayah - 1, me.viewHash);
    if (completed && me.index + 1 < segments.length) {
      // الصفحة فيها أكثر من سورة: كمّل للسورة التالية قبل فتح جلسة يدوية جديدة.
      const next = me.index + 1;
      try {
        await listen(await loadEngine(), next, segments[next].fromAyah, me.mistakes);
        return;
      } catch (e) { setStatus(t("err", e?.message || e)); }
    }
    if (advance && location.hash === me.viewHash) {
      carried = withCurrentPage(carried);   // أخطاء هالصفحة بتضل بالنتيجة النهائية والمراجعة
      wird.add(ayat);
      try {
        await new Promise((resolve) => {
          addEventListener("hashchange", resolve, { once: true });   // بعد ما route() يرسم الصفحة الجديدة
          location.replace(`#/p/${view.n + 1}`);
        });
        segments = rangeSegments();
        await listen(await loadEngine(), 0, segments[0].fromAyah, new Map(), undefined, true);
        navigator.vibrate?.(60);
        tone(1320, 0.1, 0, 0.25, "sine");   // إشارة: الصفحة الجديدة جاهزة وعم نسمعك
      } catch (e) { setStatus(t("err", e?.message || e)); }
      return;
    }
    const tn = (me.tash?.size || 0) + (carried?.tash || 0);
    const bn = me.mistakes.size + (carried?.bad || 0);
    setStatus((bn ? t("doneMistakes", num(bn)) : t("doneClean")) + (tn ? ` · ${t("tashCount", num(tn))}` : ""));
    wird.add(ayat);
    if (location.hash === me.viewHash) showResult();
  } finally {
    finishing = false;
    if (!run) { $("mic").classList.remove("on"); setReciting(false); }
    lockRange();
    if (run && location.hash !== run.viewHash) void finish();   // القارئ غيّر الشاشة أثناء الانتقال
  }
}

/* ---------- التخزين المحلي للصوت ---------- */
const CDN = "https://cdn.islamic.network/quran/audio";
const BITRATES = [64, 128];   // نجرّب الأخف أولاً
const urlOf = (rec, n, br) => `${CDN}/${br}/${rec}/${n}.mp3`;
// الجودة اللي اشتغلت لهالقارئ آخر مرة بتتجرّب أولاً (بدل طلب فاشل قبل كل آية)
const bitratesFor = (rec) => {
  const last = Number(store.get(`br:${rec}`));
  return BITRATES.includes(last) ? [last, ...BITRATES.filter((b) => b !== last)] : BITRATES;
};
const rememberBr = (rec, src) => {
  const br = BITRATES.find((b) => String(src).includes(`/${b}/${rec}/`));
  if (br) store.set(`br:${rec}`, String(br));
};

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
  if (!db) throw new Error("storage unavailable");
  await new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction("a", "readwrite"); }
    catch (e) { reject(e); return; }
    const o = tx.objectStore("a");
    nums.forEach((n) => o.delete(`${rec}:${n}`));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("delete transaction failed"));
    tx.onabort = () => reject(tx.error || new Error("delete transaction aborted"));
  });
  const sizes = await sizesOf(rec);
  nums.forEach((n) => sizes.delete(n));
}

/* ---------- قائمة الاختيار (بدل قائمة المتصفح الافتراضية) ---------- */
const normAr = (x) => String(x || "").replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLowerCase();
let pickerCleanup = null;
const closePicker = () => pickerCleanup?.();
function openPicker({ title, items, value, grid = false, onPick }) {
  closePicker();
  const scrim = document.createElement("div");
  scrim.className = "pick-scrim";
  const sheet = document.createElement("div");
  sheet.className = "pick-sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", title);
  const grab = document.createElement("div"); grab.className = "pick-grab";
  const head = document.createElement("div"); head.className = "pick-head";
  const h = document.createElement("h3"); h.textContent = title;
  const x = document.createElement("button"); x.type = "button"; x.className = "pick-x"; x.textContent = "✕"; x.setAttribute("aria-label", "close");
  head.append(h, x);
  sheet.append(grab, head);
  let search = null;
  if (!grid && items.length > 8) {
    search = document.createElement("input");
    search.type = "search"; search.className = "pick-search"; search.placeholder = t("pickSearch");
    search.autocomplete = "off"; search.setAttribute("aria-label", t("pickSearch"));
    sheet.append(search);
  }
  const list = document.createElement("div");
  list.className = "pick-list" + (grid ? " grid" : "");
  list.setAttribute("role", "listbox");
  const empty = document.createElement("div"); empty.className = "pick-empty"; empty.textContent = t("pickNone"); empty.hidden = true;
  const rows = items.map((it) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pick-item" + (String(it.value) === String(value) ? " on" : "");
    b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(it.value) === String(value));
    if (grid) b.textContent = it.label;
    else {
      if (it.ico) { const i = document.createElement("span"); i.className = "pi-ico"; i.textContent = it.ico; b.append(i); }
      const tx = document.createElement("span"); tx.className = "pi-txt";
      const n = document.createElement("b"); n.textContent = it.label; tx.append(n);
      if (it.sub) { const sm = document.createElement("small"); sm.textContent = it.sub; tx.append(sm); }
      const ok = document.createElement("span"); ok.className = "pi-ok"; ok.textContent = "✓";
      b.append(tx, ok);
    }
    b.onclick = () => { closePicker(); onPick(it.value); };
    list.append(b);
    return { it, b, hay: normAr(`${it.label} ${it.search || ""}`) };
  });
  list.append(empty);
  sheet.append(list);
  if (search) search.oninput = () => {
    const q = normAr(search.value.trim());
    let n = 0;
    for (const r of rows) { const show = !q || r.hay.includes(q); r.b.hidden = !show; if (show) n++; }
    empty.hidden = n > 0;
  };
  const onKey = (e) => { if (e.key === "Escape") closePicker(); };
  let closed = false;
  pickerCleanup = () => {
    if (closed) return;
    closed = true; pickerCleanup = null;
    document.removeEventListener("keydown", onKey);
    document.body.classList.remove("picking");
    scrim.classList.remove("open"); sheet.classList.remove("open");
    setTimeout(() => { scrim.remove(); sheet.remove(); }, 220);
  };
  scrim.onclick = x.onclick = closePicker;
  document.addEventListener("keydown", onKey);
  document.body.classList.add("picking");
  document.body.append(scrim, sheet);
  requestAnimationFrame(() => {
    scrim.classList.add("open"); sheet.classList.add("open");
    const on = list.querySelector(".on");
    if (on) list.scrollTop = on.offsetTop - list.clientHeight / 2 + on.offsetHeight / 2;
    if (search && matchMedia("(pointer:fine)").matches) search.focus();
  });
}
function bindRangePicker(id, titleKey) {
  const sel = $(id);
  sel.closest(".rpill")?.addEventListener("click", (e) => {
    e.preventDefault();
    if (sel.disabled) return;
    const items = Array.from(sel.options, (o) => ({ value: o.value, label: o.textContent }));
    openPicker({
      title: t(titleKey), items, value: sel.value,
      grid: items.every((i) => i.label.length <= 4),
      onPick: (v) => { sel.value = v; sel.dispatchEvent(new Event("change", { bubbles: true })); },
    });
  });
}
bindRangePicker("rFrom", "pickFrom");
bindRangePicker("rTo", "pickTo");
colorSelects(openPicker);

/* ---------- القرّاء ---------- */
const currentReciter = () => (RECITERS.some((r) => r[0] === store.get("reciter")) ? store.get("reciter") : RECITERS[0][0]);
const reciterName = (r) => (lang === "ar" ? r[1] : r[2]);
function syncReciterBtn(sel) {
  const b = sel._btn;
  if (!b) return;
  const r = RECITERS.find((x) => x[0] === currentReciter());
  const name = r ? reciterName(r) : "";
  b.querySelector(".pb-name").textContent = name;
  b.querySelector(".pb-ico").textContent = [...name][0] || "";
  b.setAttribute("aria-label", `${t("reciter")}: ${name}`);
}
function enhanceReciter(sel) {
  if (!sel._btn) {
    sel.style.display = "none"; sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true");
    const b = document.createElement("button");
    b.type = "button"; b.className = "reciter pickbtn";
    b.innerHTML = '<span class="pb-ico" aria-hidden="true"></span><span class="pb-name"></span><svg class="pb-chev" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
    b.onclick = openReciterPicker;
    sel.after(b);
    sel._btn = b;
  }
  syncReciterBtn(sel);
}
function openReciterPicker() {
  openPicker({
    title: t("reciter"),
    value: currentReciter(),
    items: RECITERS.map((r) => ({ value: r[0], label: reciterName(r), sub: lang === "ar" ? r[2] : r[1], ico: [...reciterName(r)][0], search: `${r[1]} ${r[2]}` })),
    onPick: setReciter,
  });
}
function fillReciters() {
  document.querySelectorAll("select.reciter").forEach((sel) => {
    sel.replaceChildren(...RECITERS.map(([id, ar, en]) => new Option(lang === "ar" ? ar : en, id)));
    sel.value = currentReciter();
    sel.onchange = () => setReciter(sel.value);
    enhanceReciter(sel);
  });
}
function setReciter(id) {
  store.set("reciter", id);
  document.querySelectorAll("select.reciter").forEach((s) => { s.value = id; syncReciterBtn(s); });
  stopPlay();
  refreshDlBtn();
  if (screen === "downloads") renderDownloads();
}

/* ---------- مراجعة الأخطاء ---------- */
async function ayahSources(i) {   // مصادر صوت الآية للقارئ المختار: المحمّل أولاً ثم النت
  const rec = currentReciter();
  let blob = null;
  blob = await dbGet(`${rec}:${i + 1}`);   // المنزّل فقط، وإلا بث مباشر
  const local = blob ? URL.createObjectURL(blob) : null;
  return { urls: [...(local ? [local] : []), ...bitratesFor(rec).map((br) => urlOf(rec, i + 1, br))], free: () => { if (local) URL.revokeObjectURL(local); } };
}
// صوت القارئ نفسه: بالذاكرة بس، ما بينحفظ ولا بينبعت
const clips = new Map();   // "سورة:آية:كلمة" → { rec, at }
let clipUrl = "";
function myClip(i, w) {
  const c = clips.get(`${ayahs[i].s}:${ayahs[i].a}:${w}`);
  if (!c) return null;
  return () => {
    const before = [];   // الكلمات اللي قبل الغلط، من الأقرب (ولو بالآية السابقة)
    for (let a = i, n = w - 1; before.length < 5; n--) {
      if (n < 1) { if (--a < 0 || ayahs[a].s !== ayahs[i].s) break; n = ayahs[a].words.length; }
      before.push(c.rec.words.get(`${ayahs[a].s}:${ayahs[a].a}:${n}`));
    }
    const from = clipStart(before, c.at), to = Math.min(c.rec.len, c.at + 16000);
    const v = new DataView(new ArrayBuffer(44 + (to - from) * 2));
    const str = (o, s) => [...s].forEach((ch, j) => v.setUint8(o + j, ch.charCodeAt(0)));
    str(0, "RIFF"); v.setUint32(4, v.byteLength - 8, true); str(8, "WAVEfmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, "data"); v.setUint32(40, (to - from) * 2, true);
    let pos = 0;
    for (const part of c.rec.parts) {
      for (let j = Math.max(0, from - pos); j < Math.min(part.length, to - pos); j++) v.setInt16(44 + (pos + j - from) * 2, part[j], true);
      pos += part.length;
    }
    URL.revokeObjectURL(clipUrl);
    return (clipUrl = URL.createObjectURL(new Blob([v], { type: "audio/wav" })));
  };
}
const review = createReview({
  myClip,
  ayahs, ayahSources, num, label: (x) => sname(x),
  prefetch: (i) => prefetchAyah(currentReciter(), i + 1), applySpeed,
  reciterName: () => reciterName(RECITERS.find((r) => r[0] === currentReciter())),
  onOpen: () => stopPlay(),
  // "قلتها صح": بيوصل للإدارة المكان واللي سمعه التطبيق (بدون أي صوت)
  onReport: (i, w) => feedback.submit({ kind: "note", message: `✅ بلاغ صح | ${ayahs[i].s}:${ayahs[i].a}:${w.w} | ${sens()} | ${w.kind} | ${w.heard}` }),
});

// الورد اليومي: بينحسب من آيات التسميع والسبر الصوتي
const wird = createWird({ store, num, root: $("wird"), juzStartPage: data.juz.map((id) => pageOf[id - 1]), pageOf, onChange: () => paintStreak() });
// أيام الحماسة بالشريط الفوقاني: ملوّنة إذا ورد اليوم خلص
function paintStreak() {
  const { days, today } = wird.streak(), b = $("streakTop");
  b.classList.toggle("on", today);
  b.querySelector("b").textContent = num(days);
}
const surahStats = createSurahStats({ store, ayahs });
let counted = new Set();   // السور اللي انحسبت بهالتسميع (مع الانتقال التلقائي للصفحة الجاية)

// بعد كل تسميع: منسجّل لسورة المقطع شو قرأ وقديش غلط
function recordSurah(me, ayat, mistakes) {
  const s = me.seg.surah, mine = (i) => ayahs[i].s === s;
  const wrong = mistakes.filter((m) => mine(m.i)), words = wrong.flatMap((m) => m.words), done = ayat.filter(mine);
  if (!done.length && !words.length) return;
  if (!carried) counted = new Set();
  const bad = words.filter((w) => w.kind === "bad").length;
  surahStats.record(s, { ayat: done, wrong: wrong.map((m) => m.i), bad, tash: words.length - bad, again: counted.has(s) });
  counted.add(s);
}
// الآيات اللي وصل لآخر كلمة فيها
const recitedAyat = () => [...new Set([...$("text").querySelectorAll(".w.shown")]
  .filter((el) => +el.dataset.k.split(":")[2] === ayahs[+el.dataset.x].words.length)
  .map((el) => +el.dataset.x))];

// ملخص التسميع: علامة كبيرة + زر المراجعة
function hideResult() { $("tasmeeResult")?.remove(); }
function readerMistakes() {
  const map = new Map();
  for (const el of $("text").querySelectorAll(".w.bad, .w.tash")) {
    const i = +el.dataset.x, w = +el.dataset.k.split(":")[2];
    if (!map.has(i)) map.set(i, { i, words: [] });
    const bad = el.classList.contains("bad");
    map.get(i).words.push({ w, kind: bad ? "bad" : "tash", heard: el.dataset.heard || "", why: bad ? t(MEM_LABEL[el.dataset.err] ?? "errMem") : el.title });
  }
  return [...map.values()].sort((a, b) => a.i - b.i);
}
const MEM_LABEL = { wrong_word: "errMemWrong", omitted_word: "errOmitted", added_word: "errAdded", skipped_passage: "errSkipped", hint: "errHint" };

// "عرض المزيد": كل الأخطاء بقائمة وحدة، كل كلمة وشو غلطها
function closeMistakes() { $("mistakes")?.remove(); }
let carried = null;   // حصيلة الصفحات السابقة بنفس جلسة التسميع (مع الانتقال التلقائي)
const pageStats = () => ({
  total: $("text").querySelectorAll(".w.shown, .w.bad, .w.tash").length,
  bad: $("text").querySelectorAll(".w.bad").length,
  tash: $("text").querySelectorAll(".w.tash:not(.bad)").length,
});
const allMistakes = () => [...(carried?.items || []), ...readerMistakes()];
function withCurrentPage(prev) {
  const s = pageStats();
  return { items: [...(prev?.items || []), ...readerMistakes()], total: (prev?.total || 0) + s.total, bad: (prev?.bad || 0) + s.bad, tash: (prev?.tash || 0) + s.tash };
}
function showMistakes() {
  closeMistakes();
  const list = allMistakes();
  if (!list.length) return;
  const box = document.createElement("div");
  box.id = "mistakes";
  box.innerHTML = `<div class="rv-sheet" role="dialog" aria-modal="true">
    <div class="rv-head"><b></b><button type="button" class="rv-x" aria-label="إغلاق">✕</button></div>
    <div class="ms-list"></div></div>`;
  const total = list.reduce((n, it) => n + it.words.length, 0);
  box.querySelector("b").textContent = `${t("myMistakes")} (${num(total)})`;
  box.querySelector(".ms-list").append(...list.flatMap((it, k) => it.words.map((w) => {
    const v = ayahs[it.i];
    const row = document.createElement("button");
    row.type = "button";
    row.className = `ms-row ${w.kind}`;
    row.innerHTML = "<b></b><small></small><span></span>";
    row.querySelector("b").textContent = v.words[w.w - 1];
    row.querySelector("small").textContent = `${sname(v.s)} · ${num(v.a)}`;
    row.querySelector("span").textContent = w.why;
    // الضغط بيفتح المراجعة الصوتية على نفس الآية (مو أثناء التسميع: المايك بيسمع الصوت)
    row.onclick = () => { if (run || busy || finishing) return; closeMistakes(); review.open(list, k); };
    return row;
  })));
  box.querySelector(".rv-x").onclick = closeMistakes;
  box.onclick = (e) => { if (e.target === box) closeMistakes(); };
  document.body.append(box);
}
$("moreBtn").addEventListener("click", showMistakes);

function showResult() {
  hideResult();
  const s = pageStats();
  const total = s.total + (carried?.total || 0);
  if (!total) return;
  const bad = s.bad + (carried?.bad || 0);
  const tash = s.tash + (carried?.tash || 0);
  // العلامة: نسبة الكلمات الصحيحة من اللي قرأته (خطأ التشكيل بنص غلطة)
  const score = Math.max(0, Math.floor(100 * (total - bad - tash / 2) / total));
  const d = document.createElement("div");
  d.id = "tasmeeResult";
  d.className = score >= 90 ? "good" : score >= 70 ? "mid" : "low";
  d.innerHTML = `<button type="button" class="tr-x" aria-label="إغلاق">✕</button>
    <div class="tr-score"><b></b><small>من ١٠٠</small></div>
    <div class="tr-info"><b></b><small></small></div>
    <button type="button" class="tr-go primary">🎧 راجع أخطائي</button>`;
  d.querySelector(".tr-score b").textContent = num(score);
  d.querySelector(".tr-info b").textContent = score === 100 ? "ما شاء الله، بدون أخطاء" : score >= 90 ? "ممتاز" : score >= 70 ? "جيد، راجع أخطاءك" : "بدها مراجعة";
  d.querySelector(".tr-info small").textContent = `أخطاء الحفظ: ${num(bad)} · التشكيل: ${num(tash)} · الكلمات: ${num(total)}`;
  const go = d.querySelector(".tr-go");
  go.hidden = !(bad || tash);
  const items = allMistakes();
  go.onclick = () => review.open(items);
  d.querySelector(".tr-x").onclick = hideResult;
  $("bar").prepend(d);
}

/* ---------- تحميل الآية التالية مسبقاً ---------- */
const ahead = new Map();   // "القارئ:رقم الآية" → وعد بملف الصوت (بالذاكرة بس)
function prefetchAyah(rec, n) {
  const key = `${rec}:${n}`;
  if (n > ayahs.length || ahead.has(key)) return;
  const job = dbGet(key).then((b) => b || fetchAyah(rec, n)).catch(() => null);
  ahead.set(key, job);
  job.then((b) => { if (!b && ahead.get(key) === job) ahead.delete(key); });   // فشل: منرجع نجرّب بعدين
  while (ahead.size > 4) ahead.delete(ahead.keys().next().value);
}
const ayahBlob = async (rec, n) => (await ahead.get(`${rec}:${n}`)) || dbGet(`${rec}:${n}`);

/* ---------- سرعة التلاوة ---------- */
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const currentSpeed = () => (SPEEDS.includes(Number(store.get("speed"))) ? Number(store.get("speed")) : 1);
// function مو const: createReview بياخدها قبل هالسطر، وبالحزمة المبنية const بتوصله undefined فبيسكت كل صوت المراجعة
function applySpeed(el) { el.defaultPlaybackRate = el.playbackRate = currentSpeed(); }
function fillSpeeds() {
  document.querySelectorAll("select.speed").forEach((sel) => {
    sel.replaceChildren(...SPEEDS.map((v) => new Option(`${v}×`, String(v))));
    sel.value = String(currentSpeed());
    sel.setAttribute("aria-label", t("speed"));
    sel.onchange = () => {
      store.set("speed", sel.value);
      document.querySelectorAll("select.speed").forEach((s) => { s.value = sel.value; });
      applySpeed(pa);   // بيتغيّر فوراً حتى والصوت شغّال
    };
  });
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
  if (me?.last != null && autoMark()) setMark(me.last, me.hash);
  pa.onended = pa.onerror = null;
  pa.pause();
  me?.abort?.();
  setPlayUI(false);
  $("text").querySelectorAll(".play").forEach((e) => e.classList.remove("play"));
}
async function playOne(i, me) {
  me.last = i;
  markPlaying(ayahs[i]);
  const rec = currentReciter();
  if (i < rng.to) prefetchAyah(rec, i + 2);
  if (i + 1 < rng.to) prefetchAyah(rec, i + 3);
  let blob = null;
  try { blob = await ayahBlob(rec, i + 1); } catch {}
  if (playing !== me) return false;
  const local = blob ? URL.createObjectURL(blob) : null;
  return new Promise((resolve) => {
    let settled = false;
    let tried = 0;
    let sourceId = 0;
    const cleanup = () => {
      pa.onended = pa.onerror = null;
      if (local) { try { URL.revokeObjectURL(local); } catch {} }
      if (me.abort === abort) me.abort = null;
    };
    const finishOne = (ok) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(ok);
    };
    const abort = () => finishOne(false);
    me.abort = abort;
    const order = bitratesFor(rec);
    const next = () => (tried < order.length ? urlOf(rec, i + 1, order[tried++]) : null);
    const failSource = (id, src) => {
      if (settled || id !== sourceId) return;
      const fallback = next();
      if (fallback) tryPlay(fallback);
      else { setStatus(t("audioFail")); finishOne(false); }
    };
    const tryPlay = (src) => {
      if (!src || settled) {
        setStatus(t("audioFail"));
        finishOne(false);
        return;
      }
      const id = ++sourceId;
      pa.onended = () => { if (id === sourceId) { rememberBr(rec, src); finishOne(true); } };
      pa.onerror = () => failSource(id, pa.currentSrc || pa.src);
      pa.src = src;
      applySpeed(pa);
      const attempt = pa.play();
      if (attempt?.then) attempt.catch(() => {
        // play() يمكن أن يرفض حتى بدون حدث error؛ لا نترك الوعد والواجهة معلّقين.
        failSource(id, src);
      });
    };
    tryPlay(local || next());
  });
}
async function togglePlay() {
  if (run) return setStatus(t("stopMicFirst"));
  review.stop();
  if (playing) return stopPlay();
  const to = rng.to + 1;
  let i = rng.from;
  const me = (playing = { hash: viewHash(), last: null });
  setPlayUI(true);
  setStatus(t("playing"));
  let failed = false;
  for (; i < to && playing === me; i++) {
    if (!(await playOne(i, me))) { failed = playing === me; break; }
  }
  if (playing === me) {
    stopPlay();
    if (failed) setStatus(t("audioFail"));
    else setStatus(t("playDone"));
  } else if (playing === null) setPlayUI(false);
}

/* ---------- التنزيل ---------- */
let job = null;        // { rec, surah, stop, done, total }
let allCtl = null;     // تنزيل كل السور

async function fetchAyah(rec, n, signal) {
  for (const br of bitratesFor(rec)) {
    if (signal?.aborted) return null;
    const ctl = new AbortController();
    const abortFromJob = () => ctl.abort();
    signal?.addEventListener("abort", abortFromJob, { once: true });
    const timer = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(urlOf(rec, n, br), { signal: ctl.signal });
      if (r.ok) { const b = await r.blob(); store.set(`br:${rec}`, String(br)); return b; }
    } catch {
      if (signal?.aborted) return null;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abortFromJob);
    }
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
  // احجز المهمة فوراً قبل أي await حتى لا ينشئ الضغط السريع مهمتي تنزيل متوازيتين.
  const me = (job = { rec, surah, stop: false, done: 0, total: 0, controller: new AbortController() });
  refreshDlBtn();
  if (surah) updateRow(surah);
  let sizes;
  try { sizes = await sizesOf(rec); }
  catch (e) {
    if (job === me) job = null;
    refreshDlBtn();
    throw e;
  }
  const todo = [];
  for (let i = from; i < to; i++) if (!sizes.has(i + 1)) todo.push(i);
  me.total = todo.length;
  if (me.stop) { job = null; refreshDlBtn(); return "stopped"; }
  let failed = false, error = null, next = 0;
  const worker = async () => {
    while (!me.stop && !failed) {
      const j = next++;
      if (j >= todo.length) return;
      const i = todo[j];
      const blob = await fetchAyah(rec, i + 1, me.controller.signal);
      if (!blob) { if (!me.stop) failed = true; return; }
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
  if (job) { job.stop = true; job.controller?.abort(); return; }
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
  if (job) { if (job.surah === s) { job.stop = true; job.controller?.abort(); } return; }
  const st = surahStat(rec, s);
  if (st.c === cnt[s]) {
    if (!(await ask(t("confirmDel", sname(s)), { danger: true, icon: "🗑️" }))) return;
    try {
      await dbDelete(rec, Array.from({ length: cnt[s] }, (_, i) => firstOfSurah[s] + i + 1));
      updateRow(s); updateSummary(); refreshDlBtn();
    } catch (e) { setStatus(t("dlStorage", e?.message || e)); }
    return;
  }
  try {
    const r = await startJob({ rec, surah: s, from: firstOfSurah[s], to: firstOfSurah[s] + cnt[s] });
    if (r === "fail") setStatus(t("dlFail"));
    updateRow(s);
  } catch (e) { setStatus(t("dlStorage", e?.message || e)); }
}
$("dlAll").onclick = async () => {
  if (allCtl) { allCtl.stop = true; if (job) { job.stop = true; job.controller?.abort(); } return; }
  if (job || !(await ask(t("confirmAll"), { icon: "⬇️" }))) return;
  const rec = currentReciter();
  const ctl = (allCtl = { stop: false });
  updateSummary();
  try {
    for (let s = 1; s <= 114 && !ctl.stop; s++) {
      if (surahStat(rec, s).c === cnt[s]) continue;
      const r = await startJob({ rec, surah: s, from: firstOfSurah[s], to: firstOfSurah[s] + cnt[s] });
      if (r === "fail" || r === "busy") break;
    }
  } catch (e) { setStatus(t("dlStorage", e?.message || e)); }
  finally { allCtl = null; await updateSummary(); }
};
$("delAll").onclick = async () => {
  if (job || allCtl || !(await ask(t("confirmDelAll"), { danger: true, icon: "🗑️" }))) return;
  const rec = currentReciter();
  try {
    await dbDelete(rec, [...(await sizesOf(rec)).keys()]);
    renderDownloads();
    refreshDlBtn();
  } catch (e) { setStatus(t("dlStorage", e?.message || e)); }
};

/* ---------- الإعدادات ---------- */
const seg = (el, opts, cur, set) =>
  el.replaceChildren(...opts.map(([v, label]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.classList.toggle("on", v === cur);
    b.setAttribute("aria-pressed", String(v === cur));
    b.onclick = () => set(v);
    return b;
  }));
function buildSegs() {
  const hard = hardSet();
  $("hardOpts").replaceChildren(...Object.keys(HARD).map((c) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = c; b.setAttribute("aria-pressed", String(hard.has(c)));
    b.style.cssText = `min-width:44px;padding:8px;margin:3px;border-radius:12px;font-size:20px;${hard.has(c) ? "background:var(--accent);color:#fff" : ""}`;
    b.onclick = () => {
      if (hard.has(c)) hard.delete(c); else hard.add(c);
      store.set("hard", [...hard].join(""));
      buildSegs();
      setStatus(run ? t("sensNext") : t("sensSaved"));
    };
    return b;
  }));
  const off = tashSkip();
  $("tashOpts").replaceChildren(...TASH_OPTS.filter((o) => !o[3] || tajweedOn()).map(([id, ar, en]) => {
    const l = document.createElement("label"), c = document.createElement("input");
    c.type = "checkbox"; c.checked = !off.has(id);
    c.onchange = () => {
      const now = tashSkip();
      if (c.checked) now.delete(id); else now.add(id);
      store.set("tashskip", JSON.stringify([...now]));
      setStatus(run ? t("sensNext") : t("sensSaved"));
    };
    l.style.cssText = "display:flex;gap:8px;align-items:center;padding:6px 0";
    l.append(c, lang === "ar" ? ar : en);
    return l;
  }));
  if (TAJWEED_MAINT) $("segTajweed").textContent = lang === "ar" ? "🛠️ قيد الصيانة" : "🛠️ Under maintenance";
  else seg($("segTajweed"), [["off", lang === "ar" ? "مطفي" : "Off"], ["on", lang === "ar" ? "شغّال" : "On"]], tajweedOn() ? "on" : "off", (v) => {
    store.set("tajweed", v);
    buildSegs();
    setStatus(run ? t("sensNext") : t("sensSaved"));
  });
  seg($("segTashLvl"), [["sharp", t("tashLvlSharp")], ["normal", t("tashLvlNormal")], ["calm", t("tashLvlCalm")]], tashLevel(), (v) => {
    store.set("tashlvl", v);
    buildSegs();
    setStatus(run ? t("sensNext") : t("sensSaved"));
  });
  seg($("segSens"), [["fast", t("sensFast")], ["mid", t("sensMid")], ["slow", t("sensSlow")]], sens(), (v) => {
    store.set("sens", v);
    buildSegs(); // حدّث حالة الزر المرئي فوراً، لا تكتفِ بحفظ القيمة في التخزين.
    setStatus(run ? t("sensNext") : t("sensSaved"));
  });
  seg($("segErr"), [["now", t("errNow")], ["end", t("errEnd")]], errMode(), (v) => {
    store.set("errmode", v);
    buildSegs();
    setStatus(run ? t("errModeNext") : t(v === "now" ? "errNowHint" : "errEndHint"));
  });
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
  fillSpeeds();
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
$("streakTop").onclick = () => { location.hash = "#/wird"; };
$("mic").onclick = () => (run ? finish() : pendingStart ? pendingStart.cancel() : start());
$("findBtn").onclick = startFind;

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
  paintHint();
};
$("hintBtn").onclick = hintNext;
$("rFrom").onchange = () => onRangeChange("from");
$("rTo").onchange = () => onRangeChange("to");
$("autoNextBtn").onclick = () => {
  store.set("autonext", autoNext() ? "0" : "1");
  paintAutoNext();
  setStatus(t(autoNext() ? "autoNextOn" : "autoNextOff"));
};
$("markBtn").onclick = () => {
  if (!view) return;
  const i = rng.from, m = getMark();
  if (m && m.i === i) { clearMark(); setStatus(t("unmarked")); }
  else { setMark(i, viewHash()); setStatus(t("marked", num(ayahs[i].a))); }
};
$("compat").checked = store.get("compat") === "1";
const paintCompat = () => { $("compatTashRow").hidden = !compatOn(); $("compatTash").checked = !compatNoTash(); };
$("compat").onchange = (e) => {
  store.set("compat", e.target.checked ? "1" : "0");
  paintCompat();
  if (!run && !busy) void resetEngine();
};
$("compatTash").onchange = (e) => {
  store.set("compatnotash", e.target.checked ? "0" : "1");
  if (!run && !busy) void resetEngine();
};
paintCompat();
$("allahRed").checked = allahOn();
$("allahRed").onchange = (e) => { store.set("allah", e.target.checked ? "1" : "0"); applyLook(); };
$("inkPick").value = inkColor() || "#1b1a16";
$("inkPick").oninput = (e) => { store.set("ink", e.target.value); applyLook(); };
$("inkReset").onclick = () => { store.set("ink", ""); applyLook(); };
document.querySelectorAll("#inkSw button").forEach((b) => { b.style.background = b.dataset.c; b.onclick = () => { store.set("ink", b.dataset.c); $("inkPick").value = b.dataset.c; applyLook(); }; });
$("autoMark").checked = autoMark();
$("autoMark").onchange = (e) => store.set("automark", e.target.checked ? "1" : "0");
$("q").oninput = (e) => { query = e.target.value; showList(); };
document.querySelectorAll("#tabs button").forEach((b) => { b.onclick = () => { tab = b.dataset.tab; showList(); }; });
document.querySelectorAll("#drawer [data-go]").forEach((b) => { b.onclick = () => { document.body.classList.remove("menu"); if (location.hash === b.dataset.go || (!location.hash && !b.dataset.go)) return route(); location.hash = b.dataset.go; }; });
$("menuBtn").onclick = () => document.body.classList.add("menu");
$("scrim").onclick = () => document.body.classList.remove("menu");
addEventListener("hashchange", () => { review.close(); closeMistakes(); hideResult(); if (!finishing) carried = null; if (finder) stopFind(); finish(); stopPlay(); if (location.hash !== "#/sabr") sabrAbort(); route(); });

/* ---------- السبر (اختبار الحفظ) ---------- */
const SABR_DEF = { kind: "voice", mode: "juz", j1: 1, j2: 1, p1: 0, p2: 0, sur: 1, mist: 2, count: 5, qlen: "mid", stop: true };
const SABR_MIST = [0, 1, 2, 3, 4, 5, 6, 7];      // الأخطاء المسموحة: لحد 7
const SABR_COUNTS = [3, 5, 10, 20, 30];           // عدد الأسئلة: من 3
const SABR_QLEN = { short: [0.4, 0.55], mid: [0.75, 1], long: [1.5, 2] };   // مستوى الصعوبة = كم بتقرأ بعد الشيخ، كنسبة من صفحة (سهل ٤-٥ أسطر، متوسط نص-تلت أرباع، صعب صفحة وفوق)
const sabrCfg = (() => { let o = {}; try { o = JSON.parse(store.get("sabr2")) || {}; } catch {} return { ...SABR_DEF, ...o }; })();
const sabrSave = () => store.set("sabr2", JSON.stringify(sabrCfg));
const clampInt = (v, lo, hi, d) => { v = Math.round(+v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
sabrCfg.kind = sabrCfg.kind === "mcq" ? "mcq" : "voice";
sabrCfg.mode = sabrCfg.mode === "surah" ? "surah" : "juz";
sabrCfg.j1 = clampInt(sabrCfg.j1, 1, 30, 1); sabrCfg.j2 = clampInt(sabrCfg.j2, 1, 30, 1);
sabrCfg.p1 = clampInt(sabrCfg.p1, 0, 604, 0); sabrCfg.p2 = clampInt(sabrCfg.p2, 0, 604, 0);
sabrCfg.sur = clampInt(sabrCfg.sur, 1, 114, 1);
sabrCfg.mist = clampInt(sabrCfg.mist, 0, 7, 2);
if (!SABR_COUNTS.includes(sabrCfg.count)) sabrCfg.count = 5;
if (!SABR_QLEN[sabrCfg.qlen]) sabrCfg.qlen = "mid";
let sabr = { phase: "setup" };   // setup | quiz | result
let sabrRun = null;              // جلسة السؤال الصوتي الحالية (صوت الشيخ + المايك)

const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const SABR_OPT_WORDS = 10, SABR_STEM_WORDS = 22;
const headText = (ws, n) => (ws.length > n ? ws.slice(0, n).join(" ") + " …" : ws.join(" "));
const tailText = (ws, n) => (ws.length > n ? "… " + ws.slice(-n).join(" ") : ws.join(" "));
const wordsKey = (ws) => norm(ws.slice(0, SABR_OPT_WORDS).join(" ")).replace(/[\u06D6-\u06ED]/g, "");
const WORDS_PER_PAGE = ayahs.reduce((s, v) => s + v.words.length, 0) / 604;   // ≈ ١٢٨ كلمة

/* نطاق الأسئلة */
function juzPages() {   // أول وآخر صفحة بالأجزاء المختارة
  const a = Math.min(sabrCfg.j1, sabrCfg.j2), b = Math.max(sabrCfg.j1, sabrCfg.j2);
  return [pageOf[data.juz[a - 1] - 1], b < 30 ? pageOf[data.juz[b] - 2] : 604];
}
function sabrPageRange() {   // الصفحات المختارة داخل الأجزاء (الافتراضي: كلها)
  const [lo, hi] = juzPages();
  const x = sabrCfg.p1 ? clampInt(sabrCfg.p1, lo, hi, lo) : lo, y = sabrCfg.p2 ? clampInt(sabrCfg.p2, lo, hi, hi) : hi;
  return [Math.min(x, y), Math.max(x, y)];
}
function sabrRange() {   // [من، إلى) بفهرس الآيات العام
  if (sabrCfg.mode === "surah") { const s = sabrCfg.sur; return [firstOfSurah[s], firstOfSurah[s] + cnt[s]]; }
  const [p1, p2] = sabrPageRange();
  return [data.pages[p1 - 1] - 1, data.pages[p2] - 1];
}

/* ===== سبر اختيار من متعدد ===== */
// خيارات خاطئة بطول قريب من الصحيح حتى ما يكون الطول دليل على الجواب
function pickWrong(correct, base, wordsOf, n = 3) {
  const ck = wordsKey(correct);
  const run = (cands) => {
    const seen = new Set([ck]), out = [];
    const list = shuffle(cands).map(wordsOf).filter((w) => w && w.length >= 2);
    list.sort((x, y) => Math.abs(x.length - correct.length) - Math.abs(y.length - correct.length));
    for (const w of shuffle(list.slice(0, 16))) {
      const k = wordsKey(w);
      if (seen.has(k)) continue;
      seen.add(k); out.push(w);
      if (out.length === n) break;
    }
    return out;
  };
  let out = run(base);
  if (out.length < n) out = run(Array.from({ length: 150 }, () => Math.floor(Math.random() * ayahs.length)));
  return out.length === n ? out : null;
}

function sabrMake(kind, i, pool) {
  const v = ayahs[i];
  const others = pool.filter((j) => j !== i);
  const ref = `${sname(v.s)} · ${num(v.a)}`;
  const build = (stem, correct, wrongs) => ({
    kind, stem, ref, pick: null, at: kind === "next" ? i + 1 : kind === "prev" ? i - 1 : i,
    opts: shuffle([{ text: headText(correct, SABR_OPT_WORDS), ok: true }, ...wrongs.map((w) => ({ text: headText(w, SABR_OPT_WORDS), ok: false }))]),
  });
  if (kind === "next" || kind === "prev") {
    const target = ayahs[kind === "next" ? i + 1 : i - 1].words;
    const w = pickWrong(target, others, (j) => ayahs[j].words);
    return w && build(kind === "next" ? tailText(v.words, SABR_STEM_WORDS) : headText(v.words, SABR_STEM_WORDS), target, w);
  }
  if (kind === "complete") {
    const k = Math.ceil(v.words.length / 2);
    const tailOf = (ws) => ws.slice(Math.ceil(ws.length / 2));
    const correct = v.words.slice(k);
    const w = pickWrong(correct, others, (j) => tailOf(ayahs[j].words));
    return w && build(tailText(v.words.slice(0, k), 14), correct, w);
  }
  // surah
  const inRange = [...new Set(pool.map((j) => ayahs[j].s))].filter((s) => s !== v.s);
  const rest = Array.from({ length: 114 }, (_, k) => k + 1).filter((s) => s !== v.s && !inRange.includes(s));
  const wrong = [...shuffle(inRange), ...shuffle(rest)].slice(0, 3);
  return {
    kind, stem: headText(v.words, SABR_STEM_WORDS), ref, pick: null, at: i,
    opts: shuffle([{ text: sname(v.s), ok: true }, ...wrong.map((s) => ({ text: sname(s), ok: false }))]),
  };
}

function sabrBuild(a, b, count) {
  const pool = Array.from({ length: b - a }, (_, k) => a + k);
  const multi = new Set(pool.map((i) => ayahs[i].s)).size > 1;
  const qs = [];
  for (const i of shuffle(pool)) {
    if (qs.length >= count) break;
    const v = ayahs[i], kinds = [];
    if (i + 1 < b && ayahs[i + 1].s === v.s) kinds.push("next", "next");
    if (i - 1 >= a && ayahs[i - 1].s === v.s) kinds.push("prev");
    if (v.words.length >= 6) kinds.push("complete", "complete");
    if (multi && v.words.length >= 3) kinds.push("surah");
    if (!kinds.length) continue;
    const q = sabrMake(kinds[Math.floor(Math.random() * kinds.length)], i, pool);
    if (q) qs.push(q);
  }
  return qs;
}

/* ===== سبر صوتي: الشيخ بيقرأ آية وإنت بتكمّل ===== */
// كل سؤال: آية (أو آيتين إذا قصيرة) بصوت الشيخ، وبعدها بتكمّل لحد ما يوصل طول المطلوب (نص صفحة / تلت أرباع / صفحة)
function sabrVoiceBuild(a, b, count, qlen) {
  const [lo, hi] = SABR_QLEN[qlen];
  const rndTarget = () => WORDS_PER_PAGE * (lo + Math.random() * (hi - lo));   // طول عشوائي ضمن حدود المستوى لكل سؤال
  const qs = [], used = [];
  const overlaps = (x, y) => used.some(([p, q]) => x <= q && y >= p);
  const make = (i, minWords, target) => {
    const v = ayahs[i];
    if (i + 1 >= b || ayahs[i + 1].s !== v.s) return null;
    const first = i;   // الشيخ بيقرأ آية وحدة
    // نضيف آيات لحد ما نصير أقرب ما يمكن للطول المطلوب (بدون ما نطلع من السورة أو من النطاق)
    let e = i, words = 0;
    while (e + 1 < b && ayahs[e + 1].s === v.s) {
      const len = ayahs[e + 1].words.length;
      if (words > 0 && Math.abs(words + len - target) >= Math.abs(words - target)) break;
      e++; words += len;
    }
    if (words < minWords || overlaps(first, e)) return null;
    const flat = [], offs = [];
    for (let j = i + 1; j <= e; j++) { offs.push(flat.length); ayahs[j].words.forEach((t2, k) => flat.push({ a: ayahs[j].a, w: k + 1, t: t2 })); }
    used.push([first, e]);
    const fa = ayahs[i + 1].a, ta = ayahs[e].a;
    return {
      voice: true, prompt: Array.from({ length: i - first + 1 }, (_, k) => first + k),
      from: i + 1, seg: { surah: v.s, fromAyah: fa, toAyah: ta },
      flat, offs, total: flat.length, ref: `${sname(v.s)} · ${num(fa)}${ta > fa ? `–${num(ta)}` : ""}`,
      asked: false, complete: 0, mist: [], nMist: 0, reachedWords: 0, showText: "",
    };
  };
  const pool = Array.from({ length: Math.max(0, b - a) }, (_, k) => a + k);
  // المحاولة الأولى: طول كامل. إذا النطاق صغير وما كفى لعدد الأسئلة، بنقصّر الأسئلة شوي ليطلع العدد المطلوب.
  for (const [mul, minF] of [[1, 0.8], [1, 0], [0.5, 0], [0.25, 0]]) {
    for (const i of shuffle(pool)) {
      if (qs.length >= count) break;
      const tg = rndTarget() * mul;
      const q = make(i, tg * minF, tg);
      if (q) qs.push(q);
    }
    if (qs.length >= count) break;
  }
  return qs;
}

// موقع الكلمة (من المحرك) داخل المقطع المطلوب، أو -1 إذا برّا
function sabrWordIdx(q, loc) {
  const sg = q.seg;
  if (!loc || loc.surah !== sg.surah || loc.ayah < sg.fromAyah || loc.ayah > sg.toAyah) return -1;
  const k = loc.ayah - sg.fromAyah, len = ayahs[q.from + k].words.length;
  return loc.word >= 1 && loc.word <= len ? q.offs[k] + loc.word - 1 : -1;
}
const sabrPolicy = () => ({ confirm: { after: "delay", ms: SENS[sens()].ms }, minConfidence: SENS[sens()].c });

// تشغيل آية بصوت الشيخ (من التحميلات إذا موجودة، وإلا من النت). بيرجع true لما تخلص.
async function sabrPlayAyah(i, r) {
  const rec = currentReciter();
  prefetchAyah(rec, i + 2);
  let blob = null;
  try { blob = await ayahBlob(rec, i + 1); } catch {}
  if (r.dead) return false;
  const local = blob ? URL.createObjectURL(blob) : null;
  return new Promise((resolve) => {
    let settled = false, tried = 0, sid = 0;
    const finishOne = (ok) => {
      if (settled) return;
      settled = true;
      pa.onended = pa.onerror = null;
      if (local) { try { URL.revokeObjectURL(local); } catch {} }
      if (r.abortAudio === abort) r.abortAudio = null;
      resolve(ok);
    };
    const abort = () => finishOne(false);
    r.abortAudio = abort;
    const order = bitratesFor(rec);
    const nextSrc = () => (tried < order.length ? urlOf(rec, i + 1, order[tried++]) : null);
    const tryPlay = (src) => {
      if (!src || settled) return finishOne(false);
      const id = ++sid;
      const fail = () => { if (settled || id !== sid) return; const f = nextSrc(); if (f) tryPlay(f); else finishOne(false); };
      pa.onended = () => { if (id === sid) { rememberBr(rec, src); finishOne(true); } };
      pa.onerror = fail;
      pa.src = src;
      applySpeed(pa);
      const p = pa.play();
      if (p?.catch) p.catch(fail);
    };
    tryPlay(local || nextSrc());
  });
}

async function sabrStopRun(r = sabrRun) {
  if (!r) return;
  if (sabrRun === r) sabrRun = null;
  r.dead = true;
  clearTimeout(r.idle); clearTimeout(r.endT);
  try { r.abortAudio?.(); } catch {}
  try { pa.pause(); } catch {}
  try { await r.lock?.release?.(); } catch {}
  try { await r.mic?.stop?.(); } catch {}
  try { r.session?.dispose?.(); } catch {}
}
function sabrAbort() {   // الخروج من السبر بالنص (ما بتنحفظ النتيجة)
  if (sabr.phase !== "quiz" && !sabrRun) return;
  void sabrStopRun();
  sabr = { phase: "setup" };
}
const sabrArmIdle = (r, ms) => { clearTimeout(r.idle); r.idle = setTimeout(() => sabrFinishQ(r, "idle"), ms); };

// أسئلة: الشيخ بيقرأ ← المايك بيفتح ← القارئ بيكمّل
async function sabrAsk() {
  const q = sabr.qs[sabr.i];
  review.close();
  await sabrStopRun();
  if (sabr.phase !== "quiz" || sabr.qs[sabr.i] !== q) return;
  const r = (sabrRun = { q, hinted: new Set(), jumpAt: 0, note: "", dead: false, fin: false, mist: new Map(), tash: new Map(), heard: {}, reached: -1, cand: null, session: null, mic: null, idle: null, endT: null, lock: null, abortAudio: null });
  q.showText = "";
  sabr.sub = "prompt";
  sabrShowQ();
  let heard = true;
  for (const i of q.prompt) {
    pa.ontimeupdate = () => { if (!r.dead && pa.duration) { r.heard[i] = pa.currentTime / pa.duration; sabrPage(r.q, r); } };
    const ok = await sabrPlayAyah(i, r);
    pa.ontimeupdate = null;
    if (ok) r.heard[i] = 1;
    if (r.dead) return;
    if (!ok) { heard = false; break; }
  }
  if (!heard) {   // ما اشتغل الصوت: نعرض الآية مكتوبة، وتنكشف كلماتها بالصفحة المخفية كمان
    q.showText = q.prompt.map((i) => ayahs[i].words.join(" ")).join(" ");
    for (const i of q.prompt) r.heard[i] = 1;
  }
  await sabrListen(r);
}
async function sabrVoiceFail(r, err) {
  await sabrStopRun(r);
  if (sabr.qs?.[sabr.i] !== r.q) return;
  r.q.errMsg = err?.reason === "denied" ? t("micDenied") : t("sabrMicFail", err?.message || err);
  sabr.sub = "err";
  sabrShowQ();
}
async function sabrListen(r) {
  const q = r.q;
  sabr.sub = "load";
  sabrShowQ();
  let tilawa;
  try { tilawa = await loadEngine(); } catch (err) { return sabrVoiceFail(r, err); }
  if (r.dead) return;
  try {
    r.session = tilawa.startMemorization(q.seg, { ...policyFor(tilawa), ...sabrPolicy() });
    r.session.subscribe((e) => sabrEvent(r, e));
    r.mic = await tilawa.listen(r.session, {});
  } catch (err) { return sabrVoiceFail(r, err); }
  if (r.dead) { try { await r.mic?.stop?.(); } catch {} try { r.session?.dispose?.(); } catch {} return; }
  navigator.wakeLock?.request("screen").then((l) => { if (r.dead) l.release?.().catch?.(() => {}); else r.lock = l; }, () => {});
  sabr.sub = "listen";
  sabrArmIdle(r, 35000);   // إذا ما بدأ يقرأ خلال ٣٥ ثانية، بنعتبره وقف
  sabrShowQ();
}
function sabrEvent(r, e) {
  if (r.dead || r.fin) return;
  const q = r.q;
  if (e.type === "position") {
    const w = e.observed?.[0]?.word;
    if (!w || e.state !== "locked") return;
    const idx = sabrWordIdx(q, w);
    if (idx < 0) return;
    const prev = r.reached;
    // لازم يبدأ من أول المطلوب، وبعدها يكمّل لقدّام. القفزات الكبيرة بتحتاج تأكيد من كم موضع متتالي (مثلاً لو نط آية).
    if (!(prev < 0 ? idx <= 12 : idx >= prev - 1 && idx <= prev + 12)) {
      const c = r.cand;
      r.cand = c && idx >= c.idx && idx - c.idx <= 6 ? { idx, n: c.n + 1 } : { idx, n: 1 };
      if (r.cand.n < 3) return;
    }
    r.cand = null;
    const gap = skippedWords(r.reached, idx).filter((j) => !r.hinted.has(j));
    if (gap.length > 4) {   // نطّ: منضل محلنا، زمّارة وخطأ واحد لحد ما يرجع
      for (const [id, m] of r.mist) if (isOmission(m.cls) && m.idx > r.reached) r.mist.delete(id);
      r.mist.set(`skip:${gap[0]}`, { idx: gap[0], cls: "jump" });
      r.note = t("sabrVSkip");
      if (performance.now() - r.jumpAt > 6000) { r.jumpAt = performance.now(); alarm("wrong"); }
      sabrArmIdle(r, 20000);
      sabrLive(r);
      return;
    }
    r.note = "";
    if (idx > r.reached) { r.reached = idx; sabrArmIdle(r, 20000); }
    if (idx >= q.total - 1 && !r.endT) r.endT = setTimeout(() => sabrFinishQ(r, "complete"), 1800);   // نستنى آخر قرارات المحرك
    sabrLive(r);
  } else if (e.type === "checker") {
    const idx = sabrWordIdx(q, e.location);
    if (idx < 0) return;
    if (forgiven(e, q.flat[idx].t)) e = { ...e, state: "resolved" };
    if (isPron(e.errorClass)) { if (e.state === "confirmed") { if (!r.tash.has(e.id)) alarm("tash"); r.tash.set(e.id, { idx }); sabrShowQ(); } return; }   // زمرة مستقلة عن أخطاء الحفظ
    // محسوبة من قبل (تلميح أو نطّة)، أو حذف لكلمة لسا ما وصلها
    if (r.hinted.has(idx) || r.mist.has(`skip:${idx}`) || (isOmission(e.errorClass) && idx > r.reached + 4)) return;
    if (e.state === "confirmed" || (e.state === "suspected" && e.due)) { if (!r.mist.has(e.id)) alarm(); r.mist.set(e.id, { idx, cls: e.errorClass }); }
    else if (e.state === "resolved" || e.state === "uncertain") r.mist.delete(e.id);
    sabrLive(r);
  }
}
function sabrLive(r) {
  if (r.dead || r.fin) return;
  if (sabrCfg.stop && sabr.wrong + r.mist.size > sabrCfg.mist) { void sabrFinishQ(r, "over"); return; }
  sabrShowQ();
}
async function sabrFinishQ(r, how) {
  if (r.dead || r.fin) return;
  r.fin = true;
  const q = r.q;
  q.asked = true;
  q.reachedWords = how === "complete" ? q.total : Math.max(0, r.reached + 1);
  q.mist = [...r.mist.values()];
  q.tash = [...r.tash.values()];
  q.hinted = [...r.hinted];
  q.shownTo = r.hintTo || 0;
  q.heard = r.heard;
  q.complete = q.reachedWords / q.total;
  wird.add(q.offs.flatMap((off, k) => (off + ayahs[q.from + k].words.length <= q.reachedWords ? [q.from + k] : [])));
  let gaveUp = how === "skip" || how === "idle";
  if (how === "done") { if (q.complete >= 0.8) q.complete = 1; else gaveUp = true; }   // قال "خلصت" وهو قريب: منعتبره خلّص
  q.gaveUp = gaveUp;
  q.nMist = q.mist.length + (gaveUp ? 1 : 0);   // الوقوف/التخطي بينحسب غلطة
  sabr.wrong += q.nMist;
  if (sabrCfg.stop && sabr.wrong > sabrCfg.mist) sabr.over = true;
  await sabrStopRun(r);
  if (sabr.phase !== "quiz" || sabr.qs[sabr.i] !== q) return;
  sabr.sub = "fb";
  sabrShowQ();
}
// صفحة كاملة بكلمات مخفية: تظهر كلمة كلمة مع صوت الشيخ ثم مع تلاوة المستخدم
function sabrPage(q, r) {
  let box = $("sabrPageBox");
  if (!box) { box = document.createElement("div"); box.id = "sabrPageBox"; box.dir = "rtl"; $("sabrVText").after(box); }
  const done = sabr.sub === "fb", heard = r ? r.heard : q.heard || {};
  const reached = r ? r.reached : q.reachedWords - 1;
  const mist = r ? [...r.mist.values()] : q.mist;
  const hinted = r ? r.hinted : new Set(q.hinted || []);
  const open = (r ? r.hintTo : q.shownTo) || 0;   // لهون مكشوف بسبب التلميح
  const bad = new Set(mist.map((m) => m.idx));
  const missed = new Set(mist.filter((m) => isOmission(m.cls)).map((m) => m.idx));
  const tash = new Set((r ? [...r.tash.values()] : q.tash || []).map((m) => m.idx));
  const first = q.prompt[0], end = q.from + q.offs.length;   // [q.from, end) آيات الجواب
  let a = first, b = end;
  while (b < ayahs.length && pageOf[b] === pageOf[end - 1]) b++;
  let html = "";
  for (let i = a; i < b; i++) {
    ayahs[i].words.forEach((w, k) => {
      let cls = "hid";
      const j = i >= q.from && i < end ? q.offs[i - q.from] + k : -1;
      if (q.prompt.includes(i)) cls = k < Math.ceil((heard[i] || 0) * ayahs[i].words.length) ? "" : "hid";
      else if (j >= 0) cls = hinted.has(j) ? (bad.has(j) ? "err hinted" : "hinted")
        : !done && ((j > reached && j >= open) || missed.has(j)) ? "hid"
        : bad.has(j) ? "err" : tash.has(j) ? "tash" : done || j < reached || j < open ? "" : "hid";
      html += `<span ${r && j >= 0 && j === reached ? "data-now " : ""}class="${cls}"${cls.startsWith("err") || cls === "tash" ? ` data-ay="${i}" data-w="${k + 1}" role="button"` : ""}>${w}</span> `;
    });
    html += `<small>﴿${num(ayahs[i].a)}﴾</small> `;
  }
  box.innerHTML = html;
  const now = box.querySelector("[data-now]");
  if (now) {
    const a = now.getBoundingClientRect(), b0 = box.getBoundingClientRect();
    box.scrollTop += (a.top + a.bottom) / 2 - (b0.top + b0.bottom) / 2;
  }
  box.onclick = (e) => {
    const { ay, w } = e.target.dataset;
    if (ay && !sabrRun) void review.hear(+ay, +w);   // ما منشغّل صوت والمايك فاتح
  };
}
// أخطاء سؤال صوتي مرتّبة حسب الآية
function sabrMistakes(q) {
  const map = new Map();
  const add = (k, kind) => {
    const f = q.flat[k];
    if (!f) return;
    const i = q.from + f.a - q.seg.fromAyah;
    if (!map.has(i)) map.set(i, { i, words: [] });
    const words = map.get(i).words;
    if (!words.some((x) => x.w === f.w)) words.push({ w: f.w, kind });
  };
  q.mist.forEach((m) => add(m.idx, "bad"));
  (q.tash || []).forEach((m) => add(m.idx, "tash"));
  if (q.complete < 1) {
    add(q.reachedWords, "stop");
    const f = q.flat[q.reachedWords];
    const it = f && map.get(q.from + f.a - q.seg.fromAyah);
    if (it) it.note = "هون وقفت";
  }
  return [...map.values()].sort((a, b) => a.i - b.i);
}
const reviewButton = (items) => {
  const b = document.createElement("button");
  b.type = "button"; b.className = "review-btn"; b.textContent = "🎧 راجع أخطائي";
  b.onclick = () => review.open(items());
  return b;
};
const sabrWrongWords = (q, max) => [...new Set(q.mist.map((m) => m.idx))].sort((x, y) => x - y).slice(0, max).map((k) => `${q.flat[k].t} (${num(q.flat[k].a)})`).join("، ");

/* الإعداد */
function sabrRefresh() {
  let p1, p2;
  if (sabrCfg.mode === "juz") {
    const [lo, hi] = juzPages();
    [p1, p2] = sabrPageRange();
    $("sbP1").min = $("sbP2").min = lo;
    $("sbP1").max = $("sbP2").max = hi;
    if (document.activeElement !== $("sbP1")) $("sbP1").value = p1;
    if (document.activeElement !== $("sbP2")) $("sbP2").value = p2;
    $("sabrPagesHint").textContent = t("sabrPagesHint", num(lo), num(hi));
  } else {
    const s = sabrCfg.sur;
    p1 = pageOf[firstOfSurah[s]]; p2 = pageOf[firstOfSurah[s] + cnt[s] - 1];
  }
  const [a, b] = sabrRange();
  $("sabrScopeInfo").textContent = t("sabrScopeInfo", b - a, num(p1), num(p2));
}
function sabrSetup() {
  seg($("segSabrKind"), [["voice", t("sabrKindVoice")], ["mcq", t("sabrKindMcq")]], sabrCfg.kind, (v) => { sabrCfg.kind = v; sabrSave(); sabrSetup(); });
  $("sabrKindHint").textContent = t(sabrCfg.kind === "voice" ? "sabrKindVoiceHint" : "sabrKindMcqHint");
  seg($("segSabrMode"), [["juz", t("sabrJuzMode")], ["surah", t("sabrSurahMode")]], sabrCfg.mode, (v) => { sabrCfg.mode = v; sabrSave(); sabrSetup(); });
  seg($("segSabrMist"), SABR_MIST.map((n) => [n, num(n)]), sabrCfg.mist, (v) => { sabrCfg.mist = v; sabrSave(); sabrSetup(); });
  seg($("segSabrCount"), SABR_COUNTS.map((n) => [n, num(n)]), sabrCfg.count, (v) => { sabrCfg.count = v; sabrSave(); sabrSetup(); });
  seg($("segSabrQLen"), [["short", t("sabrQShort")], ["mid", t("sabrQMid")], ["long", t("sabrQLong")]], sabrCfg.qlen, (v) => { sabrCfg.qlen = v; sabrSave(); sabrSetup(); });
  $("sabrQLenHint").textContent = t("sabrQLenHint", sabrCfg.qlen);
  $("sabrVoiceOpts").hidden = sabrCfg.kind !== "voice";
  $("sabrJuz").hidden = $("sabrPagesBox").hidden = sabrCfg.mode !== "juz";
  $("sabrSurahBox").hidden = sabrCfg.mode !== "surah";
  for (const [id, k] of [["sbJ1", "j1"], ["sbJ2", "j2"]]) {
    $(id).replaceChildren(...Array.from({ length: 30 }, (_, n) => new Option(`${t("juzWord")} ${num(n + 1)}`, n + 1)));
    $(id).value = sabrCfg[k];
  }
  $("sbSur").replaceChildren(...Array.from({ length: 114 }, (_, n) => new Option(`${num(n + 1)}. ${sname(n + 1)}`, n + 1)));
  $("sbSur").value = sabrCfg.sur;
  $("sabrStop").checked = !!sabrCfg.stop;
  $("sabrSetMsg").textContent = "";
  sabrRefresh();
}
for (const id of ["sbJ1", "sbJ2"]) $(id).onchange = () => {
  sabrCfg.j1 = clampInt($("sbJ1").value, 1, 30, 1); sabrCfg.j2 = clampInt($("sbJ2").value, 1, 30, 1);
  sabrCfg.p1 = sabrCfg.p2 = 0;   // تغيير الأجزاء بيرجّع الصفحات لكل صفحات الأجزاء
  sabrSave(); sabrRefresh();
};
for (const [id, k] of [["sbP1", "p1"], ["sbP2", "p2"]]) {
  $(id).oninput = () => { sabrCfg[k] = clampInt($(id).value, 0, 604, 0); sabrSave(); sabrRefresh(); };
  $(id).onchange = () => {   // لما يخلص كتابة: نثبّت القيم المضبوطة داخل نطاق الأجزاء
    [sabrCfg.p1, sabrCfg.p2] = sabrPageRange();
    sabrSave(); $("sbP1").value = sabrCfg.p1; $("sbP2").value = sabrCfg.p2; sabrRefresh();
  };
}
$("sbSur").onchange = () => { sabrCfg.sur = clampInt($("sbSur").value, 1, 114, 1); sabrSave(); sabrRefresh(); };
$("sabrStop").onchange = (e) => { sabrCfg.stop = e.target.checked; sabrSave(); };

async function sabrStartQuiz() {
  if (flags.off("sabr")) return void tell("السبر متوقف مؤقتاً للصيانة");
  const msg = $("sabrSetMsg"), btn = $("sabrStart");
  if (finder) await stopFind();
  stopPlay();
  await sabrStopRun();
  const [a, b] = sabrRange();
  const voice = sabrCfg.kind === "voice";
  const qs = voice ? sabrVoiceBuild(a, b, sabrCfg.count, sabrCfg.qlen) : sabrBuild(a, b, sabrCfg.count);
  if (!qs.length) { sabr = { phase: "setup" }; renderSabr(); $("sabrSetMsg").textContent = t("sabrErrFew"); return; }
  if (voice) {
    // طلب إذن المايك من ضغطة المستخدم نفسها، وبعدها بنحرره: كل سؤال بيفتح المايك لحاله
    btn.disabled = true; msg.textContent = t("sabrPrepMic");
    try {
      const p = prepareMicrophone();
      const h = await p;
      for (const o of [h, p]) { if (o && typeof o.release === "function") { try { await o.release(); } catch {} break; } }
    } catch (err) {
      btn.disabled = false;
      msg.textContent = err?.reason === "denied" ? t("micDenied") : t("sabrMicFail", err?.message || err);
      return;
    }
    btn.disabled = false;
    loadEngine().catch(() => {});   // نحمّل المحرك خلال ما الشيخ يقرأ أول سؤال
  }
  sabr = { phase: "quiz", kind: sabrCfg.kind, qs, i: 0, right: 0, wrong: 0, over: false, sub: "prompt" };
  renderSabr();
  if (voice) void sabrAsk();
}
$("sabrStart").onclick = sabrStartQuiz;
$("sabrAgain").onclick = sabrStartQuiz;
$("sabrNew").onclick = () => { sabrAbort(); sabr = { phase: "setup" }; renderSabr(); };
$("sabrEnd").onclick = async () => { if (await ask(t("sabrConfirmEnd"), { icon: "🏁" })) { sabrAbort(); sabr = { phase: "setup" }; renderSabr(); } };
$("sabrReplay").onclick = () => { if (sabr.phase === "quiz" && sabr.qs[sabr.i]?.voice) void sabrAsk(); };
$("sabrDone").onclick = () => { if (sabrRun) void sabrFinishQ(sabrRun, "done"); };
$("sabrSkip").onclick = () => { if (sabrRun) void sabrFinishQ(sabrRun, "skip"); };
$("sabrHint").onclick = () => {
  const r = sabrRun;
  if (!r || r.fin || sabr.sub !== "listen") return;
  const from = Math.max(r.reached + 1, r.hintTo || 0);
  if (from >= r.q.total) return;
  r.hintTo = Math.min(r.q.total, from + 2);
  for (let j = from; j < r.hintTo; j++) r.hinted.add(j);
  r.mist.set(`hint:${from}`, { idx: from, cls: "hint" });
  r.note = t("hintUsed");
  sabrArmIdle(r, 35000);
  sabrLive(r);
};

/* الأسئلة */
function sabrShowQ() {
  const q = sabr.qs[sabr.i], n = sabr.qs.length;
  $("sabrProg").textContent = t("sabrQ", sabr.i + 1, n);
  if (q.voice) return sabrShowVoice(q, n);
  $("sabrMcq").hidden = false; $("sabrVoice").hidden = true;
  const answered = q.pick != null;
  $("sabrMistTxt").textContent = t("sabrMistCount", sabr.wrong, sabrCfg.mist);
  $("sabrMistTxt").classList.toggle("warn", sabr.wrong > sabrCfg.mist);
  $("sabrBar").style.width = `${((sabr.i + (answered ? 1 : 0)) / n) * 100}%`;
  $("sabrKind").textContent = t({ next: "sabrQNext", prev: "sabrQPrev", complete: "sabrQComplete", surah: "sabrQSurah" }[q.kind]);
  $("sabrStem").textContent = q.stem;
  const box = $("sabrOpts");
  box.classList.toggle("done", answered);
  box.classList.toggle("surah", q.kind === "surah");
  box.replaceChildren(...q.opts.map((o, k) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sabr-opt";
    b.dir = "rtl";
    b.textContent = o.text;
    if (answered) {
      if (o.ok) b.classList.add("good");
      else if (k === q.pick) b.classList.add("wrong");
    }
    b.onclick = () => sabrAnswer(k);
    return b;
  }));
  const fb = $("sabrFb");
  fb.hidden = !answered;
  $("sabrNext").hidden = !answered;
  if (answered) {
    const ok = q.opts[q.pick].ok;
    fb.className = `sabr-fb ${ok ? "ok" : "bad"}`;
    fb.textContent = `${t(ok ? "sabrRight" : "sabrWrong")}${sabr.over && !ok ? `\n${t("sabrOver")}` : ""}\n📖 ${q.ref}`;
    if (!ok) fb.append(reviewButton(() => [{ i: q.at, words: [], note: "الآية الصحيحة" }]));
    $("sabrNext").textContent = t(sabr.over || sabr.i === n - 1 ? "sabrSeeResult" : "sabrNextQ");
  }
}
function sabrShowVoice(q, n) {
  const sub = sabr.sub, r = sabrRun && sabrRun.q === q && !sabrRun.fin ? sabrRun : null;
  $("sabrMcq").hidden = true; $("sabrVoice").hidden = false;
  const wrong = sabr.wrong + (r ? r.mist.size : 0);
  $("sabrMistTxt").textContent = t("sabrMistCount", wrong, sabrCfg.mist);
  $("sabrMistTxt").classList.toggle("warn", wrong > sabrCfg.mist);
  $("sabrBar").style.width = `${((sabr.i + (sub === "fb" ? 1 : 0)) / n) * 100}%`;
  const orb = $("sabrOrb");
  orb.className = `sabr-orb${sub === "listen" ? " mic" : sub === "err" ? " bad" : ""}`;
  icon(orb, sub === "listen" || sub === "load" ? "mic" : sub === "fb" ? "check" : sub === "err" ? "info" : "speaker");
  $("sabrVState").textContent = sub === "err" ? q.errMsg || "" : sub === "listen" && r?.note ? r.note : t({ prompt: "sabrVPrompt", load: "sabrVLoad", listen: "sabrVListen", fb: "sabrVEnded" }[sub] || "sabrVPrompt");
  $("sabrVText").hidden = !q.showText || sub === "fb";
  $("sabrVText").textContent = q.showText ? `${t("sabrAudioFail")}\n${q.showText}` : "";
  $("sabrVMeta").textContent = sub === "fb" || sub === "err" ? "" : t("sabrVMeta", q.total);
  const pct = q.asked ? q.complete * 100 : r ? ((r.reached + 1) / q.total) * 100 : 0;
  $("sabrVBar").style.width = `${Math.min(100, pct)}%`;
  $("sabrReplay").hidden = !(sub === "prompt" || sub === "err" || (sub === "listen" && r && r.reached < 0 && !r.mist.size));
  $("sabrDone").hidden = sub !== "listen";
  $("sabrHint").hidden = !(r && sub === "listen");
  $("sabrSkip").hidden = !(r && (sub === "prompt" || sub === "load" || sub === "listen"));
  sabrPage(q, r);
  const fb = $("sabrFb"), fin = sub === "fb";
  fb.hidden = !fin;
  $("sabrNext").hidden = !fin;
  if (fin) {
    const clean = !q.nMist && q.complete >= 1;
    const lines = [clean ? t("sabrVClean") : q.complete >= 1 ? t("sabrVMistN", q.nMist) : t("sabrVPartial", Math.round(q.complete * 100))];
    if (!clean && q.complete < 1 && q.mist.length) lines.push(t("sabrVMistN", q.nMist));
    if (q.tash?.length) lines.push(`أخطاء التشكيل (${num(q.tash.length)}): ${[...new Set(q.tash.map((m) => q.flat[m.idx].t))].join("، ")}`);
    if (q.mist.length) lines.push(`${t("sabrVWords")} ${sabrWrongWords(q, 6)}`);
    if (sabr.over && !clean) lines.push(t("sabrOver"));
    lines.push(`📖 ${q.ref}`);
    fb.className = `sabr-fb ${clean ? "ok" : "bad"}`;
    fb.textContent = lines.join("\n");
    if (sabrMistakes(q).length) fb.append(reviewButton(() => sabrMistakes(q)));
    $("sabrNext").textContent = t(sabr.over || sabr.i === n - 1 ? "sabrSeeResult" : "sabrNextQ");
  }
}
function sabrAnswer(k) {
  const q = sabr.qs[sabr.i];
  if (q.pick != null) return;
  q.pick = k;
  if (q.opts[k].ok) sabr.right++;
  else {
    sabr.wrong++;
    if (sabrCfg.stop && sabr.wrong > sabrCfg.mist) sabr.over = true;
  }
  sabrShowQ();
}
$("sabrNext").onclick = () => {
  review.close();
  if (sabr.over || sabr.i >= sabr.qs.length - 1) sabr.phase = "result";
  else { sabr.i++; sabr.sub = "prompt"; }
  scrollTo(0, 0);
  renderSabr();
  if (sabr.phase === "quiz" && sabr.kind === "voice") void sabrAsk();
};

/* النتيجة */
function sabrPaint(percent, passed, stats) {
  $("sabrPct").textContent = num(percent);
  $("sabrRing").style.setProperty("--p", percent);
  $("sabrRing").classList.toggle("fail", !passed);
  $("sabrVerdict").textContent = t(passed ? "sabrPass" : "sabrFail");
  $("sabrVerdict").className = passed ? "ok" : "bad";
  const stat = (label, val) => { const d = document.createElement("div"); const b = document.createElement("b"); const s = document.createElement("span"); b.textContent = num(val); s.textContent = label; d.append(b, s); return d; };
  $("sabrStats").replaceChildren(...stats.map(([l, v]) => stat(l, v)));
}
const SABR_KIND_KEY = { next: "sabrQNext", prev: "sabrQPrev", complete: "sabrQComplete", surah: "sabrQSurah" };
function sabrShowResult() {
  const n = sabr.qs.length;
  $("sabrReviewAll")?.remove();
  const all = () => sabr.kind === "voice"
    ? sabr.qs.filter((q) => q.asked).flatMap(sabrMistakes)
    : sabr.qs.filter((q) => q.pick != null && !q.opts[q.pick].ok).map((q) => ({ i: q.at, words: [], note: "الآية الصحيحة" }));
  if (all().length) {
    const b = reviewButton(all);
    b.id = "sabrReviewAll";
    $("sabrAgain").parentElement.before(b);
  }
  const add = (d, cls, text) => { const e = document.createElement("div"); e.className = cls; e.textContent = text; d.append(e); return e; };
  if (sabr.kind === "voice") {
    const asked = sabr.qs.filter((q) => q.asked);
    const skipped = n - asked.length;
    const done = asked.filter((q) => q.complete >= 1).length;
    // النسبة: مقدار اللي قرأه من المطلوب، وكل غلطة بتنقص (بتتوزع بحيث الأخطاء المسموحة ما تنزّل النتيجة تحت ~٧٠)
    const comp = asked.reduce((s, q) => s + q.complete, 0) / n;
    const percent = Math.max(0, Math.min(100, Math.round(comp * 100 - (sabr.wrong * 30) / (sabrCfg.mist + 1))));
    const passed = !sabr.over && !skipped && sabr.wrong <= sabrCfg.mist && asked.every((q) => q.complete >= 0.9);
    sabrPaint(percent, passed, [[t("sabrStatDone"), done], [t("sabrStatMist"), sabr.wrong], [t("sabrStatAllowed"), sabrCfg.mist]]);
    $("sabrEarly").hidden = !skipped;
    if (skipped) $("sabrEarly").textContent = t("sabrEarly", skipped);
    const bad = asked.filter((q) => q.nMist || q.complete < 1);
    $("sabrReviewBox").hidden = !bad.length;
    $("sabrReview").replaceChildren(...bad.map((q) => {
      const d = document.createElement("div");
      d.className = "card sabr-rv";
      add(d, "sabr-rk", `📖 ${q.ref} · ${t("sabrVAt", Math.round(q.complete * 100))}`);
      if (q.mist.length) add(d, "sabr-ra bad", `${t("sabrVWords")} ${sabrWrongWords(q, 12)}`).dir = "rtl";
      if (q.complete < 1) add(d, "sabr-ra good", `${t("sabrVStoppedAt")} ${q.flat.slice(q.reachedWords, q.reachedWords + 6).map((x) => x.t).join(" ")} …`).dir = "rtl";
      if (sabrMistakes(q).length) d.append(reviewButton(() => sabrMistakes(q)));
      return d;
    }));
    return;
  }
  const skipped = sabr.qs.filter((q) => q.pick == null).length;
  const percent = Math.round((sabr.right / n) * 100);
  const passed = sabr.wrong + skipped <= sabrCfg.mist && !sabr.over;
  const stats = [[t("sabrStatRight"), sabr.right], [t("sabrStatWrong"), sabr.wrong], [t("sabrStatAllowed"), sabrCfg.mist]];
  if (skipped) stats.splice(2, 0, [t("sabrStatSkipped"), skipped]);
  sabrPaint(percent, passed, stats);
  $("sabrEarly").hidden = !skipped;
  if (skipped) $("sabrEarly").textContent = t("sabrEarly", skipped);
  const missed = sabr.qs.filter((q) => q.pick != null && !q.opts[q.pick].ok);
  $("sabrReviewBox").hidden = !missed.length;
  $("sabrReview").replaceChildren(...missed.map((q) => {
    const d = document.createElement("div");
    d.className = "card sabr-rv";
    add(d, "sabr-rk", `${t(SABR_KIND_KEY[q.kind])} · ${q.ref}`);
    add(d, "sabr-rq", q.stem).dir = "rtl";
    add(d, "sabr-ra bad", `${t("sabrYourAns")}: ${q.opts[q.pick].text}`).dir = "rtl";
    add(d, "sabr-ra good", `${t("sabrCorrectAns")}: ${q.opts.find((o) => o.ok).text}`).dir = "rtl";
    return d;
  }));
}

function renderSabr() {
  $("sabrSetup").hidden = sabr.phase !== "setup";
  $("sabrQuiz").hidden = sabr.phase !== "quiz";
  $("sabrResult").hidden = sabr.phase !== "result";
  if (sabr.phase === "setup") sabrSetup();
  else if (sabr.phase === "quiz") sabrShowQ();
  else sabrShowResult();
}

/* ---------- الحساب وتسجيل الدخول (Supabase: كود تحقق + كلمة سر + جوجل) ---------- */
let step = "login";      // login | email | code | set
let purpose = "login";   // login (دخول بكود) | signup | reset
let pendingEmail = "";
let cd = 0, cdTimer = null;
const validEmail = (e) => /^\S+@\S+\.\S+$/.test(e);
const cleanEmail = (v) => v.trim().toLowerCase();

function errMsg(e) {
  if (e?.code === "desktop_old") return t("errDesktopOld");
  if (e?.code === "timeout") return t("errGTimeout");
  if (e?.code === "cancel") return t("errGCancel");
  if (!e?.status) return /fetch|network|load failed/i.test(e?.message || "") || e instanceof TypeError ? t("errNet") : (e?.message || t("errNet"));
  const c = e.code || "";
  if (e.status === 429 || /rate_limit/.test(c) || /rate limit|too many|only request this after/i.test(e.message)) return t("errRate");
  if (c === "invalid_credentials") return t("errWrong");
  if (c === "otp_expired" || (e.status === 403 && /expired|invalid/i.test(e.message))) return t("errCode");
  if (c === "weak_password") return t("errShortPass");
  if (c === "same_password") return t("errSame");
  if (/email_address_invalid|validation_failed/.test(c)) return t("errEmail");
  return e.message;
}
const say = (text, ok = false) => { $("authMsg").textContent = text; $("authMsg").classList.toggle("ok", ok); };
async function guarded(btn, fn) {   // يمنع الضغط المزدوج ويعرض الأخطاء
  if (btn.disabled) return;
  btn.disabled = true;
  try { await fn(); } catch (e) { say(errMsg(e)); } finally { btn.disabled = false; }
}

function renderResend() {
  $("resend").textContent = cd > 0 ? t("resendIn", num(cd)) : t("resend");
  $("resend").disabled = cd > 0;
}
function cooldown(sec) {
  clearInterval(cdTimer);
  cd = sec;
  renderResend();
  cdTimer = setInterval(() => { cd = Math.max(0, cd - 1); renderResend(); if (!cd) clearInterval(cdTimer); }, 1000);
}

const STEPS = { login: "fLogin", email: "fEmail", code: "fCode", set: "fSet" };
function showStep(s, p = purpose) {
  step = s; purpose = p;
  for (const [k, id] of Object.entries(STEPS)) $(id).hidden = k !== s;
  const titles = { signup: "acctTitleNew", reset: "titleReset", login: "titleCode" };
  const subs = { signup: "subSignup", reset: "subReset", login: "subCode" };
  $("authTitle").textContent = t(s === "login" ? "acctTitleLogin" : s === "email" ? titles[p] : s === "code" ? "titleCodeEnter" : "titleSetPw");
  const sub = s === "email" ? t(subs[p]) : s === "code" ? t("codeSent", pendingEmail) : s === "set" ? t(p === "google" ? "gSetSub" : "subSet") : "";
  $("authSub").textContent = sub;
  $("authSub").hidden = !sub;
  $("sName").hidden = p === "reset";
  $("skipPw").hidden = p !== "google";
  $("authAlt").hidden = !(s === "login" || (s === "email" && p === "signup"));
  $("toggleSign").hidden = s !== "login";
  $("toggleSign").textContent = t("createAcct");
  $("authBack").hidden = s === "login" || p === "google";
  say("");
  renderResend();
  if (s === "login" && !$("lEmail").value) $("lEmail").value = store.get("lastEmail") || "";
}
function renderAcct() {
  const u = A.user();
  const on = A.configured && !!u;
  const name = on ? A.displayName(u) : "";
  $("acctCard").hidden = !A.configured;
  $("logoutBtn").hidden = !A.configured;
  $("dName").textContent = on ? name : t("noAcct");
  $("dNote").textContent = on ? u.email || "" : "";
  $("dAvatar").textContent = on ? ([...name][0] || "").toUpperCase() : "";
  $("dAvatar").hidden = !on;
  $("acctNameShow").textContent = name;
  $("acctEmail").textContent = on ? u.email || "" : "";
  $("pwCur").hidden = !A.hasPassword(u);
  $("adminNav").hidden = !isAdminAccount();
  if (!isAdminAccount() && location.hash === "#/admin") location.hash = "";
}
function renderAuth() { showStep(step, purpose); renderAcct(); }

function afterGoogle() {    // أول مرة بجوجل بدون كلمة سر: اعرض تعيين كلمة سر (وفيه "لاحقاً")
  if (!A.hasPassword()) { $("sName").value = A.displayName(); showStep("set", "google"); } else unlock();
}
function unlock() {
  void trackAppEvent("login_success");
  recordAppOpen();
  const remember = $("authRemember").checked;
  store.set("sess", remember ? "1" : "");
  store.set("lastEmail", A.user()?.email || "");
  document.documentElement.classList.remove("locked");
  for (const id of ["lPass", "cCode", "sPass", "sPass2", "sName"]) $(id).value = "";
  step = "login"; purpose = "login";
  renderAuth();
  scheduleEngineWarmup();
}
function logout() {
  const logoutToken = A.session()?.access_token || null;
  if (logoutToken) void trackAppEvent("logout", logoutToken);
  A.signOut();
  store.set("sess", "");
  document.body.classList.remove("menu");
  finish(); stopPlay();
  document.documentElement.classList.add("locked");
  step = "login"; purpose = "login";
  renderAuth();
}

$("fLogin").onsubmit = (e) => {
  e.preventDefault();
  guarded($("fLogin").querySelector("button[type=submit]"), async () => {
    const email = cleanEmail($("lEmail").value);
    if (!validEmail(email)) return say(t("errEmail"));
    if (!$("lPass").value) return say(t("errWrong"));
    await A.signIn(email, $("lPass").value);
    unlock();
  });
};
$("toCode").onclick = () => { $("eEmail").value = $("lEmail").value; showStep("email", "login"); };
$("toReset").onclick = () => { $("eEmail").value = $("lEmail").value; showStep("email", "reset"); };
$("toggleSign").onclick = () => { $("eEmail").value = $("lEmail").value; showStep("email", "signup"); };
$("authBack").onclick = () => showStep("login", "login");

$("fEmail").onsubmit = (e) => {
  e.preventDefault();
  guarded($("fEmail").querySelector("button[type=submit]"), async () => {
    const email = cleanEmail($("eEmail").value);
    if (!validEmail(email)) return say(t("errEmail"));
    await A.sendCode(email, purpose);
    pendingEmail = email;
    showStep("code");
    cooldown(60);
    $("cCode").focus();
  });
};
$("resend").onclick = () => guarded($("resend"), async () => {
  await A.sendCode(pendingEmail, purpose);
  cooldown(60);
  say(t("codeResent"), true);
});
$("fCode").onsubmit = (e) => {
  e.preventDefault();
  guarded($("fCode").querySelector("button[type=submit]"), async () => {
    const code = $("cCode").value.replace(/\D/g, "");
    if (!/^\d{6,10}$/.test(code)) return say(t("errCode"));
    await A.verifyCode(pendingEmail, code, purpose);
    if (purpose === "login") return unlock();
    $("sName").value = purpose === "signup" ? A.displayName() : "";
    showStep("set");
  });
};
$("fSet").onsubmit = (e) => {
  e.preventDefault();
  guarded($("fSet").querySelector("button[type=submit]"), async () => {
    const pass = $("sPass").value;
    if (pass.length < 6) return say(t("errShortPass"));
    if (pass !== $("sPass2").value) return say(t("errMismatch"));
    await A.setPassword(pass, $("sName").value.trim());
    unlock();
  });
};
$("gBtn").onclick = () => guarded($("gBtn"), async () => {
  say(t("gWait"), true);
  await A.google();
  afterGoogle();
});
$("skipPw").onclick = () => unlock();
$("authLang").onclick = () => { lang = lang === "ar" ? "en" : "ar"; store.set("lang", lang); applyLang(); };
$("logoutBtn").onclick = logout;
$("logoutBtn2").onclick = logout;
$("pwGo").onclick = async () => {
  const m = $("pwMsg");
  const done = (text, ok = false) => { m.textContent = text; m.classList.toggle("ok", ok); };
  done("");
  const next = $("pwNew").value;
  if (next.length < 6) return done(t("errShortPass"));
  if (next !== $("pwNew2").value) return done(t("errMismatch"));
  $("pwGo").disabled = true;
  try {
    await A.changePassword($("pwCur").value, next);
    $("pwCur").value = $("pwNew").value = $("pwNew2").value = "";
    renderAcct();
    done(t("acctChanged"), true);
  } catch (e) { done(errMsg(e)); } finally { $("pwGo").disabled = false; }
};

function initAuth(redirected) {
  if (!A.configured) { document.documentElement.classList.remove("locked"); renderAcct(); return; }
  if (redirected) return afterGoogle();
  if (store.get("sess") === "1" && A.session()) {
    document.documentElement.classList.remove("locked");
    renderAcct();
    recordAppOpen();
    A.token().catch(logout);   // يجدّد الجلسة بالخلفية؛ إذا انتهت فعلاً بيطلب دخول من جديد
  } else {
    A.clear();
    document.documentElement.classList.add("locked");
    renderAuth();
  }
}

const redirected = await A.consumeRedirect();   // رجوع من جوجل على الويب العادي
applyTheme();
applyLook();
setSize(+store.get("size") || 28);
applyLang();
initAuth(redirected);
A.onLateLogin?.(() => afterGoogle());
scheduleEngineWarmup();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") scheduleEngineWarmup();
  else if (A.user()) void trackAppEvent("app_background");
});
window.addEventListener("beforeunload", () => {
  const tokenNow = A.session()?.access_token || null;
  if (tokenNow && A.user()) void trackAppEvent("app_exit", tokenNow);
});


/* ---------- التحديث ---------- */
// بعد كل بناء بيترفع الإصدار الجديد على موقعك (Render) مع android.json / windows.json. التطبيق (موبايل ولابتوب) بيفحصهم عند الفتح،
// وإذا في أحدث بيطلع شريط "حدّث" وزره بيفتح صفحة التحميل بالمتصفح
$("ver").textContent = __BUILD__ !== "0" ? `v${__VERSION__} (${__BUILD__})` : "";
const isDesktop = /Electron/.test(navigator.userAgent);
async function openSite(url) {
  if (isDesktop) { window.open(url); return; }
  // افتح صفحة التحميل بمتصفح النظام؛ لا تعتمد على location.href لأنه قد يبقي التنقل داخل WebView.
  try { await Browser.open({ url }); }
  catch { try { location.href = url; } catch { window.open(url, "_blank"); } }
}
// آخر إصدار منشور لهالمنصة (ملف صغير بجانب الـ apk/exe، مو GitHub: عشان يشتغل بسوريا بدون VPN)
async function publishedBuild(platform = isDesktop ? "windows" : "android") {
  const r = await fetch(`${__DL_BASE__}/${platform}.json`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error("manifest");
  return Number((await r.json()).build) || 0;
}
const startUpdate = () => (otaStaged() ? applyOta() : openSite(__SITE__ ? `${__SITE__}/?u=1` : `${__DL_BASE__}/index.html?u=1`));
let barClosed = false;   // ✕ بتخفي الشريط لحد الفتحة الجاية
$("updateBtn").onclick = startUpdate;
$("updateClose").onclick = () => { barClosed = true; $("update").hidden = true; };
$("forceBtn").onclick = startUpdate;
// الإجبار من لوحة الإدارة: واجهة كاملة ما بتتسكّر، لكل نسخة أقدم من min_build
function showForceUpdate(on) {
  const wall = $("forceUpdate");
  if (wall.hidden !== on) return;
  wall.hidden = !on;
  for (const el of document.body.children) if (el !== wall && el.tagName !== "SCRIPT") el.inert = on;
  document.documentElement.classList.toggle("forced", on);
  if (on) { if (run) void finish(); else pendingStart?.cancel(); stopPlay(); sabrAbort(); }
}
async function minBuild() {
  try {
    const r = await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/track-event`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "version" }),
      signal: AbortSignal.timeout(10000),
    });
    const res = await r.json();
    if (r.ok && Number.isInteger(res.min_build)) store.set("minBuild", String(res.min_build));
  } catch {}
  return Number(store.get("minBuild")) || 0;   // بدون نت: منضل على آخر قرار وصلنا
}
async function checkUpdate() {
  if (!__DL_BASE__ || __BUILD__ === "0") return;
  if (window.Capacitor?.getPlatform?.() === "android") void liveUpdate(__DL_BASE__, __BUILD__);
  const forced = minBuild();
  let latest = Number(store.get("latestBuild")) || 0;
  try { latest = await publishedBuild(); store.set("latestBuild", String(latest)); } catch {}
  const newer = latest > Number(__BUILD__);
  $("update").hidden = !newer || barClosed;
  // ما منقفل التطبيق إلا إذا في فعلاً إصدار أحدث ينزّله
  showForceUpdate(newer && (await forced) > Number(__BUILD__));
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) void checkUpdate(); });
checkUpdate();
flags.refresh();
const diedLoading = store.get("engineLoading") === "1";
store.set("engineLoading", "");
document.addEventListener("visibilitychange", () => { if (!document.hidden) flags.refresh(); });

const feedback = createFeedback({
  store,
  userId: () => A.user()?.id || A.user()?.email || "",
  send: async (body) => {
    const token = await A.token();
    if (!token) throw new Error("no session");
    const r = await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/track-event`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "feedback", platform: appPlatform(), version: `${__VERSION__} (${__BUILD__})`, ...body }),
      signal: AbortSignal.timeout(15000),
    });
    const res = await r.json().catch(() => ({}));
    return { ok: r.ok && res.ok === true, status: r.status, error: res.error };
  },
});
if (diedLoading) report("engine-killed", "التطبيق تسكّر أثناء تحميل المحرك (غالباً ذاكرة)");
addEventListener("online", () => void feedback.flush());
document.addEventListener("visibilitychange", () => { if (!document.hidden) void feedback.flush(); });
setTimeout(() => void feedback.flush(), 3000);
const support = createSupport({
  box: $("noteBox"), button: $("support"), busy: () => !!run,
  onRound: (n, mask) => { flags.setMask(mask); ratingRound = n; maybeAskRating(); },
  call: async (body) => {
    const token = await A.token();
    if (!token) return null;
    const r = await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/track-event`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "support", ...body }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw new Error("support");
    return r.json();
  },
});
const openNote = () => support.open();
async function deleteAccount(btn) {
  if (run || !(await ask("رح ينحذف حسابك ورسائلك نهائياً. متأكد؟", { danger: true })) || !(await ask("آخر تأكيد: ما فينا نرجّع الحساب بعد الحذف.", { danger: true, icon: "🗑️" }))) return;
  btn.disabled = true;
  try {
    const token = await A.token();
    const r = await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/track-event`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "account_delete" }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw new Error();
    A.clear();
    location.hash = "";
    location.reload();
  } catch {
    btn.disabled = false;
    void tell("ما انحذف الحساب. تأكد من النت وجرّب مرة تانية.", { icon: "📡" });
  }
}
let ratingRound = 0, maybeAskRating = () => {};
$("noteClose").addEventListener("click", () => { $("noteBox").hidden = true; });
addEventListener("hashchange", () => { $("noteBox").hidden = true; });

/* نسخة تجريبية + مشاركة وتقييم وملاحظات + الحقوق */
(() => {
  const link = __SITE__ || __DL_BASE__;
  const pitch = "سمّع القرآن بصوتك وبدون نت بعد التثبيت، مع تنبيه لمواضع الخطأ. تطبيق «رتّل مع الآغا» مجاني:";
  // أندرويد: ورقة المشاركة الأصلية. غيره: navigator.share أو نسخ الرابط
  const copy = async (text, btn) => { await navigator.clipboard.writeText(`${text}\n${link}`); btn.textContent = "نُسخ الرابط"; };
  const share = async (text, btn) => {
    try {
      if (window.Capacitor?.isNativePlatform?.()) await Share.share({ title: "رتل مع الاغا", text, url: link });
      else if (navigator.share) await navigator.share({ title: "رتل مع الاغا", text, url: link });
      else await copy(text, btn);
    } catch (e) {
      // إذا ورقة المشاركة ما اشتغلت (مو إلغاء من المستخدم) منرجع لنسخ الرابط
      if (e?.name !== "AbortError" && !/cancel/i.test(e?.message || "")) await copy(text, btn).catch(() => {});
    }
  };
  const box = document.createElement("section");
  box.className = "card app-info";
  box.innerHTML = `<b>نسخة تجريبية</b><p>قد تظهر بعض الأخطاء، وملاحظاتكم تساعدنا على تحسين التطبيق.</p>
    <div class="row-btns"><button type="button" data-a="share">مشاركة التطبيق</button><button type="button" data-a="note">إرسال ملاحظة</button></div>
    <small>التطبيق مجاني دون إعلانات أو مشتريات.<br><a class="rights-link" href="#/rights">الحقوق والرخص</a></small><button type="button" data-a="delete">حذف حسابي</button>`;
  box.onclick = (e) => {
    const { a } = e.target.dataset || {};
    if (a === "share") share(pitch, e.target);
    if (a === "note") openNote();
    if (a === "delete") void deleteAccount(e.target);
  };
  $("settings").append(box);
  $("shareBtn").onclick = () => share(pitch, $("shareBtn").querySelector("span"));
  $("shareTop").onclick = async () => { const out = {}; await share(pitch, out); if (out.textContent) setStatus(out.textContent); };
})();

$("support").addEventListener("click", () => { if (!run) openNote(); });   // مو أثناء التسميع

/* رسالة "قيّمنا" بعد أسبوع من أول استعمال: بالرئيسية بس، وبعد "لاحقاً" بترجع بعد أسبوع (أقصاها 3 مرات) */
(() => {
  const WEEK = 7 * 864e5;
  if (!store.get("askAt")) store.set("askAt", String(Date.now() + WEEK));
  const box = document.createElement("div");
  box.id = "rateBox";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.innerHTML = `<div class="card"><b>كيف لقيت التطبيق؟ قيّمنا 🤍</b>
    <div class="row-btns" dir="ltr">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-s="${n}" aria-label="${n} من 5">${n} ★</button>`).join("")}</div>
    <div class="row-btns"><button type="button" data-a="note">إرسال ملاحظة</button><button type="button" data-a="later">لاحقاً</button></div></div>`;
  document.body.append(box);
  const maybe = () => {
    const home = !location.hash || location.hash === "#/";
    if (!home || run || !box.hidden || !(A.user()?.id || A.user()?.email) || !$("noteBox").hidden) return;
    let seen = store.get("rateSeen");
    if (!seen && (store.get("rated") || store.get("myrate"))) seen = "0";   // قيّم من قبل
    const first = !seen && Date.now() >= Number(store.get("askAt"));
    const installed = Number(store.get("askAt")) - WEEK;
    const asked = ratingRound > (Number(seen) || installed);   // ratingRound = وقت طلب الإدارة
    if (!first && !asked) return;
    box.hidden = false;
    store.set("rateSeen", String(ratingRound));
  };
  maybeAskRating = maybe;
  box.addEventListener("click", (e) => {
    const { a, s } = e.target.dataset || {};
    if (!a && !s) return;
    box.hidden = true;
    if (a === "note") openNote();
    if (s) {
      store.set("rated", "1");
      void feedback.submit({ kind: "rating", rating: +s });
      void tell("شكراً على تقييمك 🤍", { icon: "⭐" });
    }
  });
  addEventListener("hashchange", () => { box.hidden = true; maybe(); });
  setTimeout(() => { void support.sync().then(maybe); }, 4000);
})();

if (window.Capacitor?.getPlatform?.() === "android") appReady();   // وصلنا للآخر = النسخة سليمة
