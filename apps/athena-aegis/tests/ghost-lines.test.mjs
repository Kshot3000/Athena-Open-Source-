import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ghostLines } from "../ui/ghost-lines.mjs";

const node = () => ({ dataset: {}, style: { set: {}, setProperty(name, value) { this.set[name] = value; } }, attributes: {}, children: [], setAttribute(name, value) { this.attributes[name] = value; }, append(...more) { this.children.push(...more); } }), document = { createElement: node };
const LOOKS = ["code", "slide", "paper", "page", "few", "table", "board", "deck", "rows", "games"];
test("GHOST-LINES-1: every look has its pieces, no words, and is hidden from a screen reader", () => {
  for (const look of LOOKS) { const made = ghostLines(document, look); assert.equal(made.dataset.look, look); assert.equal(made.attributes["aria-hidden"], "true"); assert.ok(made.children.length > 2, look); assert.ok(made.children.every(({ textContent }) => textContent === undefined), look); }
});
test("GHOST-LINES-1: the wave is a swell with no figure or word in it, and rows come in the number asked for", () => {
  assert.doesNotMatch(ghostLines(document, "wave").innerHTML, /<text|<title/); assert.equal(ghostLines(document, "rows", 7).children.length, 7); assert.equal(ghostLines(document, "games", 9).children.length, 9);
});
test("GHOST-LINES-1: the board is a real crossword, one letter to a square", () => {
  const places = ghostLines(document, "board").children.map(({ style, dataset }) => [style.gridArea, dataset.letter]); assert.equal(new Set(places.map(([place]) => place)).size, places.length); assert.equal(places.length, 6 + 5 + 3 + 4 + 5 - 4);
});
test("GHOST-LINES-1: nothing moves where less motion is asked for, and only transform, opacity and the drawing of a line move", () => {
  const css = readFileSync(new URL("../ui/dialogs.css", import.meta.url), "utf8"), part = css.slice(css.indexOf("/* GHOST-LINES-1")), still = part.slice(0, part.indexOf("@media (prefers-reduced-motion:no-preference)"));
  assert.ok(!/animation/.test(still)); for (const [, frames] of part.matchAll(/@keyframes ghost-\w+ \{(.+)\}/g)) for (const [, name] of frames.matchAll(/[{;]([a-z-]+):/g)) assert.ok(["transform", "opacity", "scale", "stroke-dashoffset"].includes(name), name);
});
test("FIRST-LIGHT-1: every page named there has its canvas, and nothing else is masked", () => {
  const css = readFileSync(new URL("../ui/dialogs.css", import.meta.url), "utf8"), html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), named = [.../dialog\.pulse>canvas:is\(([^)]+)\):not\(\[width\]\)/.exec(css)[1].matchAll(/\[(data-\w+)\]/g)].map(([, name]) => name);
  assert.equal(named.length, 9); for (const name of named) assert.match(html, new RegExp(`<canvas ${name}="canvas"`), name);
});
