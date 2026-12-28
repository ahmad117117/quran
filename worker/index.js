const FILES = { "rattil.apk": "application/vnd.android.package-archive", "Rattil-Al-Agha.exe": "application/octet-stream",
  "ota.zip": "application/zip", "ota.json": "application/json", "latest.yml": "text/yaml", "Rattil-Al-Agha.exe.blockmap": "application/octet-stream" };

export default {
  async fetch(req, env) {
    const REPO = env.REPO || "ahmad117117/ahmad117117.github.io";
    const SITE = env.SITE || "https://ahmad117117.github.io";
    const path = new URL(req.url).pathname;

    if (path === "/robots.txt") {
      return new Response(
        "User-agent: *\nAllow: /\nSitemap: https://app.rattil-alagha.workers.dev/sitemap.xml\n",
        { headers: { "Content-Type": "text/plain; charset=utf-8" } }
      );
    }

    const name = path.slice(1);
    if (FILES[name]) {
      // إكمال التنزيل: منمرّر Range/If-Range لـ GitHub ومنرجّع 206 متل ما هو، فالمتصفح بيكمّل من وين وقف
      const pass = new Headers();
      for (const k of ["Range", "If-Range"]) if (req.headers.has(k)) pass.set(k, req.headers.get(k));
      const r = await fetch(`https://github.com/${REPO}/releases/latest/download/${name}`, { method: req.method === "HEAD" ? "HEAD" : "GET", headers: pass, redirect: "follow" });
      if (!r.ok && r.status !== 416) return new Response("not found", { status: 404 });
      const h = new Headers(r.headers);
      if (r.ok) {
        h.set("Content-Type", FILES[name]);
        h.set("Content-Disposition", `attachment; filename="${name}"`);
        h.set("Accept-Ranges", "bytes");
      }
      return new Response(r.body, { status: r.status, headers: h });
    }
    return fetch(SITE + path, { cf: { cacheTtl: 60, cacheEverything: true } });
  },
};
