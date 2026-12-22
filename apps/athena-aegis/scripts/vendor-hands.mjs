// HANDS-1: copy the hand tracker into ui/vendor/hands and pin every byte.
//
//   npm pack @mediapipe/tasks-vision@0.10.35      (unpack into <dir>/package)
//   npm pack @mediapipe/tasks-vision@1.5.0        (unpack into <dir>/notices)
//   curl -o <dir>/hand_landmarker.task https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
//   node scripts/vendor-hands.mjs <dir>
//
// Stay on 0.10.35. From 1.0.0 on, the library reports usage to Google
// (odml.pa.googleapis.com) every minute. Athena reports nothing, so a newer
// version must not come in, and this script refuses any file that names that
// address. 1.5.0 is read only for its licence and third-party notices, which
// 0.10.35 left out of its package.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const from = process.argv[2], out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "hands");
if (!from) { console.error("usage: node scripts/vendor-hands.mjs <dir>"); process.exit(2); }
const VERSION = "0.10.35", found = JSON.parse(readFileSync(join(from, "package", "package.json"), "utf8")).version;
if (found !== VERSION) throw new Error(`@mediapipe/tasks-vision is ${found}, expected ${VERSION}`);

const notice = readFileSync(join(from, "notices", "NOTICE"), "utf8"), start = notice.indexOf("\nAbseil\n");
if (start < 0) throw new Error("the third-party part of NOTICE was not found");
const files = {
  "vision_bundle.mjs": readFileSync(join(from, "package", "vision_bundle.mjs")),
  "vision_wasm_module_internal.js": readFileSync(join(from, "package", "wasm", "vision_wasm_module_internal.js")),
  "vision_wasm_module_internal.wasm": readFileSync(join(from, "package", "wasm", "vision_wasm_module_internal.wasm")),
  "hand_landmarker.task": readFileSync(join(from, "hand_landmarker.task")),
  "LICENSE": readFileSync(join(from, "notices", "LICENSE")),
  "THIRD_PARTY.txt": Buffer.from("Third-party software inside MediaPipe Tasks, from the notices of release 1.5.0.\n" + notice.slice(start)),
};
for (const [name, body] of Object.entries(files)) if (/\.(?:mjs|js|wasm)$/.test(name) && body.includes("odml.pa.googleapis")) throw new Error(`${name} reports usage`);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(files)) writeFileSync(join(out, name), body);
writeFileSync(join(out, "manifest.json"), JSON.stringify({ package: `@mediapipe/tasks-vision@${VERSION}`, model: "hand_landmarker float16 v1",
  files: Object.fromEntries(Object.entries(files).map(([name, body]) => [name, createHash("sha256").update(body).digest("hex")])) }, null, 1) + "\n");
