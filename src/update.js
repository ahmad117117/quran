// تحديث مباشر لأندرويد: حزمة ويب موقّعة بتنزل بالخلفية وبتتطبّق عند الفتحة الجاية.
import { LiveUpdate } from "@capawesome/capacitor-live-update";

// زيدها بس لما يتغيّر شي أصلي (إضافة، إذن، إعداد أندرويد): وقتها المستخدم لازم ينزّل APK
export const NATIVE_LEVEL = 1;

// بترجع true إذا التحديث رح يتولّى الموضوع (فما منطلّع شريط "حدّث")
// إذا انقطع التنزيل منرجع نحاول لحالنا (كل مرة بنستنى أكتر، لحد 5 دقايق) طول ما التطبيق فاتح
let staged = false;   // الحزمة الجديدة نزلت وجاهزة: منطبّقها بإعادة تحميل بدل تنزيل APK
export const otaStaged = () => staged;
export const applyOta = () => LiveUpdate.reload();
export async function liveUpdate(base, build, fails = 0) {
  const again = (n) => setTimeout(() => void liveUpdate(base, build, n), Math.min(30000 * Math.max(1, n), 300000));
  try {
    const r = await fetch(`${base}/ota.json`, { cache: "no-store" });
    if (!r.ok) return false;
    const m = await r.json();
    if (!(Number(m.build) > Number(build)) || m.native !== NATIVE_LEVEL) return false;
    const bundleId = `b${m.build}`;
    const { bundleIds } = await LiveUpdate.getBundles();
    if (!bundleIds.includes(bundleId)) {
      if (navigator.connection?.type === "cellular" || navigator.connection?.saveData) return again(fails), true;   // منستنى واي فاي
      await LiveUpdate.downloadBundle({ bundleId, url: `${base}/ota.zip`, artifactType: "zip", signature: m.signature });
    }
    await LiveUpdate.setNextBundle({ bundleId });
    staged = true;
    return true;
  } catch { again(fails + 1); return fails < 5; }
}
// لازم تنادى بعد ما يقلع التطبيق، وإلا بيرجع للنسخة السابقة
export const appReady = () => { LiveUpdate.ready().catch(() => {}); };
