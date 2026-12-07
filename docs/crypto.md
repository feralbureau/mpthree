# crypto

Four trust chains: updater (minisign), Android APK signing, media stream URLs,
admin auth.

## 1. updater — minisign

`app.exe` contains the tauri updater public key:

```
untrusted comment: minisign public key: 83083D08ADA51CA9
RWSpHKWtCD0Ig9Cywc6ZlNlmsaJ1RuOoSe88YdhZ7Oft8xo/DqmeNR/4
```

`/v1/updates/windows-x86_64/{old}` returns a signature over the file:

```
untrusted comment: signature from tauri secret key
RUSpHKWtCD0Ig69aGeX98Oi4N9em5om1/dTAJ9WqAy3tdzjUFqoMrPcnstPmyBcneuavSRKsViFuZo7t4NrgQVAc9TvFnPKD5As=
trusted comment: timestamp:1794793694	file:mpthree-desktop_1.4.1_x64-setup.exe	version:1.4.1
HH7LVEstRGEoqnKbsvEJqDqMdupf0gpZc+GRjLDE3fOJiHZoPGn335SvErl41wmVrQkgqO7jOHrWQ3xWrob0Cw==
```

The key id in the signature line matches the public key, and the published sha256
matches the file:

```
6847ff2042bc244da8492ff0379100796d46215b9a9d7ed1ac17fad1b9dc1f8f
```

The chain verifies. The private key is in `TAURI_SIGNING_PRIVATE_KEY` on the CI
runner (`github actions`). The update channel is as secure as that secret. This
is `tauri-plugin-updater` with a generated keypair — the crate default, not
vendor hardening.

`allowDowngrades` and `requireSignedVersion` appear in the binary. Signed is on;
a downgrade still requires a valid signature.

## 2. Android — self-signed keystore

```
META-INF/MPTHREE.RSA
  subject  CN=MPThree, O=MPThree
  issuer   CN=MPThree, O=MPThree      (self-signed)
  valid    2026-11-08 02:49:58 .. 2054-03-26 02:49:58
```

Not on Google Play. No Play signing, no upload key, no rotation. One keystore,
~42k installs, distributed by hand from the site and bot. Anyone with the `.jks`
can sign an update every install accepts. There is no revocation path.

## 3. media — signature over `id` and `exp`, no session binding

```
GET https://cdn-1.mpthree.fun/v1/media/stream/{id}?exp=<u64>&sig=<x>
```

Responses:

```
no query            400 Failed to deserialize query string: missing field `exp`
?exp=1              400 ... missing field `sig`
?exp=abc&sig=y      400 ... exp: invalid digit found in string
?exp=-1&sig=1       400 ... exp: invalid digit found in string
?exp=<2^64>&sig=1   400 ... exp: number too large to fit in target type
?exp=1&sig=1        403 {"error":"bad_signature"}
/some//?exp=1&sig=1 404 (route does not match the empty id)
```

The extractor type is `{ exp: u64, sig: String }`.

Issues:

- `exp` is `u64`, no upper bound. The signature is the only limit on URL
  lifetime. There is no session to cap it to.
- `sig` is not length-checked before comparison or hex decode.
- `400` and `403` do not distinguish "no such track" from "wrong mac". No id
  oracle below a `200`.
- The signed message contains `id` and `exp` only. No account, device, IP, or
  session binding.

If the message is `id || exp` without a separator, it collides: `("ab", 12)` and
`("a", 112)` produce the same byte string, so the same `sig`. One captured valid
URL then validates a different id/exp pair by moving digits between the fields.
`tools/stream_sig.js` tests this. Confirmation requires one captured signed URL.

The HMAC key is server-side only.

## 4. admin — Telegram whitelist

```
POST /v1/admin/auth/logins   {}  ->  201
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

No password. Authorization is the Telegram ID the bot has on file. The same
handshake runs unauthenticated on `/v1/web/auth/telegram/start`, returning
`secret` alongside `code`. The `loginId` + `secret` pair is a bearer credential
for a pending login until the bot confirms it.

## 5. not present

No AES container, no DRM, no encrypted build, no licence file, no offline ticket.
The paid tier is enforced by a server flag; the same binary runs for Plus and
free accounts.
