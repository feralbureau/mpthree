# recon

## assets

| asset | type | notes |
|---|---|---|
| mpthree.fun | react spa, rsbuild | marketing + account + battle pass |
| gateway.mpthree.fun | rust / axum | api, updater, status |
| admin.mpthree.fun | react spa | admin panel, ru, `noindex,nofollow` |
| cdn-1.mpthree.fun | rust / axum | signed media proxy |
| api.mpthree.fun | — | appears in ct, nxdomain today |
| t.me/mpthree_app | telegram channel | 15 516 subs |
| t.me/mpthreeapp_bot | telegram bot | login + delivery |
| t.me/mpthree_chat | telegram chat | 1 643 members |
| t.me/mpthreedev | telegram dev channel | 1 039 subs |

## registrar

```
domain      mpthree.fun
registrar   REG.RU LLC  iana 1606  72 leningradsky pr-t, moscow 125315
created     2026-09-28T13:01:48Z     changed 2026-10-05
expires     2027-09-28
status      clientTransferProhibited
registrant  redacted (icann temp spec)
dnssec      unsigned
abuse       abuse@reg.ru  tld-adm@reg.ru  +7.9295340334
```

first tls cert was issued 2026-09-28 12:26, 35 minutes *before* the domain was
registered. they staged the infra first.

## dns

```
ns        josh.ns.cloudflare.com, sima.ns.cloudflare.com
a         mpthree.fun       82.148.239.186
a         gateway.          82.148.239.186
a         admin.            82.148.239.186
a         cdn-1.            82.148.239.186
txt       v=spf1 ip4:31.77.14.138 include:_spf.mx.cloudflare.net ~all
mx        none
```

`31.77.14.138` is in spf and nowhere else. not cloudflare, not in dns. either a
mail sender or their own outbound box. worth a look on its own.

## hosting

```
82.148.239.186      as203273 NetCrafters OU, moscow, ru
reverse-ip          0 domains
22   open           OpenSSH 10.2p1 Ubuntu-2ubuntu3.8   (ubuntu 25.10)
80   open           nginx, redirect
443  open           nginx + LE
8443 open           405 on everything, content-length 0
21 25 53 110 143 3306 5432 6379 8080 9000 10000   closed
```

`8443` is a separate tls vhost. cert `CN=cdn-1.mpthree.fun` (LE YE1,
2026-11-02 .. 2027-01-31). no alpn. no route answers. every method 405,
including `OPTIONS`, `HEAD`, gRPC content types, and every host header. it is
either a tcp tls front for something else or a media server that only speaks a
custom protocol after the handshake.

## tls on ct

```
mpthree.fun, www.mpthree.fun           LE YE1   2026-09-28 12:26
admin.mpthree.fun, api.mpthree.fun     LE       2026-10-04 00:38
*.mpthree.fun + mpthree.fun            LE       2026-10-04
cdn-1.mpthree.fun                      LE YE1   2026-11-02
```

`api.mpthree.fun` existed in ct and is gone from dns. it was either renamed to
`gateway` or retired.

## headers

site and admin ship a strict csp:

```
default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self';
img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none';
frame-ancestors 'none'
```

plus `x-frame-options: DENY`, `referrer-policy: no-referrer`,
`cross-origin-opener-policy: same-origin`, `permissions-policy` with camera,
mic, geo, payment, usb all disabled, hsts 1 year.

gateway and cdn do not send csp. cdn errors are rust axum verbatim:

```
Failed to deserialize query string: missing field `sig`
```

## source maps

404 on every host and every bundle. `.git`, `.env`, `swagger.json`,
`openapi.json`, `/backup.zip`, `/db.sql`, `/.DS_Store`, `/.well-known/*` all 404.
nothing leaked that way.

## stack

**site:** react 19, base-ui, own css (tailwind v4 token shape, `--color-*`,
`--ease-*`, `@theme`), rsbuild (`self.rspackChunkmpthree_site`), sf pro +
roboto flex self-hosted, 1 186 i18n keys, ru + en.

**gateway:** rust + axum. json errors are `{"error":"unauthorized"}`,
`{"error":"not_found"}`, `{"error":"invalid_request"}`.

**desktop:** tauri 2.12.1, rust, webview2, nsis, updater via minisign.

**android:** kotlin + compose + androidx, rust core in `libapp_lib.so` over jni.

**admin:** react spa, russian, session cookie + `x-csrf-token`.

## scale

```
users total   42 846
online          529
version       1.4.1  (published 2026-11-16 02:16:02 gmt)
uptime d30     api 0.99981  bot 0.99833
```
