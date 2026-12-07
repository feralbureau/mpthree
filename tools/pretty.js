#!/usr/bin/env node
// formats a minified bundle so the jsx is readable. thin wrapper over prettier.
// usage: node pretty.js <file> [out] [babel|css|typescript]
//   node pretty.js site/index.4bea5cd0.js site/_readable/index.js babel
//   node pretty.js site/index.474e0c7a.css site/_readable/index.css css

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const [input, out, kind] = process.argv.slice(2);
if (!input) {
  console.error("usage: node pretty.js <file> [out] [babel|css|typescript]");
  process.exit(1);
}

const ext = path.extname(input).toLowerCase();
const parser = kind || (ext === ".css" ? "css" : ext === ".ts" ? "typescript" : "babel");

const args = ["--yes", "prettier@3.3.3", "--parser", parser, "--print-width", "100", input];
let formatted;
try {
  formatted = execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", args, {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    shell: process.platform === "win32",
  });
} catch (e) {
  console.error("prettier failed: " + e.message);
  process.exit(1);
}

if (out) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, formatted);
  console.log(`${input} -> ${out}  ${formatted.length} B`);
} else {
  process.stdout.write(formatted);
}
