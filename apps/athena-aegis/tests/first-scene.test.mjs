// WELCOME-1: where the words of the first minute stand.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROOM, placeUnder } from "../ui/first-scene.mjs";

const orb = (left, top, across) => ({ left, top, width: across, height: across, bottom: top + across });

test("the words stand right under the orb, in its middle", () => {
  assert.deepEqual(placeUnder(orb(521, 96, 364), { width: 1396, height: 889 }), { x: 703, top: 478 });
  assert.deepEqual(placeUnder(orb(95, 74, 200), { width: 390, height: 844 }), { x: 195, top: 292 });
});
test("without room, or before there is an orb, it stays the plain window", () => {
  assert.equal(placeUnder(orb(300, 100, 364), { width: 1000, height: 464 + 18 + ROOM - 1 }), null);
  assert.ok(placeUnder(orb(300, 100, 364), { width: 1000, height: 464 + 18 + ROOM }));
  assert.equal(placeUnder(orb(0, 0, 0), { width: 1000, height: 900 }), null);
  assert.equal(placeUnder(null, { width: 1000, height: 900 }), null);
});
test("the button that wakes her comes before what is known about the PC", () => {
  const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), window = page.slice(page.indexOf('id="first-run"'), page.indexOf("</dialog>", page.indexOf('id="first-run"')));
  const order = ["intro", "go", "facts", "extras", "files"].map(part => window.indexOf(`data-first="${part}"`));
  assert.ok(order[0] > 0); assert.deepEqual(order, [...order].sort((a, b) => a - b));
});
