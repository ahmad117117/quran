const { app, BrowserWindow, protocol, net, session, shell } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url"); 
require("./google-auth.cjs");

// file:// لا يسمح بتحميل النموذج، لذلك نخدّم الملفات عبر app://
protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

const root = path.join(__dirname, "..", "www");

app.setAppUserModelId("com.tasmee.quran"); // ليظهر إشعار الورد على ويندوز

app.whenReady().then(() => {
  protocol.handle("app", (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, "") || "index.html";
    const file = path.normalize(path.join(root, rel));
    if (!file.startsWith(root + path.sep)) return new Response("", { status: 403 });
    // هالترويستين بيعزلوا الصفحة (crossOriginIsolated) فبيقدر محرك التسميع يشتغل على أكثر من نواة.
    // credentialless بتخلّي الصوتيات والصور من المواقع الثانية تضل شغّالة.
    return net.fetch(pathToFileURL(file).toString()).then((res) => {
      const headers = new Headers(res.headers);
      headers.set("Cross-Origin-Opener-Policy", "same-origin");
      headers.set("Cross-Origin-Embedder-Policy", "credentialless");
      return new Response(res.body, { status: res.status, headers });
    });
  });
  const mine = (url) => {
    try { const u = new URL(String(url)); return u.protocol === "app:" && u.hostname === "quran"; }
    catch { return false; }
  };
  session.defaultSession.setPermissionRequestHandler((wc, perm, done, details) => {
    const requestingUrl = details?.requestingUrl || wc.getURL();
    done(mine(requestingUrl) && (perm === "media" || perm === "screen-wake-lock" || perm === "notifications"));
  });
  const win = new BrowserWindow({
    width: 900, height: 900, autoHideMenuBar: true, icon: path.join(__dirname, "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false },
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (mine(url)) return;
    event.preventDefault();
    // التقييم والملاحظات بيفتحوا برنامج البريد (بس لعنواننا)
    if (String(url).startsWith("mailto:shrktalagha1@gmail.com?")) shell.openExternal(url);
  });
  // منع فتح أدوات المطوّر (F12 / Ctrl+Shift+I أو J أو C) حتى ما يكون فحص الكود والطلبات سهل من واجهة التطبيق
  win.webContents.on("before-input-event", (event, input) => {
    const k = (input.key || "").toLowerCase();
    if (k === "f12" || ((input.control || input.meta) && input.shift && ["i", "j", "c"].includes(k))) event.preventDefault();
  });
  win.webContents.on("devtools-opened", () => win.webContents.closeDevTools());
  win.loadURL("app://quran/index.html");
  // التحديث التلقائي: بينزل بالخلفية وبيتثبّت لما يتسكّر التطبيق
  if (app.isPackaged) {
    const { autoUpdater } = require("electron-updater");
    let timer = null;
    const retry = () => { clearTimeout(timer); timer = setTimeout(check, 60000); };
    const check = () => autoUpdater.checkForUpdatesAndNotify().then((r) => r?.downloadPromise?.catch(retry), retry);
    autoUpdater.on("error", retry);
    check();
  }
});

app.on("window-all-closed", () => app.quit());
