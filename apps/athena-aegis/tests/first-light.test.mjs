// FIRST-LIGHT-1: the orb lights the stars once, when she opens.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LASTS, PATIENCE, createFirstLight } from "../ui/first-light.mjs";

const look = readFileSync(new URL("../ui/olympus.css", import.meta.url), "utf8");
/** A clock that is wound by hand. */
function stage() {
  const root = { dataset: {} }, due = new Map(); let count = 0;
  const light = createFirstLight(root, { wait: (then, after) => { due.set(++count, { then, after }); return count; }, stop: id => due.delete(id) });
  const pass = () => { const [[id, { then, after }]] = due; due.delete(id); then(); return after; };
  return { root, light, due, pass };
}

test("the stars wait for the orb, are lit, and the marks go", () => {
  const { root, light, due, pass } = stage();
  light.seen(true); assert.equal(root.dataset.dawn, "dark");
  light.seen(true); assert.equal(due.size, 1, "drawing the screen again does not start it again");
  light.lit(); assert.equal(root.dataset.dawn, "light");
  assert.equal(pass(), LASTS); assert.equal("dawn" in root.dataset, false); assert.equal(due.size, 0);
  light.seen(true); light.lit(); assert.equal("dawn" in root.dataset, false, "once for each start");
});

test("an orb that is there already, or never comes, holds nothing up", () => {
  const ready = stage(); ready.light.lit(); assert.equal("dawn" in ready.root.dataset, false);
  ready.light.seen(true); assert.equal(ready.root.dataset.dawn, "light");
  const slow = stage(); slow.light.seen(true); assert.equal(slow.pass(), PATIENCE); assert.equal(slow.root.dataset.dawn, "light");
  assert.ok(PATIENCE <= 800 && LASTS <= 3000);
});

test("leaving the home screen ends it for good", () => {
  for (const early of [true, false]) {
    const { root, light, due } = stage();
    if (!early) light.seen(true);
    light.seen(false); light.lit(); light.seen(true);
    assert.equal("dawn" in root.dataset, false); assert.equal(due.size, 0);
  }
});

test("the last star is out before the marks go", () => {
  const seconds = pattern => { const found = look.match(pattern); assert.ok(found, String(pattern)); return found.slice(1).map(Number); };
  const [step] = seconds(/data-dawn\][^{]*\{--after:calc\(var\(--rank,0\)\*(\.\d+)s\)\}/);
  const [flare] = seconds(/animation:dawn-star (\.\d+)s/), [name] = seconds(/animation:dawn-name (\.\d+)s/);
  const [star] = seconds(/\.oly-minor \.oly-star\{animation-delay:calc\(var\(--after\) \+ ([\d.]+)s/), [word] = seconds(/\.oly-minor \.oly-name\{animation-delay:calc\(var\(--after\) \+ ([\d.]+)s/);
  assert.ok(Math.max(star + flare, word + name) + 2 * step < LASTS / 1000);
});
