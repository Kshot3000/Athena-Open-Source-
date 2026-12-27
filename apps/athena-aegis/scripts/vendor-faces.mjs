// HIDE-FACES-1: copy the model that finds faces in photos into ui/vendor/faces and pin every byte.
//
//   curl -o <dir>/blaze_face_full_range.tflite https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_full_range/float16/1/blaze_face_full_range.tflite
//   node scripts/vendor-faces.mjs <dir>
//
// It says where a face is, never whose. The program that runs it is the one in
// ui/vendor/hands (see vendor-hands.mjs).
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const from = process.argv[2], vendor = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor"), out = join(vendor, "faces");
if (!from) { console.error("usage: node scripts/vendor-faces.mjs <dir>"); process.exit(2); }
const MODEL = "blaze_face_full_range.tflite", EXPECTED = "3698b18f063835bc609069ef052228fbe86d9c9a6dc8dcb7c7c2d69aed2b181b";
const hash = body => createHash("sha256").update(body).digest("hex");
const files = { [MODEL]: readFileSync(join(from, MODEL)), "LICENSE": readFileSync(join(vendor, "hands", "LICENSE")) };
if (hash(files[MODEL]) !== EXPECTED) throw new Error(`${MODEL} is not the pinned file`);
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(files)) writeFileSync(join(out, name), body);
writeFileSync(join(out, "manifest.json"), JSON.stringify({ model: "BlazeFace full-range face detector float16 v1", files: Object.fromEntries(Object.entries(files).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
