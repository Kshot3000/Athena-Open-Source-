// SPREADSHEET-1: copy the spreadsheet engine into ui/vendor/ironcalc and pin every byte.
//
//   npm pack @ironcalc/wasm-xlsx@0.10.0, unpack it into an empty folder
//   node scripts/vendor-ironcalc.mjs <folder>/package
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const from = process.argv[2], out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "ironcalc"), SNIPPET = "snippets/ironcalc_base-c1efefff695b9c2c/inline0.js";
if (!from) { console.error("usage: node scripts/vendor-ironcalc.mjs <package folder>"); process.exit(2); }
const VERSION = "0.10.0", WASM = "994ba2987912291934b70e687336c32bbaf78dbbb4764070f05a22f2baf229d0";
const hash = body => createHash("sha256").update(body).digest("hex");
if (JSON.parse(readFileSync(join(from, "package.json"), "utf8")).version !== VERSION) throw new Error(`Not version ${VERSION}`);
const files = Object.fromEntries(["wasm.js", "wasm_bg.wasm", SNIPPET, "LICENSE-MIT", "LICENSE-Apache-2.0", "THIRD-PARTY-NOTICES.md"].map(name => [name, readFileSync(join(from, name))]));
if (hash(files["wasm_bg.wasm"]) !== WASM) throw new Error("wasm_bg.wasm is not the pinned file");
for (const [name, body] of Object.entries(files)) { mkdirSync(dirname(join(out, name)), { recursive: true }); writeFileSync(join(out, name), body); }
writeFileSync(join(out, "manifest.json"), JSON.stringify({ package: "@ironcalc/wasm-xlsx", version: VERSION, files: Object.fromEntries(Object.entries(files).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
