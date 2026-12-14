import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ALLOWED_ORIGIN = (Deno.env.get("SITE_ORIGIN") || "").replace(/\/$/, "");
const cors = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN || "null",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (req) => {
  const origin = (req.headers.get("origin") || "").replace(/\/$/, "");
  if (!ALLOWED_ORIGIN || origin !== ALLOWED_ORIGIN) return reply({ error: "origin_not_allowed" }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

  try {
    const body = await req.json();
    const event_type = body?.event_type;
    const platform = body?.platform;
    const version = String(body?.version || "unknown").slice(0, 40);
    const visitor_key = String(body?.visitor_key || "");
    if (!["page_view", "download_click"].includes(event_type) ||
        !["android", "windows", "other"].includes(platform) ||
        !/^[a-f0-9-]{20,80}$/i.test(visitor_key)) {
      return reply({ error: "invalid_event" }, 400);
    }
    const db = createClient(URL, SERVICE, { auth: { persistSession: false } });
    const { error } = await db.from("site_events").insert({
      event_type, platform, version, visitor_key,
    });
    // تكرار زيارة نفس المتصفح في اليوم نفسه يُهمل بواسطة الفهرس الفريد.
    if (error && error.code !== "23505") return reply({ error: "event_not_saved" }, 500);
    return reply({ ok: true });
  } catch {
    return reply({ error: "bad_request" }, 400);
  }
});
