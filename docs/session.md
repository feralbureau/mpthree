# session

the authenticated walk. one telegram login through `@mpthreeapp_bot`, a
throwaway account, `__Host-mp_session` in the jar, and the whole web account
surface answers. everything below was returned with a valid session cookie and
the `x-csrf-token` from the poll.

## how the handshake actually works

the client-side flow, corrected by testing:

```
POST /v1/web/auth/telegram/start    {}                     201
  -> { loginId, secret, code, deepLink, expiresAt, pollIntervalMs }
     requires  Origin: https://mpthree.fun   else 403 bad_origin
     link lives 300 s

user confirms in https://t.me/mpthreeapp_bot?start=login_<loginId>

POST /v1/web/auth/telegram/poll     { loginId, secret }    200
  -> { status:"approved", csrf, account:{ accountId, site, user:{...} } }
     Set-Cookie __Host-mp_session=<id>.<mac>; Path=/; Max-Age=604800;
                HttpOnly; Secure; SameSite=Strict
```

the poll is a **POST with a json body**, not a GET with query params. GET returns
`404 not_found`. the first poll consumes the login: a second POST returns
`{"status":"expired"}`. wrong field names (`id` instead of `loginId`) give
`400 invalid_request`.

the cookie looks like a good one — `__Host-` prefix, HttpOnly, Secure, Strict, 7
days. but look at what it authenticates: only `/v1/web/*`. the actual product
api is behind a different session that the browser never touches. so they
hardened the marketing-site cookie and left the app tree on a separate,
device-bound token — two auth systems, and the web one is the only one they got
around to. the mac is `id.mac`, session id server-side. no jwt, no bearer.

## the account object

`/v1/web/session` and `/v1/web/account/export` return the same account shape:

```json
{
  "account": { "id": 48436, "createdAt": 1794161688, "language": "en", "name": "..." },
  "identities": { "email": null, "telegram": { "id": "...", "username": "..." }, "twoFactor": false },
  "subscription": {
    "status": "expired", "plus": false, "paidUntil": 1794420888, "renews": false,
    "payments": [{ "at": 1794161688, "amount": 0, "currency": "XTR",
                   "refunded": false, "periodEndsAt": 1794420888, "source": "grant" }]
  },
  "sync": null, "profile": null,
  "listening": { "total": 0, "includedMostRecent": 0, "plays": [] },
  "security": [ { "at": 1796664638, "kind": "login", "ip": "31.183.128.0",
                  "detail": { "device": "Browser", "platform": "web" } } ],
  "devices": { "apps": [], "browsers": [ { "id": "...", "browser": "Browser",
                "createdAt": ..., "lastSeenAt": ..., "current": true } ] }
}
```

notes that matter:

- `account.id` is **sequential** — 48436. this is the total account count, a
  growth metric, and it means ids enumerate. no opaque uuid.
- every login records `ip` and `platform` in `security[]`, and the export hands
  the whole log back. fine for the user — but it also means a hijacked session
  reads the victim's entire login history and device list in one call, including
  the ip they log in from.
- `subscription.source` is `"grant"` here — the account was given plus by hand
  (admin `Выдать Plus на N мес.`), not paid. the grant is real and the account
  was `plus:false` only because the window expired.
- `currency: "XTR"` on a zero-amount grant payment — telegram stars are wired
  into the payment enum already.

## payments — the live price table

`/v1/web/account/payments` is unauthenticated-config + authenticated-history in
one. the public part leaks the whole commercial model:

```json
{
  "enabled": true, "crypto": null, "intl": null, "card": null,
  "rub":   [ {1 mo 149.00}, {3 mo 399.00 -11%}, {6 mo 749.00 -16%}, {12 mo 1299.00 -27%} ],
  "stars": [ {1 mo 150}, {3 mo 405 -10%}, {6 mo 765 -15%}, {12 mo 1350 -25%} ],
  "plans": [ ...same as rub... ]
}
```

so: two live rails (rub via sbp, telegram stars), card and crypto are declared
`null` — not live yet, matching the locale string. prices per month fall from
149 to ~108 at the annual tier. the stars rail rounds to 150 stars/mo.

`/v1/web/account/payments/history` returns the account's own rows only.

## battle pass — full season data, unauthenticated

`/v1/web/battle-pass` needs no session and hands back the entire reward table:

```json
{ "pass": { "season": { "id": "winter-2026", "startsAt": 1797292800,
            "endsAt": 1800057600, "levels": 30, "running": false },
            "rewards": [
              {"level":1,"free":{"kind":"badge","id":"winter26"},
                          "paid":{"kind":"badge","id":"winter26pass"}},
              {"level":3,"free":{"kind":"reactions","id":"snowballs"},
                          "paid":{"kind":"stickers","id":"meiMei"}},
              {"level":8,"paid":{"kind":"plusDays","days":3}},
              ... 30 levels ...
            ] } }
```

`startsAt` 1797292800 = **2026-12-16**, ends 1800057600. the season is fully
authored and shipped ahead of its start date. reward kinds seen: `badge`,
`reactions`, `stickers`, `style`, `title`, `bubble`, `plusDays`. the whole
monetisation of the pass is public before launch.

## security surface — all 409/400, no take

```
POST /v1/web/account/mfa/start       409 {"error":"no_password"}
      ...because the account is telegram-only, mfa runs off a password
POST /v1/web/account/mfa/confirm     400 invalid_request
POST /v1/web/account/mfa/disable     409 {"error":"mfa_not_enabled"}
POST /v1/web/account/mfa/recovery    409 {"error":"mfa_not_enabled"}
POST /v1/web/account/telegram/start  409 {"error":"telegram_linked"}
POST /v1/web/account/telegram/unlink 409 {"error":"email_required"}
POST /v1/web/account/email/start     400 invalid_request
POST /v1/web/account/email/confirm   400 invalid_request
POST /v1/web/account/password        400 invalid_request
POST /v1/web/account/delete          400 {"error":"confirmation_required"}
POST /v1/web/account/payments/start  400 invalid_request
POST /v1/web/account/battle-pass/buy 400 invalid_request
```

read out of that: mfa only exists once an email+password identity is added —
a telegram-only account has **no second factor at all**, and the endpoint says
so plainly (`no_password`). telegram cannot be unlinked while it is the only
identity. account deletion needs a confirmation token.

the important line is the first one: the account you can create by just tapping a
bot link has zero mfa. the only thing between an attacker and a telegram-only
account is the telegram account itself — no totp, no recovery, no password.

## profile is read-only from the web client

`GET /v1/web/account/profile` -> `{"profile":null}`. `PUT/POST/PATCH` all return
`404 not_found`. the web bundle ships a full profile editor — `displayName`,
`bio`, `banner`, links, `nameStyle`, `frame` — but the write route is not at that
path. so the web client has an editor wired to nothing, or the desktop client
owns the write. either way it is dead surface shipped to users: a form that
cannot save. half-finished feature, left in production.

## auth endpoint shape

`/v1/auth/login`, `/logins`, `/register` all take the same closed body schema —
every permutation of `{email, password, login, username}` returns
`400 invalid_request`, i.e. the extractor rejects before any credential check.
these are the **desktop/mobile** auth routes and they want a different body than
the web panel (device attestation, most likely — the client ships
`account_email_login`, `account_bot_step_cancel`).

## what the desktop session needs

the web cookie does **not** authenticate the `/v1/*` (non-web) surface:

```
GET /v1/account   cookie __Host-mp_session   401 unauthorized
GET /v1/account   Authorization: Bearer <id> 401 unauthorized
GET /v1/sync      cookie                      401 unauthorized
```

the cookie is scoped to the `/v1/web/*` tree. the app tree (`/v1/sync`,
`/v1/account`, `/v1/media/*`, `/v1/rooms/*`) wants a **device-bound** session
that only the desktop/mobile handshake issues. that is why the admin panel and
the app keep separate auth even though both land on the same gateway.

## summary of the authed surface

```
open without auth      /v1/web/battle-pass, /v1/web/account/payments (config),
                       /v1/status*, /v1/releases, /v1/download, /v1/updates
needs web session      /v1/web/session, /v1/web/account/{profile,security,
                       export,devices,payments/history}, battle-pass buy, mfa,
                       email, password, telegram link/unlink, delete
needs device session   /v1/account*, /v1/sync, /v1/media/*, /v1/rooms*, /v1/chat*
```

the web session works. it just does not reach the app backend — two auth systems
for one product, and the one the browser uses is the weaker of the two.
