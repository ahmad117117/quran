// يجهّز مجلد www: النص + الخط + محرك التسميع + النموذج (ينزل مرة واحدة وقت البناء)
import { mkdir, readFile, writeFile, copyFile, rm, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import { PageList, SurahList, JuzList } from "quran-meta/hafs";
import { MODEL_REGISTRY } from "@tilawa/core";

const tierName = process.env.TIER || "lite"; // lite للموبايل (25MB) ، full للكمبيوتر (68MB)
const noModel = process.argv.includes("--no-model");
const core = "node_modules/@tilawa/core";
const ortDir = "node_modules/onnxruntime-web/dist";

await rm("www", { recursive: true, force: true });
await mkdir("www/v3/reference", { recursive: true });
await mkdir("www/v3/runtime/ort", { recursive: true });

// النص العثماني (Tanzil) بنفس ترقيم الكلمات الذي يستعمله المحرك
const ref = JSON.parse(await readFile(`${core}/assets/ref-v3.json`, "utf8"));
const surahs = SurahList.slice(1, 115).map((s) => s[4]);
const data = {
  ayahs: ref.ayahs.map((a) => [a.s, a.a, a.w.join(" ")]),
  surahs,
  pages: PageList.slice(1, 606), // أول آية (ترقيم عام يبدأ من 1) لكل صفحة
  juz: JuzList.slice(1, 31),
  meccan: SurahList.slice(1, 115).map((s) => (s[5] ? 1 : 0)),
};
await writeFile("www/data.json", JSON.stringify(data));

await copyFile(`${core}/assets/ref-v3.json`, "www/v3/reference/ref-v3.json");
for (const f of await readdir(ortDir))
  if (/^ort-wasm-simd-threaded\.jsep\.(wasm|mjs)$/.test(f)) await copyFile(`${ortDir}/${f}`, `www/v3/runtime/ort/${f}`);
await copyFile(`${ortDir}/ort.all.bundle.min.mjs`, "www/v3/runtime/ort/ort.all.bundle.min.mjs");
await copyFile("node_modules/@fontsource/amiri-quran/files/amiri-quran-arabic-400-normal.woff2", "www/quran.woff2");
await copyFile("src/index.html", "www/index.html");
await copyFile("src/style.css", "www/style.css");
await copyFile("src/logo.png", "www/logo.png");

const ortExternal = { name: "ort-external", setup(b) { b.onResolve({ filter: /^onnxruntime-web\/all$/ }, () => ({ path: "./v3/runtime/ort/ort.all.bundle.min.mjs", external: true })); } };

// حزمة واحدة: تصغير (minify) فقط، بدون أي تعتيم أو تشفير. (نفس طريقة النسخة الأولى السريعة)
await build({
  entryPoints: ["src/app.js"], bundle: true, format: "esm", minify: true,
  plugins: [ortExternal],
  outfile: "www/app.js",
  define: {
    __TIER__: JSON.stringify(tierName),
    __BUILD__: JSON.stringify(process.env.BUILD_NUMBER || "0"),
    __SITE__: JSON.stringify((process.env.SITE_URL || "").replace(/\/+$/, "")),   // رابط صفحة التحميل (اختياري). فاضي = DL_BASE
    __DL_BASE__: JSON.stringify((process.env.DL_BASE || "https://ahmad117117.github.io").replace(/\/+$/, "")),   // رابط موقعك (GitHub Pages) اللي منه التحديث
    __VERSION__: JSON.stringify(JSON.parse(await readFile("package.json", "utf8")).version),
  },
});

if (!noModel) {
  const tier = MODEL_REGISTRY.tiers.find((t) => t.tier === tierName);
  const rel = tier.base + tier.manifest.file;
  const url = "https://tilawa.dev/v3/" + rel;
  console.log("تنزيل النموذج:", url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`فشل تنزيل النموذج: ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== tier.sha256) throw new Error("النموذج تالف (sha256)");
  await mkdir(`www/v3/${tier.base}`, { recursive: true });
  await writeFile(`www/v3/${rel}`, bytes);

  // نموذج التحقق من الكلمة (V5 word verifier، 2.2MB): هو اللي بيفحص الحركات (فتحة/كسرة/ضمة) والشدة داخل الكلمة.
  // بدونه وضع النطق بيشتغل بنص قوته. المحرك بيجيبه من <assetBase>/models/... فنحطه بنفس المسار.
  const vf = MODEL_REGISTRY.verifier;
  if (vf) {
    const vurl = "https://tilawa.dev/v3/" + vf.base + vf.file;
    console.log("تنزيل نموذج التشكيل:", vurl);
    const vres = await fetch(vurl);
    if (!vres.ok) throw new Error(`فشل تنزيل نموذج التشكيل: ${vres.status}`);
    const vbytes = Buffer.from(await vres.arrayBuffer());
    if (vbytes.length !== vf.bytes) throw new Error("نموذج التشكيل ناقص");
    if (createHash("sha256").update(vbytes).digest("hex") !== vf.sha256) throw new Error("نموذج التشكيل تالف (sha256)");
    await mkdir(`www/v3/${vf.base}`, { recursive: true });
    await writeFile(`www/v3/${vf.base}${vf.file}`, vbytes);
  }
}
console.log("www جاهز ✔");
