// SPREADSHEET-1: copy the spreadsheet engine into ui/vendor/ironcalc and pin every byte.
//
//   npm pack @ironcalc/wasm-xlsx@0.9.1, unpack it into an empty folder
//   node scripts/vendor-ironcalc.mjs <folder>/package
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const from = process.argv[2], out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "ironcalc"), SNIPPET = "snippets/ironcalc_base-2500202885b2b58f/inline0.js";
if (!from) { console.error("usage: node scripts/vendor-ironcalc.mjs <package folder>"); process.exit(2); }
const VERSION = "0.9.1", WASM = "03235ab1bccd87d0847dceba2c9defdd4f4ba9f47f9ddf098e53a423b3cc196c";
const hash = body => createHash("sha256").update(body).digest("hex");
if (JSON.parse(readFileSync(join(from, "package.json"), "utf8")).version !== VERSION) throw new Error(`Not version ${VERSION}`);
const files = Object.fromEntries(["wasm.js", "wasm_bg.wasm", SNIPPET, "LICENSE-MIT", "LICENSE-Apache-2.0", "THIRD-PARTY-NOTICES.md"].map(name => [name, readFileSync(join(from, name))]));
if (hash(files["wasm_bg.wasm"]) !== WASM) throw new Error("wasm_bg.wasm is not the pinned file");
for (const [name, body] of Object.entries(files)) { mkdirSync(dirname(join(out, name)), { recursive: true }); writeFileSync(join(out, name), body); }
writeFileSync(join(out, "manifest.json"), JSON.stringify({ package: "@ironcalc/wasm-xlsx", version: VERSION, files: Object.fromEntries(Object.entries(files).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
