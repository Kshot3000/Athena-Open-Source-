// READ-CODE-1: copy the reader of QR codes and barcodes into ui/vendor/zxing and pin every byte.
//
//   npm pack zxing-wasm@3.1.9            (integrity below, from the npm registry)
//   curl -O https://raw.githubusercontent.com/zxing-cpp/zxing-cpp/master/LICENSE
//   node scripts/vendor-zxing.mjs <zxing-wasm-3.1.9.tgz> <unpacked package folder> <zxing-cpp LICENSE>
//
// Only the reading half is taken. Left to itself the library would fetch its
// program from a public server; ui/code-worker.mjs hands it the copy here and
// shuts every way to the network before it loads.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [pack, from, license] = process.argv.slice(2), out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "zxing");
if (!license) { console.error("usage: node scripts/vendor-zxing.mjs <tgz> <package folder> <zxing-cpp LICENSE>"); process.exit(2); }
const INTEGRITY = "JcAPYEebzxAg739eg3d3x9CQEFFDL/kjeFExjAT976w2ULqdOz5spxSZhi+QC/Ge8vF6Q8jGHhNsjGtoNSeu/Q==";
if (createHash("sha512").update(readFileSync(pack)).digest("base64") !== INTEGRITY) throw new Error("this is not zxing-wasm 3.1.9 as npm serves it");
const hash = body => createHash("sha256").update(body).digest("hex");
const files = { "reader/index.js": "dist/es/reader/index.js", "share.js": "dist/es/share.js", "zxing_reader.wasm": "dist/reader/zxing_reader.wasm", "LICENSE": "LICENSE" };
const bodies = Object.fromEntries(Object.entries(files).map(([name, path]) => [name, readFileSync(join(from, path))])); bodies["LICENSE-zxing-cpp"] = readFileSync(license);
for (const [name, body] of Object.entries(bodies)) { mkdirSync(dirname(join(out, name)), { recursive: true }); writeFileSync(join(out, name), body); }
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "zxing-wasm 3.1.9 (reader)", files: Object.fromEntries(Object.entries(bodies).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
