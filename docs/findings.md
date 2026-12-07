# findings

every row below was reproduced with a request or read out of a shipped binary.
nothing here is inferred from a banner or a version number.

## high

### 1. the entire admin api is exposed to the internet

`admin.mpthree.fun` is a full staff console, russian, `noindex,nofollow`, and it
answers from moscow with no ip allowlist, no vpn, no basic auth in front.

```
GET https://admin.mpthree.fun/v1/admin/overview   401 {"error":"unauthorized"}
```

`404` vs `401` maps the whole surface without a credential — 30+ paths, listed in
`docs/api.md`. the handshake is telegram-only and the console can grant plus, ban,
mute, refund, issue ci tokens and edit published releases.

the only thing standing there is one auth check. there is no second lock.

### 2. stream signing is the whole paywall

`cdn-1.mpthree.fun/v1/media/stream/{id}?exp&sig` is the only thing between an
anonymous request and the audio. one `u64` expiry, one string mac, no session, no
binding to account, no binding to ip, no binding to device. the key is server-side
only, so the attack is not key recovery, it is the message construction — see
`docs/crypto.md` §3 and `tools/stream_sig.js`.

### 3. telegram login start is unauthenticated and hands out a secret

```
POST /v1/web/auth/telegram/start   {}   ->   201 {loginId, secret, code, deepLink}
```

no rate limit observed, new pair every call, `code` is 8 chars over 32 symbols.
it is the same flow the admin panel uses. whoever can read a pending
`loginId`+`secret` (referer, log, screenshot, shared link) owns whatever account
the bot then confirms.

## medium

### 4. `/v1/status/recent-users` leaks avatars to anonymous

no auth, base64 jpeg of the most recent registrations, cached 300 s. with
`/v1/status` reporting `total` and `online` live, the endpoint is a rolling feed
of new users and their faces.

### 5. `:8443` is open and speaks nothing

```
GET/POST/PUT/DELETE/PATCH/OPTIONS/HEAD https://82.148.239.186:8443/
-> 405, content-length: 0, connection: close
cert CN=cdn-1.mpthree.fun, LE, no ALPN
```

host header does not change it, gRPC content type does not change it, path does
not change it. a tls listener in front of something that is not http. the admin
panel configures servers by `IP или домен` + `Протокол` + `Ключ доступа`, and the
media server is a per-server record, so this is almost certainly the audio
backend rather than a mistake — but it is reachable from the open internet and it
answers before any auth.

### 6. media proxy endpoints exist by name

`/v1/media/upstream`, `/v1/media/evidence`, `/v1/media/neighbours` — a server-side
fetch of an external url, a playback-proof collector and a similarity graph. all
401 anonymous. with any session, `upstream` is the one to look at: a url that the
server fetches is the shape of every ssrf that ever mattered.

### 7. telemetry on a site that advertises none

```
fact4.t  "No ads, no trackers"
fact4.d  "No analytics on the site."
```

the client ships `record_play_event`, `appstart`, `client_log`, `mood_analysis`,
`stats_enabled`, `online_hydrate`, and posts to `/v1/stats/events`. plus a discord
rich presence that publishes what you listen to.

the claim is scoped to the website and technically survives on that reading. the
product does not.

## low

### 8. `api.mpthree.fun` in ct logs, gone from dns

issued 2026-10-04, nxdomain now. either renamed to `gateway` or pulled back
behind something. either way the certificate history is the only trace of an
endpoint they no longer advertise.

### 9. hidden devtools command in the release acl

```
allow-internal-toggle-devtools
internal_toggle_devtools
```

a shipped tauri command that opens the webview inspector. on a user's machine it
is their own session, so it is not an escalation — but it is a live hook into
every request the client makes, cookie included, and it means a compromised
client can be instrumented without a rebuild.

### 10. local http bridge `127.0.0.1:3000`

```
only POST and OPTIONS are allowed
http://127.0.0.1:3000/apps
```

any local process, and any web page in the same browser if cors is loose, can
drive the player. the guard is a method check, not an origin check.

### 11. `debug_dump_*` commands in the release binary

```
debug_dump_releases_from_playlist
debug_dump_release_grouping
```

Two debug commands are present in the release binary and reachable from the
shipped app. They should not be in a release build.

### 12. placeholder user agent in release

```
Mpthree/1.0 (contact@example.com)     matching/sources/http.rs
```

The outbound user agent contains the placeholder `contact@example.com`.

### 13. `31.77.14.138` in SPF only

not cloudflare, not in dns, no reverse. likely their mail sender. a second box to
look at that has no business being boring.

## the attack surface they left open

it is easy to list what "held" and pretend that is a score. it is not. the things
that held are the things a framework gave them for free, and every one of them
sits next to a design hole they actually chose:

```
protected                          what it hides
sql injection            param'd    a schema that answers to sequential ids
path traversal           normalized  a stream path that still trusts exp blindly
jwt forgery              no jwts    a session cookie, but no session on the media
mass assignment          ignored    a profile editor wired to a dead route
prototype pollution      ignored    a client that trusts its own webview
x-forwarded-for          ignored    an admin gate with no ip allowlist at all
host header spoof        fixed      :8443 left open to the whole internet
csp                      strict     internal_toggle_devtools shipped to every user
source maps / .git       404        no obfuscation, the whole build in the open
admin cookie flags       strict     one telegram account is the entire console
```

These protections come from rust, axum, and a cookie library. The components the
vendor wrote — the auth model, the stream signing, the admin exposure, the local
bridge — are the ones with issues.

## highest-impact issue

The media stream is protected by one HMAC over `exp` and `sig`, with no binding
to account, device, or IP. `exp` has no server-side cap. If the signed message is
`id || exp` without a separator, one valid URL validates for a different
`id`/`exp` pair by moving digits between the fields; the fix requires reissuing
every URL. The admin panel is also reachable from the public internet behind a
single auth check with grant, ban, and CI-token powers.
