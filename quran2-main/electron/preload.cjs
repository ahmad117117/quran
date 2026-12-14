// جسر صغير وآمن بين الواجهة والـ main process: دالة وحدة بس لدخول جوجل
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  googleLogin: (url) => ipcRenderer.invoke("google-login", url),
});
