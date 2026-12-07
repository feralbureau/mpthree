# frontend

the whole product ui, byte for byte, in `frontend/`. no source maps exist, so
this is the shipped build plus readable copies. everything needed to rebuild or
lift the interface is here: markup shell, both bundles, the vendor chunk, the
full stylesheet with its tokens, all eight font files, the screenshots, the
cover art and the entire i18n table.

## what is in the box

```
frontend/site/
  index.html                1 078 B    the shell, 3 script tags + 1 stylesheet
  lib-react.a7fb6949.js   218 141 B    react 19 + base-ui, vendor chunk
  i.0d134de2.js           459 277 B    i18n table, ru + en, 1 186 keys
  index.4bea5cd0.js       251 960 B    the app, all components
  index.474e0c7a.css       99 090 B    the whole stylesheet, hand written
  icon.png                 17 025 B
  app-player-dark.png     420 470 B    hero screenshot, dark
  app-player-light.png    308 238 B    hero screenshot, light
  flag-ru.png / flag-us.png
  fonts/                               sf pro text/display, roboto flex, inter
  covers/                  27 jpg     the demo albums on the landing page
  _readable/                prettier output of every js and css file
    index.js              939 456 B    9 951 lines, fully formatted
    i.js                2 053 940 B
    lib-react.js          974 994 B
    index.css             108 160 B
    site_blocks.json                    the block/page map, see below

frontend/admin/
  index.html                 686 B    shell, ru, noindex
  static/js/lib-react.e960c1697a.js   218 192 B
  static/js/w.5a56dc332b.js          292 352 B    i18n + shared ui
  static/js/index.09971d7b32.js       99 869 B    the admin app
  static/css/index.bf3f620ed1.css     41 901 B
  static/font/                              6 woff2
  _readable/                          prettier output
```

every path in the mirror is preserved exactly as the server serves it, so the
build runs unmodified from the site root.

## run it

```
node frontend/serve.js site 8080      -> http://localhost:8080
node frontend/serve.js admin 8081     -> http://localhost:8081
```

`serve.js` is a 40 line static server with the right mime types and a spa
fallback. nothing else needed, no npm install, no build step. the bundle is
already built and self-contained. the only network calls the page makes are to
`https://gateway.mpthree.fun` for status and releases.

## stack

```
ui            react 19, function components, no router lib
primitives    base-ui (separate package, 14 references in the vendor chunk)
bundler       rsbuild / rspack      chunk marker: self.rspackChunkmpthree_site
markup        jsx, className strings, tailwind v4 shape without tailwind
i18n          flat dotted keys, "nav.home", "hero.title", ru + en, 1 186 keys
state         react context + useSyncExternalStore, no redux/zustand/swr
animation     css keyframes + transitions, no gsap, no framer
icons         inline svg components, no icon package
```

no `clsx`, no `cva`, no `radix`, no `lucide`, no `sonner`, no `zustand`. the
whole thing is react + base-ui + one css file.

## routes

```
/                      landing
/login                 sign in
/account               account, devices, sessions, mfa, payments
/battle-pass           season pass
/tariffs               plus pricing
/status                live service status
/legal                 index
/legal/{id}            terms, privacy, contacts
/p/{id}                public profile page
```

`/login` and `/account` return 200 and are handled client side. everything else
under `/` that is not a file returns the shell with 200 as well, so the router is
purely client side.

## pages and blocks

the landing page is assembled from named blocks. the list is in the bundle as
`window.SITE_BLOCKS`, which is also the schema the admin text editor iterates:

```
page home
  hero      61 keys   title, lead, install, plans, the whole tour script
  features  21 keys   fact1..fact6
  plus      44 keys   feature ids speed .. cloudSync, pricing copy
  compare   28 keys   plus vs free table
  faq       13 keys
  cta        2 keys

page status
  status-services   8 keys   api, bot, database, updates, admin
  status-uptime     1 key
  status-users      3 keys   total, online

page all
  footer   18 keys   bot, support, channel, top, legal links
```

`docs`-adjacent note: any page's copy can be rewritten server side without a
redeploy, because the text table is fetched and merged over the bundle. that is
what `/v1/status/site` returns.

## design tokens

pulled straight out of `index.474e0c7a.css`. this is the whole visual identity in
one table, and it is what makes a clone look identical.

