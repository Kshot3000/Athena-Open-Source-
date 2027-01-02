import assert from "node:assert/strict";
import test from "node:test";
import { wideOnes } from "../ui/full-rows.mjs";

test("FULL-ROWS-1: with the wide cards every row of a shelf is full", () => {
  assert.deepEqual(wideOnes(11, 3), [0]); assert.deepEqual(wideOnes(13, 3), [0, 3]); assert.deepEqual(wideOnes(13, 4), [0, 5, 6]); assert.deepEqual(wideOnes(7, 2), [0]);
  for (let columns = 2; columns < 8; columns++) for (let count = 1; count < 30; count++) {
    const wide = new Set(wideOnes(count, columns)); if (!wide.size) continue;
    let row = 0; for (let at = 0; at < count; at++) { const needs = wide.has(at) ? 2 : 1; assert.ok(row + needs <= columns, `${count} in ${columns}: card ${at} fits its row`); row = (row + needs) % columns; }
    assert.equal(row, 0, `${count} in ${columns}: the last row is full`);
  }
});
test("nothing is wide where no row has a hole, in one column, or where there are too few cards", () => { for (const [count, columns] of [[9, 3], [5, 1], [1, 3], [0, 3], [5, 4], [2, 4]]) assert.deepEqual(wideOnes(count, columns), [], `${count} in ${columns}`); });
