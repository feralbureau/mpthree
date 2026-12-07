// pulls window.SITE_BLOCKS out of the mpthree site bundle: every page, every
// editable block, and the i18n keys that belong to it.
// usage: node site_blocks.js path/to/index.js

const fs = require("fs");
const src = fs.readFileSync(process.argv[2] || "index.js", "utf8");
const i = src.indexOf("window.SITE_BLOCKS");
if (i < 0) { console.error("SITE_BLOCKS not found"); process.exit(1); }

let depth = 0, start = -1, end = -1;
for (let k = i; k < src.length; k++) {
  const c = src[k];
  if (c === "[") { if (start < 0) start = k; depth++; }
  else if (c === "]") { depth--; if (depth === 0) { end = k + 1; break; } }
}
const literal = src.slice(start, end);
const blocks = eval(literal);

const pages = {};
for (const b of blocks) (pages[b.page] ||= []).push(b);

const summary = Object.fromEntries(Object.entries(pages).map(([p, list]) => [
  p, list.map(b => ({ id: b.id, keys: b.keys.length, always: !!b.always })),
]));
console.log(JSON.stringify({ total: blocks.length, pages: summary }, null, 1));

if (process.argv[3]) {
  fs.writeFileSync(process.argv[3], JSON.stringify(blocks, null, 1));
  console.log("blocks -> " + process.argv[3]);
}
