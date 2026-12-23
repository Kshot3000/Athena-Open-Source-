// VIEW-FRAME-1: every full-screen view has the same frame.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BESIDE, topView } from "../ui/view-frame.mjs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");
const html = read("index.html"), css = read("view-frame.css");

test("every full-screen view has a bar with one button that leads back", () => {
  const views = [...html.matchAll(/<dialog id="([\w-]+)" class="(?:pulse|world)[ "][\s\S]*?<\/dialog>/g)];
  assert.ok(views.length >= 30, `${views.length} views`);
  for (const [text, id] of views) assert.equal([...text.matchAll(/class="pulse-close"|data-w="close"/g)].length, 1, id);
});

test("Escape is for the last view, unless a dialog blocks the page", () => {
  const sky = { open: true }, chess = { open: true }, shut = { open: false };
  assert.equal(topView([sky, chess, shut], null), chess);
  assert.equal(topView([sky], {}), null);
  assert.equal(topView([shut], null), null);
});

test("the frame takes its colours and sizes from the design system", () => {
  assert.ok(css.includes(`@media ${BESIDE.replace(": ", ":")}`), "the same width in the code and the styles");
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(/i);
  const known = read("design.css") + css;
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(known.includes(`${name}:`), name);
});
