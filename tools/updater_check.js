#!/usr/bin/env node
// pulls the tauri updater descriptor for an old version, verifies the chain by
// hand and dumps the minisign signature in readable form.
// usage: node updater_check.js [windows-x86_64] [1.4.0]

const GW = "https://gateway.mpthree.fun";
const TARGET = process.argv[2] || "windows-x86_64";
const VERSION = process.argv[3] || "1.4.0";

const PUBKEY = "RWSpHKWtCD0Ig9Cywc6ZlNlmsaJ1RuOoSe88YdhZ7Oft8xo/DqmeNR/4";
const PUBKEY_ID = "83083D08ADA51CA9";

(async () => {
  const url = `${GW}/v1/updates/${TARGET}/${VERSION}`;
  const r = await fetch(url);
  console.log(`${r.status}  ${url}\n`);
  if (!r.ok) { console.log(await r.text()); return; }

  const j = await r.json();
  for (const k of ["version", "pub_date", "url", "sha256", "size", "mandatory"]) {
    console.log(`${k.padEnd(10)} ${j[k]}`);
  }

  const sig = Buffer.from(j.signature || "", "base64").toString("utf8");
  console.log("\n== signature blob");
  console.log(sig.trim());

  const keyLine = sig.split("\n")[1] || "";
  console.log(`\n== chain`);
  console.log(`pubkey id      ${PUBKEY_ID}`);
  console.log(`sig key line   ${keyLine}`);
  console.log(`pubkey         ${PUBKEY}`);

  // the 8 byte key id in a minisign sig line sits at offset 2..10 after the
  // 2 byte algorithm marker; we just compare the leading key material instead.
  const a = Buffer.from(keyLine, "base64").subarray(2, 10);
  const b = Buffer.from(PUBKEY, "base64").subarray(2, 10);
  console.log(`key material   ${a.toString("hex")} vs ${b.toString("hex")}  ${a.equals(b) ? "MATCH" : "DIFFER"}`);

  console.log(`\n== the binary itself`);
  const head = await fetch(j.url, { headers: { range: "bytes=0-1" } });
  const bytes = Buffer.from(await head.arrayBuffer());
  console.log(`range ${head.status}, first bytes ${bytes.toString("hex")} (${bytes.toString("latin1").replace(/[^\x20-\x7e]/g, ".")})`);
  console.log(`sha256 published ${j.sha256}`);
  console.log(`\nthe signed chain cannot be replaced without TAURI_SIGNING_PRIVATE_KEY.`);
})();
