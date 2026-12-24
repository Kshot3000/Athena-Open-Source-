// CUT-OUT-1: copy the model that cuts things out of photos into ui/vendor/cutout and pin every byte.
//
//   curl -o <dir>/magic_touch.tflite https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite
//   node scripts/vendor-cutout.mjs <dir>
//
// The program that runs it is the one in ui/vendor/hands (see vendor-hands.mjs).
// Google's newer, 30 MB model needs a later version of that program, and those
// report usage to Google, so this one stays.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const from = process.argv[2], vendor = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor"), out = join(vendor, "cutout");
if (!from) { console.error("usage: node scripts/vendor-cutout.mjs <dir>"); process.exit(2); }
const EXPECTED = "e24338a717c1b7ad8d159666677ef400babb7f33b8ad60c4d96db4ecf694cd25";
const hash = body => createHash("sha256").update(body).digest("hex");
const files = { "magic_touch.tflite": readFileSync(join(from, "magic_touch.tflite")), "LICENSE": readFileSync(join(vendor, "hands", "LICENSE")) };
if (hash(files["magic_touch.tflite"]) !== EXPECTED) throw new Error("magic_touch.tflite is not the pinned file");
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(files)) writeFileSync(join(out, name), body);
writeFileSync(join(out, "manifest.json"), JSON.stringify({ model: "MagicTouch interactive segmenter float32 v1", files: Object.fromEntries(Object.entries(files).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
