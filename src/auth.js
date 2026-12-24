// تسجيل الدخول عبر Supabase Auth (REST مباشرة، بدون مكتبات):
// كود تحقق بالبريد + كلمة سر + دخول جوجل
import { Browser } from "@capacitor/browser";
import { AppLauncher } from "@capacitor/app-launcher";
import { App } from "@capacitor/app";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

export const configured = !!(SUPABASE_URL && SUPABASE_KEY);
const BASE = SUPABASE_URL.replace(/\/+$/, "") + "/auth/v1";
const KEY = "sb";
const NATIVE_REDIRECT = "com.tasmee.quran://auth";
const DESKTOP_PORT = 53682;
const DESKTOP = `http://127.0.0.1:${DESKTOP_PORT}`;
const isElectron = /Electron/.test(navigator.userAgent);
const isNative = !!globalThis.Capacitor?.isNativePlatform?.();

const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  del: (k) => { try { localStorage.removeItem(k); } catch {} },
};

async function call(path, { method = "POST", body, token, timeoutMs = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const r = await fetch(BASE + path, {
      method,
      headers: {
        apikey: SUPABASE_KEY,
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    let j = null;
    try { j = await r.json(); } catch {}
    if (!r.ok) {
      const e = new Error(j?.msg || j?.error_description || j?.message || `HTTP ${r.status}`);
      e.status = r.status;
      e.code = j?.error_code || j?.code || "";
      throw e;
    }
    return j;
  } catch (e) {
    if (controller.signal.aborted) throw new TypeError("network timeout");
    throw e;
  } finally { clearTimeout(timer); }
}

/* ---------- الجلسة ---------- */
export function session() {
  try { return JSON.parse(ls.get(KEY)); } catch { return null; }
}
export const user = () => session()?.user || null;
export const clear = () => ls.del(KEY);
function save(s) {
  const now = Math.floor(Date.now() / 1000);
  const cur = {
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_at: s.expires_at || now + (s.expires_in || 3600),
    user: s.user || session()?.user || null,
  };
  ls.set(KEY, JSON.stringify(cur));
  return cur;
}
export function displayName(u = user()) {
  if (!u) return "";
  const m = u.user_metadata || {};
  return m.name || m.full_name || (u.email || "").split("@")[0] || "";
}
export const hasPassword = (u = user()) => !!u?.user_metadata?.has_pw;

// يرجّع توكن صالح (يجدّده إذا قرب ينتهي). بدون نت بيرجّع القديم.
export async function token() {
  const s = session();
  if (!s) return null;
  if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
  try {
    const n = await call("/token?grant_type=refresh_token", { body: { refresh_token: s.refresh_token } });
    return save(n).access_token;
  } catch (e) {
    if (e.status >= 400 && e.status < 500) { clear(); throw e; }   // الجلسة انتهت فعلاً
    return s.access_token;                                          // مشكلة نت: كمّل بدون ما تطردو
  }
}

/* ---------- كود التحقق ---------- */
export const sendCode = (email, purpose = "login") =>
  purpose === "reset"
    ? call("/recover", { body: { email } })
    : call("/otp", { body: { email, create_user: purpose === "signup" } });
export async function verifyCode(email, code, purpose = "login") {
  const r = await call("/verify", { body: { type: purpose === "reset" ? "recovery" : "email", email, token: code } });
  save(r);
  return r.user;
}

/* ---------- كلمة السر ---------- */
export async function signIn(email, password) {
  const r = await call("/token?grant_type=password", { body: { email, password } });
  save(r);
  return r.user;
}
export async function setPassword(password, name) {
  const t = await token();
  const data = { has_pw: true, ...(name ? { name } : {}) };
  const u = await call("/user", { method: "PUT", token: t, body: { password, data } });
  const s = session();
  if (s) save({ ...s, user: u });
  return u;
}
export async function changePassword(current, next) {
  const u = user();
  if (hasPassword(u)) await signIn(u.email, current);   // تأكد من القديمة
  return setPassword(next);
}
export async function signOut() {
  const t = session()?.access_token;
  clear();
  if (t) { try { await call("/logout?scope=local", { token: t }); } catch {} }
}

/* ---------- جوجل ---------- */
// PKCE: اللي بيرجع بالرابط "code" ما بيفيد حدا بدون المفتاح السري المحفوظ على هالجهاز
const VERIFIER = "pkce_verifier";
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function googleUrl(redirect) {
  const url = `${BASE}/authorize?provider=google&redirect_to=${encodeURIComponent(redirect)}`;
  if (!isNative && !isElectron) return url;
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  localStorage.setItem(VERIFIER, verifier);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return `${url}&code_challenge=${b64url(new Uint8Array(hash))}&code_challenge_method=s256`;
}

async function fromFragment(frag) {
  let p = new URLSearchParams(String(frag).replace(/^[^?#]*[?#]/, "").replace(/#/g, "&"));
  const err = p.get("error_description") || p.get("error");
  if (err) throw new Error(err.replace(/\+/g, " "));
  if (isNative || isElectron) {
    const auth_code = p.get("code"), code_verifier = localStorage.getItem(VERIFIER);
    if (!auth_code || !code_verifier) throw new Error("no code");
    p = new Map(Object.entries(await call("/token?grant_type=pkce", { body: { auth_code, code_verifier } })));
    localStorage.removeItem(VERIFIER);
  }
  const access_token = p.get("access_token");
  if (!access_token) throw new Error("no token");
  const u = await call("/user", { method: "GET", token: access_token });
  save({
    access_token, refresh_token: p.get("refresh_token"),
    expires_in: +p.get("expires_in") || 3600, user: u,
  });
  return u;
}

// للويب العادي: بعد الرجوع من جوجل التوكن بيكون بالـ hash
export async function consumeRedirect() {
  if (!configured || !/access_token=|error_description=/.test(location.hash)) return null;
  const h = location.hash;
  history.replaceState(null, "", location.pathname + location.search);
  try { return await fromFragment(h); } catch { return null; }
}

// أندرويد: الرد من جوجل بيرجع عبر رابط com.tasmee.quran://auth. الاستقبال مسجّل مرة وحدة من أول تشغيل،
// فحتى لو انقتل التطبيق وهو بالمتصفح وانفتح من جديد بالرابط، الدخول بيكتمل (onLateLogin)
let waiter = null, lateCb = null, handling = false;
export const onLateLogin = (cb) => { lateCb = cb; };
const fail = (code, msg = code) => {
  if (!waiter) return;
  const w = waiter; waiter = null;
  w.reject(Object.assign(new Error(msg), { code }));
};
function isNativeCallback(url) {
  try {
    const u = new URL(String(url));
    return u.protocol === "com.tasmee.quran:" && u.hostname === "auth" &&
      (u.pathname === "" || u.pathname === "/") && !u.username && !u.password;
  } catch { return false; }
}
async function handleUrl(url) {
  if (!isNativeCallback(url)) return;
  handling = true;                                  // وصل الرابط: لا تعتبر العملية ملغاة حتى لو النت بطيء
  try {
    try { await Browser.close(); } catch {}
    let u = null, err = null;
    try { u = await fromFragment(url); } catch (e) { err = e; }
    if (waiter) { const w = waiter; waiter = null; err ? w.reject(err) : w.resolve(u); }
    else if (u) lateCb?.();
  } finally { handling = false; }
}
if (isNative) {
  App.addListener("appUrlOpen", ({ url }) => handleUrl(url));
  App.getLaunchUrl().then((r) => r?.url && handleUrl(r.url)).catch(() => {});
}
// بنفتح المتصفح الأساسي للجوال (كروم عادةً) مو التبويب الداخلي: كابسيتور بيفتح أي رابط خارجي
// عبر Intent للمتصفح الافتراضي. وإذا فشل لأي سبب بنرجع للتبويب الداخلي.
async function openSystemBrowser(url) {
  // AppLauncher بيفتح المتصفح الافتراضي نفسه؛ Browser.open بيفتح تبويب جوّا التطبيق (احتياط فقط)
  try {
    const { completed } = await AppLauncher.openUrl({ url });
    if (!completed) await Browser.open({ url });
  } catch { await Browser.open({ url }); }
}
async function googleNative() {
  fail("cancel");                                   // أي محاولة قديمة معلّقة تنتهي
  const done = new Promise((resolve, reject) => { waiter = { resolve, reject }; });
  let grace = null, away = false;
  // المتصفح بره التطبيق: إذا رجع المستخدم للتطبيق بدون ما يوصل رابط الدخول (سكّر المتصفح)
  // نعطي ثواني للرابط يوصل، وإذا ما وصل ننهي المحاولة بدل ما يضل معلّق
  const sh = await App.addListener("appStateChange", ({ isActive }) => {
    if (!isActive) { away = true; clearTimeout(grace); return; }
    if (away) { clearTimeout(grace); grace = setTimeout(() => { if (!handling) fail("cancel"); }, 4000); }
  });
  const timer = setTimeout(() => fail("timeout"), 3 * 60 * 1000);
  try {
    await openSystemBrowser(await googleUrl(NATIVE_REDIRECT));
    return await done;
  } finally { clearTimeout(timer); clearTimeout(grace); sh.remove(); }
}

// ويندوز: جوجل بتمنع الدخول من نوافذ Electron الداخلية، فبنفتح المتصفح العادي.
// الفتح والانتظار بيصيروا بالـ main process (electron/google-auth.cjs) عبر IPC،
// والرد من جوجل بيرجع لسيرفر محلي صغير على 127.0.0.1 — بدون أي fetch من الواجهة للسيرفر.
async function googleDesktop() {
  if (!window.desktop?.googleLogin) throw Object.assign(new Error("desktop-old"), { code: "desktop_old" });
  const txt = await window.desktop.googleLogin(await googleUrl(DESKTOP + "/cb"));
  if (!txt) throw Object.assign(new Error("timeout"), { code: "timeout" });
  return fromFragment("#" + txt);
}

export async function google() {
  if (isNative) return googleNative();
  if (isElectron) return googleDesktop();
  location.href = await googleUrl(location.origin + location.pathname);   // ويب عادي
  return new Promise(() => {});
}
