// LIBRARY-COVERS-1: every kind of book has a picture, the same book always the same one, made of numbers only.
import assert from "node:assert/strict";
import test from "node:test";
import { readShelf } from "../ui/book-shelf.mjs";
import { KINDS } from "../ui/library-catalog.mjs";
import { PLACE_CODES, coverPlan } from "../ui/library-covers.mjs";

test("every kind of the catalog has its own picture", () => assert.deepEqual([...PLACE_CODES].sort(), KINDS.map(kind => kind.code).sort()));
test("a picture is made of clean numbers, for many books of each kind", () => {
  for (const code of PLACE_CODES) for (let i = 0; i < 40; i++) { const plan = coverPlan(`g${i * 37}`, code); assert.ok(plan.shapes.length >= 2, code); for (const [depth, path] of plan.shapes) { assert.match(path, /^M[\dMmLlHhVvQqTtAaZz .-]+$/, `${code} ${depth}`); assert.ok(["0", "1", "2", "3", "light", "line", "ring"].includes(String(depth))); } if (plan.moon) assert.ok(plan.moon.every(Number.isFinite)); }
});
test("the same book looks the same every time, two novels do not", () => {
  assert.deepEqual(coverPlan("g1342", "n"), coverPlan("g1342", "n")); assert.notDeepEqual(coverPlan("g1342", "n").shapes, coverPlan("g84", "n").shapes);
  assert.deepEqual(coverPlan("g1", "?"), coverPlan("g1", "n"));
});
test("the light page is kept, and a shelf from before knows nothing of it", () => {
  assert.equal(readShelf('{"size":1.15,"light":true,"books":[]}').light, true); assert.deepEqual(readShelf('{"size":1.15,"light":"yes","books":[]}'), { v: 1, size: 1.15, books: [] });
});
