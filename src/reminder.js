/* ---------- تذكير الورد (إشعار محلي، أندرويد بس) ---------- */
import { LocalNotifications } from "@capacitor/local-notifications";

const IDS = Array.from({ length: 7 }, (_, k) => 7001 + k);   // بنجدول أسبوع لقدّام بالكتير، وبيتجدّدوا كل ما ينفتح التطبيق
const OLD_IDS = Array.from({ length: 14 }, (_, k) => 7001 + k);   // بنلغي كمان مواعيد النسخة التجريبية اللي كانت أسبوعين
export const DEFAULT_TIME = "20:00";
export const reminderSupported = () => window.Capacitor?.getPlatform?.() === "android";

// مواعيد التذكير الجاية: اليوم ما بينحسب إذا الورد خالص أو الوقت فات
export function reminderTimes(now, time, doneToday) {
  const [h, m] = time.split(":").map(Number);
  return IDS.map((_, k) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, h, m))
    .filter((d, k) => d > now && !(k === 0 && doneToday));
}

let queue = Promise.resolve();   // حتى ما يتداخل إلغاء وجدولة
export function syncReminder({ time, doneToday }) {
  if (!reminderSupported()) return queue;
  queue = queue.then(async () => {
    await LocalNotifications.cancel({ notifications: OLD_IDS.map((id) => ({ id })) });
    if (!time) return;
    if ((await LocalNotifications.checkPermissions()).display !== "granted") return;
    const notifications = reminderTimes(new Date(), time, doneToday).map((at, k) => ({
      id: IDS[k],
      title: "رتل مع الاغا",
      body: "وردك اليومي بانتظارك 🌿",
      schedule: { at, allowWhileIdle: true },
    }));
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  }).catch((e) => console.warn("[reminder]", e));
  return queue;
}
export async function askPermission() {
  try { return (await LocalNotifications.requestPermissions()).display === "granted"; } catch { return false; }
}
