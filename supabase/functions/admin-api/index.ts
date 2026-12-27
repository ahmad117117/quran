import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ملاحظة: كان الاسم URL فيخفي الكلاس العام URL، فـ new URL(req.url) كانت تفشل وتطلع server_error 500.
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SB_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ADMINS = new Set(["shrktalagha1@gmail.com"]);
const SITE_ORIGIN = (Deno.env.get("SITE_ORIGIN") || "https://app.rattil-alagha.workers.dev").replace(/\/$/, "");
const ALLOWED_ORIGINS = new Set([SITE_ORIGIN, "app://quran", "https://localhost", "http://localhost", "capacitor://localhost"].filter(Boolean));

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "null",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
  };
}
function reply(data: unknown, status = 200, origin = "null") {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
async function accountSummary(db: ReturnType<typeof createClient>) {
  const perPage = 1000;
  let page = 1, total = 0, disabled = 0, registered30 = 0, signedIn30 = 0;
  const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const maxPages = 100;
  while (page <= maxPages) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error("users_unavailable");
    const users = data?.users || [];
    total += users.length;
    for (const u of users) {
      if (u.banned_until && new Date(u.banned_until).getTime() > Date.now()) disabled++;
      if (u.created_at && new Date(u.created_at).getTime() >= since) registered30++;
      if (u.last_sign_in_at && new Date(u.last_sign_in_at).getTime() >= since) signedIn30++;
    }
    if (users.length < perPage) return { total, active: total - disabled, disabled, registered_30d: registered30, signed_in_30d: signedIn30, complete: true };
    page++;
  }
  return { total, active: total - disabled, disabled, registered_30d: registered30, signed_in_30d: signedIn30, complete: false };
}

// بحث بالبريد أو الاسم بكل الحسابات (أول 100 نتيجة)
async function searchUsers(db: ReturnType<typeof createClient>, q: string) {
  // deno-lint-ignore no-explicit-any
  const found: any[] = [];
  for (let page = 1; page <= 100 && found.length < 100; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return { data: null, error };
    const users = data?.users || [];
    found.push(...users.filter((u) =>
      `${u.email || ""} ${u.user_metadata?.name || u.user_metadata?.full_name || ""}`.toLowerCase().includes(q)));
    if (users.length < 1000) break;
  }
  return { data: { users: found.slice(0, 100) }, error: null };
}

