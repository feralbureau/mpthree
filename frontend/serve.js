#!/usr/bin/env node
// dead simple static server for a mirrored spa.
// usage: node serve.js [site|admin] [port] [root]
//   node serve.js site 8080
//   node serve.js admin 8081
// serves from ./<site>|./<admin> next to this file unless root is given.
// unknown paths fall back to index.html so the client router works.

const http = require("http");
const fs = require("fs");
const path = require("path");

const arg = process.argv[2] || "site";
const PORT = parseInt(process.argv[3] || (arg === "admin" ? "8081" : "8080"), 10);
const ROOT = path.resolve(process.argv[4] || path.join(__dirname, arg));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".avif": "image/avif",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf",
  ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".wasm": "application/wasm",
  ".map": "application/json; charset=utf-8",
};

function safeJoin(root, urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  const full = path.join(root, path.normalize(clean).replace(/^(\.\.[\/\\])+/, ""));
  return full.startsWith(root) ? full : root;
}

const server = http.createServer((req, res) => {
  let file = safeJoin(ROOT, req.url || "/");
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) file = path.join(ROOT, "index.html");

  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, {
      "content-type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-store",
    });
    res.end(buf);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("serving " + ROOT);
  console.log("http://localhost:" + PORT);
});
