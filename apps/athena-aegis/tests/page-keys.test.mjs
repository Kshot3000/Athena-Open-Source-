// PAGE-KEYS-1: PageDown and the arrows move the part that is longer than the window.
import { test } from "node:test";
import assert from "node:assert/strict";
import { stepOf } from "../ui/page-keys.mjs";

test("a page key leaves the last lines in sight, an arrow goes a line or two, Home and End go all the way", () => {
  assert.equal(stepOf("PageDown", 800), 700); assert.equal(stepOf("PageUp", 400), 350); assert.equal(stepOf("PageDown", 2000), 1880);
  assert.equal(stepOf("ArrowDown", 800), 48); assert.equal(stepOf("End", 800), Infinity); assert.equal(stepOf("Home", 800), Infinity);
});