```css
/* surface, light / dark via prefers-color-scheme and a data attribute */
--color-paper:      #f5f5f7   /  #060606
--color-ink:        #1d1d1f   /  #f5f5f5
--color-muted:      #86868b
--color-secondary:  #b3b3b3   /  #515154
--color-accent:     #f5f5f5   /  #1d1d1f
--color-rule:       color-mix(in srgb, var(--color-ink) 13%, transparent)
--color-soft:       color-mix(in srgb, var(--color-ink) 7%,  transparent)
--color-pop:        color-mix(in srgb, var(--color-paper) 88%, transparent)

/* semantic */
--color-ok:    #3ddc97 / #0a8f5a
--color-bad:   #ff6b6b / #d63636
--color-warn:  #f5b941 / #b7791f

/* accent ramp, used for the pass and gift art */
--color-indigo-500: #625fff
--color-purple-500: #ac4bff
--color-fuchsia-300:#f2a9ff
--color-orange-500: #fe6e00
--color-teal-500:   #00baa7
--color-sky-300:    #77d4ff
--color-emerald-200:#a4f4cf
--color-amber-200:  #fee685

/* type */
--font-sans:    "SF Pro Text", "SF Pro Display", -apple-system, ...
--font-display: "Roboto Flex", "SF Pro Display", -apple-system, ...
--font-mono:    ui-monospace, "Cascadia Mono", "SF Mono"

/* geometry */
--spacing: 0.25rem
--radius-md: 0.375rem   --radius-xl: 0.75rem
--radius-2xl: 1rem      --radius-3xl: 1.5rem
--tracking-wide: 0.025em   --leading-relaxed: 1.625

/* motion */
--ease-soft:   cubic-bezier(.22, 1, .36, 1)
--ease-strong: cubic-bezier(.23, 1, .32, 1)
--ease-out:    cubic-bezier(0, 0, .2, 1)
--default-transition-duration: .15s
```

three keyframes only: `eq` (equalizer bars, `1.1s ease-soft infinite alternate`),
`ring-spin` and `ring-spin-rev` (the 70 s rotating rings in the hero).

fonts are self-hosted and complete:

```
sf-pro-text-regular      31 348 B   sf-pro-text-medium     36 052 B
sf-pro-text-semibold     35 976 B   sf-pro-display-regular 30 864 B
sf-pro-display-medium    36 400 B   sf-pro-display-semibold 36 656 B
roboto-flex-cyrillic     32 052 B   roboto-flex-latin      59 560 B
inter                    75 748 B
```

sf pro is apple's, licensed for apple platforms only. roboto flex and inter are
ofl. if this ships anywhere real, swap the two sf pro families out — the variable
names make that a one line change.

## account surface

the strings prove what the web account actually does, beyond the marketing page:

```
email + password sign in and sign up        password: min 10, max 128
telegram sign in                            deepLink into mpthreeapp_bot
mfa                                         totp + recovery codes, 10 min step-up
password reset                              request + confirm
device list                                 "every other device is signed out"
profile                                     displayName, bio, banner, avatar,
                                            nameStyle, frame, links x/twitch/
                                            discord/website
payments                                    sbp + crypto, "renewing", "disabled",
                                            "provider_failed", "too_many"
battle pass                                 levels, rewards, buy
gift plus                                   find a user by @username, pay, credit
```

the error taxonomy is the api contract, and it is all in the bundle:

```
provider_failed  too_many  renewing  disabled
weak_breached    gift_recipient_not_found  accountTokenInvalid
accountSubscriptionRequired
```

## admin panel

russian only. theme switcher (тёмная / светлая / системная) and an accent picker
(зелёная, розовая, синяя, фиолетовая, янтарная).

sections: Обзор, Пользователи, Аккаунты, Платежи, Заказы, Релизы, Серверы,
Токены CI, Настройки, Логи, Тексты, Управление приложением, Модерация.

per-account: Выдать Plus на N мес., Значки, Снять, Заблокировать, Запрет писать
(с причиной, видимой в журнале), Выйти на всех устройствах, Удалить аккаунт.

per-server: Название, IP или домен, Протокол, Ключ доступа, Роль (основной
сервер / сервер аудио), Раскатка %.

per-release: версия, канал (stable / beta), Публикация, Отозвать, Удалить,
Раскатка %, Минимальная версия.

it is a complete staff console, and it is exposed to the open internet on
`admin.mpthree.fun`.

## how to reuse it

the build is plain esm, no bundler needed to run it, but to *edit* it you want to
work from `_readable/`:

1. `node frontend/serve.js site 8080` and confirm it renders.
2. copy `_readable/index.js` and `_readable/index.css` into a fresh
   `vite` or `rsbuild` project.
3. the jsx is intact (prettier parsed it as babel, not es5), so it drops
   straight into a modern build.
4. replace the api base with your own: grep `gateway.mpthree.fun`, there are
   three occurrences, all in the status and release fetches.
5. strip the brand: `mpthree`, `MPThree`, `mpthreeapp_bot`, `@mpthree_app`,
   `t.me/mpthree_app` and the `Мптри` cyrillic variants. all i18n, one table.
6. fonts: swap `sf-pro-*` for anything, keep the `--font-sans` variable.

nothing in the bundle is fingerprinted by a service worker, obfuscated, or
integrity-checked, so a rebuilt copy behaves identically. the assets are the
literal bytes the server hands to every visitor — this is not a leak, it is a
download.
