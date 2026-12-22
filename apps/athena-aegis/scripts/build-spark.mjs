// Spark (3D Gaussian splats) and the parts of three.js the Real places view uses (ui/vendor/spark). Rebuild from an empty folder:
//   npm i --no-save three@0.188.0 @sparkjsdev/spark@2.4.0 esbuild@0.28.2
//   node <repo>/apps/athena-aegis/scripts/build-spark.mjs <that folder>
// Spark starts its worker from a blob: address, which Athena's content policy
// refuses. This puts the same worker in a file of its own. The policy also
// refuses WebAssembly on the page, so only the worker starts it, from plain
// bytes; the page would use it for picking splats by ray, which Athena does not.
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const from = resolve(process.argv[2] ?? "."), out = fileURLToPath(new URL("../ui/vendor/spark/", import.meta.url)), { build } = createRequire(join(from, "x.js"))("esbuild");
const banner = "/*! Spark 2.4.0 | MIT License | Copyright (c) 2025 World Labs Technologies, Inc. | three.js r188 | MIT License | Copyright (c) 2010-2026 three.js authors | see LICENSE */";
let code = readFileSync(join(from, "node_modules/@sparkjsdev/spark/dist/spark.module.js"), "utf8");
const starts = /(?:var|const|let) jsContent = ("(?:[^"\\]|\\.)*");/, worker = runInNewContext(code.match(starts)[1]);
const wrapper = /function WorkerWrapper\(options\) \{[\s\S]*?\n\}/;
if (!wrapper.test(code)) throw new Error("Spark's worker has moved; look at the new release.");
code = code.replace(/(?:var|const|let) blob = typeof self[^\n]*\n/, "").replace(starts, "").replace(wrapper, 'function WorkerWrapper(options) { return new Worker(new URL("./spark-worker.min.js", import.meta.url), { name: options?.name }); }');
if (/createObjectURL\(blob\)|data:text\/javascript/.test(code)) throw new Error("A worker is still started from text.");
const swap = (a, b) => { if (code.split(a).length !== 2) throw new Error(`Spark has changed near: ${a}`); code = code.replace(a, b); };
swap("var WASM_MODULE = WebAssembly.compile(spark_rs_bg_default);", "var WASM_MODULE = Promise.resolve(spark_rs_bg_default);");
swap("var initialization = __wbg_init({ module_or_path: WASM_MODULE }).then(", "var initialization = Promise.resolve().then(");
const work = mkdtempSync(join(from, "spark-")); writeFileSync(join(work, "spark.js"), code); writeFileSync(join(work, "worker.js"), worker.replace(/\/\/# sourceMappingURL=.*/, ""));
writeFileSync(join(work, "entry.js"), `export { SparkRenderer, SplatMesh, dyno } from "./spark.js";
export { Color, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer, CatmullRomCurve3 } from "three";`);
const common = { bundle: true, minify: true, legalComments: "none", banner: { js: banner }, logLevel: "warning", nodePaths: [join(from, "node_modules")] };
await build({ ...common, entryPoints: [join(work, "entry.js")], format: "esm", outfile: join(out, "spark.min.js") });
await build({ ...common, entryPoints: [join(work, "worker.js")], format: "iife", outfile: join(out, "spark-worker.min.js") });
