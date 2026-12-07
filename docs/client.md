# client

two builds, one contract. windows is tauri v2 (rust + webview2), android is
kotlin/compose with a rust core over jni. both talk to `gateway.mpthree.fun`.

## builds

```
mpthree-desktop_1.4.1_x64-setup.exe   12 971 189 B   nsis
  sha256 6847FF2042BC244DA8492FF0379100796D46215B9A9D7ED1AC17FAD1B9DC1F8F
  app.exe inside                      34 308 096 B
  resources/locales/{en,ru}.json      2 874 strings
  identifier  app.mpthree.desktop
  agent       mpthree-desktop/1.4.1
  crate       tauri 2.12.1, built on C:\Users\runneradmin\.cargo\... (github actions)

mpthree 1.4.1 apk                     34 034 006 B
  sha256 31DB071A46D202B03FFCF96E85FC64E8BECAF4324287C65C0EA88831C62E551D
  classes.dex                         kotlin, compose, androidx
  lib/arm64-v8a/libapp_lib.so         31 952 184 B   rust core
  sha256 5B71E2B6DDF3E703FF814FAF98D9867731E594A771D9756186AB2188F8535F8C
```

the exe hash matches the `sha256` the updater endpoint publishes, so the file
downloaded from `/v1/download/latest` is the same one the updater hands out.

## local state

```
$DATA/mpthree-desktop/
  covers/*
  previews/*
  ytdlp-cache/

127.0.0.1:3000            local http bridge into the webview
  header  only POST and OPTIONS are allowed
  source  apps\desktop\src-tauri\src\lib.rs
```

the desktop app opens a local http listener so the page can drive the player.
`Mpthree/1.0 (contact@example.com)` is the user agent it uses when fetching
outside — a leftover placeholder, still shipped.

## commands and internals

tauri commands found in the release binary:

```
record_play_event        appstart        client_log        mood_analysis
stats_enabled            set_stats_enabled        get_stats_enabled
online_hydrate           online_settings_set      online_model_wave
get_recent_streams       get_track_waveform       get_artist_catalog
get_artist_details       describe_playlist        import_playlist_link
export_playlist_m3u      move_tracks              add_tracks_to_playlist
set_watch_folder         watch_folders            get_scan_issues
rescan_library           force_reparse            refresh_library
pick_import_file         discord_set_enabled      discord_get_status
set_current_lang         get_current_lang         get_startup_progress
set_welcome_step         get_welcome_step
internal_toggle_devtools internal_toggle_maximize internal_unstable_listeners
debug_dump_releases_from_playlist    debug_dump_release_grouping
```

`internal_toggle_devtools` is in the shipped acl (`allow-internal-toggle-devtools`)
— the release build can open the webview inspector, which hands you every request
with a session cookie in it.

two `debug_dump_*` commands also survived into the release binary.

## telemetry

the site footer says, in the bundle, `fact4.t = "No ads, no trackers"` and
`fact4.d = "No analytics on the site."`. the client ships:

```
record_play_event   appstart   client_log   mood_analysis   stats_enabled
POST /v1/stats/events      (401 anonymous)
GET  /v1/artists/listeners (401 anonymous)
```

and a discord rich presence (`discord_set_enabled`, `discord.presence.playing`,
`.websiteButton`, `.telegramButton`). the claim is about the website; the app is
instrumented.

## upstream music

the client is a frontend for everybody else. all of this is string evidence from
`app.exe` / `libapp_lib.so`:

| service | endpoint / mechanism |
|---|---|
| Yandex Music | `api.music.yandex.net`, `X-Yandex-Music-Client: YandexMusicAndroid/24023231` |
| YouTube / YT Music | bundled `yt-dlp.exe` + `yt-dlp.old` + `yt-dlp/ejs`, run locally, audio cached |
| Spotify | `api-partner.spotify.com/pathfinder/v1/query`, web-player bearer, `app-platform: WebPlayer`, playlist split by `playlistV2/content/items` |
| SoundCloud | `api-v2.soundcloud.com`, `client_id` scraped at runtime with `client_id\s*:\s*"([0-9a-zA-Z]{32})"` |
| Deezer | `api.deezer.com/search/{track,artist}`, art on `cdn-images.dzcdn.net` |
| Apple / iTunes | `itunes.apple.com/search`, `music.apple.com` |
| Tidal | `api.tidal.com/v1/` |
| QQ Music | `c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg`, `fcg_query_lyric_new.fcg` |
| NetEase | `music.163.com/api/search/get`, `/api/song/lyric` |
| KuGou | `lyrics.kugou.com/search` |
| Shazam | `amp.shazam.com/discovery/v5/en/US/android/-/tag/` |
| metadata | MusicBrainz, Discogs, Cover Art Archive, ListenBrainz, Last.fm, AcoustID |
| lyrics | Genius, `lyrics.ovh`, `lrclib.net` |

no third-party secret is baked in. spotify web tokens and the soundcloud client
id are obtained at runtime. the client's own strings say it plainly:
`no client id in the site's scripts`, `unreadable Deezer answer`,
`the song is now another stream (? bytes)`.

the client's terms text calls it out itself:

> Playing from these services this way is against their terms of service.
> Requests and online audio can pass through MPThree's media service, which
> caches online songs.

## api paths the client calls

```
/v1/account  /password  /email/{start,confirm,forget}  /mfa  /export  /delete
/v1/account/reauth/telegram/start   /v1/account/payments/orders/{id}
/v1/account/telegram/{start,poll,unlink}
/v1/auth/{login,logins,logout,mfa,register,verify,reset/request,reset/confirm}
/v1/chat  /rooms  /messages  /reactions  /read
/v1/rooms/{join,leave,messages,reactions,state,control,lead}
/v1/community   /v1/devices/{id}
/v1/sync        /v1/search      /v1/browse      /v1/player
/v1/profile  /listening  /username     /v1/profiles/{id}
/v1/releases    /v1/stats/events
/v1/media/{stream,streams,cover,tags,taste,wave,upstream,crowd,feedback,
           sessions,evidence,neighbours,fresh}
/v1/updates/{target}-{arch}/{current_version}
```

error codes recovered from the binary read like the backend's own method names,
each one a route:

```
account_chat_send  account_chat_delete  account_chat_react
account_room_create  account_room_join  account_room_leave  account_room_state
account_room_send  account_room_control  account_room_reactions
account_email_login  account_email_verify  account_email_change_start
account_bot_step_cancel  account_two_factor  account_sync
gift_recipient  room_full  room_limit  room_not_found
payment_options  payment_history  subscription_cancel_renewal
```

## unreleased surface

everything below is live on the backend or fully written in the client, and not
in the public ui yet.

```
rooms / community chat     global room and plus room, /v1/rooms/* all live
leaderboard                community.leaderboard.plus
gift plus                  search user by @username, pay, credit months
battle pass winter-2026    starts 1797292800 (2026-12-16), 30 levels
cloud storage              OneDrive, Dropbox, Google Drive, iCloud Drive,
                           Yandex Disk, MEGA, Nextcloud — folder scan only,
                           "never sees your password", plus-only
payments                   sbp + crypto, "not live yet"
```

pricing from the locales: `149 ₽/mo`, `399 / 3 mo`, `749 / 6 mo`, `1299 / 12 mo`.

## password and session policy

from the locale table, which is the client's own contract with the server:

```
min 10 characters, max 128
rejects your own email as password
checks against known breaches -> weak_breached
mfa: totp + recovery codes
step-up re-auth stays valid 10 minutes
changing the password signs every other device out
/app v1/account/export downloads everything
```
