# api

one gateway, `https://gateway.mpthree.fun`, and the same paths are also mirrored
on `https://mpthree.fun/v1/*`. json, `application/json; charset=utf-8`. errors
are `{"error":"..."}` with `401 unauthorized`, `404 not_found`,
`400 invalid_request`.

three surfaces: public, session, admin. admin lives on its own vhost.

## public, no auth

```
GET  /v1/status
GET  /v1/status/site
GET  /v1/status/recent-users
GET  /v1/app-config
GET  /v1/download/latest
GET  /v1/releases
GET  /v1/web/battle-pass
GET  /v1/updates/{target}-{arch}/{current_version}       tauri updater json
POST /v1/web/auth/telegram/start
POST /v1/web/auth/login
POST /v1/web/auth/register
POST /v1/web/auth/reset/request
POST /v1/web/auth/reset/confirm
```

### /v1/status

```json
{"users":{"total":42846,"online":529},
 "latest":{"version":"1.4.1","publishedAt":1794795362},
 "services":["api","bot","database","updates","admin"],
 "links":{"site":"https://mpthree.fun","support":"@whenyouaddicted",
          "bot":"mpthreeapp_bot"},
 "uptime":{"d30":{"api":0.99981,"bot":0.99833}}}
```

### /v1/status/recent-users

anonymous, returns the last registered users with their avatars inline as
base64 jpeg. caches for 300 s. no ids, no names, but it is a live feed of new
accounts and their faces.

### /v1/app-config

```json
{"announcement":null,"messages":[],"maintenance":null,
 "minVersion":"1.4.1","outdated":false,
 "plusFeatures":[{"id":"speed", ...}, ...]}
```

`announcement`, `messages` and `maintenance` are the remote-control channel into
every client. `messages` is pushed to the client and shown as a banner.

### /v1/download/latest and /v1/releases

```json
{"releases":[{"version":"1.4.1","channel":"stable","publishedAt":1794795362,
 "notes":"Android: sound no longer crackles ..."}]}
```

`/v1/download/latest` carries the concrete files with urls and hashes.

### /v1/updates/{target}-{arch}/{version}

`target` is `windows`, `linux`, `darwin`, `android` style, `arch` `x86_64`.
any older version in returns the newest, which is how the tauri updater works:

```json
{"version":"1.4.1","notes":"...","pub_date":"2026-11-16T02:16:02.000Z",
 "url":"https://gateway.mpthree.fun/dl/1.4.1/f93e5e488ca4/mpthree-desktop_1.4.1_x64-setup.exe",
 "signature":"<base64 minisign>",
 "sha256":"6847ff2042bc244da8492ff0379100796d46215b9a9d7ed1ac17fad1b9dc1f8f",
 "mandatory":true,"size":12971189}
```

`/v1/updates/windows-x86_64/1.4.1` is 404 — only older versions are accepted,
exactly as the plugin calls it.

### telegram login

```http
POST /v1/web/auth/telegram/start
{}  ->  201
```

```json
{"loginId":"4xzvqK_tgHYzcx5mxOGKWw",
 "secret":"LCVMIvwnjxM49-6TSZ85JnxWIKeo5qIALw_SHmU0M7Y",
 "code":"GJU4-PA27",
 "deepLink":"https://t.me/mpthreeapp_bot?start=login_4xzvqK_tgHYzcx5mxOGKWw",
 "botUsername":"mpthreeapp_bot",
 "expiresAt":1796662862,
 "pollIntervalMs":2000}
```

no auth, no body needed, no rate limit observed. `code` is `xxxx-xxxx` over a
32 char alphabet, `loginId` 22 base64url chars, `secret` 43 base64url chars.

```
POST /v1/web/auth/telegram/poll     {loginId, secret}  pending -> session
```

the same handshake is used on the admin panel (`/v1/admin/auth/logins`) with the
same bot, so one bot does both product and staff sign-in.

### battle pass

```json
{"season":"winter-2026","running":false,
 "startsAt":1797292800,"endsAt":1800057600,
 "levels":[...30...]}
```

rewards are `badge`, `stickers`, `style`, `bubble`, `plusDays`, `roomDecor`,
`reaction`, `title`. prices: `pass 99`, `passFull 149`, `passPlus 66`,
`passPlusFull 99` rub, first 100 buyers at -33 %.

## session

cookie session, csrf for mutations on the site. all of these are `401` without
it.

