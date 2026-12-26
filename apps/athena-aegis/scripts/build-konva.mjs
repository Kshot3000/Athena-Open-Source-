// POSTER-1: what moves, resizes and turns things on the Posters page (ui/vendor/konva). Rebuild from an empty folder:
//   npm i --ignore-scripts konva@10.14.0 esbuild@0.28.2
//   npm pack konva@10.14.0                  (integrity below, from the npm registry)
//   node <repo>/apps/athena-aegis/scripts/build-konva.mjs <that folder>
// Only its core and the handles are taken. The app paints every thing itself.
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const from = resolve(process.argv[2] ?? "."), out = fileURLToPath(new URL("../ui/vendor/konva/", import.meta.url)), { build } = createRequire(join(from, "x.js"))("esbuild");
const INTEGRITY = "D7ap6uop/JQ2HEPUK2MvQB8oky+YPknzE7RbsTNGIz/PSV+2S8Hba3R8Z/sU7VujOqdd3jc2WucfHTfGsztnPQ==";
if (createHash("sha512").update(readFileSync(join(from, "konva-10.14.0.tgz"))).digest("base64") !== INTEGRITY) throw new Error("this is not konva 10.14.0 as npm serves it");
mkdirSync(out, { recursive: true });
await build({ stdin: { contents: `export { Konva } from "konva/lib/_CoreInternals.js"; export { Transformer } from "konva/lib/shapes/Transformer.js";`, resolveDir: from }, bundle: true, minify: true, format: "esm", target: "es2022", legalComments: "none", banner: { js: "/*! Konva 10.14.0 | MIT | Eric Rowell (KineticJS), Anton Lavrenov (Konva), https://github.com/konvajs/konva | see LICENSE */" }, outfile: join(out, "konva.min.mjs"), logLevel: "warning" });
writeFileSync(join(out, "LICENSE"), readFileSync(join(from, "node_modules", "konva", "LICENSE")));
const hash = name => createHash("sha256").update(readFileSync(join(out, name))).digest("hex");
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "konva 10.14.0, bundled by scripts/build-konva.mjs", files: Object.fromEntries(["konva.min.mjs", "LICENSE"].map(name => [name, hash(name)])) }, null, 1) + "\n");
