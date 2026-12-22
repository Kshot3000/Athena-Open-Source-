// ATHENA-WIND-1. The fixture is a real piece of NOAA's GFS forecast; the
// expected values were read from it with ECMWF's ecCodes library.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseWind, strongestWind, windAt, windScript } from "../ui/world-wind.mjs";
import { parseGlobeAsk, parseWorldCommand, parseWorldRequest } from "../ui/world-brief.mjs";

const file = new Uint8Array(readFileSync(new URL("./fixtures/gfs-jet-2026122218.grib2", import.meta.url)));
const EAST = [0.5473, 12.6473, 99.8473, -0.5527, 5.5473], NORTH = [5.8755, -45.4245, -19.9245, 2.9755, -3.9245], EAST_SUM = 994141.3;
const field = parseWind(file.slice().buffer, "jet");

test("a real forecast unpacks to the values ecCodes reads", () => {
  assert.equal(new Date(field.time).toISOString(), "2026-12-22T18:00:00.000Z");
  assert.equal(new Date(field.run).toISOString(), "2026-12-22T12:00:00.000Z");
  const points = [[0, 0], [38, 0], [50, 181], [90, 359], [180, 359]].map(([row, col]) => row * 360 + col);
  const near = (got, want) => got.forEach((value, i) => assert.ok(Math.abs(value - want[i]) < 1e-3, `${value} ${want[i]}`));
  near(points.map(i => field.u[i]), EAST); near(points.map(i => field.v[i]), NORTH);
  assert.ok(Math.abs(field.u.reduce((a, b) => a + b, 0) - EAST_SUM) < 5);
});

test("wind between grid points is blended, also across Greenwich and at the poles", () => {
  const u = new Float32Array(65_160), v = new Float32Array(65_160);
  u[90 * 360 + 359] = 10; u[90 * 360] = 20; v[90 * 360] = 4;
  assert.deepEqual(windAt({ u, v }, 0, -0.5), [15, 2]);
  assert.deepEqual(windAt({ u, v }, 0, 359.5), [15, 2]);
  for (const lat of [90, -90]) assert.ok(windAt(field, lat, 12.3).every(Number.isFinite));
});

test("the strongest wind is found and described in plain words", () => {
  const top = strongestWind(field);
  assert.deepEqual([top.lat, top.lon, Math.round(top.speed), top.from], [40, -179, 102, "west"]);
  assert.match(windScript(field, top, "over open water", field.time), /^This is the jet stream, about ten kilometres up, from NOAA's forecast for about now\. The strongest is 367 kilometres an hour, or 228 miles an hour, from the west, over open water\.$/);
  assert.match(windScript(field, top, "x", field.time + 86_400_000), /forecast for a day ago|forecast for 24 hours ago/);
});

test("a damaged or different file is refused, never drawn", () => {
  assert.throws(() => parseWind(file.slice().buffer, "wind"), /not the/);
  for (const size of [0, 10, 200, 60_000]) assert.throws(() => parseWind(file.slice(0, size).buffer, "jet"), /could not be read/);
  assert.throws(() => parseWind(new TextEncoder().encode("<html>no</html>".repeat(9)).buffer, "jet"), /not a GRIB/);
  // Whatever single byte of the headers is wrong, it ends in a refusal or in sane numbers.
  for (let i = 0; i < 220; i++) {
    const bent = file.slice(); bent[i] ^= 0xff;
    try { assert.ok(parseWind(bent.buffer, "jet").u.every(x => Math.abs(x) < 160)); } catch (error) { assert.match(error.message, /could not be read|Invalid|too large|length/, String(i)); }
  }
});

test("asking for the wind", () => {
  const wind = (layer, strongest = false) => ({ action: "wind", layer, strongest });
  assert.deepEqual(parseWorldCommand("show the wind"), wind("wind"));
  assert.deepEqual(parseWorldCommand("Show me the jet stream"), wind("jet"));
  assert.deepEqual(parseWorldCommand("where is the strongest wind right now?"), wind("wind", true));
  assert.deepEqual(parseWorldCommand("turn off the wind"), { action: "layer", layer: "wind", on: false });
  assert.equal(parseWorldRequest("show me the wind around the world")?.action, "command");
  assert.equal(parseWorldRequest("who sang wind of change"), null);
  assert.deepEqual(parseGlobeAsk("the jet stream")?.action, "find");
});
