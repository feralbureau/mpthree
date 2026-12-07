# verdict

## summary

No RCE, no admin access, no database access, no account takeover was obtained.

The backend is a rust/axum service on a single host. Query handling is
parameterized. Session cookies are host-only, secure, same-site. The updater uses
minisign and verifies. The APK is self-signed with no rotation path.

The failures are architectural, not code-level:

- the admin panel is reachable from the public internet behind a single
  Telegram-based auth check
- media stream URLs are signed with one HMAC over `id` and `exp`, bound to no
  session, account, device, or IP
- account IDs are sequential
- the app exposes a local HTTP bridge on `127.0.0.1:3000`
- the shipped client has telemetry and debug/devtools commands enabled

## issues

### 1. admin panel is public (high)

`admin.mpthree.fun` has no IP allowlist, no VPN, no client certificate, no
password. Authentication is a Telegram bot handshake. Behind that single check:
grant Plus, ban, mute, refund, issue CI tokens, publish/revoke releases, edit
site copy, and set the media server address and bearer key.

### 2. media stream signature is not session-bound (high)

```
GET /v1/media/stream/{id}?exp=<u64>&sig=<string>
```

Signature covers `id` and `exp` only. No account, device, or IP binding.
`exp` is a `u64` with no server-side upper bound. If the signed message is
`id || exp` without a separator, a valid URL validates for a different id/exp
pair by moving digits between the two fields. Confirmation requires one captured
signed URL. There is no id oracle below a 200 response.

### 3. sequential account IDs (medium)

`accountId` is an incrementing integer. `/v1/web/account/export` returns the
account object for any authenticated id. Account enumeration is arithmetic.

### 4. local HTTP bridge (medium)

`127.0.0.1:3000` accepts POST from any local process. The only guard is a method
check (`only POST and OPTIONS are allowed`), not an origin check.

### 5. telemetry on a no-tracker product (low)

Site copy: `No ads, no trackers`, `No analytics on the site.` Client sends
`record_play_event`, `appstart`, `client_log`, `mood_analysis` to
`POST /v1/stats/events`, plus Discord rich presence. The claim is scoped to the
website; the client is instrumented.

### 6. debug surface in release builds (low)

- `internal_toggle_devtools` with `allow-internal-toggle-devtools` in the shipped ACL
- `debug_dump_releases_from_playlist`, `debug_dump_release_grouping` in the release binary
- placeholder user agent `Mpthree/1.0 (contact@example.com)`

### 7. `:8443` open (low)

TLS listener on `82.148.239.186:8443` returns `405` with empty body for every
method, path, and Host header. Answering before authentication.

### 8. recent-users feed (low)

`GET /v1/status/recent-users` returns base64 JPEG avatars of recent
registrations with no auth, cached 300 s.

## not exploitable

```
SQL injection           parameterized
path traversal          normalized before MAC
JWT forgery             no JWTs in media URLs; cookies host-only
update poisoning        minisign verified; private key on CI only
APK replacement         self-signed keystore, no rotation path
source maps / .git      404, none published
```

These follow from rust, axum, and the updater crate defaults, not from vendor
hardening.

## priority

1. Admin panel: IP allowlist or Cloudflare Access. Removes the only
   high-value target.
2. Bind stream signature to session; cap `exp`.
3. Remove `recent-users`; close `:8443` externally.
4. Move media server key out of the admin form into an environment variable.
