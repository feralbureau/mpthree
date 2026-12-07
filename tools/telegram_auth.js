#!/usr/bin/env node
// drives the telegram login handshake on the public product and on the admin
// panel, then polls. prints the deep link so a human can confirm it in the bot.
// usage:
//   node telegram_auth.js start [web|admin]
//   node telegram_auth.js poll  <loginId> <secret> [web|admin]
//   node telegram_auth.js loop  <loginId> <secret> [web|admin]
//
// the response contains loginId + secret + a short code. the client never needs
// the code because the bot confirms it, which is why the pair (loginId, secret)
// is the thing to keep out of logs and screenshots.

const BASE = {
  web: "https://gateway.mpthree.fun/v1/web/auth/telegram/start",
  admin: "https://admin.mpthree.fun/v1/admin/auth/logins",
};

const which = (process.argv[4] || process.argv[3] || "web").replace(/[^a-z]/g, "");

async function j(url, opts) {
  const r = await fetch(url, {
    ...opts,
    headers: {
      "content-type": "application/json",
      "user-agent": "Mozilla/5.0",
      origin: "https://mpthree.fun",
      referer: "https://mpthree.fun/login",
      ...(opts?.headers || {}),
    },
  });
  const t = await r.text();
  let body;
  try { body = JSON.parse(t); } catch { body = t; }
  return { s: r.status, body, headers: r.headers };
}

(async () => {
  const mode = process.argv[2] || "start";

  if (mode === "start") {
    const target = BASE[which] || BASE.web;
    const r = await j(target, { method: "POST", body: "{}" });
    console.log(`${r.s}  POST ${target}\n`);
    const b = r.body;
    console.log(JSON.stringify(b, null, 1));
    if (b && b.deepLink) {
      const left = Math.max(0, (b.expiresAt || 0) - Math.floor(Date.now() / 1000));
      console.log(`\nopen ${b.deepLink}`);
      console.log(`link invalidates in ${left}s, poll every ${b.pollIntervalMs} ms`);
      console.log(`\nnode telegram_auth.js loop ${b.loginId} ${b.secret} ${which}`);
    }
    return;
  }

  if (mode === "poll" || mode === "loop") {
    const [, , , loginId, secret] = process.argv;
    const w = process.argv[5] || "web";
    if (!loginId || !secret) {
      console.error("usage: node telegram_auth.js poll <loginId> <secret> [web|admin]");
      process.exit(1);
    }
    const url = w === "admin"
      ? `https://admin.mpthree.fun/v1/admin/auth/logins/${loginId}/poll?secret=${encodeURIComponent(secret)}`
      : `https://gateway.mpthree.fun/v1/web/auth/telegram/poll?loginId=${encodeURIComponent(loginId)}&secret=${encodeURIComponent(secret)}`;

    const once = async () => {
      const r = await j(url);
      console.log(`${r.s} ${JSON.stringify(r.body).slice(0, 200)}`);
      const set = r.headers.get("set-cookie");
      if (set) console.log("set-cookie: " + set.split(";")[0]);
      return r;
    };

    if (mode === "poll") { await once(); return; }

    for (;;) {
      const r = await once();
      if (r.s === 200 && !(r.body && (r.body.pending || r.body.status === "pending"))) {
        console.log("\n[+] session issued");
        return;
      }
      await new Promise((res) => setTimeout(res, 2000));
    }
  }

  console.error("modes: start | poll | loop");
})();
