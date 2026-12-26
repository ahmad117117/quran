// بيشتغل على Render (Build Command: node scripts/render-build.mjs). بيجهّز مجلد public/:
// آخر apk/exe من GitHub Releases (المستودع خاص، فبنستعمل GH_TOKEN) + android.json/windows.json
// + صفحة التحميل + robots.txt + sitemap.xml. Render بيخدّم المجلد، فالتحميل ما بيمرّ على GitHub.
import { mkdir, writeFile, readFile, rm, copyFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const API = (process.env.GH_API || "https://api.github.com").replace(/\/+$/, "");
const REPO = process.env.GH_REPO || process.env.RENDER_GIT_REPO_SLUG || "ahmad117117/quran";
const TOKEN = process.env.GH_TOKEN;
const SITE = (process.env.SITE_URL || (process.env.RENDER_EXTERNAL_URL || "")).replace(/\/+$/, "");
if (!TOKEN) throw new Error("ناقص GH_TOKEN (Environment بإعدادات موقع Render)");
if (!SITE) throw new Error("ناقص SITE_URL (رابط موقعك على Render، مثلاً https://اسمك.onrender.com)");
const H = { Authorization: `Bearer ${TOKEN}`, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "render-build" };

await rm("public", { recursive: true, force: true });
await mkdir("public", { recursive: true });

const r = await fetch(`${API}/repos/${REPO}/releases/latest`, { headers: { ...H, Accept: "application/vnd.github+json" } });
if (!r.ok) throw new Error(`فشل جلب آخر إصدار: ${r.status} (تأكد من GH_TOKEN وصلاحية Contents: Read)`);
const rel = await r.json();
const build = Number(String(rel.tag_name).replace(/\D/g, "")) || 0;
const { version } = JSON.parse(await readFile("package.json", "utf8"));

for (const [platform, re] of [["android", /\.apk$/i], ["windows", /\.exe$/i]]) {
  const a = rel.assets.find((x) => re.test(x.name));
  if (!a) { console.log(`ما في ملف ${platform} بهالإصدار (ممكن لساتو عم ينبني)`); continue; }
  console.log("تنزيل", a.name, (a.size / 1048576).toFixed(1), "MB");
  const d = await fetch(`${API}/repos/${REPO}/releases/assets/${a.id}`, { headers: { ...H, Accept: "application/octet-stream" } });
  if (!d.ok) throw new Error(`فشل تنزيل ${a.name}: ${d.status}`);
  await pipeline(Readable.fromWeb(d.body), createWriteStream(`public/${a.name}`));
  await writeFile(`public/${platform}.json`, JSON.stringify({
    build, version, name: a.name, file: a.name, size: a.size, date: a.updated_at || rel.published_at,
  }));
}

const page = (await readFile("docs/index.html", "utf8")).replaceAll("__DL_BASE__", SITE).replaceAll("__SITE_URL__", SITE + "/");
await writeFile("public/index.html", page);
for (const file of ["tasmee-quran.html", "tasheeh-tilawa.html", "hifz-quran.html", "quran-bidoun-net.html"]) {
  const content = (await readFile(`docs/${file}`, "utf8")).replaceAll("__SITE_URL__", SITE + "/");
  await writeFile(`public/${file}`, content);
}
for (const file of ["favicon.ico", "icon-192.png", "icon-512.png"]) await copyFile(`docs/${file}`, `public/${file}`);
await copyFile("docs/google3755f8517da00a39.html", "public/google3755f8517da00a39.html");
await writeFile("public/robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
await writeFile("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n  <url><loc>${SITE}/tasmee-quran.html</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n  <url><loc>${SITE}/tasheeh-tilawa.html</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n  <url><loc>${SITE}/hifz-quran.html</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n  <url><loc>${SITE}/quran-bidoun-net.html</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n</urlset>\n`);
console.log("public جاهز ✔ (إصدار", build + ")");
