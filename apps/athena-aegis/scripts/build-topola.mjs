// FAMILY-TREE-1: the drawer of family trees and reader of GEDCOM files (ui/vendor/topola). Rebuild from an empty folder:
//   npm i --ignore-scripts topola@4.4.1 d3-selection@3.0.1 d3-transition@3.0.2 esbuild@0.28.2
//   npm pack topola@4.4.1                (integrity below, from the npm registry)
//   node <repo>/apps/athena-aegis/scripts/build-topola.mjs <that folder>
// Its own looks are left out: the cards of the page are drawn by ui/family-chart.mjs.
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const from = resolve(process.argv[2] ?? "."), out = fileURLToPath(new URL("../ui/vendor/topola/", import.meta.url)), { build } = createRequire(join(from, "x.js"))("esbuild");
const INTEGRITY = "vJi0j9qx5mlKt1F8A5xqJWPinqTpDBuuOOIaj5+T9OWWwlrAKu5nxdOtzyEFKywWDp7hHvAuq6b1JTfjCZhbfg==";
if (createHash("sha512").update(readFileSync(join(from, "topola-4.4.1.tgz"))).digest("base64") !== INTEGRITY) throw new Error("this is not topola 4.4.1 as npm serves it");
const part = name => join(from, "node_modules", name), D3 = ["d3-color", "d3-dispatch", "d3-ease", "d3-interpolate", "d3-selection", "d3-timer", "d3-transition"];
const banner = "/*! Topola 4.4.1 | Apache-2.0 | Przemek Wiech, https://github.com/PeWu/topola | bundled with parts of D3 | ISC | Copyright 2010-2026 Mike Bostock | see LICENSE */";
mkdirSync(out, { recursive: true });
await build({ stdin: { contents: `export { createChart, serializeStandaloneSvg } from "topola/core";
export { createModelGraph } from "topola/model";
export { gedcomToModel } from "topola/gedcom";`, resolveDir: from }, bundle: true, minify: true, format: "esm", legalComments: "none", banner: { js: banner }, outfile: join(out, "topola.min.js"), logLevel: "warning" });
const version = name => JSON.parse(readFileSync(join(part(name), "package.json"), "utf8")).version;
writeFileSync(join(out, "LICENSE"), [`Topola ${version("topola")}, https://github.com/PeWu/topola\n\n${readFileSync(join(part("topola"), "LICENSE"), "utf8").trim()}`, `${D3.map(name => `${name} ${version(name)}`).join(", ")}, https://github.com/d3\n\n${readFileSync(join(part("d3-selection"), "LICENSE"), "utf8").trim()}\n\nd3-ease also:\n\n${readFileSync(join(part("d3-ease"), "LICENSE"), "utf8").trim()}`].join("\n\n----------------------------------------\n\n") + "\n");
const hash = name => createHash("sha256").update(readFileSync(join(out, name))).digest("hex");
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "topola 4.4.1, bundled by scripts/build-topola.mjs", files: Object.fromEntries(["topola.min.js", "LICENSE"].map(name => [name, hash(name)])) }, null, 1) + "\n");
