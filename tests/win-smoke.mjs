// فحص نسخة ويندوز المبنية نفسها: منشغّلها، وبدل المايك منعطيها صوت قارئ (الملك ١–٤)، ومنشوف إذا لحقت القراءة
import { _electron } from "playwright";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { execFileSync, spawn } from "node:child_process";
import { resolve } from "node:path";
import assert from "node:assert";

const dir = "dist/win-unpacked";
const exe = (await readdir(dir)).find((f) => f.endsWith(".exe"));
const data = JSON.parse(await readFile("www/data.json", "utf8"));
const first = data.ayahs.findIndex((x) => x[0] === 67 && x[1] === 1) + 1;
const words = (a) => data.ayahs[first + a - 2][2].split(" ").length;
const AYAHS = [1, 2, 3, 4];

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
for (const a of AYAHS) await writeFile(`a${a}.mp3`, await download(`https://cdn.islamic.network/quran/audio/128/ar.alafasy/${first + a - 1}.mp3`));
const wav = resolve("recite.wav");
const graph = AYAHS.map((_, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=mono,apad=pad_dur=0.5[a${i}]`).join(";")
  + `;${AYAHS.map((_, i) => `[a${i}]`).join("")}concat=n=${AYAHS.length}:v=0:a=1,adelay=3000,apad=pad_dur=6[out]`;
execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...AYAHS.flatMap((a) => ["-i", `a${a}.mp3`]), "-filter_complex", graph, "-map", "[out]", "-c:a", "pcm_s16le", "-ar", "48000", wav]);
const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav]).toString());

// أول شي بدون أدوات فحص: منشغّل النسخة ٥ مرات متل المستخدم، وكل مرة لازم تفتح صفحة التطبيق
let opened = 0;
for (let i = 0; i < 5; i++) {
  const child = spawn(resolve(dir, exe), ["--remote-debugging-port=9333"], { stdio: "ignore" });
  const t = Date.now();
  while (Date.now() - t < 40000) {
    await new Promise((ok) => setTimeout(ok, 500));
    try {
      const pages = await (await fetch("http://127.0.0.1:9333/json")).json();
      if (pages.some((p) => p.type === "page" && p.url.startsWith("app://"))) { opened++; break; }
    } catch {}
  }
  try { execFileSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" }); } catch {}
  await new Promise((ok) => setTimeout(ok, 2000));
}
console.log("OPENED", `${opened}/5`);
assert.equal(opened, 5, "النسخة ما فتحت بكل المرات");

// أداة الفحص (Playwright) أحياناً بتعلق وقت ربطها بـ Electron على ويندوز: منجرّب ٣ مرات
let app, attempts = 0;
while (!app) {
  attempts++;
  try {
    app = await _electron.launch({
      executablePath: resolve(dir, exe),
      args: ["--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${wav}%noloop`],
      timeout: 60000,
    });
  } catch (e) {
    console.log("LAUNCH_RETRY", attempts, e.message.split("\n")[0]);
    if (attempts === 3) throw e;
    try { execFileSync("taskkill", ["/im", exe, "/t", "/f"], { stdio: "ignore" }); } catch {}
  }
}
await app.context().route(/supabase\.co/, (route) => route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" },
  body: JSON.stringify({ ok: true, messages: [], unread: 0, rating_round: 0, off_mask: 0 }) }));
const page = await app.firstWindow();
const errors = [], logs = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") logs.push(m.text().slice(0, 200)); });
await page.waitForLoadState("load");
await page.evaluate(() => {
  localStorage.setItem("sess", "1");
  localStorage.setItem("sb", JSON.stringify({ access_token: "t", refresh_token: "r", expires_at: 4e9, user: { id: "u1", email: "test@example.com", user_metadata: { has_pw: true, name: "فحص" } } }));
});
await page.reload();
await page.waitForTimeout(3000);
const go = (hash) => page.evaluate((h) => { location.hash = h; }, hash);
const mic = () => page.evaluate(() => document.getElementById("mic").click());
const listening = () => page.waitForFunction(() => /يسمعك|Listening/i.test(document.querySelector("#status")?.textContent || ""), null, { timeout: 180000 });
await go("#/s/67");
await page.waitForTimeout(5000);
const t0 = Date.now();
await mic();
await listening();
const bootMs = Date.now() - t0;
await mic();
await page.waitForTimeout(3000);
await go("#/");
await page.waitForTimeout(500);
await go("#/s/67");
await page.waitForTimeout(1500);
await mic();
await listening();
await page.waitForTimeout(seconds * 1000);
const seen = await page.evaluate(() => ({
  cur: document.querySelector("#text .cur")?.dataset.k || null,
  red: [...document.querySelectorAll("#text .bad")].map((e) => `${e.dataset.k} ${e.dataset.err || ""}`),
  orange: [...document.querySelectorAll("#text .tash")].map((e) => e.dataset.k),
  status: document.querySelector("#status")?.textContent,
  isolated: crossOriginIsolated,
  cores: navigator.hardwareConcurrency,
}));
// مربّع التشخيص: لازم يظهر بدون خطأ، وزر «احفظ تقرير» لازم يكتب ملف فيه الصوت والسجلّ
const panel = await page.evaluate(() => document.getElementById("diag")?.textContent || null);
const saved = resolve("rattil-diag.wav");
await app.evaluate(({ session }, path) => session.defaultSession.once("will-download", (_e, item) => item.setSavePath(path)), saved);
await page.evaluate(() => document.querySelector("#diag button").click());
let report = null;
for (let i = 0; i < 20 && !report; i++) {
  await page.waitForTimeout(500);
  try {
    const bytes = await readFile(saved);
    const at = bytes.lastIndexOf("rlog");
    report = JSON.parse(bytes.subarray(at + 8, at + 8 + bytes.readUInt32LE(at + 4)).toString("utf8"));
  } catch {}
}
const userData = await app.evaluate(({ app }) => app.getPath("userData"));
await app.close();

const [, a, w] = (seen.cur || "0:0:0").split(":").map(Number);
let reached = w, total = 0;
for (let k = 1; k < a; k++) reached += words(k);
for (const k of AYAHS) total += words(k);
console.log("RESULT", JSON.stringify({ exe, opened, attempts, userData, panel, report: report && { in: report.in, done: report.done, error: report.error, events: report.events.length, ticks: report.ticks.length }, bootMs, reached: `${reached}/${total}`, ...seen, errors, logs: logs.slice(0, 8) }));
assert.ok(reached >= total - 1, "التطبيق ما لحق القراءة");
assert.equal(seen.red.length, 0, "طلعت علامة حمرا على قراءة صحيحة");
assert.equal(errors.length, 0, "في أخطاء بالصفحة");
assert.ok(panel && !panel.includes("⛔"), "مربّع التشخيص ما ظهر أو فيه خطأ");
assert.ok(report && report.in > 10 && report.done > 10 && report.events.length > 0 && !report.error, "ملف التقرير ناقص");
