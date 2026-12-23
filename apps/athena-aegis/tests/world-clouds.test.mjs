// LIVE-CLOUDS-1: the satellites' picture becomes clouds in the right places.
import test from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { existsSync, readFileSync } from "node:fs";
import { COLUMNS, ROWS, clearAt, drawClouds, rowOf, unpackClouds } from "../ui/world-clouds.mjs";

const hour = Date.UTC(2026, 11, 22, 18), now = hour + 3_600_000;
const answer = (time, field) => { const head = new Uint8Array(8); new DataView(head.buffer).setBigUint64(0, BigInt(time), true); return new Uint8Array([...head, ...deflateSync(field)]); };
const run = steps => { let step; do step = steps.next(); while (!step.done); return step.value; };

test("an answer carries its hour, also as the plain list of numbers Windows sends", async () => {
  const field = new Uint8Array(ROWS * COLUMNS).fill(90), bytes = answer(hour, field);
  for (const form of [bytes, bytes.buffer, [...bytes]]) {
    const read = await unpackClouds(form, now);
    assert.equal(read.time, hour); assert.equal(read.field.length, field.length); assert.equal(read.field[12345], 90);
  }
  await assert.rejects(unpackClouds([], now), /without a picture/);
  await assert.rejects(unpackClouds(answer(0, field), now), /without their hour/);
  await assert.rejects(unpackClouds(answer(now + 9_000_000, field), now), /without their hour/);
  await assert.rejects(unpackClouds(answer(hour, field.subarray(1)), now), /incomplete/);
});

test("rows of the mosaic are found by latitude", () => {
  // Read from the latitudes inside NOAA's own file.
  assert.ok(Math.abs(rowOf(72.71541)) < 0.5); assert.ok(Math.abs(rowOf(-72.73677) - 2999) < 0.5);
  assert.ok(Math.abs(rowOf(0) - 1499.8) < 1);
});

test("the clear view follows the month and the hour, round midnight too", () => {
  assert.deepEqual(clearAt(Date.UTC(2026, 11, 22, 18)), { month: 12, first: 3, second: 0, share: 0 });
  assert.deepEqual(clearAt(Date.UTC(2026, 6, 5, 21)), { month: 7, first: 3, second: 0, share: 0.5 });
  assert.deepEqual(clearAt(Date.UTC(2026, 0, 1, 7, 30)), { month: 1, first: 1, second: 2, share: 0.25 });
});

test("cold is cloud only where the clear ground is warmer", () => {
  // Clear ground: 60 everywhere, but 140 in the northern half, as in a Siberian winter.
  const clear = { width: 20, height: 20, data: new Uint8Array(400) };
  for (let y = 0; y < 20; y++) clear.data.fill(y % 10 < 5 ? 140 : 60, y * 20, y * 20 + 20);
  const field = new Uint8Array(ROWS * COLUMNS).fill(140), W = 360, H = 180;
  field.fill(0, 1980 * COLUMNS, 2030 * COLUMNS);
  const cover = run(drawClouds({ time: hour, field }, clear, W, H)), at = (lat, lon) => cover[Math.floor(90 - lat) * W + Math.floor(lon + 180)];
  assert.equal(at(40.5, 100), 0, "cold ground is not a cloud");
  assert.ok(at(-20.5, 100) > 200, "the same cold over warm sea is");
  assert.ok(run(drawClouds({ time: hour, field: field.map(() => 66) }, clear, W, H)).every(v => v < 3), "a little colder is noise");
  assert.equal(at(85.5, 0), 0); assert.equal(at(-85.5, 0), 0);
  assert.ok(at(-68.5, 0) > 0 && at(-68.5, 0) < 255, "fades out where the satellites stop seeing");
  assert.equal(at(-34.5, 0), 0, "nothing is made up where nothing was seen");
});

test("each month has its clear view", () => {
  for (let month = 1; month <= 12; month++) assert.ok(existsSync(new URL(`../ui/vendor/earth/clear/${month}.webp`, import.meta.url)), String(month));
  assert.match(readFileSync(new URL("../ui/world-clouds-worker.mjs", import.meta.url), "utf8"), /cloudCover/);
});
