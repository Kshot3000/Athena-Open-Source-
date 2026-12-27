// SLOW-SONG-1: copy Signalsmith Stretch, the program that plays a song slower or in another key, into ui/vendor/stretch and pin every byte.
//
//   npm pack signalsmith-stretch@1.3.2   (integrity below, from the npm registry)
//   curl -o LICENSE.txt https://raw.githubusercontent.com/Signalsmith-Audio/signalsmith-stretch/222093b/LICENSE.txt
//   node scripts/vendor-stretch.mjs <signalsmith-stretch-1.3.2.tgz> <unpacked package folder> <LICENSE.txt>
//
// The package is the makers' own. The program lies in its script as text. Only
// that program is taken out here; ui/stretch.mjs starts it, so none of the
// package's script is in the app. The program has no way to reach a network.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [pack, from, licence] = process.argv.slice(2), out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "stretch");
if (!licence) { console.error("usage: node scripts/vendor-stretch.mjs <tgz> <package folder> <LICENSE.txt>"); process.exit(2); }
const INTEGRITY = "tJqRbwPCoWLSHXwO29UQ75u72IwPsHns3RG+TKzuOAp7OduJiJMzEtz32JEFbPFQcTR7aiKCIVc+/Kzw8bMZUw==";
if (createHash("sha512").update(readFileSync(pack)).digest("base64") !== INTEGRITY) throw new Error("this is not signalsmith-stretch 1.3.2 as npm serves it");
const hash = body => createHash("sha256").update(body).digest("hex");
const [, text] = readFileSync(join(from, "SignalsmithStretch.mjs"), "utf8").match(/(AGFzbQ[A-Za-z0-9+/=]+)/);
const bodies = { "stretch.wasm": Buffer.from(text, "base64"), "LICENSE": readFileSync(licence) };
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(bodies)) writeFileSync(join(out, name), body);
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "Signalsmith Stretch, signalsmith-stretch 1.3.2", files: Object.fromEntries(Object.entries(bodies).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
