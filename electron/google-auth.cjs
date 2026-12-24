// دخول جوجل على ويندوز: جوجل بتمنع النوافذ الداخلية (Electron)، فبنفتح المتصفح الأساسي (كروم أو غيره)
// والرد بيرجع لسيرفر محلي على 127.0.0.1. الواجهة بتطلب الدخول عبر IPC (مو fetch)،
// والـ main process هو اللي بيفتح المتصفح وبيستنى الرد، فما في أي اعتماد على CORS أو شبكة محلية.
const { app, shell, ipcMain } = require("electron");
const http = require("http");

const PORT = 53682;
const APP_SCHEME = "app:";
const APP_HOST = "quran";
const AUTH_HOST = "rqfuaocvbvvmvfevegbp.supabase.co";
const WAIT_MS = 3 * 60 * 1000;
let pending = null;        // الدالة اللي بتسلّم الرد للواجهة، موجودة فقط أثناء محاولة دخول
let serverOk = false;

const PAGE = `<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><meta name="robots" content="noindex"><title>رتل مع الاغا</title>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:48px 20px;background:#f5f2e8;color:#1b1a16">
<h2 id="m">...</h2><p id="s" style="color:#6f6b5e"></p>
<script>
fetch("/done", { method: "POST", body: location.search.slice(1) + "&" + location.hash.slice(1) })
  .then((r) => { if (!r.ok) throw 0; m.textContent = "تم تسجيل الدخول ✓"; s.textContent = "فيك تسكّر هالصفحة وترجع للتطبيق."; })
  .catch(() => { m.textContent = "صار خطأ"; s.textContent = "ارجع للتطبيق وجرّب مرة ثانية."; });
</script></body></html>`;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (u.pathname === "/cb") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(PAGE);
  }
  if (u.pathname === "/done" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => { if (body.length < 20000) body += c; });
    req.on("end", () => {
      // نقبل الرد بس إذا في محاولة دخول جارية من التطبيق (ما بنقبل شي عشوائي من صفحة ثانية)
      if (!pending || req.headers.origin !== `http://127.0.0.1:${PORT}`) {
        res.writeHead(403); return res.end("forbidden");
      }
      const done = pending; pending = null;
      res.writeHead(200); res.end("ok");
      done(body);
    });
    return;
  }
  res.writeHead(404); res.end();
});
server.on("error", () => { serverOk = false; });
server.on("listening", () => { serverOk = true; });
server.listen(PORT, "127.0.0.1");

// الواجهة بتطلب دخول جوجل: افتح الرابط بالمتصفح الأساسي واستنى الرد (النص بعد # أو "" إذا انتهى الوقت)
ipcMain.handle("google-login", async (event, url) => {
  const sender = event.senderFrame?.url || event.sender.getURL();
  let senderUrl, authUrl;
  try { senderUrl = new URL(String(sender)); authUrl = new URL(String(url)); }
  catch { throw new Error("bad url"); }
  if (senderUrl.protocol !== APP_SCHEME || senderUrl.hostname !== APP_HOST) throw new Error("forbidden");
  if (authUrl.protocol !== "https:" || authUrl.hostname !== AUTH_HOST ||
      authUrl.pathname !== "/auth/v1/authorize") throw new Error("bad url");
  if (!serverOk) throw new Error("local server unavailable (port " + PORT + " busy?)");
  if (pending) pending("");                          // محاولة قديمة معلّقة تنتهي
  const reply = new Promise((resolve) => { pending = resolve; });
  const timer = setTimeout(() => { if (pending) { const p = pending; pending = null; p(""); } }, WAIT_MS);
  try {
    await shell.openExternal(String(url));
    return await reply;
  } finally { clearTimeout(timer); }
});

// window.open من التطبيق = افتح المتصفح العادي (روابط https فقط)
app.on("web-contents-created", (_e, wc) => {
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
});
