#!/usr/bin/env node
// Rejects a debug-signed or debuggable APK. Does not sign anything.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const apk = process.argv[2];
if (!apk) {
  console.error("usage: node scripts/verify-apk.mjs <apk>");
  process.exit(2);
}

function run(cmd, args) {
  return execFileSync(cmd, args, { encoding: "utf8" });
}

let badging;
try {
  badging = run("aapt", ["dump", "badging", apk]);
} catch {
  console.error("verify-apk: нужен aapt в PATH");
  process.exit(1);
}
if (/debuggable='true'/.test(badging)) {
  console.error("verify-apk: debuggable=true");
  process.exit(1);
}
const versionName = badging.match(/versionName='([^']+)'/)?.[1];
const versionTs = readFileSync(new URL("../src/version.ts", import.meta.url), "utf8");
const appVersion = versionTs.match(/APP_VERSION = "([^"]+)"/)?.[1];
if (!versionName || versionName !== appVersion) {
  console.error(`verify-apk: versionName ${versionName} != ${appVersion}`);
  process.exit(1);
}

let certs;
try {
  certs = run("apksigner", ["verify", "--print-certs", apk]);
} catch {
  console.error("verify-apk: нужен apksigner в PATH");
  process.exit(1);
}
if (/Android Debug/i.test(certs)) {
  console.error("verify-apk: сертификат Android Debug");
  process.exit(1);
}
console.log(`verify-apk: ok ${versionName}`);
