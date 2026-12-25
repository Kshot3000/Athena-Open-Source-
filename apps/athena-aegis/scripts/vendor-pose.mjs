// REP-COUNT-1: copy the model that finds a person's joints into ui/vendor/pose and pin every byte.
//
//   curl -o <dir>/pose_landmarker_lite.task https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
//   node scripts/vendor-pose.mjs <dir>
//
// The program that runs it is the one in ui/vendor/hands (see vendor-hands.mjs),
// which must stay at 0.10.35: later versions report usage to Google.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const from = process.argv[2], vendor = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor"), out = join(vendor, "pose"), MODEL = "pose_landmarker_lite.task";
if (!from) { console.error("usage: node scripts/vendor-pose.mjs <dir>"); process.exit(2); }
const EXPECTED = "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a";
const hash = body => createHash("sha256").update(body).digest("hex");
const files = { [MODEL]: readFileSync(join(from, MODEL)), "LICENSE": readFileSync(join(vendor, "hands", "LICENSE")) };
if (hash(files[MODEL]) !== EXPECTED) throw new Error(`${MODEL} is not the pinned file`);
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(files)) writeFileSync(join(out, name), body);
writeFileSync(join(out, "manifest.json"), JSON.stringify({ model: "Pose Landmarker lite float16 v1", files: Object.fromEntries(Object.entries(files).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
