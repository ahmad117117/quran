const { app, BrowserWindow, protocol, net, session } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url"); 
require("./google-auth.cjs");

// file:// لا يسمح بتحميل النموذج، لذلك نخدّم الملفات عبر app://
protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

const root = path.join(__dirname, "..", "www");

app.whenReady().then(() => {
  protocol.handle("app", (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, "") || "index.html";
    const file = path.normalize(path.join(root, rel));
    if (!file.startsWith(root + path.sep)) return new Response("", { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  const mine = (url) => {
    try { const u = new URL(String(url)); return u.protocol === "app:" && u.hostname === "quran"; }
    catch { return false; }
  };
  session.defaultSession.setPermissionRequestHandler((wc, perm, done, details) => {
    const requestingUrl = details?.requestingUrl || wc.getURL();
    done(mine(requestingUrl) && (perm === "media" || perm === "screen-wake-lock"));
  });
  const win = new BrowserWindow({
    width: 900, height: 900, autoHideMenuBar: true, icon: path.join(__dirname, "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false },
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!mine(url)) event.preventDefault();
  });
  win.loadURL("app://quran/index.html");
});

app.on("window-all-closed", () => app.quit());
