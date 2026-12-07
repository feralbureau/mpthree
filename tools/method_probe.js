const fs = require("fs");
const path = require("path");
const G = "https://gateway.mpthree.fun";
const STORE = path.join(__dirname, "..", ".session.json");
const { jar, csrf } = JSON.parse(fs.readFileSync(STORE, "utf8"));
const cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");

async function call(p, method = "GET", body, extra = {}) {
  const h = { "user-agent": "Mozilla/5.0", origin: "https://mpthree.fun", referer: "https://mpthree.fun/account", cookie: cookie(), ...extra };
  if (csrf) h["x-csrf-token"] = csrf;
  if (body !== undefined) h["content-type"] = "application/json";
  const r = await fetch(G + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  let b; try { b = JSON.parse(t); } catch { b = t.slice(0, 200); }
  return { s: r.status, b };
}

(async () => {
  const paths = [
    "/v1/account/telegram/start",
    "/v1/account/telegram/poll",
    "/v1/account/reauth/telegram/start",
    "/v1/auth/login",
    "/v1/auth/logins",
    "/v1/auth/register",
    "/v1/account/email/start",
    "/v1/account/password",
    "/v1/account/mfa/start",
    "/v1/account/mfa",
    "/v1/account/security",
    "/v1/sync",
    "/v1/devices",
    "/v1/community",
    "/v1/rooms",
    "/v1/chat/rooms",
    "/v1/stats/events",
    "/v1/media/taste",
    "/v1/media/streams",
  ];
  for (const p of paths) {
    const g = await call(p, "GET");
    const po = await call(p, "POST", {});
    console.log(`${p}\n   GET  ${g.s} ${JSON.stringify(g.b).slice(0, 110)}\n   POST ${po.s} ${JSON.stringify(po.b).slice(0, 160)}`);
  }
})();
