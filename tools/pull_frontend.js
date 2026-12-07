#!/usr/bin/env node
// mirrors a single page app: html + its script/link tags, then every asset
// reachable from css url(...) and js quoted /path.ext literals. keeps the
// origin layout so the build runs unmodified from the site root.
// usage: node pull_frontend.js <origin> <outdir>
//   node pull_frontend.js https://mpthree.fun frontend/site
//   node pull_frontend.js https://admin.mpthree.fun frontend/admin

const fs = require("fs");
const path = require("path");

const ORIGIN = (process.argv[2] || "https://mpthree.fun").replace(/\/$/, "");
const OUT = process.argv[3] || "out";

const seen = new Set();
const saved = [];

function local(p) {
  const clean = p.split("?")[0].split("#")[0];
  return path.join(OUT, clean.replace(/^\/+/, "") || "index.html");
}

async function get(p) {
  if (seen.has(p)) return null;
  seen.add(p);
  try {
    const r = await fetch(p.startsWith("http") ? p : ORIGIN + p, {
      headers: { "user-agent": "Mozilla/5.0" },
    });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    const dest = local(p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    saved.push({ p, bytes: buf.length });
    return buf;
  } catch {
    return null;
  }
}

const fromCss = (t) => [...t.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]);
const fromJs = (t) => [
  ...[...t.matchAll(/["'`](\/[A-Za-z0-9_@.\-/]+\.(?:js|css|woff2?|ttf|otf|png|jpe?g|webp|svg|gif|ico|avif|json|mp3|mp4|wasm))["'`]/g)].map((m) => m[1]),
  ...[...t.matchAll(/["'`]((?:\.\.\/|\/)?assets\/[A-Za-z0-9_@.\-/]+\.(?:js|css|woff2?|png|jpe?g|webp|svg))["'`]/g)].map((m) => m[1]),
];

function abs(ref, fromPath) {
  if (/^(data:|https?:|\/\/|#|mailto:)/.test(ref)) return null;
  if (ref.startsWith("/")) return ref;
  return path.posix.normalize(path.posix.join(path.posix.dirname(fromPath), ref));
}

(async () => {
  const idx = await get("/");
  if (!idx) { console.error("index fetch failed: " + ORIGIN); process.exit(1); }

  const queue = [];
  for (const m of idx.toString("utf8").matchAll(/(?:src|href)="([^"]+)"/g)) {
    const a = abs(m[1], "/");
    if (a) queue.push(a);
  }

  const visited = new Set();
  while (queue.length) {
    const batch = queue.splice(0).filter((p) => p && !visited.has(p));
    batch.forEach((p) => visited.add(p));
    await Promise.all(batch.map(async (p) => {
      const buf = await get(p);
      if (!buf) return;
      const text = buf.toString("utf8");
      let found = [];
      if (/\.css(\?|$)/.test(p)) found = fromCss(text);
      else if (/\.js(\?|$)/.test(p)) found = fromJs(text);
      for (const f of found) {
        const a = abs(f, p);
        if (a && !visited.has(a)) queue.push(a);
      }
    }));
  }

  // covers/<name> is listed in json, not linked from css/js. optional.
  const covers = await fetch(ORIGIN + "/covers/index.json").catch(() => null);
  if (covers && covers.ok) {
    const list = await covers.json().catch(() => []);
    for (const name of list) {
      await get("/covers/" + encodeURIComponent(name));
    }
  }

  fs.writeFileSync(path.join(OUT, "_manifest.json"), JSON.stringify(saved, null, 1));
  console.log(JSON.stringify({
    origin: ORIGIN,
    files: saved.length,
    totalBytes: saved.reduce((a, b) => a + b.bytes, 0),
    list: saved.map((s) => s.bytes + "\t" + s.p),
  }, null, 1));
})();
