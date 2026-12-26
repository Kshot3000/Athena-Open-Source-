// VOICE-NOTES-1: copy the program that draws a waveform into ui/vendor/wavesurfer and pin every byte.
//
//   npm pack wavesurfer.js@8.1.6            (integrity below, from the npm registry)
//   node scripts/vendor-wavesurfer.mjs <wavesurfer.js-8.1.6.tgz> <unpacked package folder>
//
// The files are taken as they are served. It can fetch a sound from an address;
// Athena never gives it one. It gets the sound from this device and its heights
// already measured, and the app's own policy keeps pages from fetching anyway.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [pack, from] = process.argv.slice(2), out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "wavesurfer");
if (!from) { console.error("usage: node scripts/vendor-wavesurfer.mjs <tgz> <package folder>"); process.exit(2); }
const INTEGRITY = "h4LNnpfxFH/UfIdA5xmlFxidUPObSiNSA0wJHHCwSpUtykip1FKwMTWYo70r0y1goiOlr+aDWXvKNBweCtarww==";
if (createHash("sha512").update(readFileSync(pack)).digest("base64") !== INTEGRITY) throw new Error("this is not wavesurfer.js 8.1.6 as npm serves it");
const hash = body => createHash("sha256").update(body).digest("hex");
const bodies = { "wavesurfer.mjs": readFileSync(join(from, "dist", "wavesurfer.esm.js")), "regions.mjs": readFileSync(join(from, "dist", "plugins", "regions.esm.js")), "LICENSE": readFileSync(join(from, "LICENSE")) };
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(bodies)) writeFileSync(join(out, name), body);
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "wavesurfer.js 8.1.6", files: Object.fromEntries(Object.entries(bodies).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
