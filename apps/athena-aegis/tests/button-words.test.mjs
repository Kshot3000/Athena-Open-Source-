// SAME-WORDS-1: what does the same has the same name in every tool (docs/GUI_BASE_DESIGN.md).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const named = name => [...page.matchAll(/<button([^>]*)>([^<]+)</g)].filter(([, , words]) => words.trim() === name);

test("a picture, a PDF and a fresh start have one name in all tools", () => {
  for (const old of ["Save as a picture", "Save as picture", "Save the picture", "Save as image"]) assert.equal(named(old).length, 0, `"${old}" is called "Save picture"`);
  assert.ok(named("Save picture").length >= 8);
  assert.ok(named("Save PDF").every(([, marks]) => marks.includes("data-pdf=")), "only PDF pages save a PDF that was opened");
  assert.ok(named("Start again").every(([, marks]) => marks.includes("data-play=")), "a tune starts again, what was made starts over");
});
test("the family tree names its own button", () => {
  const talk = readFileSync(new URL("../ui/family-talk.mjs", import.meta.url), "utf8"), [, told] = /open the page and choose ([^.]+)\./.exec(talk);
  assert.ok(named(told).some(([, marks]) => marks.includes("data-fam=")));
});
