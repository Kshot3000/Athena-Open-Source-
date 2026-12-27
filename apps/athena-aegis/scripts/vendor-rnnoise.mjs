// CLEAN-SOUND-1: copy RNNoise, the program that takes noise out of speech, into ui/vendor/rnnoise and pin every byte.
//
//   npm pack @shiguredo/rnnoise-wasm@2025.1.5   (integrity below, from the npm registry)
//   curl -o COPYING https://raw.githubusercontent.com/xiph/rnnoise/70f1d256acd4b34a572f999a05c87bf00b67730d/COPYING
//   node scripts/vendor-rnnoise.mjs <shiguredo-rnnoise-wasm-2025.1.5.tgz> <unpacked package folder> <COPYING>
//
// Shiguredo's package is Xiph's RNNoise at commit 70f1d25 with its own model,
// built for the web without a change. The program lies in its script as text.
// Only that program is taken out here; ui/noise.mjs starts it, so none of the
// package's script is in the app. The program has no way to reach a network.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [pack, from, copying] = process.argv.slice(2), out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "rnnoise");
if (!copying) { console.error("usage: node scripts/vendor-rnnoise.mjs <tgz> <package folder> <COPYING of RNNoise>"); process.exit(2); }
const INTEGRITY = "9YJxzzHftlW936E5z9aEKK2CrPfUgc3HgZ2keyQ5e2Pb5bx+6tykYQ2Gyudvxd7Sxmlnar7SemDMFfx0OuVuGA==";
if (createHash("sha512").update(readFileSync(pack)).digest("base64") !== INTEGRITY) throw new Error("this is not @shiguredo/rnnoise-wasm 2025.1.5 as npm serves it");
const hash = body => createHash("sha256").update(body).digest("hex");
const [, text] = readFileSync(join(from, "dist", "rnnoise.js"), "utf8").match(/["'`,](AGFzbQ[A-Za-z0-9+/=]+)/);
const bodies = { "rnnoise.wasm": Buffer.from(text, "base64"), "LICENSE": readFileSync(copying), "LICENSE-build": readFileSync(join(from, "LICENSE")) };
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(bodies)) writeFileSync(join(out, name), body);
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "RNNoise 70f1d25, from @shiguredo/rnnoise-wasm 2025.1.5", files: Object.fromEntries(Object.entries(bodies).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