```
GET  /v1/web/session
GET  /v1/web/account/profile
GET  /v1/web/account/payments
GET  /v1/web/account/payments/history
POST /v1/web/account/payments/start
POST /v1/web/account/battle-pass/buy
POST /v1/web/logout
POST /v1/web/auth/mfa
POST /v1/web/auth/verify

GET  /v1/account                  profile
POST /v1/account/password
POST /v1/account/email/start      /confirm /forget
POST /v1/account/mfa              /start
GET  /v1/account/export
POST /v1/account/delete
POST /v1/account/reauth/telegram/start
GET  /v1/account/security

GET  /v1/auth/logins              POST /v1/auth/logout
POST /v1/auth/login  /register  /verify  /mfa  /reset/request  /reset/confirm

GET  /v1/profile  /v1/profiles/{id}  /v1/profile/listening  /v1/profile/username
GET  /v1/devices  /v1/devices/{id}
GET  /v1/sync
GET  /v1/search     ?q=&type=
GET  /v1/browse
GET  /v1/player     /v1/next
GET  /v1/releases
POST /v1/stats/events

GET  /v1/chat  /v1/chat/rooms  /v1/chat/reactions  /v1/chat/read
GET  /v1/community
GET  /v1/rooms   /join /leave /messages /reactions /state /control /lead
GET  /v1/artists/listeners?id=

GET  /v1/media/streams  /cover  /tags  /taste  /wave  /upstream  /crowd
     /feedback  /sessions  /evidence  /neighbours  /fresh
```

`/v1/artists/listeners` takes a query and 401s, `/v1/artists` plural is 404.

names worth reading twice because they say what the backend does:

```
/v1/media/upstream      server-side fetch of an external media url
/v1/media/evidence      playback proof for rights or payout
/v1/media/neighbours    similar-track graph
/v1/media/taste         listening profile
/v1/media/wave          waveform
/v1/media/crowd         aggregate listening
/v1/media/outcomes      what the recommendation did
```

## cdn

```
GET https://cdn-1.mpthree.fun/v1/media/stream/{id}?exp=<u64>&sig=<hex>
```

strict deserialization. the full error ladder:

| query | response |
|---|---|
| none | `400 missing field \`exp\`` |
| `?exp=1` | `400 missing field \`sig\`` |
| `?exp=abc&sig=y` | `400 exp: invalid digit found in string` |
| `?exp=-1&sig=1` | `400 exp: invalid digit found in string` |
| `?exp=99999999999999999999&sig=1` | `400 exp: number too large to fit in target type` |
| `?exp=1&sig=1` | `403 {"error":"bad_signature"}` |
| valid | `200` audio |

so the extractor is `{ exp: u64, sig: String }` and the mac is checked against
something built from `id` and `exp`. `sig` is not length-validated before the
comparison, so it is a string compare or a hex decode, and the response does not
distinguish a bad id from a bad mac.

`:8443` on the same box answers 405 to everything with a `cdn-1` certificate.
that is the media server the admin panel configures per-server (see
`docs/findings.md`, "media server config").

## admin

`https://admin.mpthree.fun/v1/admin/*`, cookie session, `x-csrf-token` on
mutations. csrf token is delivered with the overview payload.

> every path below returns `401 {"error":"unauthorized"}` anonymous, which is how
> the map was built — `404` vs `401` separates existing from nonexistent.

```
POST /v1/admin/auth/logins        telegram handshake, no password
GET  /v1/admin/auth/logins/{id}/poll
POST /v1/admin/auth/verify
POST /v1/admin/auth/logout

GET  /v1/admin/overview           csrf token, counters
GET  /v1/admin/stats?days=        7 30 90
GET  /v1/admin/traffic            requests/sec, 30 day graph
GET  /v1/admin/users?page=&perPage=&q=
GET  /v1/admin/accounts/{id}
PATCH /v1/admin/accounts/{id}
POST /v1/admin/accounts/{id}/grant        plus months
POST /v1/admin/accounts/{id}/badges
POST /v1/admin/accounts/{id}/signout
POST /v1/admin/accounts/{id}/moderation   ban / mute
POST /v1/admin/accounts/{id}/{action}
GET  /v1/admin/orders  /v1/admin/orders/{id}
GET  /v1/admin/servers  /v1/admin/servers/{id}
GET  /v1/admin/tokens   /v1/admin/tokens/{id}
GET  /v1/admin/settings
GET  /v1/admin/app-config
GET  /v1/admin/releases
GET  /v1/admin/logs?level=
```

fields the admin ui exposes, from the russian string table:

```
Сервер API            api base, "82.148.239.186 или example.com:8080"
Медиасервер           media base, ip or domain:port
Протокол              http / https per server
Ключ доступа          "К запросу добавляется ключ", "уходит как Bearer-токен"
Раскатка, %           release rollout percentage
Минимальная версия    "Формат: 1.4.0", "Версии старее потребуют обновиться"
Режим техработ        maintenance switch
Публикация релизов    auto-publish stable / beta, "Бета выходит без ручного подтверждения"
Токены CI             "Название, например GitHub Actions", revoke
Тексты                site copy editor, ru and en
```

## site api

`https://mpthree.fun/api/*` is a *different* backend from the gateway.

```
GET /api/health   open, leaks the whole shape
```

any other path `401 {"code":"UNAUTHORIZED"}`, any POST `403 {"code":"FORBIDDEN"}`
from any origin. cookies are `__Host-ka_at`, `__Host-ka_rt`, `__Host-ka_rm`,
`__Host-ka_dev`, all host-only, secure, same-site.

it is the account backend behind the marketing site and it is not documented by
the product anywhere.
