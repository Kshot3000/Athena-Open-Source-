import { createHash } from "node:crypto";
import test from "node:test";
import { plainView } from "../ui/everyday-asks.mjs";
import { notOnGlobe } from "../ui/view-tool.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CENTER, EDGE_LY, GALAXY, JOURNEY, PLACES, SCALES, facing, factsOfPlace, farWords, findPlace, journeyLine, parseUniverseRequest, placeById, scaleById, tellOfPlace } from "../ui/universe-source.mjs";
import { flight, galaxyPoints, readEntries, webPoints } from "../ui/universe-scene.mjs";
import { parseSolarRequest, starAt } from "../ui/solar-source.mjs";

const url = name => new URL(`../ui/vendor/universe/${name}`, import.meta.url), entries = name => { const file = readFileSync(url(name)); return readEntries(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)); };
// The files count from the equator, the page from the plane of the planets.
const axes = [starAt(0, 0), starAt(90, 0), starAt(0, 90)], turned = at => [0, 1, 2].map(k => axes[0][k] * at[0] + axes[1][k] * at[1] + axes[2][k] * at[2]);
const long = at => Math.hypot(...at), angle = (a, b) => Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / long(a) / long(b)) * 180 / Math.PI, near = (got, want, off, what) => assert.ok(Math.abs(got - want) <= off, `${what}: ${got}, wanted ${want}`);

test("every place stands where the sky has it, at its distance", () => {
  for (const p of PLACES) { assert.ok(scaleById(p.scale), p.id); if (p.ly) near(long(p.at) / p.ly, 1, 1e-6, p.id); assert.ok(factsOfPlace(p.id).length >= 1 && tellOfPlace(p.id).length > 40, p.id); }
  near(placeById("proxima").ly, 4.25, 0.05, "Proxima"); near(placeById("andromeda").ly, 2.5e6, 1e5, "Andromeda"); near(long(CENTER), 26700, 700, "the middle of the Milky Way");
  near(angle(CENTER, GALAXY.north), 90, 0.2, "the middle lies in the plane of the Milky Way"); near(angle(placeById("sirius").at, placeById("betelgeuse").at), 27.1, 0.3, "Sirius to Betelgeuse in the sky");
  assert.ok(SCALES.every((s, i) => i < 2 || s.span > SCALES[i - 1].span) && EDGE_LY === 4.65e10);
  const { ra, dec, look } = placeById("andromeda"), flat = facing({ ra, dec, look }); near(long(flat), 1, 1e-9, "a direction"); near(angle(flat, starAt(ra, dec)), 180 - look.tilt, 1e-6, "Andromeda is seen from the side");
});
test("the star and galaxy files hold real neighbors", () => {
  const stars = entries("stars.bin"), galaxies = entries("galaxies.bin"), closest = (list, at) => { let best = Infinity; for (let i = 0; i < list.many; i++) best = Math.min(best, Math.hypot(...turned(list.at.subarray(i * 3, i * 3 + 3)).map((n, k) => n - at[k]))); return best; };
  assert.equal(stars.many, 16666); assert.equal(galaxies.many, 9680); assert.ok([...stars.at, ...galaxies.at].every(Number.isFinite));
  near(closest(stars, [0, 0, 0]), 4.3, 0.2, "no star nearer than the nearest"); near(closest(stars, placeById("sirius").at), 0, 0.2, "Sirius"); near(closest(stars, placeById("betelgeuse").at), 0, 12, "Betelgeuse");
  const words = readFileSync(url("LICENSE"), "utf8"); assert.match(words, /MIT/); assert.match(words, /Attribution-ShareAlike 4\.0/);
});
test("a flight starts and ends exactly, and goes out before it goes in", () => {
  for (const [way, from, to] of [[4.2, 0.01, 0.001], [2.5e6, 60, 1.5e5], [0, 5, 4e10], [1e-9, 3, 3]]) {
    const fly = flight(way, from, to), a = fly.at(0), b = fly.at(1); near(a.far / from, 1, 1e-6, "starts at its height"); near(b.far / to, 1, 1e-6, "ends at its height"); near(b.part, 1, 1e-6, "arrives"); if (way > 1) near(a.part, 0, 1e-6, "starts at home");
    for (let t = 0, last = -1e-9; t <= 1; t += 0.05) { const { part, far } = fly.at(t); assert.ok(Number.isFinite(far) && far > 0 && part >= last - 1e-9); last = part; }
  }
  assert.ok(flight(1000, 1, 1).at(0.5).far > 100, "a long way is flown from high up");
});
test("the drawn points are numbers, the same each time", () => {
  for (const make of [() => webPoints(3000, 200), () => galaxyPoints(3000)]) { const a = make(), b = make(); assert.ok(a.at.every(Number.isFinite) && a.look.every(Number.isFinite)); assert.deepEqual(a.at, b.at); }
  // Each knot is tied to the three nearest: the same web as when every list was sorted whole, sixteen times sooner.
  assert.equal(createHash("sha256").update(webPoints(3000, 200).at).digest("hex").slice(0, 12), "3bb066924048");
});
test("places are asked for by name, and the sky keeps its own asks", () => {
  for (const [text, want] of [["take me to a black hole", { place: "black-hole" }], ["Athena, can you show me the Milky Way please", { scale: "galaxy" }], ["fly to Andromeda", { place: "andromeda" }], ["explore the universe", { scale: "universe" }], ["take me to the nearest star", { place: "proxima" }], ["take me to Sirius", { place: "sirius" }], ["show me the Pillars of Creation", { place: "pillars" }]]) { assert.equal(parseSolarRequest(text), null, text); assert.deepEqual(parseUniverseRequest(text), want, text); }
  for (const text of ["show me Betelgeuse", "show me the stars", "what is a black hole", "explain the universe", "open the galaxy app", "visit my mom", "take me to Paris", "show me everything", "write a story about Andromeda", "show me my Samsung Galaxy"]) assert.equal(parseUniverseRequest(text), null, text);
  assert.deepEqual(findPlace("androm"), { place: "andromeda" }); assert.equal(findPlace("Narnia"), null);
  for (const p of PLACES) assert.deepEqual(findPlace(p.name), { place: p.id });
});
test("the journey goes outward and has a line for every stop", () => {
  for (const id of JOURNEY) assert.ok(journeyLine(id).length > 40, id); assert.equal(JOURNEY.at(-1), "universe");
  assert.match(farWords(2.5e6), /2\.5 million light years/); assert.doesNotMatch(PLACES.map(p => p.tell).join(" "), /[–—]/);
});

test("Andromeda with a capital is the galaxy, not the place in Indonesia", () => {
  for (const [ask, place] of [["Take me to Andromeda", "andromeda"], ["Fly me to Sirius", "sirius"], ["Take me to the Whirlpool Galaxy", "whirlpool"]]) assert.equal(parseUniverseRequest(plainView(ask))?.place, place, ask);
  for (const ask of ["Take me to Paris", "Take me to Orion, Michigan"]) assert.match(plainView(ask), /^\/world fly me to/, ask);
  assert.equal(notOnGlobe("Andromeda")?.view, "solar_system"); assert.equal(notOnGlobe("Paris"), null);
});
