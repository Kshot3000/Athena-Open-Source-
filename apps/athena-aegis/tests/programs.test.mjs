import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { PROGRAMS, parseProgramsRequest, programsAnswer } from "../ui/programs-source.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
test("PROGRAMS-1: the page and the app know the same programs, each with a page of its maker", () => {
  const rust = read("../src-tauri/src/programs.rs"), ids = [...rust.matchAll(/Program \{ id: "(\w+)", name: "([\w]+)"/g)].map(([, id, name]) => [id, name]);
  assert.deepEqual(ids, PROGRAMS.map(p => [p.id, p.name]));
  for (const p of PROGRAMS) { assert.match(p.page, /^https:\/\//); assert.ok(existsSync(new URL(`../ui/assets/programs/${p.id}.webp`, import.meta.url)), p.id); }
  const privacy = read("../ui/privacy.mjs"); for (const [, host] of rust.matchAll(/https:\/\/([\w.]+)\//g)) assert.ok(privacy.includes(`"${host}": [`), host);
});
test("PROGRAMS-1: asking opens the right card and never more than that", () => {
  for (const [ask, id, file] of [["get Krita", "krita", false], ["can you install audacity for me", "audacity", false], ["Athena, please download the GIMP", "gimp", false], ["install Kden Live on my pc", "kdenlive", false], ["open a photo in GIMP", "gimp", true], ["edit my song with audacity", "audacity", true], ["what free programs are there for drawing", "", false], ["open the creative programs", "", false], ["Krita installieren", "krita", false], ["Instala Krita", "krita", false], ["Installe Krita", "krita", false], ["Installa Krita", "krita", false], ["Instale Krita", "krita", false], ["find me a free program for video editing", "", false]]) assert.deepEqual(parseProgramsRequest(ask), { id, file }, ask);
  for (const ask of ["is krita better than photoshop", "how do I make a layer in GIMP", "open krita", "uninstall gimp", "get milk", "download the video editor", "what programs are on tv", "which apps are open", "edit my photo", "draw a cat", "what is audacity", "he had the audacity"]) assert.equal(parseProgramsRequest(ask), null, ask);
  assert.match(programsAnswer({ id: "krita", file: false }, true), /^Press Get it at Krita\./); assert.match(programsAnswer({ id: "", file: false }, false), /Windows PC only/);
});

test("each program stands under a picture of what it is for (PROGRAM-3D-1)", async () => {
  const { statSync } = await import("node:fs");
  for (const { id } of PROGRAMS) assert.ok(statSync(new URL(`../ui/assets/programs/${id}.webp`, import.meta.url)).size < 30_000, `${id}: scenes.py program-${id}, then pack.py into ui/assets/programs`);
});
