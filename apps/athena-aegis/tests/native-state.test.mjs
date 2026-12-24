// PAINT-STATE-1: a command that asks for a state the app never set up fails
// only when it is called, and no unit test of the module notices. Painting was
// broken this way from the day it came in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { KINDS } from "../ui/studio-source.mjs";

const folder = new URL("../src-tauri/src/", import.meta.url);
const files = readdirSync(folder, { recursive: true }).filter(name => name.endsWith(".rs"))
  .map(name => ({ name: String(name).replace(/\\/g, "/").replace(/\.rs$/, ""), text: readFileSync(new URL(String(name).replace(/\\/g, "/"), folder), "utf8") }));

test("every state a command asks for is set up when the app starts", () => {
  // "pictures::Painter": the module is the file's, unless the type names it.
  const full = (said, file) => { const type = said.replace(/^(?:crate|super|self)::/, ""), parts = type.split("::"); return parts.length > 1 ? parts.slice(-2).join("::") : file === "lib" || type === "AppState" ? type : `${file}::${type}`; };
  const asked = new Set(), ready = new Set();
  for (const { name, text } of files) {
    for (const [, type] of text.matchAll(/\bState<'_,\s*([\w:]+)/g)) asked.add(full(type, name));
    for (const [, type] of text.matchAll(/\.manage\(\s*([\w:]+?)(?:::(?:default|new)\(|\()/g)) ready.add(full(type, name));
  }
  assert.ok(asked.size >= 7 && asked.has("pictures::Painter"), [...asked].join());
  const last = type => type.split("::").at(-1);
  // The updater's module sits inside updates.rs, so its two are matched by name.
  const missing = [...asked].filter(type => !ready.has(type) && !(type.startsWith("updates::") && [...ready].some(one => one.startsWith("signed::") && last(one) === last(type))));
  assert.deepEqual(missing, []);
});

test("everything Studio makes may be saved", () => {
  const list = /const KINDS[^;]+;/.exec(files.find(file => file.name === "made_file").text)[0], known = [...list.matchAll(/\("([\w-]+)",/g)].map(hit => hit[1]);
  for (const { ext } of Object.values(KINDS)) assert.ok(known.includes(ext), ext);
});
