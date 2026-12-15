// أذونات المايك والاهتزاز + الأيقونة + اسم التطبيق لنسخة أندرويد
import { readFile, writeFile, cp, rm } from "node:fs/promises";
const res = "android/app/src/main/res";
const file = "android/app/src/main/AndroidManifest.xml";
let xml = await readFile(file, "utf8");
for (const p of ["RECORD_AUDIO", "MODIFY_AUDIO_SETTINGS", "VIBRATE"])
  if (!xml.includes(`android.permission.${p}"`))
    xml = xml.replace("</manifest>", `    <uses-permission android:name="android.permission.${p}" />\n</manifest>`);
// رابط العودة بعد دخول جوجل (com.tasmee.quran://auth)
if (!xml.includes("com.tasmee.quran")) {
  xml = xml.replace(/(<activity[\s\S]*?<\/intent-filter>)/, `$1
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="com.tasmee.quran" android:host="auth" />
            </intent-filter>`);
}
await writeFile(file, xml);

// الأيقونة: ننسخ صور الشعار، ونحذف أيقونة النظام التكيّفية الافتراضية حتى يستعمل الأندرويد صورتنا
await cp("assets/res", res, { recursive: true, force: true });
await rm(`${res}/mipmap-anydpi-v26`, { recursive: true, force: true });

// الاسم
const name = JSON.parse(await readFile("capacitor.config.json", "utf8")).appName;
const sf = `${res}/values/strings.xml`;
let s = await readFile(sf, "utf8");
s = s.replace(/(<string name="(?:app_name|title_activity_main)">)[^<]*(<\/string>)/g, `$1${name}$2`);
await writeFile(sf, s);
console.log("الأذونات والأيقونة والاسم ✔");

// رقم الإصدار: لازم يكبر مع كل بناء حتى يقبل الأندرويد التحديث فوق القديم
const gradleFile = "android/app/build.gradle";
let g = await readFile(gradleFile, "utf8");
const code = process.env.BUILD_NUMBER || "1";
const ver = JSON.parse(await readFile("package.json", "utf8")).version;
g = g.replace(/versionCode\s+\d+/, `versionCode ${code}`).replace(/versionName\s+"[^"]*"/, `versionName "${ver}"`);
await writeFile(gradleFile, g);
console.log(`versionCode=${code} versionName=${ver} ✔`);

// تصغير/تعتيم كود جافا الخاص بـ Capacitor نفسه (R8) — ملفات الواجهة (www) معتّمة مسبقاً بخطوة بناء منفصلة
if (/minifyEnabled\s+false/.test(g)) {
  g = g.replace(/minifyEnabled\s+false/, "minifyEnabled true\n            shrinkResources true");
  await writeFile(gradleFile, g);
  console.log("minifyEnabled/shrinkResources ✔");
} else {
  console.log("⚠ ما لقيت minifyEnabled false بـ build.gradle (تغيّر قالب Capacitor)، تجاهلت هالخطوة بأمان.");
}
