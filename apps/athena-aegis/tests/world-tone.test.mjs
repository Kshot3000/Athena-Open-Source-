// EARTH-3: the close-ups take the colours of the Earth around them.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { readTone, toneTile, watery } from "../ui/world-tone.mjs";

const W = 512, H = 256;
/** tone.webp as pixels: 128 is "leave it", 170 is twice as bright, 86 half. */
function maps({ land = [128, 128, 128], sea = [128, 128, 128], near = 255, ground = [198, 168, 126] } = {}) {
  const pixels = new Uint8ClampedArray(W * H * 4 * 4).fill(255);
  for (let i = 0; i < W * H; i++) { pixels.set(land, i * 4); pixels.set(sea, (W * H + i) * 4); pixels.set([near, near, near], (2 * W * H + i) * 4); pixels.set(ground, (3 * W * H + i) * 4); }
  return readTone(pixels);
}
const tile = (r, g, b) => { const data = new Uint8ClampedArray(256 * 256 * 4); for (let i = 0; i < 256 * 256; i++) data.set([r, g, b, 255], i * 4); return data; };
const middle = data => [...data.subarray((128 * 256 + 128) * 4, (128 * 256 + 128) * 4 + 4)];

test("land and sea are repainted each in its own way", () => {
  const tone = maps({ land: [86, 128, 170], sea: [128, 128, 170] });
  assert.deepEqual(middle(toneTile(tile(200, 100, 60), 5, 3, 3, tone)), [100, 100, 120, 255]);
  assert.deepEqual(middle(toneTile(tile(15, 28, 50), 5, 3, 3, tone)), [15, 28, 100, 255]);
  // A dark blue shadow far from any sea is not water.
  assert.deepEqual(middle(toneTile(tile(20, 28, 50), 5, 3, 3, maps({ land: [86, 128, 86], near: 0 }))), [10, 28, 25, 255]);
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

test("burnt sand takes the colour of the ground, its brightness and what grows on it stay", () => {
  const tone = maps({ land: [112, 102, 108] }), paint = colour => middle(toneTile(tile(...colour), 6, 3, 3, tone)), yellow = paint([255, 255, 130]), pink = paint([255, 250, 225]);
  for (const [r, g, b] of [yellow, pink]) assert.ok(Math.abs(g / r - 168 / 198) < 0.06 && Math.abs(b / r - 126 / 198) < 0.12, `${r} ${g} ${b}`);
  assert.ok(pink[0] > yellow[0] + 10, "one dune still differs from the next");
  const [r, g, b] = paint([73, 82, 69]); assert.ok(g > r * 1.2 && g > b * 1.4, "fields along the Nile stay green");
  const reef = paint([178, 225, 205]); assert.ok(reef[2] > reef[0] * 1.2 && reef[2] > reef[1] * 0.9, "a reef stays blue-green");
  // Where the pictures are not burnt, nothing of this happens.
  assert.deepEqual(middle(toneTile(tile(200, 180, 60), 6, 3, 3, maps())), [200, 180, 60, 255]);
});

test("the map is there, and a wrong one is refused", () => {
  assert.ok(existsSync(new URL("../ui/vendor/earth/tone.webp", import.meta.url)));
  assert.throws(() => readTone(new Uint8ClampedArray(4)), /not the expected size/);
});

test("the bundled Cesium still tells which squares are on screen", () => {
  // world-globe.mjs needs it to bring the close-ups in only when they cover the whole view.
  assert.match(readFileSync(new URL("../ui/vendor/cesium/index.js", import.meta.url), "utf8"), /\._tilesToRender\b/);
});

test("the lights of the night are as bright close by as from afar (WORLD-LOOK-1)", async () => {
  const { nightLight } = await import("../ui/world-globe.mjs");
  // Cesium leaves three tenths of the picture's light from `whole` outward and all of it from `none` inward.
  const seen = far => nightLight(far, 10e6, 20e6) * (1 - 0.7 * Math.min(1, Math.max(0, (far - 10e6) / 10e6)));
  for (const far of [6.4e6, 9e6, 12e6, 16e6, 20e6, 30e6]) assert.ok(Math.abs(seen(far) - 0.525) < 1e-9, `${far}`);
  assert.equal(nightLight(24e6, 10e6, 20e6).toFixed(2), "1.75");
});
