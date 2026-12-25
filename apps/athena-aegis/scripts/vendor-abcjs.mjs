// SHEET-MUSIC-1: copy the program that draws notes into ui/vendor/abcjs and pin every byte.
//
//   npm pack abcjs@6.7.3                (integrity below, from the npm registry)
//   node scripts/vendor-abcjs.mjs <abcjs-6.7.3.tgz> <unpacked package folder>
//
// The file is taken as it is served. It can also fetch sounds from a public
// server when its own player is used; Athena never starts that player, and the
// page plays the recordings in ui/assets/instruments instead.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [pack, from] = process.argv.slice(2), out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "abcjs");
if (!from) { console.error("usage: node scripts/vendor-abcjs.mjs <tgz> <package folder>"); process.exit(2); }
const INTEGRITY = "yAf6kPrhwJuH4Amy1ZynX01rH74wWXJRULPpn4KpBur5aUr+NzZP9OZCNsN6thfH83NXJS00WB2mrg9hXNesbQ==";
if (createHash("sha512").update(readFileSync(pack)).digest("base64") !== INTEGRITY) throw new Error("this is not abcjs 6.7.3 as npm serves it");
const hash = body => createHash("sha256").update(body).digest("hex");
const bodies = { "abcjs-basic-min.js": readFileSync(join(from, "dist", "abcjs-basic-min.js")), "LICENSE.md": readFileSync(join(from, "LICENSE.md")) };
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(bodies)) writeFileSync(join(out, name), body);
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "abcjs 6.7.3", files: Object.fromEntries(Object.entries(bodies).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
