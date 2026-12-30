import { createHash as sha } from "node:crypto";
import { readFile as readText } from "node:fs/promises";
// يجهّز مجلد www: النص + الخط + محرك التسميع + النموذج (ينزل مرة واحدة وقت البناء)
import { mkdir, readFile, writeFile, copyFile, rm, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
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
  notice: "Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project. License: Creative Commons Attribution 3.0. https://tanzil.net",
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
// CSP: السكربتات المضمّنة مسموحة بالـ hash تبعها بس
const html = await readText("src/index.html", "utf8");
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${sha("sha256").update(m[1]).digest("base64")}'`);
const csp = ["default-src 'self'", `script-src 'self' blob: 'wasm-unsafe-eval' ${inline.join(" ")}`, "worker-src 'self' blob:", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:", "font-src 'self' data:", "media-src 'self' data: blob: https:", "connect-src 'self' data: blob: https:", "object-src 'none'", "base-uri 'self'"].join("; ");
const withCsp = html.replace(/<meta charset=[^>]*>/i, (m) => `${m}\n<meta http-equiv="Content-Security-Policy" content="${csp}">`);
if (withCsp === html) throw new Error("ما انضافت CSP: ما لقيت meta charset");
await writeFile("www/index.html", withCsp);
await copyFile("src/style.css", "www/style.css");
await copyFile("src/logo.png", "www/logo.png");

// نصوص الرخص: من ملف LICENSE تبع كل حزمة، وإذا الحزمة ما فيها ملف بنكتب نص MIT مع سطر الحقوق
const MIT = (holder) => `MIT License

${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
const licensed = [
  ["@tilawa/core", "Copyright (c) 2026 yazinsai"],
  ["quran-meta", "Copyright (c) 2020 Quran-Center"],
  ["onnxruntime-web", "Copyright (c) Microsoft Corporation"],
  ["@capacitor/core", "Copyright (c) 2017-present Drifty Co."],
  ["@capacitor/android", "Copyright (c) 2017-present Drifty Co."],
  ["@capacitor/app", "Copyright (c) Ionic"],
  ["@capacitor/browser", "Copyright (c) Ionic"],
  ["electron", "Copyright (c) Electron contributors\nCopyright (c) 2013-2020 GitHub Inc."],
  ["@fontsource/amiri-quran", null], // OFL 1.1
];
const licenseTexts = [];
for (const [name, holder] of licensed) {
  const dir = `node_modules/${name}`;
  const file = (await readdir(dir)).find((f) => /^(licen[sc]e|ofl)(\.(md|txt))?$/i.test(f));
  let text = file ? await readFile(`${dir}/${file}`, "utf8") : holder && MIT(holder);
  if (!text) { console.warn(`تنبيه: ما في ملف رخصة للحزمة ${name}`); text = "SIL Open Font License 1.1: https://openfontlicense.org"; }
  if (!holder) text = `Amiri Quran: Copyright 2010-2022 The Amiri Project Authors (https://github.com/aliftype/amiri)\n\n${text}`;
  licenseTexts.push(`===== ${name} =====\n\n${text.trim()}`);
}
await writeFile("www/licenses.txt", licenseTexts.join("\n\n\n"));

const ortExternal = { name: "ort-external", setup(b) { b.onResolve({ filter: /^onnxruntime-web\/all$/ }, () => ({ path: "./v3/runtime/ort/ort.all.bundle.min.mjs", external: true })); } };

// كاشف التشكيل بيمرّ على src/verifier.js (مراجعة تانية قبل الإنذار)
let checked = false;
const doubleCheck = { name: "double-check", setup(b) {
  b.onResolve({ filter: /^\.\/runtime\/word-verifier\.js$/ }, (a) => {
    if (!/@tilawa[\\/]core[\\/]dist[\\/]web\.js$/.test(a.importer)) return;
    checked = true;
    return { path: resolve("src/verifier.js") };
  });
} };

// المحرك الأصلي على أندرويد: استيراد ortBackend تبع المكتبة بيتحوّل لـ src/native-ort.js (وهو بيرجع للقديم لحاله)
let swapped = 0;
const nativeOrt = { name: "native-ort", setup(b) {
  b.onResolve({ filter: /^(\.\/runtime|\.)\/ort\.js$/ }, (a) => {
    if (!/@tilawa[\\/]core[\\/]dist[\\/](runtime[\\/])?web\.js$/.test(a.importer)) return;
    swapped++;
    return { path: resolve("src/native-ort.js") };
  });
} };

// حزمة واحدة: تصغير (minify) فقط، بدون أي تعتيم أو تشفير. (نفس طريقة النسخة الأولى السريعة)
await build({
  entryPoints: ["src/app.js"], bundle: true, format: "esm", minify: true,
  plugins: [ortExternal, doubleCheck, nativeOrt],
  outfile: "www/app.js",
  define: {
    __TIER__: JSON.stringify(tierName),
    __NATIVE_TEST__: JSON.stringify(process.env.NATIVE_TEST === "1"),
    __BUILD__: JSON.stringify(process.env.BUILD_NUMBER || "0"),
    __SITE__: JSON.stringify((process.env.SITE_URL || "https://app.rattil-alagha.workers.dev").replace(/\/+$/, "")),   // رابط صفحة التحميل (اختياري). فاضي = DL_BASE
    __DL_BASE__: JSON.stringify((process.env.DL_BASE || "https://app.rattil-alagha.workers.dev").replace(/\/+$/, "")),   // رابط موقعك (GitHub Pages) اللي منه التحديث
    __VERSION__: JSON.stringify(JSON.parse(await readFile("package.json", "utf8")).version),
  },
});

if (swapped < 2) throw new Error("المحرك الأصلي ما انربط: تغيّرت ملفات المكتبة");
if (!checked) throw new Error("مراجعة التشكيل ما انربطت: تغيّر ملف المحرك web.js");

// tilawa.dev حذف نماذج v3 (صدرت المكتبة 3.0.0). فإذا التنزيل فشل منطلع النموذج نفسه من آخر إصدار منشور إلنا،
// وبكل الحالات منتأكد من الـ sha256.
const RELEASE = "https://github.com/ahmad117117/ahmad117117.github.io/releases/latest/download/";
const sha256 = (b) => createHash("sha256").update(b).digest("hex");
let oldRelease; // ينزل الملف مرة واحدة بس

async function openRelease() {
  const dir = await mkdtemp(join(tmpdir(), "release-"));
  const name = tierName === "full" ? "Rattil-Al-Agha.exe" : "rattil.apk";
  console.log("تنزيل آخر إصدار منشور:", RELEASE + name);
  const res = await fetch(RELEASE + name);
  if (!res.ok) throw new Error(`فشل تنزيل الإصدار السابق: ${res.status}`);
  const pkg = join(dir, name);
  await writeFile(pkg, Buffer.from(await res.arrayBuffer()));

  if (tierName !== "full") // APK: ملف zip عادي
    return (rel) => execFileSync("unzip", ["-p", pkg, `assets/public/v3/${rel}`], { maxBuffer: 256 * 1024 * 1024 });

  // ويندوز: المثبّت ← app-64.7z ← app.asar ← www
  execFileSync("7z", ["x", "-y", `-o${join(dir, "nsis")}`, pkg], { stdio: "ignore" });
  const inner = (await readdir(join(dir, "nsis"), { recursive: true })).find((f) => f.endsWith("app-64.7z"));
  if (!inner) throw new Error("ما لقيت app-64.7z جوّا المثبّت");
  execFileSync("7z", ["x", "-y", `-o${join(dir, "app")}`, join(dir, "nsis", inner)], { stdio: "ignore" });
  const { extractFile } = await import("@electron/asar");
  return (rel) => extractFile(join(dir, "app", "resources", "app.asar"), join("www", "v3", ...rel.split("/")));
}

async function addModel(rel, hash) {
  let bytes;
  try {
    console.log("تنزيل النموذج:", "https://tilawa.dev/v3/" + rel);
    const res = await fetch("https://tilawa.dev/v3/" + rel);
    if (!res.ok) throw new Error(String(res.status));
    bytes = Buffer.from(await res.arrayBuffer());
  } catch (e) {
    console.warn(`تعذّر التنزيل من tilawa.dev (${e.message})، رح ناخده من آخر إصدار`);
    oldRelease ??= openRelease();
    bytes = (await oldRelease)(rel);
  }
  if (sha256(bytes) !== hash) throw new Error(`النموذج تالف (sha256): ${rel}`);
  await mkdir(dirname(`www/v3/${rel}`), { recursive: true });
  await writeFile(`www/v3/${rel}`, bytes);
  console.log("✔", rel, bytes.length);
}

if (!noModel) {
  const tier = MODEL_REGISTRY.tiers.find((t) => t.tier === tierName);
  await addModel(tier.base + tier.manifest.file, tier.sha256);
  // نموذج التحقق من الكلمة (V5 word verifier، 2.2MB): هو اللي بيفحص الحركات (فتحة/كسرة/ضمة) والشدة داخل الكلمة.
  // بدونه وضع النطق بيشتغل بنص قوته. المحرك بيجيبه من <assetBase>/models/... فنحطه بنفس المسار.
  const vf = MODEL_REGISTRY.verifier;
  if (vf) await addModel(vf.base + vf.file, vf.sha256);
}
console.log("www جاهز ✔");
