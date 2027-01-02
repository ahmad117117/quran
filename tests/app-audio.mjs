// فحص التطبيق نفسه متل ما بيستعملو القارئ: المتصفح بياخد ملف صوت قارئ بدل المايك، ومنشوف شو صار عالشاشة.
//  back      : ١ ٢ ٣ وبعدين إعادة ١ وتكملة من ٤. المطلوب: يلحق بدون «نطّيت» (كان يعلق).
//  back_jump : ١ ٢ ٣ وإعادة ١ وبعدين ٦. المطلوب: «نطّيت» (مكان ما انقرأ).
//  jump      : ١ ٢ ٣ وبعدين ٥. المطلوب: «نطّيت».
//  read/repeat: قراءة عادية وإعادة آية، حتى نتأكد ما تغيّر شي.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { extname, join, normalize } from "node:path";

const rec = process.env.RECITER || "ar.alafasy";
const CASES = [
  [67, "read", [1, 2, 3, 4, 5]],
  [67, "back", [1, 2, 3, 1, 4, 5]],
  [67, "back_jump", [1, 2, 3, 1, 6]],
  [67, "jump", [1, 2, 3, 5]],
  [55, "repeat", [1, 2, 2, 3, 4]],
  [87, "repeat", [1, 2, 2, 3, 4]],
];
// متل الموبايل: نطاق ضيّق وصدى خفيف
const FILTERS = { clean: "anull", phone: "highpass=f=100,lowpass=f=6000,aecho=0.8:0.7:30:0.25" };
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm" };
createServer(async (req, res) => {
  const path = normalize(new URL(req.url, "http://x").pathname).replace(/^\/$/, "/index.html");
  try { const body = await readFile(join("www", path)); res.writeHead(200, { "Content-Type": types[extname(path)] || "application/octet-stream", "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "credentialless" }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(8766).unref();

const data = JSON.parse(await readFile("www/data.json", "utf8"));
const firstOf = (s) => data.ayahs.findIndex((x) => x[0] === s && x[1] === 1) + 1;
const words = (s, a) => data.ayahs[firstOf(s) + a - 2][2].split(" ").length;
// التنزيل أحياناً بينقطع: منجرّب ٤ مرات
async function download(url) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i === 4) throw e;
      await new Promise((ok) => setTimeout(ok, 2000 * i));
    }
  }
}
for (const s of [67, 55, 87]) for (let a = 1; a <= (s === 67 ? 6 : 4); a++) await writeFile(`/tmp/s${s}a${a}.mp3`, await download(`https://cdn.islamic.network/quran/audio/128/${rec}/${firstOf(s) + a - 1}.mp3`));

async function run(s, name, list, condition) {
  // ٣ ثواني سكوت بالأول، وفاصل نص ثانية بين الآيات
  const wav = `/tmp/${s}-${name}-${condition}.wav`;
  const inputs = list.flatMap((a) => ["-i", `/tmp/s${s}a${a}.mp3`]);
  const graph = list.map((_, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=mono,apad=pad_dur=0.5[a${i}]`).join(";")
    + `;${list.map((_, i) => `[a${i}]`).join("")}concat=n=${list.length}:v=0:a=1,${FILTERS[condition]},adelay=3000,apad=pad_dur=6[out]`;
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...inputs, "-filter_complex", graph, "-map", "[out]", "-c:a", "pcm_s16le", "-ar", "48000", wav]);
  const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav]).toString());

  const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${wav}%noloop`] });
  const page = await (await browser.newContext({ permissions: ["microphone"] })).newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problems.push(m.text().slice(0, 200)); });
  await page.route(/supabase\.co/, (route) => route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" },
    body: JSON.stringify({ ok: true, messages: [], unread: 0, rating_round: 0, off_mask: 0 }) }));
  await page.addInitScript(() => {
    localStorage.setItem("sess", "1");
    localStorage.setItem("sb", JSON.stringify({ access_token: "t", refresh_token: "r", expires_at: 4e9, user: { id: "u1", email: "test@example.com", user_metadata: { has_pw: true, name: "فحص" } } }));
  });
  await page.goto(`http://localhost:8766/#/s/${s}`);
  await page.waitForTimeout(5000);
  const listening = () => page.waitForFunction(() => /يسمعك|Listening/i.test(document.querySelector("#status")?.textContent || ""), null, { timeout: 180000 });
  // أول تشغيلة بس لتحميل المحرك، وبعدين منوقّف ونبلّش من جديد حتى يبلّش ملف الصوت من أولو
  const t0 = Date.now();
  await page.evaluate(() => document.getElementById("mic").click());
  await listening();
  const bootMs = Date.now() - t0;
  await page.evaluate(() => document.getElementById("mic").click());
  await page.waitForTimeout(3000);
  await page.goto("http://localhost:8766/#/");
  await page.waitForTimeout(500);
  await page.goto(`http://localhost:8766/#/s/${s}`);
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    window.__ever = { red: [], orange: [], jump: 0 };
    const status = document.querySelector("#status");
    new MutationObserver(() => { if (/نطّيت/.test(status.textContent)) __ever.jump++; }).observe(status, { subtree: true, childList: true, characterData: true });
    const note = (list, v) => { if (!list.includes(v)) list.push(v); };
    new MutationObserver((ms) => { for (const m of ms) {
      const e = m.target;
      if (e.classList?.contains("bad")) note(__ever.red, `${e.dataset.k} ${e.dataset.err || ""}`);
      if (e.classList?.contains("tash")) note(__ever.orange, e.dataset.k);
    } }).observe(document.querySelector("#text"), { subtree: true, attributes: true, attributeFilter: ["class"] });
  });
  await page.evaluate(() => document.getElementById("mic").click());
  await listening();
  const trail = [];
  for (let sec = 1; sec <= Math.ceil(seconds); sec++) {
    await page.waitForTimeout(1000);
    const c = await page.evaluate(() => document.querySelector("#text .cur")?.dataset.k || "-");
    if (trail.at(-1)?.split("@")[0] !== c) trail.push(`${c}@${sec}`);
  }
  const seen = await page.evaluate(() => {
    const cur = document.querySelector("#text .cur");
    return {
      cur: cur?.dataset.k || null,
      shown: document.querySelectorAll("#text .shown").length,
      red: [...document.querySelectorAll("#text .bad")].map((e) => `${e.dataset.k} ${e.dataset.err || ""}`),
      orange: [...document.querySelectorAll("#text .tash")].map((e) => `${e.dataset.k} ${e.title}`),
      status: document.querySelector("#status")?.textContent,
      isolated: crossOriginIsolated,
      everRed: window.__ever.red,
      everJump: window.__ever.jump > 0,
      everOrange: window.__ever.orange,
    };
  });
  await browser.close();
  const [, a, w] = (seen.cur || "0:0:0").split(":").map(Number);
  let reached = w;
  for (let k = 1; k < a; k++) reached += words(s, k);
  let total = 0;
  for (let k = 1; k <= Math.max(...list); k++) total += words(s, k);
  const out = { engine: process.env.APP_REF, rec, surah: s, scenario: name, condition, seconds: Math.round(seconds), bootMs, reached: `${reached}/${total}`, ...seen, trail: trail.join(" "), problems: problems.slice(0, 5) };
  console.log("RESULT", JSON.stringify(out));
  return out;
}

for (const [s, name, list] of CASES) await run(s, name, list, "clean");
