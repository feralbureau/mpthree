const fs = require("fs");
const path = require("path");
const G = "https://gateway.mpthree.fun";
const STORE = path.join(__dirname, "..", ".session.json");
const { jar, csrf } = JSON.parse(fs.readFileSync(STORE, "utf8"));
const cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
const H = { "user-agent": "Mozilla/5.0", origin: "https://mpthree.fun", referer: "https://mpthree.fun/account", cookie: cookie() };

async function call(p, { method = "GET", body, headers = {} } = {}) {
  const h = { ...H, ...headers };
  if (csrf) h["x-csrf-token"] = csrf;
  if (body) h["content-type"] = "application/json";
  const r = await fetch(G + p, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  let b; try { b = JSON.parse(t); } catch { b = t.slice(0, 400); }
  return { s: r.status, b };
}

(async () => {
  for (const p of ["/v1/web/account/export", "/v1/web/account/security", "/v1/web/account/devices"]) {
    const r = await call(p);
    console.log(`\n##### ${p}  ${r.s}`);
    console.log(JSON.stringify(r.b, null, 1).slice(0, 4000));
  }
})();
