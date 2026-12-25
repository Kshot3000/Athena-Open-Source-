// CODE-BLOCKS-1: copy the program that draws and snaps coding blocks into ui/vendor/blockly and pin every byte.
//
//   npm pack blockly@13.5.1             (integrity below, from the npm registry)
//   node scripts/vendor-blockly.mjs <blockly-13.5.1.tgz> <unpacked package folder>
//
// Only the core, its words in Athena's six languages and the pictures it draws
// with. Its own blocks, sounds and code generators stay out: the blocks are in
// ui/coding-blocks.mjs, and nothing a child builds is ever turned into a script.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [pack, from] = process.argv.slice(2), out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "blockly");
if (!from) { console.error("usage: node scripts/vendor-blockly.mjs <tgz> <package folder>"); process.exit(2); }
const INTEGRITY = "rZ2ZT2y3D6LUyt2ZdmgWQ95FQBBWPObnl/kyZVT2UPdInc6ZJioyn4+nWbU90fjKCW296Qug5g+GletnvXBavA==";
if (createHash("sha512").update(readFileSync(pack)).digest("base64") !== INTEGRITY) throw new Error("this is not blockly 13.5.1 as npm serves it");
const hash = body => createHash("sha256").update(body).digest("hex");
const names = ["LICENSE", "blockly_compressed.js", ...["en", "es", "fr", "de", "it", "pt-br"].map(code => `msg/${code}.js`), ...["sprites.svg", "delete-icon.svg", "dropdown-arrow.svg", "foldout-icon.svg", "resize-handle.svg", "handopen.cur", "handclosed.cur", "handdelete.cur"].map(name => `media/${name}`)];
const files = {};
for (const name of names) { const body = readFileSync(join(from, name)); mkdirSync(dirname(join(out, name)), { recursive: true }); writeFileSync(join(out, name), body); files[name] = hash(body); }
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "Blockly 13.5.1", files }, null, 1) + "\n");
