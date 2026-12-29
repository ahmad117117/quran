// فحص تلقائي للتطبيق بمتصفح آلي (Supabase وهمي). إذا النموذج موجود بـ www بيفحص كمان إنو المحرك بيقلع.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import assert from "node:assert";

const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm" };
const server = createServer(async (req, res) => {
  const path = normalize(new URL(req.url, "http://x").pathname).replace(/^\/$/, "/index.html");
  try { const body = await readFile(join("www", path)); res.writeHead(200, { "Content-Type": types[extname(path)] || "application/octet-stream" }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(8766);

const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const sent = [], problems = [];
async function open(email) {
  const page = await (await browser.newContext({ permissions: ["microphone"] })).newPage();
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) problems.push(m.text().slice(0, 200)); });
  page.on("dialog", (d) => d.dismiss());
  await page.route(/supabase\.co/, async (route) => {
    let body = {}; try { body = route.request().postDataJSON() || {}; } catch {}
    sent.push(body);
    const admin = /admin-api/.test(route.request().url());
    await route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" },
      body: JSON.stringify(admin ? { threads: [], users: [], feedback: [], account_stats: { total: 2 }, deleted_accounts: 1, off_mask: 0 }
        : { ok: true, messages: [{ from_admin: true, body: "رد تجريبي", created_at: new Date().toISOString() }], unread: 1, rating_round: 0, off_mask: 0 }) });
  });
  await page.addInitScript((mail) => {
    localStorage.setItem("sess", "1");
    localStorage.setItem("sb", JSON.stringify({ access_token: "t", refresh_token: "r", expires_at: 4e9, user: { id: "u1", email: mail, user_metadata: { has_pw: true, name: "فحص" } } }));
  }, email);
  await page.goto("http://localhost:8766/");
  await page.waitForTimeout(6000);
  return page;
}

try {
  const page = await open("test@example.com");
  assert.ok(!(await page.evaluate(() => document.documentElement.classList.contains("locked"))), "التطبيق ضل مقفول");
  await page.click("#support");
  await page.waitForSelector("#chatList .msg-b");
  await page.fill("#noteText", "فحص");
  await page.click("#noteBox button[type=submit]");
  await page.waitForTimeout(500);
  assert.ok(sent.some((b) => b.action === "send" && b.message === "فحص"), "الرسالة ما انبعتت");
  await page.click("#noteClose");
  await page.locator("#list > button").nth(1).click({ button: "right" });   // كبسة طويلة على سورة
  assert.equal(await page.locator("#surahInfo .stat-grid div").count(), 6, "معلومات السورة ما طلعت");
  await page.locator("#surahInfo .pop-btns button").nth(1).click();
  await page.goto("http://localhost:8766/#/settings");
  assert.equal(await page.locator('#settings [data-a="delete"]').count(), 1, "زر حذف الحساب");

  if ((await readdir("www/v3")).length > 2) {   // في نموذج
    await page.goto("http://localhost:8766/#/s/67");   // المايك بشاشة القراءة بس
    await page.click("#mic");
    await page.waitForFunction(() => /يسمعك|Listening/i.test(document.querySelector("#status")?.textContent || ""), null, { timeout: 180000 }).catch(async () => { throw new Error("المحرك ما أقلع. الحالة: " + await page.locator("#status").textContent()); });
    console.log("المحرك أقلع ✔");
  } else console.log("بدون نموذج: ما انفحص إقلاع المحرك");

  assert.deepEqual(problems, [], "أخطاء بالصفحة");
  console.log("فحص الواجهة ✔");
} catch (e) {
  console.error(e.message, problems.slice(0, 5));
  process.exitCode = 1;
} finally { await browser.close(); server.close(); }
