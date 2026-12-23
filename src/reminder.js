/* ---------- تذكير الورد (أندرويد: إشعار محلي · ويندوز: إشعار والتطبيق مفتوح) ---------- */
import { LocalNotifications } from "@capacitor/local-notifications";

const IDS = Array.from({ length: 7 }, (_, k) => 7001 + k);   // بنجدول أسبوع لقدّام بالكتير، وبيتجدّدوا كل ما ينفتح التطبيق
const OLD_IDS = Array.from({ length: 14 }, (_, k) => 7001 + k);   // بنلغي كمان مواعيد النسخة التجريبية اللي كانت أسبوعين
export const DEFAULT_TIME = "20:00";
const isAndroid = () => window.Capacitor?.getPlatform?.() === "android";
const isDesktop = () => !!window.desktop && "Notification" in window;
export const reminderSupported = () => isAndroid() || isDesktop();

let deskTimer = null;
function syncDesktop(time, doneToday) {
  clearTimeout(deskTimer);
  if (!time) return;
  const [next] = reminderTimes(new Date(), time, doneToday);
  if (!next) return;
  deskTimer = setTimeout(() => {
    // إذا الكمبيوتر كان نايم ومرّ وقت طويل، ما منزعج المستخدم بتنبيه متأخر
    if (Date.now() - next.getTime() < 30 * 60 * 1000) {
      const n = new Notification("رتل مع الاغا", { body: "وردك اليومي بانتظارك 🌿" });
      n.onclick = () => { window.focus(); location.hash = "#/wird"; };
    }
    syncDesktop(time, false);
  }, Math.max(1000, next.getTime() - Date.now()));
}

// مواعيد التذكير الجاية: اليوم ما بينحسب إذا الورد خالص أو الوقت فات
export function reminderTimes(now, time, doneToday) {
  const [h, m] = time.split(":").map(Number);
  return IDS.map((_, k) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, h, m))
    .filter((d, k) => d > now && !(k === 0 && doneToday));
}

let queue = Promise.resolve();   // حتى ما يتداخل إلغاء وجدولة
export function syncReminder({ time, doneToday }) {
  if (isDesktop()) syncDesktop(time, doneToday);
  if (!isAndroid()) return queue;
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
  if (isDesktop()) return (await Notification.requestPermission()) === "granted";
  try { return (await LocalNotifications.requestPermissions()).display === "granted"; } catch { return false; }
}
