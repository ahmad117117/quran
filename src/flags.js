// إيقاف ميزة مؤقتاً (docs/flags.json) + تقارير الأعطال. ما بيلمسوا مسار التسميع ولا بينتظرهم شي.
// ترتيب المفاتيح = ترتيب البتات بـ off_mask على السيرفر: لا تغيّره، ضيف بالآخر بس
export const FEATURES = [["sabr", "السبر"], ["tashkeel", "كشف التشكيل"], ["surahWatch", "تنبيه السورة التانية"], ["voiceSearch", "البحث بالصوت"]];

export function createFlags({ store, base, build }) {
  const read = () => { try { return JSON.parse(store.get("flags")) || {}; } catch { return {}; } };
  let f = read();
  let mask = Number(store.get("offMask")) || 0;
  return {
    // من لوحة الإدارة
    setMask(m) { if (Number.isInteger(m)) { mask = m; store.set("offMask", String(m)); } },
    // maxBuild > 0: الإيقاف بس للإصدارات لحد هالرقم (الإصدار المصلّح بترجع الميزة فيه لحالها)
    off: (name) => !!(mask & (1 << FEATURES.findIndex(([k]) => k === name))) || (Array.isArray(f.off) && f.off.includes(name) && !(f.maxBuild > 0 && Number(build) > f.maxBuild)),
    async refresh() {
      if (!base) return;
      try {
        const r = await fetch(`${base}/flags.json`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
        if (!r.ok) return;
        f = await r.json();
        store.set("flags", JSON.stringify(f));
      } catch {}
    },
  };
}
// كل عطل بينبعت مرة وحدة لكل إصدار، وأقصاها 2 باليوم (مشان ما يخلّص حصة ملاحظات المستخدم)
export function createReporter({ store, submit, build }) {
  return (where, err) => {
    try {
      const msg = String(err?.stack || err?.message || err).slice(0, 500);
      const day = new Date().toISOString().slice(0, 10);
      let s; try { s = JSON.parse(store.get("crash")); } catch {}
      if (s?.build !== build) s = { build, seen: [], day, n: 0 };
      if (s.day !== day) Object.assign(s, { day, n: 0 });
      const id = `${where}:${msg.slice(0, 120)}`;
      if (s.n >= 2 || s.seen.includes(id)) return;
      const device = `ram=${navigator.deviceMemory || "?"}GB cores=${navigator.hardwareConcurrency || "?"}\n${navigator.userAgent.slice(0, 200)}`;
      Promise.resolve(submit({ kind: "note", message: `⚠ عطل [${where}]\n${msg}\n${device}`.slice(0, 1000) })).then((r) => {
        if (r === null) return;   // بدون تسجيل دخول: منجرّب المرة الجاية
        s.seen = [...s.seen.slice(-20), id]; s.n++;
        store.set("crash", JSON.stringify(s));
      }, () => {});
    } catch {}
  };
}
