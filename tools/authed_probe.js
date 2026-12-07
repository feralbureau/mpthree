// focused probes with the saved web session: full session payload, payment
// config, and the desktop/client auth surface (cookie vs bearer).
const fs = require("fs");
const path = require("path");

const G = "https://gateway.mpthree.fun";
const CDN = "https://cdn-1.mpthree.fun";
const STORE = path.join(__dirname, "..", ".session.json");
const { jar, csrf } = JSON.parse(fs.readFileSync(STORE, "utf8"));
const cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");

const H = {
  "user-agent": "Mozilla/5.0",
  origin: "https://mpthree.fun",
  referer: "https://mpthree.fun/account",
  cookie: cookie(),
};

async function call(base, p, { method = "GET", body, headers = {} } = {}) {
  const h = { ...H, ...(base === CDN ? { origin: "https://mpthree.fun" } : {}), ...headers };
  if (csrf) h["x-csrf-token"] = csrf;
  if (body) h["content-type"] = "application/json";
  const r = await fetch(base + p, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  let b; try { b = JSON.parse(t); } catch { b = t.slice(0, 300); }
  return { s: r.status, b };
}

const dump = async (label, base, p, opts, n = 900) => {
  const r = await call(base, p, opts);
  console.log(`\n${String(r.s).padEnd(4)} ${label}`);
  console.log("  " + (typeof r.b === "string" ? r.b : JSON.stringify(r.b)).slice(0, n));
  return r;
};

(async () => {
  await dump("session", G, "/v1/web/session", {}, 2000);
  await dump("payments", G, "/v1/web/account/payments", {}, 1200);
  await dump("payments history", G, "/v1/web/account/payments/history", {}, 900);

  console.log("\n===== client auth surface (cookie only)");
  for (const p of [
    "/v1/account/telegram/start",
    "/v1/account/telegram/poll",
    "/v1/account/reauth/telegram/start",
    "/v1/web/auth/token",
    "/v1/web/session/token",
    "/v1/auth/token",
    "/v1/web/account/devices",
    "/v1/web/devices",
    "/v1/web/account/security",
    "/v1/web/account/mfa",
    "/v1/web/account/export",
    "/v1/web/account/sessions",
    "/v1/web/account/telegram",
    "/v1/web/account/link-telegram",
    "/v1/web/account/battle-pass",
    "/v1/web/account/battle-pass/progress",
    "/v1/web/community",
    "/v1/web/rooms",
    "/v1/web/chat",
    "/v1/web/profile",
    "/v1/web/media/streams",
    "/v1/web/status",
  ]) {
    await dump(p, G, p, {}, 200);
  }

  console.log("\n===== cdn with session, no sig");
  await dump("stream anon", CDN, "/v1/media/stream/x", {}, 200);
  await dump("stream with cookie", CDN, "/v1/media/stream/x?exp=9999999999&sig=0", {}, 200);

  console.log("\n===== battle pass detail");
  const bp = await call(G, "/v1/web/battle-pass");
  const s = JSON.stringify(bp.b);
  console.log("  bytes:", s.length);
})();
