import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SB_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SITE_ORIGIN = (Deno.env.get("SITE_ORIGIN") || "https://app.rattil-alagha.workers.dev").replace(/\/$/, "");
const ALLOWED_ORIGINS = new Set([SITE_ORIGIN, "app://quran", "https://localhost", "http://localhost", "capacitor://localhost"].filter(Boolean));
function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "null",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function reply(data: unknown, status = 200, origin = "null") {
  return new Response(JSON.stringify(data), {
    status, headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (req) => {
  const origin = (req.headers.get("origin") || "null").replace(/\/$/, "");
  if (!ALLOWED_ORIGINS.has(origin)) return reply({ error: "origin_not_allowed" }, 403, origin);
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: corsHeaders(origin) });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405, origin);

  try {
    const body = await req.json();
    const scope = body?.scope || "site";
    const event_type = body?.event_type;
    const platform = body?.platform;
    const rawVersion = String(body?.version || "unknown").slice(0, 40);
    const version = /^[0-9.]{1,20}$/.test(rawVersion) ? rawVersion : "unknown";
    const db = createClient(SB_URL, SB_SERVICE, { auth: { persistSession: false } });

    // أقل إصدار مسموح (من لوحة الإدارة). بدون تسجيل دخول، لأنه لازم يوصل لكل نسخة أول ما تفتح
    if (scope === "version") {
      const min = await db.from("app_config").select("value").eq("key", "min_build").maybeSingle();
      if (min.error) return reply({ error: "not_ready" }, 500, origin);
      return reply({ ok: true, min_build: Number(min.data?.value ?? 0) }, 200, origin);
    }

    // ملاحظة أو تقييم من داخل التطبيق: لازم تسجيل دخول، وبحد أقصى 5 من كل نوع باليوم
    if (scope === "feedback") {
      const kind = body?.kind;
      const message = String(body?.message || "").trim().slice(0, 1000);
      const rating = kind === "rating" ? Number(body?.rating) : null;
      if (!["note", "rating"].includes(kind) || !["android", "windows", "other"].includes(platform) ||
          (kind === "note" && !message) || (kind === "rating" && ![1, 2, 3, 4, 5].includes(rating as number))) {
        return reply({ error: "invalid_feedback" }, 400, origin);
      }
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      if (!jwt) return reply({ error: "unauthorized" }, 401, origin);
      const authClient = createClient(SB_URL, SB_ANON, { auth: { persistSession: false } });
      const { data: identity, error: identityError } = await authClient.auth.getUser(jwt);
      if (identityError || !identity.user?.id) return reply({ error: "unauthorized" }, 401, origin);
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      // بلاغات "قلتها صح" إلها حصة لحالها، مشان ما تخلّص حصة الملاحظات
      const isReport = kind === "note" && message.startsWith("✅");
      let query = db.from("app_feedback").select("id", { count: "exact", head: true })
        .eq("user_id", identity.user.id).eq("kind", kind).gte("created_at", dayAgo);
      if (kind === "note") query = isReport ? query.like("message", "✅%") : query.not("message", "like", "✅%");
      const recent = await query;
      if (recent.error) return reply({ error: "feedback_not_saved" }, 500, origin);
      if ((recent.count ?? 0) >= (isReport ? 20 : 5)) return reply({ error: "daily_limit" }, 429, origin);
      const { error } = await db.from("app_feedback").insert({
        user_id: identity.user.id, email: identity.user.email || "", kind, rating,
        message: kind === "note" ? message : "", platform, version,
      });
      if (error) return reply({ error: "feedback_not_saved" }, 500, origin);
      return reply({ ok: true }, 200, origin);
    }

    // المستخدم بيحذف حسابه هو (الهوية من التوكن بس، ما منقبل أي معرّف من الطلب)
    if (scope === "account_delete") {
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const authClient = createClient(SB_URL, SB_ANON, { auth: { persistSession: false } });
      const { data: identity, error: identityError } = await authClient.auth.getUser(jwt);
      if (identityError || !identity.user?.id) return reply({ error: "unauthorized" }, 401, origin);
      if ((identity.user.email || "").toLowerCase() === "shrktalagha1@gmail.com") return reply({ error: "admin_account_protected" }, 403, origin);
      const uid = identity.user.id;
      // رسائله وملاحظاته فيها بريده، فبتنمحى معه (support_messages بتنمحى لحالها)
      const cleared = await db.from("app_feedback").delete().eq("user_id", uid);
      if (cleared.error && cleared.error.code !== "42P01" && cleared.error.code !== "PGRST205") return reply({ error: "not_deleted" }, 500, origin);
      const { error } = await db.auth.admin.deleteUser(uid);
      if (error) return reply({ error: "not_deleted" }, 500, origin);
      const row = await db.from("app_config").select("value").eq("key", "deleted_accounts").maybeSingle();
      if (!row.error) await db.from("app_config").upsert({ key: "deleted_accounts", value: Number(row.data?.value ?? 0) + 1 });
      return reply({ ok: true }, 200, origin);
    }

    // محادثة الدعم الفني + رقم جولة طلب التقييم
    if (scope === "support") {
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const authClient = createClient(SB_URL, SB_ANON, { auth: { persistSession: false } });
      const { data: identity, error: identityError } = await authClient.auth.getUser(jwt);
      if (identityError || !identity.user?.id) return reply({ error: "unauthorized" }, 401, origin);
      const uid = identity.user.id;
      if (body.action === "send") {
        const message = String(body.message || "").trim().slice(0, 1000);
        if (!message) return reply({ error: "empty" }, 400, origin);
        const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const recent = await db.from("support_messages").select("id", { count: "exact", head: true })
          .eq("user_id", uid).eq("from_admin", false).gte("created_at", dayAgo);
        if ((recent.count ?? 0) >= 30) return reply({ error: "daily_limit" }, 429, origin);
        const { error } = await db.from("support_messages").insert({ user_id: uid, email: identity.user.email || "", body: message });
        return error ? reply({ error: "not_saved" }, 500, origin) : reply({ ok: true }, 200, origin);
      }
      let messages: unknown[] = [];
      if (body.open) {
        const r = await db.from("support_messages").select("from_admin,body,created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(100);
        if (r.error) return reply({ error: "not_ready" }, 500, origin);
        messages = (r.data || []).reverse();
        await db.from("support_messages").update({ read: true }).eq("user_id", uid).eq("from_admin", true).eq("read", false);
      }
      const unread = await db.from("support_messages").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("from_admin", true).eq("read", false);
      const round = await db.from("app_config").select("value").eq("key", "rating_round").maybeSingle();
      const off = await db.from("app_config").select("value").eq("key", "off_mask").maybeSingle();
      return reply({ ok: true, off_mask: off.error ? null : Number(off.data?.value ?? 0), messages, unread: unread.count ?? 0, rating_round: Number(round.data?.value ?? 0) }, 200, origin);
    }

    if (scope === "app") {
      const allowedEvents = ["app_open", "login_success", "logout", "app_exit", "app_background"];
      if (!allowedEvents.includes(event_type) || !["android", "windows", "other"].includes(platform)) {
        return reply({ error: "invalid_event" }, 400, origin);
      }
      const auth = req.headers.get("Authorization") || "";
      const jwt = auth.replace(/^Bearer\s+/i, "");
      if (!jwt) return reply({ error: "unauthorized" }, 401, origin);
      const authClient = createClient(SB_URL, SB_ANON, { auth: { persistSession: false } });
      const { data: identity, error: identityError } = await authClient.auth.getUser(jwt);
      if (identityError || !identity.user?.id) return reply({ error: "unauthorized" }, 401, origin);
      // نفس الحدث من نفس الحساب بينحسب مرة كل 10 دقائق (حتى ما تتضخم الإحصائيات أو قاعدة البيانات)
      const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const recent = await db.from("app_events").select("id", { count: "exact", head: true })
        .eq("user_id", identity.user.id).eq("event_type", event_type).gte("created_at", since);
      if (!recent.error && (recent.count ?? 0) > 0) return reply({ ok: true }, 200, origin);
      const { error } = await db.from("app_events").insert({
        user_id: identity.user.id, event_type, platform, version,
      });
      if (error) return reply({ error: "event_not_saved" }, 500, origin);
      return reply({ ok: true }, 200, origin);
    }

    const visitor_key = String(body?.visitor_key || "");
    if (scope !== "site" || !["page_view", "download_click"].includes(event_type) ||
        !["android", "windows", "other"].includes(platform) || !/^[a-f0-9-]{20,80}$/i.test(visitor_key)) {
      return reply({ error: "invalid_event" }, 400, origin);
    }
    // سقف عام لأحداث الموقع بالدقيقة، لتخفيف الإغراق بمعرّفات زوار مزيفة
    const minuteAgo = new Date(Date.now() - 60 * 1000).toISOString();
    const burst = await db.from("site_events").select("id", { count: "exact", head: true }).gte("created_at", minuteAgo);
    if (!burst.error && (burst.count ?? 0) >= 120) return reply({ ok: true }, 200, origin);
    // وسقف يومي، مشان ما حدا يعبّي قاعدة البيانات
    const today = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const daily = await db.from("site_events").select("id", { count: "exact", head: true }).gte("created_at", today);
    if (!daily.error && (daily.count ?? 0) >= 3000) return reply({ ok: true }, 200, origin);
    const { error } = await db.from("site_events").insert({ event_type, platform, version, visitor_key });
    if (error && error.code !== "23505") return reply({ error: "event_not_saved" }, 500, origin);
    return reply({ ok: true }, 200, origin);
  } catch {
    return reply({ error: "bad_request" }, 400, origin);
  }
});
