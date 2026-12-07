// decodes \uXXXX escapes in a minified bundle and prints unique non-ascii strings.
const fs = require("fs");
const f = process.argv[2];
let s = fs.readFileSync(f, "utf8");
s = s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
s = s.replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, h) => String.fromCodePoint(parseInt(h, 16)));
const out = new Set();
for (const m of s.matchAll(/"([^"\\\n]{2,60})"/g)) {
  if (/[^\x00-\x7F]/.test(m[1])) out.add(m[1]);
}
console.log([...out].sort().join("\n"));
