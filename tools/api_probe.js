#!/usr/bin/env node
// maps the mpthree surface by status code. 401 means the route exists, 404 means
// it does not. prints one line per path.
// usage: node api_probe.js [gateway|admin|all] [token]
//   token: a session cookie value for the authenticated pass (optional)

const GATEWAY = "https://gateway.mpthree.fun";
const ADMIN = "https://admin.mpthree.fun";
const HOST = (process.argv[2] || "all").toLowerCase();
const COOKIE = process.argv[3] || "";

const PUBLIC = [
  "/v1/status",
  "/v1/status/site",
  "/v1/status/recent-users",
  "/v1/app-config",
  "/v1/download/latest",
  "/v1/releases",
  "/v1/web/battle-pass",
  "/v1/updates/windows-x86_64/1.4.0",
];

const SESSION = [
  "/v1/web/session",
  "/v1/web/account/profile",
  "/v1/web/account/payments",
  "/v1/web/account/payments/history",
  "/v1/web/account/battle-pass/buy",
  "/v1/web/logout",
  "/v1/account",
  "/v1/account/security",
  "/v1/account/export",
  "/v1/account/mfa",
  "/v1/account/password",
  "/v1/auth/login",
  "/v1/auth/logins",
  "/v1/auth/logout",
  "/v1/auth/mfa",
  "/v1/auth/verify",
  "/v1/profile",
  "/v1/profile/listening",
  "/v1/profile/username",
  "/v1/profiles/1",
  "/v1/devices",
  "/v1/sync",
  "/v1/search?q=test",
  "/v1/browse",
  "/v1/player",
  "/v1/next",
  "/v1/community",
  "/v1/chat",
  "/v1/chat/rooms",
  "/v1/chat/reactions",
  "/v1/chat/read",
  "/v1/rooms",
  "/v1/rooms/join",
  "/v1/rooms/leave",
  "/v1/rooms/messages",
  "/v1/rooms/reactions",
  "/v1/rooms/state",
  "/v1/rooms/control",
  "/v1/rooms/lead",
  "/v1/artists/listeners?id=1",
  "/v1/stats/events",
  "/v1/media/cover",
  "/v1/media/tags",
  "/v1/media/taste",
  "/v1/media/wave",
  "/v1/media/streams",
  "/v1/media/upstream",
  "/v1/media/evidence",
  "/v1/media/neighbours",
  "/v1/media/crowd",
  "/v1/media/feedback",
  "/v1/media/sessions",
  "/v1/media/fresh",
];

const ADMINP = [
  "/v1/admin/overview",
  "/v1/admin/stats?days=30",
  "/v1/admin/traffic",
  "/v1/admin/users?page=1&perPage=1",
  "/v1/admin/accounts/x",
  "/v1/admin/orders",
  "/v1/admin/orders/1",
  "/v1/admin/servers",
  "/v1/admin/servers/1",
  "/v1/admin/tokens",
  "/v1/admin/tokens/1",
  "/v1/admin/settings",
  "/v1/admin/app-config",
  "/v1/admin/releases",
  "/v1/admin/logs?level=error",
  "/v1/admin/auth/me",
  "/v1/admin/auth/logout",
];

async function probe(base, path, opts = {}) {
  const headers = { "user-agent": "Mozilla/5.0", accept: "application/json" };
  if (COOKIE) headers.cookie = COOKIE;
  if (opts.body) headers["content-type"] = "application/json";
  try {
    const r = await fetch(base + path, {
      method: opts.method || "GET",
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      redirect: "manual",
    });
    const t = await r.text();
    const tag = r.status === 404 ? "  " : r.status === 401 ? "!!" : "++";
    return `${tag} ${String(r.status).padEnd(3)} ${(opts.method || "GET").padEnd(5)} ${path.padEnd(45)} ${t.slice(0, 70)}`;
  } catch (e) {
    return `!! ERR       ${path.padEnd(45)} ${e.message}`;
  }
}

(async () => {
  if (HOST === "all" || HOST === "gateway") {
    console.log("== public");
    for (const p of PUBLIC) console.log(await probe(GATEWAY, p));
    console.log("\n== session (401 = exists, 404 = does not)");
    for (const p of SESSION) console.log(await probe(GATEWAY, p));
  }
  if (HOST === "all" || HOST === "admin") {
    console.log("\n== admin");
    for (const p of ADMINP) console.log(await probe(ADMIN, p));
    console.log("\n== admin handshake");
    console.log(await probe(ADMIN, "/v1/admin/auth/logins", { method: "POST", body: {} }));
  }
})();
