/* ---------- ملاحظات وتقييم من داخل التطبيق: إذا ما في نت بتنحفظ وبتنبعت بعدين ---------- */
const KEY = "fbq";
export function createFeedback({ store, send, userId }) {
  const read = () => { try { const q = JSON.parse(store.get(KEY)); return Array.isArray(q) ? q : []; } catch { return []; } };
  const write = (q) => store.set(KEY, JSON.stringify(q.slice(-20)));
  let running = null;
  // ما منشيل رسالة من الطابور إلا إذا الخادم أكّد إنه استلمها (أو رفضها لأنها غير صالحة)
  async function run() {
    for (const item of read()) {
      if (item.uid !== userId()) continue;
      let r;
      try { r = await send(item.body); } catch { break; }
      if (!r.ok && r.error !== "invalid_feedback") { if (r.status === 429) continue; break; }
      write(read().filter((x) => x.id !== item.id));
    }
  }
  const flush = () => (running ??= run().finally(() => { running = null; }));
  return {
    flush,
    // true = وصلت للخادم، false = انحفظت لترسل بعدين، null = لازم تسجيل دخول
    async submit(body) {
      const uid = userId();
      if (!uid) return null;   // بدون تسجيل دخول ما منحفظ ولا منبعت
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      // التقييم الجديد بيلغي القديم اللي لسا ما انبعت
      write([...read().filter((x) => !(body.kind === "rating" && x.body.kind === "rating" && x.uid === uid)), { id, uid, body }]);
      await flush();
      if (read().some((x) => x.id === id)) await flush();
      return !read().some((x) => x.id === id);
    },
  };
}
