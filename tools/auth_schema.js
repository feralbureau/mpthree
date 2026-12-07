const G = "https://gateway.mpthree.fun";
const A = "https://admin.mpthree.fun";

async function post(base, p, body, headers = {}) {
  const r = await fetch(base + p, {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0", ...headers },
    body: JSON.stringify(body),
  });
  const t = await r.text();
  let b; try { b = JSON.parse(t); } catch { b = t.slice(0, 200); }
  return { s: r.status, b };
}

(async () => {
  console.log("== /v1/auth/login schema");
  for (const body of [
    {},
    { email: "a@b.c" },
    { email: "a@b.c", password: "x" },
    { login: "a@b.c", password: "x" },
    { email: "a@b.c", password: "x".repeat(10) },
    { username: "herequilibrium", password: "x" },
  ]) {
    const r = await post(G, "/v1/auth/login", body);
    console.log(`${String(r.s).padEnd(4)} ${JSON.stringify(body).slice(0, 60).padEnd(62)} ${JSON.stringify(r.b).slice(0, 110)}`);
  }

  console.log("\n== /v1/auth/logins (plural)");
  for (const body of [{}, { email: "a@b.c" }, { email: "a@b.c", password: "x" }]) {
    const r = await post(G, "/v1/auth/logins", body);
    console.log(`${String(r.s).padEnd(4)} ${JSON.stringify(body).padEnd(44)} ${JSON.stringify(r.b).slice(0, 110)}`);
  }

  console.log("\n== admin handshake, is this telegram id whitelisted?");
  const start = await post(A, "/v1/admin/auth/logins", {}, { origin: "https://admin.mpthree.fun", referer: "https://admin.mpthree.fun/" });
  console.log("start", start.s, JSON.stringify(start.b).slice(0, 300));
  if (start.s === 201) {
    for (let i = 0; i < 3; i++) {
      const poll = await post(A, "/v1/admin/auth/logins/" + start.b.loginId + "/poll", { secret: start.b.secret }, { origin: "https://admin.mpthree.fun" });
      console.log("poll", poll.s, JSON.stringify(poll.b).slice(0, 200));
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
})();
