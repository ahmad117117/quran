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
      const r = await fetch(`https://github.com/${REPO}/releases/latest/download/${name}`, { redirect: "follow" });
      if (!r.ok) return new Response("not found", { status: 404 });
      const h = new Headers(r.headers);
      h.set("Content-Type", FILES[name]);
      h.set("Content-Disposition", `attachment; filename="${name}"`);
      return new Response(r.body, { status: 200, headers: h });
    }
    return fetch(SITE + path, { cf: { cacheTtl: 60, cacheEverything: true } });
  },
};
