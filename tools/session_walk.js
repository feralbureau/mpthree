// polls the telegram login once (POST {loginId, secret}), persists the session
// cookie + csrf to .session.json, then walks the authenticated surface.
// usage:
//   node session_walk.js <loginId> <secret>     one shot: poll, save, walk
//   node session_walk.js walk                   reuse .session.json
const fs = require("fs");
const path = require("path");

const G = "https://gateway.mpthree.fun";
const STORE = path.join(__dirname, "..", ".session.json");

const BASE_H = {
  "user-agent": "Mozilla/5.0",
  origin: "https://mpthree.fun",
  referer: "https://mpthree.fun/login",
};

let jar = {};
let csrf = "";

function load() {
  if (!fs.existsSync(STORE)) return false;
  const j = JSON.parse(fs.readFileSync(STORE, "utf8"));
  jar = j.jar || {};
  csrf = j.csrf || "";
  return true;
}
function save() {
  fs.writeFileSync(STORE, JSON.stringify({ jar, csrf, at: Date.now() }, null, 1));
}
const cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");

function absorb(r) {
  const raw = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
  for (const c of raw) {
    const pair = c.split(";")[0];
    const i = pair.indexOf("=");
    if (i > 0) jar[pair.slice(0, i).trim()] = pair.slice(i + 1).trim();
  }
  return raw;
}

async function call(p, { method = "GET", body, headers = {} } = {}) {
  const h = { ...BASE_H, cookie: cookie(), ...headers };
  if (csrf) h["x-csrf-token"] = csrf;
  if (body) h["content-type"] = "application/json";
  const r = await fetch(G + p, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const set = absorb(r);
  const t = await r.text();
  let b; try { b = JSON.parse(t); } catch { b = t.slice(0, 400); }
  return { s: r.status, b, set, ct: (r.headers.get("content-type") || "").split(";")[0] };
}

const show = (label, r, n = 400) => {
  console.log(`\n${String(r.s).padEnd(4)} ${label}   [${r.ct}]`);
  console.log("  " + (typeof r.b === "string" ? r.b : JSON.stringify(r.b)).slice(0, n));
};

const WALK = [
  "/v1/web/session",
  "/v1/web/account/profile",
  "/v1/account",
  "/v1/account/security",
  "/v1/devices",
  "/v1/web/account/payments",
  "/v1/web/account/payments/history",
  "/v1/account/payments/history",
  "/v1/account/payments/orders/1",
  "/v1/community",
  "/v1/chat/rooms",
  "/v1/chat",
  "/v1/rooms",
  "/v1/artists/listeners?id=1",
  "/v1/sync",
  "/v1/stats/events",
  "/v1/web/battle-pass",
  "/v1/account/battle-pass",
];

(async () => {
  const mode = process.argv[2];
  if (mode === "walk") {
    if (!load()) { console.error("no .session.json"); process.exit(1); }
  } else {
    const [, , loginId, secret] = process.argv;
    if (!loginId || !secret) { console.error("usage: node session_walk.js <loginId> <secret> | walk"); process.exit(1); }
    const poll = await call("/v1/web/auth/telegram/poll", { method: "POST", body: { loginId, secret } });
    console.log("poll", poll.s, JSON.stringify(poll.b).slice(0, 260));
    if (poll.s !== 200) { console.log("no session"); return; }
    if (poll.b && poll.b.csrf) csrf = poll.b.csrf;
    console.log("set-cookie:", JSON.stringify(poll.set));
    save();
    console.log("saved", STORE);
  }
  console.log("csrf:", csrf);

  for (const p of WALK) show(p, await call(p), 300);
})();
