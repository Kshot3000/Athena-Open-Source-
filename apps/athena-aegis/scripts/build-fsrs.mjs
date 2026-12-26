// FLASH-CARDS-1: the planner of review days (ui/vendor/fsrs). Rebuild from an empty folder:
//   npm i --ignore-scripts ts-fsrs@6.0.1 esbuild@0.28.2
//   npm pack ts-fsrs@6.0.1 @open-spaced-repetition/srs-kit@1.0.1      (integrity below, from the npm registry)
//   node <repo>/apps/athena-aegis/scripts/build-fsrs.mjs <that folder>
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const from = resolve(process.argv[2] ?? "."), out = fileURLToPath(new URL("../ui/vendor/fsrs/", import.meta.url)), { build } = createRequire(join(from, "x.js"))("esbuild");
const PINNED = {
  "ts-fsrs-6.0.1.tgz": "0p24HPUDf1THvanl/pyq2p0jfst111BKl9lB9p7NiByHhwkEPtNOkBUd6YV2jxiucI8cD/X9DnrQs1PbcrOFmQ==",
  "open-spaced-repetition-srs-kit-1.0.1.tgz": "3lByXcLQjnsfoovEQabKLrGQVmjEDjbJMF7f8/d8Zeak/kqCSLtPBKrmYdT8ZxDTqBIZ37lYBbKRcStse57a5Q==",
};
for (const [file, integrity] of Object.entries(PINNED)) if (createHash("sha512").update(readFileSync(join(from, file))).digest("base64") !== integrity) throw new Error(`${file} is not what npm serves`);
const licence = name => readFileSync(join(from, "node_modules", name, "LICENSE"), "utf8").trim();
mkdirSync(out, { recursive: true });
await build({ stdin: { contents: `export { DefaultScheduler } from "ts-fsrs";`, resolveDir: from }, bundle: true, minify: true, format: "esm", target: "es2022", legalComments: "none", banner: { js: "/*! ts-fsrs 6.0.1 | MIT | with srs-kit 1.0.1 | BSD-3-Clause | Copyright (c) 2026 Open Spaced Repetition, https://github.com/open-spaced-repetition/ts-fsrs | see LICENSE */" }, outfile: join(out, "fsrs.min.mjs"), logLevel: "warning" });
writeFileSync(join(out, "LICENSE"), `ts-fsrs 6.0.1, https://github.com/open-spaced-repetition/ts-fsrs\n\n${licence("ts-fsrs")}\n\n----------------------------------------\n\n@open-spaced-repetition/srs-kit 1.0.1, from the same project\n\n${licence("@open-spaced-repetition/srs-kit")}\n`);
const hash = name => createHash("sha256").update(readFileSync(join(out, name))).digest("hex");
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "ts-fsrs 6.0.1, bundled by scripts/build-fsrs.mjs", files: Object.fromEntries(["fsrs.min.mjs", "LICENSE"].map(name => [name, hash(name)])) }, null, 1) + "\n");
