// EARTH-3: the close-ups take the colours of the Earth around them.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readTone, toneTile, watery } from "../ui/world-tone.mjs";

const W = 512, H = 256;
/** tone.webp as pixels: 128 is "leave it", 170 is twice as bright, 86 half. */
function maps({ land = [128, 128, 128], sea = [128, 128, 128], near = 255 } = {}) {
  const pixels = new Uint8ClampedArray(W * H * 3 * 4).fill(255);
  for (let i = 0; i < W * H; i++) { pixels.set(land, i * 4); pixels.set(sea, (W * H + i) * 4); pixels.set([near, near, near], (2 * W * H + i) * 4); }
  return readTone(pixels);
}
const tile = (r, g, b) => { const data = new Uint8ClampedArray(256 * 256 * 4); for (let i = 0; i < 256 * 256; i++) data.set([r, g, b, 255], i * 4); return data; };
const middle = data => [...data.subarray((128 * 256 + 128) * 4, (128 * 256 + 128) * 4 + 4)];

test("land and sea are repainted each in its own way", () => {
  const tone = maps({ land: [86, 128, 170], sea: [128, 128, 170] });
  assert.deepEqual(middle(toneTile(tile(200, 100, 60), 5, 3, 3, tone)), [100, 100, 120, 255]);
  assert.deepEqual(middle(toneTile(tile(15, 28, 50), 5, 3, 3, tone)), [15, 28, 100, 255]);
  // A dark blue shadow far from any sea is not water.
  assert.deepEqual(middle(toneTile(tile(20, 28, 50), 5, 3, 3, maps({ land: [86, 86, 86], near: 0 }))), [10, 14, 25, 255]);
  assert.ok(watery(15, 28, 50) === 1 && watery(27, 49, 46) === 0 && watery(242, 209, 135) === 0);
});

test("close by, a grey city keeps more of its own colour", () => {
  const tone = maps({ land: [86, 128, 128] }), red = level => middle(toneTile(tile(120, 120, 118), level, 3, 3, tone))[0];
  assert.equal(red(5), 60); assert.ok(red(8) > 65 && red(12) > 90);
});

test("the open sea shows the big Earth from afar, islands and coasts stay", () => {
  const open = water => ({ width: 8, height: 4, data: new Uint8Array(32).fill(water) }), tone = maps(), alpha = (colour, level, water) => middle(toneTile(tile(...colour), level, 3, 3, tone, open(water)))[3];
  assert.equal(alpha([16, 28, 50], 6, 255), 0); assert.equal(alpha([40, 48, 46], 6, 255), 0, "muddy water");
  assert.equal(alpha([16, 28, 50], 6, 0), 255, "a lake inland");
  assert.equal(alpha([27, 60, 40], 6, 255), 255, "woods on a small island"); assert.equal(alpha([180, 190, 185], 6, 255), 255, "a reef or a cloud");
  assert.equal(alpha([16, 28, 50], 12, 255), 255, "close by the photograph stays whole");
});

test("the map is there, and a wrong one is refused", () => {
  assert.ok(existsSync(new URL("../ui/vendor/earth/tone.webp", import.meta.url)));
  assert.throws(() => readTone(new Uint8ClampedArray(4)), /not the expected size/);
});
