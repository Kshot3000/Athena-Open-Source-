import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readingSaid } from "../ui/body-numbers.mjs";
import { plainSum } from "../ui/plain-sums.mjs";
import { layScale, readScale } from "../ui/scale-answer.mjs";

const first = (text, tag = "en-US") => readingSaid(text, tag)?.split("\n\n")[0] ?? "", read = (text, tag) => { const said = first(text, tag), got = readScale(said); if (got) assert.equal(got.parts.map(({ text }) => text).join(""), said, text); return got; };
const tone = (text, tag) => read(text, tag)?.tone ?? null;

test("SCALE-CARD-1: every blood pressure she explains stands on the scale, and the scale says what she says", () => {
  for (const [said, expected] of [["115 over 75", "good"], ["122 over 78", "raised"], ["120 over 80", "high"], ["135 over 70", "high"], ["118 over 92", "more"], ["150 over 95", "more"], ["85 over 55", "low"], ["185 over 100", "most"], ["170 over 122", "most"]]) assert.equal(tone(`my blood pressure is ${said}`), expected, said);
  for (let high = 72; high < 200; high += 3) for (let low = 42; low < Math.min(high, 130); low += 3) { const said = first(`my blood pressure is ${high} over ${low}`); assert.ok(readScale(said), said); }
});
test("SCALE-CARD-1: pulse, oxygen, fever and sugar", () => {
  for (const rate of [60, 72, 100]) assert.equal(tone(`is ${rate} a good heart rate`), "good"); assert.equal(tone("is a heart rate of 110 high"), "raised");
  assert.equal(tone("my oxygen is 97"), "good"); assert.equal(tone("my oxygen is 93"), "raised"); assert.equal(tone("my oxygen is 91"), "more");
  assert.equal(tone("is 98.6 normal"), "good"); assert.equal(tone("is 101 a fever"), "high"); assert.equal(tone("is 103.5 a fever"), "more"); assert.equal(tone("is 38.5 a fever"), "high"); assert.equal(tone("is 99.5 a fever"), "raised");
  assert.equal(tone("my blood sugar is 110"), "good"); assert.equal(tone("my blood sugar is 150"), "raised"); assert.equal(tone("my blood sugar is 200"), "more"); assert.equal(tone("my fasting blood sugar is 110"), "raised"); assert.equal(tone("my blood sugar is 6.1", "en-GB"), "good");
});
test("SCALE-CARD-1: what has to be done now keeps its own look", () => {
  for (const text of ["my blood sugar is 45", "my oxygen is 85", "my blood pressure is 190 over 110 and my chest hurts", "my blood sugar is 320", "my heart rate is 110 and I feel faint"]) assert.equal(read(text), null, text);
});
test("SCALE-CARD-1: a BMI has one color, and words that do not fit the number get no scale", () => {
  const bmi = readScale(plainSum("bmi 5 foot 10, 180 pounds").replaceAll("**", "")); assert.equal(bmi.tone, "calm"); assert.deepEqual([...new Set(bmi.scales[0][0].zones.map(([, tone]) => tone))], ["calm", "good"]);
  assert.equal(readScale("150 over 95 is normal. Nothing to worry about."), null); assert.equal(readScale("102° is normal. Rest a little."), null);
});
test("SCALE-CARD-1: marker and borders stay on the scale, and the pictures are there", () => {
  for (const text of ["115 over 75", "199 over 119", "72 over 42"]) { const got = read(`my blood pressure is ${text}`); for (const [scale, value] of got.scales) { const { at, zones, ticks } = layScale(scale, value); assert.ok(at >= 0 && at <= 1); assert.equal(zones[0].from, 0); assert.equal(zones.at(-1).to, 1); zones.slice(1).forEach((zone, nr) => assert.equal(zone.from, zones[nr].to)); ticks.slice(1).forEach((tick, nr) => assert.ok(tick.at - ticks[nr].at > .07, "two numbers never touch")); } assert.ok(existsSync(new URL(`../ui/assets/${got.thing}.webp`, import.meta.url))); }
  for (const thing of ["track/sugar", "track/weight", "house/temperature"]) assert.ok(existsSync(new URL(`../ui/assets/${thing}.webp`, import.meta.url)), thing);
});
