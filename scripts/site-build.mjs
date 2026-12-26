// بيجهّز مجلد public/ (صفحة التحميل + android.json/windows.json) من آخر إصدار بالمستودع العام.
// ملفات apk/exe نفسها بتضل على GitHub Releases (تحميل مجاني بدون سقف 5GB)، والـ json بيحتوي رابط التحميل المباشر.
import { mkdir, writeFile, readFile, rm, copyFile } from "node:fs/promises";

const API = "https://api.github.com";
const REPO = process.env.DL_REPO || "ahmad117117/ahmad117117.github.io";
const TOKEN = process.env.GH_TOKEN || "";
const SITE = (process.env.SITE_URL || "https://app.rattil-alagha.workers.dev").replace(/\/+$/, "");
const H = { "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "site-build", Accept: "application/vnd.github+json", ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) };

await rm("public", { recursive: true, force: true });
await mkdir("public", { recursive: true });

const { version } = JSON.parse(await readFile("package.json", "utf8"));
const r = await fetch(`${API}/repos/${REPO}/releases/latest`, { headers: H });
if (!r.ok) {
  // نوقف هون: النشر بيمسح الموقع، فبدون android.json/windows.json بينقطع التحديث
  throw new Error(`ما قدرت أجيب آخر إصدار (${r.status})`);
} else {
  const rel = await r.json();
  const build = Number(String(rel.tag_name).replace(/\D/g, "")) || 0;
  for (const [platform, re] of [["android", /\.apk$/i], ["windows", /\.exe$/i]]) {
    const a = (rel.assets || []).find((x) => re.test(x.name));
    if (!a) { console.log(`ما في ملف ${platform} بهالإصدار`); continue; }
    await writeFile(`public/${platform}.json`, JSON.stringify({
      build, version, name: a.name, file: `${SITE}/${a.name}`, size: a.size, date: a.updated_at || rel.published_at,
    }));
    console.log(platform, "←", a.name, (a.size / 1048576).toFixed(1), "MB");
  }
}

const sub = (txt) => txt.replaceAll("__DL_BASE__", SITE).replaceAll("__SITE_URL__", SITE + "/");
await writeFile("public/index.html", sub(await readFile("docs/index.html", "utf8")));
for (const file of ["tasmee-quran.html", "tasheeh-tilawa.html", "hifz-quran.html", "quran-bidoun-net.html"])
  await writeFile(`public/${file}`, sub(await readFile(`docs/${file}`, "utf8")));
await copyFile("docs/flags.json", "public/flags.json");
await copyFile("docs/privacy.html", "public/privacy.html");
for (const file of ["favicon.ico", "icon-192.png", "icon-512.png"]) await copyFile(`docs/${file}`, `public/${file}`);
await copyFile("docs/google3755f8517da00a39.html", "public/google3755f8517da00a39.html");
await writeFile("public/robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
await writeFile("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n  <url><loc>${SITE}/tasmee-quran.html</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n  <url><loc>${SITE}/tasheeh-tilawa.html</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n  <url><loc>${SITE}/hifz-quran.html</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n  <url><loc>${SITE}/quran-bidoun-net.html</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n</urlset>\n`);
console.log("public جاهز ✔");
