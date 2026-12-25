// SCAN-PAPER-1: copy the finder and straightener of paper into ui/vendor/scanic and pin every byte.
//
//   npm pack scanic@2.0.0                (integrity below, from the npm registry)
//   node scripts/vendor-scanic.mjs <scanic-2.0.0.tgz> <unpacked package folder>
//
// One file is taken: the finder that works by edges, with its WebAssembly
// inside. The package can also use a small neural model, which it would fetch
// from a public server. That part is left out: the pictures it learned from
// carry the licence "other", which does not say what may be done with them.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [pack, from] = process.argv.slice(2), out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "scanic");
if (!from) { console.error("usage: node scripts/vendor-scanic.mjs <tgz> <package folder>"); process.exit(2); }
const INTEGRITY = "pO9P7qam+jDyu7pyyrWiT2IAqLHn9C0SZy2qZ8tTBSfoqrJAzr0hAyV8BYlMuJFQY8HWO3OyCFbd3aipGkwBjw==";
if (createHash("sha512").update(readFileSync(pack)).digest("base64") !== INTEGRITY) throw new Error("this is not scanic 2.0.0 as npm serves it");
const hash = body => createHash("sha256").update(body).digest("hex");
const bodies = { "scanic.js": readFileSync(join(from, "dist", "scanic.js")), "LICENSE": readFileSync(join(from, "LICENSE")) };
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(bodies)) writeFileSync(join(out, name), body);
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "scanic 2.0.0 (without its model)", files: Object.fromEntries(Object.entries(bodies).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
