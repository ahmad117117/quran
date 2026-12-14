import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ADMINS = new Set([
  "shrktalagha1@gmail.com",
  "ahmad117ndnd@gmail.com",
]);

const SITE_ORIGIN = (Deno.env.get("SITE_ORIGIN") || "").replace(/\/$/, "");
const cors = {
  "Access-Control-Allow-Origin": SITE_ORIGIN || "null",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (req) => {
  const origin = (req.headers.get("origin") || "").replace(/\/$/, "");
  if (!SITE_ORIGIN || origin !== SITE_ORIGIN) return reply({ error: "origin_not_allowed" }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!["GET", "POST"].includes(req.method)) return reply({ error: "method_not_allowed" }, 405);

  try {
    const auth = req.headers.get("Authorization") || "";
    const jwt = auth.replace(/^Bearer\s+/i, "");
    if (!jwt) return reply({ error: "unauthorized" }, 401);

    // تحقق من هوية صاحب التوكن لدى Supabase Auth، ولا تثق بالبريد القادم من المتصفح.
    const authClient = createClient(URL, ANON, { auth: { persistSession: false } });
    const { data: identity, error: identityError } = await authClient.auth.getUser(jwt);
    if (identityError || !identity.user?.email ||
        !ADMINS.has(identity.user.email.toLowerCase())) {
      return reply({ error: "forbidden" }, 403);
    }

    // مفتاح الخدمة يبقى داخل Edge Function ولا يصل إلى المتصفح مطلقاً.
    const db = createClient(URL, SERVICE, { auth: { persistSession: false } });

    if (req.method === "GET") {
      const url = new URL(req.url);
      const page = Math.max(1, Math.min(1000, Number(url.searchParams.get("page") || 1)));
      const perPage = 100;
      const [{ data: usersData, error: usersError }, { data: stats, error: statsError }] =
        await Promise.all([
          db.auth.admin.listUsers({ page, perPage }),
          db.from("site_event_stats").select("*"),
        ]);
      if (usersError) return reply({ error: "users_unavailable" }, 500);
      if (statsError) return reply({ error: "stats_unavailable" }, 500);

      const users = (usersData?.users || []).map((u) => ({
        id: u.id,
        email: u.email || "",
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
        banned_until: u.banned_until,
        confirmed: !!u.email_confirmed_at,
      }));
      return reply({ users, page, perPage, stats: stats || [] });
    }

    const body = await req.json();
    if (body?.action !== "set_user_status" ||
        typeof body.user_id !== "string" ||
        !["active", "disabled"].includes(body.status)) {
      return reply({ error: "invalid_request" }, 400);
    }
    if (body.user_id === identity.user.id) {
      return reply({ error: "cannot_change_own_status" }, 400);
    }

    const { data: target, error: lookupError } = await db.auth.admin.getUserById(body.user_id);
    if (lookupError || !target.user) return reply({ error: "user_not_found" }, 404);
    // لا تسمح لأحد الحسابين الإداريين بتعطيل حساب الإدارة الآخر.
    if (ADMINS.has((target.user.email || "").toLowerCase())) {
      return reply({ error: "admin_account_protected" }, 403);
    }

    const { error } = await db.auth.admin.updateUserById(body.user_id, {
      ban_duration: body.status === "disabled" ? "876000h" : "none",
    });
    if (error) return reply({ error: "update_failed" }, 500);
    return reply({ ok: true });
  } catch {
    return reply({ error: "server_error" }, 500);
  }
});