Deno.serve(async (req) => {
  const origin = (req.headers.get("origin") || "null").replace(/\/$/, "");
  if (!ALLOWED_ORIGINS.has(origin)) return reply({ error: "origin_not_allowed" }, 403, origin);
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: corsHeaders(origin) });
  if (!["GET", "POST"].includes(req.method)) return reply({ error: "method_not_allowed" }, 405, origin);

  try {
    const auth = req.headers.get("Authorization") || "";
    const jwt = auth.replace(/^Bearer\s+/i, "");
    if (!jwt) return reply({ error: "unauthorized" }, 401, origin);

    const authClient = createClient(SB_URL, SB_ANON, { auth: { persistSession: false } });
    const { data: identity, error: identityError } = await authClient.auth.getUser(jwt);
    if (identityError || !identity.user?.email || !identity.user.email_confirmed_at || !ADMINS.has(identity.user.email.toLowerCase())) {
      return reply({ error: "forbidden" }, 403, origin);
    }

    const db = createClient(SB_URL, SB_SERVICE, { auth: { persistSession: false } });
    if (req.method === "GET") {
      const url = new URL(req.url);
      const threadId = url.searchParams.get("thread");
      if (threadId) {
        const r = await db.from("support_messages").select("from_admin,body,created_at").eq("user_id", threadId).order("created_at", { ascending: false }).limit(100);
        if (r.error) return reply({ error: "support_unavailable" }, 500, origin);
        await db.from("support_messages").update({ read: true }).eq("user_id", threadId).eq("from_admin", false).eq("read", false);
        return reply({ messages: (r.data || []).reverse() }, 200, origin);
      }
      if (url.searchParams.get("support") === "threads") {
        const r = await db.from("support_messages").select("user_id,email,from_admin,body,read,created_at").order("created_at", { ascending: false }).limit(1000);
        if (r.error) return reply({ error: "support_unavailable" }, 500, origin);
        // deno-lint-ignore no-explicit-any
        const threads = new Map<string, any>();
        for (const m of r.data || []) {
          const t = threads.get(m.user_id) || { user_id: m.user_id, email: "", last: m.body.slice(0, 80), created_at: m.created_at, unread: 0 };
          if (!m.from_admin) { t.email ||= m.email; if (!m.read) t.unread++; }
          threads.set(m.user_id, t);
        }
        return reply({ threads: [...threads.values()] }, 200, origin);
      }
      const page = Math.max(1, Math.min(1000, Number(url.searchParams.get("page") || 1)));
      const perPage = 100;
      const q = (url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 80);
      const [usersResult, siteResult, appResult, appSummaryResult, account_stats] = await Promise.all([
        q ? searchUsers(db, q) : db.auth.admin.listUsers({ page, perPage }),
        db.from("site_event_stats").select("*"),
        db.from("app_event_stats").select("*"),
        db.from("app_event_summary").select("*"),
        accountSummary(db),
      ]);
      if (usersResult.error) return reply({ error: "users_unavailable" }, 500, origin);
      if (siteResult.error) return reply({ error: "stats_unavailable" }, 500, origin);
      if (appResult.error || appSummaryResult.error) return reply({ error: "app_stats_unavailable" }, 500, origin);

      const users = (usersResult.data?.users || []).map((u) => ({
        id: u.id,
        email: u.email || "",
        name: String(u.user_metadata?.name || u.user_metadata?.full_name || "").slice(0, 80),
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
        banned_until: u.banned_until,
        disabled: !!u.banned_until && new Date(u.banned_until).getTime() > Date.now(),
        confirmed: !!u.email_confirmed_at,
        is_admin: ADMINS.has((u.email || "").toLowerCase()),
      }));
      // null إذا لسا ما انضاف العرض site_visitors
      const visitorsResult = await db.from("site_visitors").select("total").maybeSingle();
      const visitors = visitorsResult.error ? null : visitorsResult.data?.total ?? 0;
      // null إذا لسا ما انضاف جدول الملاحظات
      const fb = await db.from("app_feedback").select("id,email,kind,rating,message,platform,version,created_at")
        .order("created_at", { ascending: false }).limit(100);
      const feedback = fb.error ? null : fb.data;
      const off = await db.from("app_config").select("value").eq("key", "off_mask").maybeSingle();
      const gone = await db.from("app_config").select("value").eq("key", "deleted_accounts").maybeSingle();
      const min = await db.from("app_config").select("value").eq("key", "min_build").maybeSingle();
      return reply({ min_build: min.error ? null : Number(min.data?.value ?? 0), deleted_accounts: gone.error ? null : Number(gone.data?.value ?? 0), off_mask: off.error ? null : Number(off.data?.value ?? 0), feedback, q, visitors, users, page, perPage, stats: siteResult.data || [], app_stats: appResult.data || [], app_summary: appSummaryResult.data || [], account_stats }, 200, origin);
    }

    const body = await req.json();
    if (body?.action === "send_password_reset" && typeof body.user_id === "string") {
      const { data: target, error: lookupError } = await db.auth.admin.getUserById(body.user_id);
      if (lookupError || !target.user?.email) return reply({ error: "user_not_found" }, 404, origin);
      const { error } = await db.auth.resetPasswordForEmail(target.user.email, {
        redirectTo: SITE_ORIGIN || undefined,
      });
      if (error) return reply({ error: "password_reset_failed" }, 500, origin);
      return reply({ ok: true }, 200, origin);
    }

    if (body?.action === "reply" && typeof body.user_id === "string") {
      const message = String(body.message || "").trim().slice(0, 1000);
      if (!message) return reply({ error: "invalid_request" }, 400, origin);
      const { error } = await db.from("support_messages").insert({ user_id: body.user_id, from_admin: true, body: message });
      return error ? reply({ error: "support_unavailable" }, 500, origin) : reply({ ok: true }, 200, origin);
    }

    if (body?.action === "set_off" && Number.isInteger(body.mask) && body.mask >= 0 && body.mask < 16) {
      const { error } = await db.from("app_config").upsert({ key: "off_mask", value: body.mask });
      return error ? reply({ error: "support_unavailable" }, 500, origin) : reply({ ok: true }, 200, origin);
    }

    if (body?.action === "force_update" && Number.isInteger(body.build) && body.build >= 0 && body.build < 1000000) {
      const { error } = await db.from("app_config").upsert({ key: "min_build", value: body.build });
      return error ? reply({ error: "support_unavailable" }, 500, origin) : reply({ ok: true }, 200, origin);
    }

    if (body?.action === "ask_rating") {
      // رقم الجولة = الوقت، فكل كبسة بتطلع رقم أكبر
      const { error } = await db.from("app_config").upsert({ key: "rating_round", value: Date.now() });
      return error ? reply({ error: "support_unavailable" }, 500, origin) : reply({ ok: true }, 200, origin);
    }

    if (body?.action === "reset_stats") {
      if (body.confirm !== "reset") return reply({ error: "invalid_request" }, 400, origin);
      const appDel = await db.from("app_events").delete({ count: "exact" }).gte("id", 0);
      const siteDel = await db.from("site_events").delete({ count: "exact" }).gte("id", 0);
      if (appDel.error || siteDel.error) return reply({ error: "reset_failed" }, 500, origin);
      return reply({ ok: true, deleted: { app_events: appDel.count ?? 0, site_events: siteDel.count ?? 0 } }, 200, origin);
    }

    if (body?.action !== "set_user_status" || typeof body.user_id !== "string" ||
        !["active", "disabled"].includes(body.status)) {
      return reply({ error: "invalid_request" }, 400, origin);
    }
    if (body.user_id === identity.user.id) return reply({ error: "cannot_change_own_status" }, 400, origin);
    const { data: target, error: lookupError } = await db.auth.admin.getUserById(body.user_id);
    if (lookupError || !target.user) return reply({ error: "user_not_found" }, 404, origin);
    if (ADMINS.has((target.user.email || "").toLowerCase())) return reply({ error: "admin_account_protected" }, 403, origin);
    const { error } = await db.auth.admin.updateUserById(body.user_id, {
      ban_duration: body.status === "disabled" ? "876000h" : "none",
    });
    if (error) return reply({ error: "update_failed" }, 500, origin);
    return reply({ ok: true }, 200, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("admin-api failure:", error);
    return reply({ error: message === "users_unavailable" ? message : "server_error", detail: message.slice(0, 160) }, 500, origin);
  }
});
