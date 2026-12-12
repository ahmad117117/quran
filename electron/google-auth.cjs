// دخول جوجل على ويندوز: جوجل بتمنع النوافذ الداخلية (Electron)، فبنفتح المتصفح العادي
// والرد بيرجع لسيرفر محلي على 127.0.0.1 بيسلّمه للتطبيق. ما بيستقبل إلا من التطبيق نفسه.
const { app, shell } = require("electron");
const http = require("http");

const PORT = 53682;
const ORIGIN = "app://quran";
let result = "";

const PAGE = `<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><title>رَتِّل مع الآغا</title>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:48px 20px;background:#f5f2e8;color:#1b1a16">
<h2 id="m">...</h2><p id="s" style="color:#6f6b5e"></p>
<script>
fetch("/done", { method: "POST", body: location.hash.slice(1) })
  .then(() => { m.textContent = "تم تسجيل الدخول ✓"; s.textContent = "فيك تسكّر هالصفحة وترجع للتطبيق."; })
  .catch(() => { m.textContent = "صار خطأ"; s.textContent = "ارجع للتطبيق وجرّب مرة ثانية."; });
</script></body></html>`;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const cors = { "Access-Control-Allow-Origin": ORIGIN, Vary: "Origin" };
  if (u.pathname === "/cb") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(PAGE);
  }
  if (u.pathname === "/done" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => { if (body.length < 20000) body += c; });
    req.on("end", () => { result = body; res.writeHead(200); res.end("ok"); });
    return;
  }
  if (u.pathname === "/result") {
    res.writeHead(200, { ...cors, "Content-Type": "text/plain", "Cache-Control": "no-store" });
    const r = result; result = "";
    return res.end(r);
  }
  if (u.pathname === "/ping") { res.writeHead(200, cors); return res.end("ok"); }
  res.writeHead(404); res.end();
});
server.on("error", () => {});
server.listen(PORT, "127.0.0.1");

// window.open من التطبيق = افتح المتصفح العادي (روابط https فقط)
app.on("web-contents-created", (_e, wc) => {
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
});
