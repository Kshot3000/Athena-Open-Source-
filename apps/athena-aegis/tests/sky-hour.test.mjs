// SKY-HOUR-1: the sky over Olympus follows the owner's real day.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PLAIN, easeSky, lightOf, moonSpot, readSky } from "../ui/sky-hour.mjs";

const CHICAGO = { name: "Chicago", lat: 41.85, lon: -87.65, zone: "America/Chicago" };
const at = async (iso, place = CHICAGO) => (await readSky({ place: () => place, now: () => new Date(iso) }))();
const bright = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;

test("deep night is the night it always was", () => {
  const night = lightOf(-40, false);
  assert.deepEqual([night.low, night.blush, night.high, night.stars], [PLAIN.low, PLAIN.blush, PLAIN.high, 1]);
});

test("the light is warm at sunrise and sunset, violet at dusk and blue by day", () => {
  for (const morning of [true, false]) {
    const [r, , b] = lightOf(-1, morning).low; assert.ok(r > b * 1.5, "warm");
  }
  const dusk = lightOf(-10, false).blush; assert.ok(dusk[2] > dusk[0] && dusk[0] > dusk[1], "violet");
  const noon = lightOf(40, false).low; assert.ok(noon[2] > noon[1] && noon[1] > noon[0], "blue");
  assert.notEqual(lightOf(-1, true).sun, lightOf(-1, false).sun, "it goes down on the other side of the temple");
});

test("the sky never jumps and never gets too bright for the words on it", () => {
  for (const morning of [true, false]) for (let alt = -30; alt < 70; alt += .25) {
    const now = lightOf(alt, morning), next = lightOf(alt + .25, morning);
    for (const part of ["low", "blush", "high"]) now[part].forEach((n, i) => assert.ok(Math.abs(n - next[part][i]) < .03, `${part} at ${alt}`));
    assert.ok(bright(now.low) < .42 && bright(now.blush) < .20, `${alt}: ${bright(now.low)}`);
    assert.ok(now.stars >= .4 && now.stars <= 1);
  }
});

test("the Moon has its true shape and is lit from the side of the Sun", async () => {
  // 23 December 2026, 19:28 CST is the full Moon; 7 January 2027 is the new one.
  const full = await at("2026-12-24T01:28:00Z");
  assert.equal(full.name, "full Moon"); assert.ok(full.lit > .99 && full.sunward[2] > .99, "lit from behind the owner");
  const young = await at("2027-01-11T00:10:00Z");
  assert.equal(young.name, "waxing crescent"); assert.ok(young.lit < .2 && young.sunward[2] < -.6);
  assert.ok(young.sunward[0] > 0, "in the evening its light comes from the right, where the Sun went down");
  const old = await at("2027-01-04T12:30:00Z");
  assert.equal(old.name, "waning crescent"); assert.ok(old.sunward[0] < 0, "in the morning from the left");
  assert.equal(full.face.length, 9);
  // Its near side looks at the Earth: the middle of the map points this way, give or take its small nod.
  assert.ok(full.face[8] > .98);
});

test("the Moon is there when it is up outside, and pale by day", async () => {
  assert.equal((await at("2026-12-23T18:00:00Z")).moon, 0, "at noon the full Moon is below the horizon");
  assert.ok((await at("2026-12-24T03:00:00Z")).moon > .99);
  const day = await at("2026-12-18T21:00:00Z"); assert.ok(day.alt > 5 && day.moon > .2 && day.moon < .7, `${day.moon}`);
});

test("the owner's own place counts, and without one the city of the time zone", async () => {
  const sydney = { name: "Sydney", lat: -33.87, lon: 151.2, zone: "Australia/Sydney" }, when = "2026-12-23T09:10:00Z";
  assert.notDeepEqual((await at(when)).low, (await at(when, sydney)).low);
  assert.equal((await at(when, sydney)).south, true);
  assert.ok((await readSky({ place: () => null, now: () => new Date(when) }))().name);
});

test("the Moon rises on one side of Athena, stands over her and sets on the other, always in the free sky", () => {
  const room = { left: 1200, right: 1370, top: 40, bottom: 290 }, r = 26;
  const spots = [[2, 90], [30, 120], [65, 180], [30, 240], [2, 270]].map(([alt, az]) => moonSpot({ alt, az }, room, r));
  for (const { x, y } of spots) assert.ok(x - r >= 1200 - .01 && x + r <= 1370 + .01 && y - r >= 40 - .01 && y + r <= 290 + .01);
  assert.ok(spots[0].x < spots[2].x && spots[2].x < spots[4].x && spots[2].y < spots[1].y && spots[1].y < spots[0].y);
  const south = moonSpot({ alt: 2, az: 90, south: true }, room, r);
  assert.ok(south.x > spots[2].x, "south of the equator it comes up on the right");
});

test("a change comes softly", () => {
  const goal = { ...lightOf(-1, false), moon: 1, face: [1], name: "full Moon" }, half = easeSky({ ...PLAIN }, goal, .5);
  assert.equal(half.moon, .5); assert.equal(half.low[0], goal.low[0] / 2); assert.equal(half.name, "full Moon");
});

test("it asks nothing of the internet and is only read when it can be seen", async () => {
  const [hour, olympus, app] = await Promise.all(["sky-hour.mjs", "olympus.mjs", "app.js"].map(name => readFile(new URL(`../ui/${name}`, import.meta.url), "utf8")));
  assert.doesNotMatch(hour, /fetch\(|https?:/u);
  assert.match(olympus, /if \(!document\.hidden\) readHour\(read\)/u);
  assert.match(app, /skyPlace:math=>/u);
});
