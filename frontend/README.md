# frontend

both web builds, taken off the origin as served, plus readable copies.

```
site/      mpthree.fun         marketing + account + battle pass + status
admin/     admin.mpthree.fun   the staff console, russian
serve.js   static server, no deps
```

## run

```
node serve.js site 8080
node serve.js admin 8081
```

`site/` and `admin/` keep the origin path layout, so absolute `/lib-react.*.js`
and `/static/js/*.js` resolve correctly when served at the root. no build step,
no npm install, no bundler. the bundles are already compiled.

## reading it

the shipped files are minified. `_readable/` has the same files formatted with
prettier 3.3.3 (babel for js, postcss for css), so the jsx is legible:

```
site/_readable/index.js            9 951 lines   the app
site/_readable/i.js                the i18n table, 1 186 keys
site/_readable/lib-react.js        react 19 + base-ui
site/_readable/index.css           every rule, every token
site/_readable/site_blocks.json    the page/block map
admin/_readable/index.js           the admin app
admin/_readable/w.js               admin i18n + shared ui
```

regenerate any of them with:

```
node ../tools/pretty.js site/index.4bea5cd0.js out.js
```

## what to lift

for the marketing page: `index.css` for the tokens (surface, ink, accents,
easings, radii, the three keyframes), `_readable/index.js` for the block
components (hero with the animated rings, features, plus, compare, faq, footer),
and `fonts/` for the faces. sf pro is apple-licensed; swap those two families,
keep `--font-sans`.

for the app surface: `_readable/index.js` again, the account / login / battle
pass views, plus `_readable/i.js` for the full text table so nothing is
hardcoded.

for the console: everything under `admin/`.

## notes

- the entire api base is `https://gateway.mpthree.fun`, three occurrences in the
  site bundle. grep and replace.
- all brand strings live in the i18n table, not in the components.
- no service worker, no integrity hashes, no obfuscation, so a modified copy of
  these exact bytes runs as-is.
- the two images in `site/` (`app-player-dark.png`, `app-player-light.png`) are
  the real product screenshots used in the hero.
- `site/covers/` is the demo album grid, 27 jpg.
