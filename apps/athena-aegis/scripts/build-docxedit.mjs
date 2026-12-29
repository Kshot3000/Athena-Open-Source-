// WRITER-1: the engine that opens, shows, changes and saves Word files (ui/vendor/docxedit). Rebuild from an empty folder:
//   npm i --ignore-scripts @docx-editor.dev/core@2.46.0 esbuild@0.28.2
//   npm pack @docx-editor.dev/core@2.46.0      (integrity below, from the npm registry)
//   node <repo>/apps/athena-aegis/scripts/build-docxedit.mjs <that folder>
//
// Only the Apache-2.0 engine is taken. The project's Pro, PDF and telemetry packages have
// another licence and are not used. These places are changed while it is bundled, and the
// build fails when one is not found. The first two because the app's own rules would stop them:
//   - a picture is shown as a data: address instead of a blob: one
//   - a link in a document asks the page (event "athena:doc-link") and opens no window
// The others let a phone show the words at a size to read (ui/writer-phone.mjs). They change only
// where things are drawn, while globalThis.athenaPhonePage is set, and never the document:
//   - the page is as wide as the phone, with small margins
//   - columns of a newspaper stand under each other
//   - a table, and a picture in the words, are no wider than that page
//   - indents and tab stops that were made for paper come closer
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const from = resolve(process.argv[2] ?? "."), out = fileURLToPath(new URL("../ui/vendor/docxedit/", import.meta.url)), { build } = createRequire(join(from, "x.js"))("esbuild");
const INTEGRITY = "g4+Sx7uLhDcktzqGAVq48/0SvoOOBPrlOqngTKdZXR+E6y/16/9qQDKgkVdik0UogM0Dk3Y4i4qO9A5YLsVvKA==";
if (createHash("sha512").update(readFileSync(join(from, "docx-editor.dev-core-2.46.0.tgz"))).digest("base64") !== INTEGRITY) throw new Error("this is not @docx-editor.dev/core 2.46.0 as npm serves it");
const part = name => join(from, "node_modules", name);
const CHANGES = [
  [/return URL\.createObjectURL\(new Blob\(\[(\w+)\],\{type:(\w+)\}\)\)/g, (_, bytes, type) => `return ((b,t)=>{let s="";for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return "data:"+t+";base64,"+btoa(s)})(${bytes},${type})`],
  [/(\w+)\.open\((\w+)\.href,"_blank","noopener,noreferrer"\)/g, (_, view, link) => `${view}.dispatchEvent(new ${view}.CustomEvent("athena:doc-link",{detail:${link}.href}))`],
  [/function (\w+)\(e,t\)\{let\{leftTwips:\w+,rightTwips:\w+,topTwips:\w+,gutterTwips:\w+\}=e\.margins/g, (all, name) => `function ${name}(e,t){let g=${name}Real(e,t);return globalThis.athenaPhonePage?.page(g)??g}${all.replace(name, `${name}Real`)}`],
  [/(function \w+\(e,t\)\{)(let \w+=Math\.max\(\w+,t\),\w+=Math\.max\(1,Math\.min\(12,Math\.floor\(e\.count\)\)\))/g, (_, head, rest) => `${head}if(globalThis.athenaPhonePage)e={...e,count:1,definitions:[]};${rest}`],
  [/(layoutFixed\?\w+\(\w+,\w+,\(\)=>)(\w+\(\w+,\w+,\w+\))(\):yield\*[^;]+;)return (\w+\.set\(\w+,\{contentWidthPt:(\w+),widths:(\w+)\}\),\w+)\}/g, (_, head, least, rest, keep, room, widths) => `${head}${least}${rest}return ${widths}=globalThis.athenaPhonePage?.table(${widths},${room},()=>${least})??${widths},${keep}}`],
  [/(inlineDrawing:Object\.freeze\(\{drawingNodeId:\w+\.id,ownerPartName:\w+\.ownerPartName,projection:)(\w+),/g, (_, head, picture) => `${head}globalThis.athenaPhonePage?.picture(${picture})??${picture},`],
  [/let (\w+)=(\w+)\?\{left:\2\.indent\.left[^}]*\}:\s*\{left:\w+\.left,right:\w+\.right,hanging:\w+,firstLine:\w+\}/g, (all, indent, item) => `${all},phone=(${indent}=globalThis.athenaPhonePage?.indent(${indent},t,${item})??${indent})`],
  [/(function \w+\(e,t\)\{)(let \w+=e\.indent\.left,\w+=e\.indent\.hanging,\w+=\w+>0\?-\w+:e\.indent\.firstLine)/g, (_, head, rest) => `${head}e=globalThis.athenaPhonePage?.item(e)??e;${rest}`],
  [/(function \w+\(e,t,n=\w+,r=Number\.POSITIVE_INFINITY\)\{)(let \w+=\w+\(e\)\?Math\.max\(\w+\(e,t\),0\):0,\w+=e\.indent\.left)/g, (_, head, rest) => `${head}e=globalThis.athenaPhonePage?.item(e)??e;${rest}`],
  [/,(\w+)=(\w+\(\w+\(\w+\),n\))(,\w+=\w+\?\w+\.styleId:)/g, (_, tabs, made, rest) => `,${tabs}=globalThis.athenaPhonePage?.tabs(${made},t)??${made}${rest}`],
], found = CHANGES.map(() => 0);
const changes = { name: "athena", setup({ onLoad }) { onLoad({ filter: /@docx-editor\.dev[\\/]core[\\/]dist[\\/].*\.js$/ }, ({ path }) => {
  let contents = readFileSync(path, "utf8"); CHANGES.forEach(([form, to], at) => { contents = contents.replace(form, (...hit) => { found[at]++; return to(...hit); }); }); return { contents, loader: "js" }; }); } };
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const { metafile } = await build({ stdin: { contents: `export { createDocxEditor } from "@docx-editor.dev/core/editor";`, resolveDir: from, sourcefile: "docxedit.mjs" }, bundle: true, minify: true, splitting: true, format: "esm", legalComments: "none", define: { "process.env.NODE_ENV": '"production"' }, plugins: [changes],
  banner: { js: "/*! DOCX Editor core 2.46.0 | Apache-2.0 | Copyright 2026 Eigenpal, Inc. | https://github.com/eigenpal/docx-editor | bundled and changed in a few places by scripts/build-docxedit.mjs | see LICENSE */" }, outdir: out, entryNames: "docxedit", chunkNames: "part-[hash]", metafile: true, logLevel: "warning" });
if (found.some(count => count !== 1)) throw new Error(`the places to change were found ${found} times, not once each`);
copyFileSync(join(part("@docx-editor.dev/core"), "dist", "editor.css"), join(out, "docxedit.css"));
// The licence of every package that is in the bundle, and what the engine's own notices say.
const names = [...new Set(Object.keys(metafile.inputs).map(path => /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(path)?.[1]).filter(Boolean))].sort((a, b) => b.startsWith("@docx") - a.startsWith("@docx") || a.localeCompare(b));
const texts = names.map(name => { const about = JSON.parse(readFileSync(join(part(name), "package.json"), "utf8")), file = readdirSync(part(name)).find(file => /^licen[cs]e/i.test(file)); if (!file && name !== "@nodable/entities") throw new Error(`${name} brings no licence text`);
  // Its package.json says MIT, by Amit Gupta, who also wrote fast-xml-parser, whose text it has here.
  if (!file) return `${name} ${about.version} (${about.license}), by Amit Gupta, https://github.com/nodable/val-parsers\n\nThe package brings no licence file. The MIT text of fast-xml-parser, by the same author, stands in this file.`; return `${name} ${about.version} (${about.license})\n\n${readFileSync(join(part(name), file), "utf8").trim()}`; });
const core = part("@docx-editor.dev/core"); texts.push(readFileSync(join(core, "THIRD_PARTY_NOTICES.md"), "utf8").trim()); if (existsSync(join(core, "licenses"))) for (const file of readdirSync(join(core, "licenses")).sort()) texts.push(`${file}\n\n${readFileSync(join(core, "licenses", file), "utf8").trim()}`);
writeFileSync(join(out, "LICENSE"), texts.join("\n\n----------------------------------------\n\n") + "\n");
const files = readdirSync(out).sort(); writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "@docx-editor.dev/core 2.46.0, bundled by scripts/build-docxedit.mjs", files: Object.fromEntries(files.map(name => [name, createHash("sha256").update(readFileSync(join(out, name))).digest("hex")])) }, null, 1) + "\n");
console.log(names.join(", "), files.length, "files");
