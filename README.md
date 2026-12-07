# mpthree.fun

russian music player, web + tauri desktop + android. this is the full recon:
infra, api map, client teardown, key inventory, and the complete frontend
extracted so the ui can be lifted as-is.

## target

```
mpthree.fun                 site, react spa, ru/en
gateway.mpthree.fun         api + updater, rust/axum
admin.mpthree.fun           admin panel, ru, noindex
cdn-1.mpthree.fun           signed media proxy
api.mpthree.fun             in ct logs only, nxdomain now

82.148.239.186              single backend, nginx, as203273 netcrafters ou, moscow
31.77.14.138                spf only, not in dns, not cloudflare
```

cloudflare is dns only. every vhost terminates on one box in moscow.

## clients

```
mpthree-desktop_1.4.1_x64-setup.exe   12 971 189 B   tauri v2 / rust
  sha256 6847FF2042BC244DA8492FF0379100796D46215B9A9D7ED1AC17FAD1B9DC1F8F
  app.exe inside                      34 308 096 B   rust, webview2

mpthree 1.4.1 apk                     34 034 006 B   kotlin/compose + rust jni
  sha256 31DB071A46D202B03FFCF96E85FC64E8BECAF4324287C65C0EA88831C62E551D
  lib/arm64-v8a/libapp_lib.so         31 952 184 B
  sha256 5B71E2B6DDF3E703FF814FAF98D9867731E594A771D9756186AB2188F8535F8C
```

both pull from the same gateway. the desktop updater is a tauri minisign chain,
the android apk is self-signed `CN=MPThree`.

## gate

```
client starts
  -> GET /v1/updates/{target}-{arch}/{version}   tauri updater, minisign
  -> POST /v1/web/auth/telegram/start            login id + secret + code
  -> telegram bot approves, poll picks up session
  -> session cookie, all /v1/account/* and /v1/media/* open
cdn-1 stream
  -> GET /v1/media/stream/{id}?exp=&sig=         hmac, never issued to anon
```

## key inventory

| key | value | where |
|---|---|---|
| updater minisign pub | `83083D08ADA51CA9` / `RWSpHKWtCD0Ig9Cywc6ZlNlmsaJ1RuOoSe88YdhZ7Oft8xo/DqmeNR/4` | baked into `app.exe` |
| updater signature | real blob for 1.4.1, see `docs/crypto.md` | `/v1/updates/windows-x86_64/1.4.0` |
| android signer | `CN=MPThree, O=MPThree`, self-signed, 2026-11-08 .. 2054-03-26 | `META-INF/MPTHREE.RSA` |
| stream signing | `exp` u64 + `sig`, hmac, server-side only | `cdn-1.mpthree.fun` |
| admin login | telegram whitelist, no password at all | `admin.mpthree.fun` |
| media server key | configured per-server in admin, sent as bearer | `/v1/admin/servers` |
| ci tokens | issued in admin, publish releases | `/v1/admin/tokens` |

no shared secret was found in any client. the only private material that would
actually break them is the minisign private key and the android keystore, both
of which live only in their ci.

## findings

| what | severity |
|---|---|
| admin panel publicly reachable, whole api surface exposed unauthenticated | high |
| stream signature scheme is the only paywall on media, single `exp` int | high |
| `/v1/status/recent-users` leaks user avatars to anonymous | medium |
| `/v1/web/auth/telegram/start` unauthenticated, returns `secret` + `code` | medium |
| `:8443` open to the world, tls vhost `cdn-1`, no routes | medium |
| `api.mpthree.fun` in ct, removed from dns | note |
| client telemetry (`record_play_event`, `mood_analysis`, `client_log`) on a site that advertises no analytics | note |
| `yt-dlp` bundled and auto-run in the client | note |
| hidden devtools command in the release acl | note |
| local http bridge `127.0.0.1:3000` in the desktop app | note |

## repo

```
README.md            this
docs/recon.md        assets, dns, tls, ports, hosting
docs/api.md          full endpoint map, public vs session vs admin
docs/frontend.md     the extracted ui, design tokens, how to reuse it
docs/client.md       desktop + android teardown, upstream services
docs/crypto.md       minisign chain, apk signer, stream signing
docs/findings.md     findings with proof
docs/verdict.md      bottom line
tools/               scripts that reproduce all of it
frontend/site/       complete mpthree.fun build, byte for byte
frontend/admin/      complete admin build, byte for byte
```
