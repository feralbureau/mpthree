#!/usr/bin/env node
// string miner for the mpthree clients. works on app.exe, classes.dex and
// libapp_lib.so without any external tooling, because the interesting material
// is all printable ascii.
// usage:
//   node strings.js <binary> urls        every https? url and every /v1 path
//   node strings.js <binary> keys        key-ish literals: header names, tokens
//   node strings.js <binary> cmds        tauri / jni command names
//   node strings.js <binary> grep <text> windows around a needle
//   node strings.js <binary> all         everything above

const fs = require("fs");

const file = process.argv[2];
const mode = (process.argv[3] || "all").toLowerCase();
if (!file) { console.error("usage: node strings.js <binary> [urls|keys|cmds|grep|all] [text]"); process.exit(1); }

const buf = fs.readFileSync(file);
const CH = 1 << 23;
let text = "";
for (let i = 0; i < buf.length; i += CH) text += buf.toString("latin1", i, Math.min(i + CH, buf.length));
text = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ");

const uniq = (a) => [...new Set(a)].sort();

function urls() {
  const hosts = uniq([...text.matchAll(/https?:\/\/[a-z0-9.\-]+[a-z0-9\/_\-{}.:]*/gi)].map((m) => m[0]));
  const paths = uniq([...text.matchAll(/\/v1\/[a-z0-9\/_\-{}.]{2,60}/gi)].map((m) => m[0]));
  console.log("== hosts and urls"); hosts.forEach((h) => console.log("  " + h));
  console.log(`\n== /v1 paths (${paths.length})`); paths.forEach((p) => console.log("  " + p));
}

function keys() {
  const wanted = ["X-Access-Key", "X-Yandex-Music-Client", "Authorization", "Bearer",
    "client_id", "api_key", "accesskey", "X-Device-Id", "X-CSRF", "x-csrf-token",
    "app-platform", "X-Liner-Token", "X-Kernl-Release", "secret", "token"];
  console.log("== header / credential literals");
  for (const w of wanted) {
    const n = (text.match(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length;
    if (n) console.log(`  ${w.padEnd(24)} ${n}`);
  }
  const flows = uniq([...text.matchAll(/(?:client_id\s*:\s*"|client_secret|redirect_uri|code_challenge|grant_type)/g)].map((m) => m[0]));
  console.log("\n== oauth-shaped literals"); flows.forEach((f) => console.log("  " + f));
  console.log("\n== regexes embedded in the binary");
  for (const r of uniq([...text.matchAll(/[a-z_]+\\s\*:\\s\*\\?"[^"]{0,40}/gi)].map((m) => m[0]))) console.log("  " + r);
}

function cmds() {
  const tauri = uniq([...text.matchAll(/[a-z][a-z0-9]*(?:_[a-z0-9]+){1,3}/g)]
    .map((m) => m[0])
    .filter((s) => /^(record|app|client|mood|stats|online|get_|set_|import_|export_|move_|add_|rescan|force|refresh|pick_|discord|internal|debug_|watch_|set_watch)/.test(s)));
  console.log(`== command-shaped identifiers (${tauri.length})`);
  tauri.forEach((c) => console.log("  " + c));
}

function grep() {
  const needle = process.argv[4];
  if (!needle) { console.error("usage: node strings.js <binary> grep <text>"); process.exit(1); }
  let i = -1, n = 0;
  while ((i = text.indexOf(needle, i + 1)) >= 0 && n < 40) {
    n++;
    console.log(`--- ${needle} @ ${i}`);
    console.log(text.slice(Math.max(0, i - 200), i + 300).replace(/\s+/g, " "));
  }
  if (!n) console.log("no hits");
}

if (mode === "urls") urls();
else if (mode === "keys") keys();
else if (mode === "cmds") cmds();
else if (mode === "grep") grep();
else { urls(); console.log(); keys(); console.log(); cmds(); }
