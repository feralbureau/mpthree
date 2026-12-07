const fs = require("fs");
const path = require("path");
const G = "https://gateway.mpthree.fun";
const STORE = path.join(__dirname, "..", ".session.json");
const { jar, csrf } = JSON.parse(fs.readFileSync(STORE, "utf8"));
const cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");

async function call(p, method = "POST", body = {}) {
  const h = { "user-agent": "Mozilla/5.0", origin: "https://mpthree.fun", referer: "https://mpthree.fun/account", cookie: cookie(), "content-type": "application/json" };
  if (csrf) h["x-csrf-token"] = csrf;
  const r = await fetch(G + p, { method, headers: h, body: method === "GET" ? undefined : JSON.stringify(body) });
  const t = await r.text();
  let b; try { b = JSON.parse(t); } catch { b = t.slice(0, 160); }
  return { s: r.status, b };
}

const CANDIDATES = [
  "email/start", "email/confirm", "email/forget", "email/change",
  "password", "password/change", "password/start",
  "mfa/start", "mfa/confirm", "mfa/disable", "mfa/recovery",
  "telegram/start", "telegram/poll", "telegram/unlink", "telegram/link",
  "profile", "profile/update", "profile/username", "profile/listening",
  "devices", "devices/signout", "signout", "logout",
  "export", "delete", "reauth", "reauth/telegram/start", "security",
  "payments", "payments/start", "payments/history", "payments/orders",
  "battle-pass", "battle-pass/buy", "battle-pass/claim",
  "subscription", "subscription/cancel", "subscription/renew",
];

(async () => {
  for (const c of CANDIDATES) {
    const p = "/v1/web/account/" + c;
    const r = await call(p);
    if (r.s === 404) continue;
    console.log(`${String(r.s).padEnd(4)} POST ${p.padEnd(38)} ${JSON.stringify(r.b).slice(0, 150)}`);
  }
  console.log("\n== shop");
  for (const c of ["", "/buy", "/claim", "/progress", "/rewards", "/levels"]) {
    const p = "/v1/web/battle-pass" + c;
    const r = await call(p);
    if (r.s === 404) continue;
    console.log(`${String(r.s).padEnd(4)} POST ${p.padEnd(38)} ${JSON.stringify(r.b).slice(0, 120)}`);
  }
})();
