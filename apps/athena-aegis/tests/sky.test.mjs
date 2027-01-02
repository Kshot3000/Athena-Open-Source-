// SKY-APP-1: the Night sky. Positions are checked against facts that do
// not come from this code: published event times, geometry, and values
// from astropy 7 (its built-in ephemeris and Hipparcos positions).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import * as S from "../ui/sky-math.mjs";
import { LORE } from "../ui/sky-lore.mjs";
import { phasePath } from "../ui/moon-shape.mjs";
import { barStart, figurePaths, reminderDraft, skyAnswer } from "../ui/sky-view.mjs";
import { framing, moonsView, starColor, telescope, throughAir } from "../ui/sky-scene.mjs";
import { magnify } from "../ui/sky-glass.mjs";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { READY_TOOLS } from "../ui/tool-library.mjs";

// Chicago, 2026-12-23 02:30 UTC, no refraction: name, altitude, azimuth.
const REFERENCE = [["Moon", 57.89, 106.01], ["Saturn", 39.38, 224.96], ["Uranus", 63.30, 137.12], ["Sirius", 9.41, 122.71], ["Capella", 62.46, 68.17], ["Deneb", 27.80, 307.44], ["Betelgeuse", 35.70, 115.49]];
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const chicago = S.placeFromZone("America/Chicago"), sydney = S.placeFromZone("Australia/Sydney");
const NOW = new Date("2026-12-22T16:30:00Z"), NIGHT = new Date("2026-12-23T02:30:00Z");
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not within ${by} of ${b}`);
const minutes = (a, b) => Math.abs(new Date(a) - new Date(b)) / 60000;

test("positions agree with astropy", () => {
  const sky = S.skyAt(NIGHT, chicago);
  for (const [name, alt, az] of REFERENCE) {
    const at = sky.at(S.findTarget(name));
    near(at.alt, alt, 0.1, `${name} altitude`); near(at.az, az, 0.1, `${name} azimuth`);
  }
});

test("the pole star stands as high as the latitude, and never sets", () => {
  const polaris = S.findTarget("north star");
  near(S.skyAt(NOW, chicago).at(polaris).alt, chicago.lat, 0.8, "Polaris");
  assert.equal(S.riseSet(polaris, NOW, chicago).set, null);
  assert.match(S.tell(polaris, S.skyAt(NIGHT, chicago), NIGHT), /never sets here/);
  assert.match(S.tell(polaris, S.skyAt(NIGHT, sydney), NIGHT), /never rises from here/);
});

test("published event times come out right", () => {
  const events = S.comingUp(NOW, chicago);
  assert.ok(minutes(events.find(e => e.kind === "moon").date, "2026-12-24T01:28:00Z") < 3, "December 2026 full Moon");
  const luxor = { name: "Luxor", lat: 25.7, lon: 32.64, zone: "Africa/Cairo" };
  const total = S.comingUp(new Date("2027-07-20T00:00:00Z"), luxor).find(e => e.title.endsWith("Sun"));
  assert.equal(total.title, "Total eclipse of the Sun");
  assert.equal(total.date.toISOString().slice(0, 10), "2027-08-02");
  const geminids = S.comingUp(new Date("2027-11-25T00:00:00Z"), chicago).find(e => e.title.startsWith("Geminids"));
  assert.ok(minutes(geminids.date, "2027-12-14T12:00:00Z") < 1440);
});

test("the Moon's lit side faces the Sun", () => {
  for (const at of ["2027-01-10T18:00:00Z", "2027-01-18T03:00:00Z", "2026-12-24T01:28:00Z"]) {
    const sky = S.skyAt(new Date(at), chicago), moon = sky.bodies.Moon;
    const towardUs = -moon.dir.reduce((n, v, k) => n + v * sky.moonToSun[k], 0);
    near((1 + towardUs) / 2, moon.lit, 0.02, at);
  }
});

const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

test("Jupiter's moons stand where Galileo drew them", () => {
  // Sidereus Nuncius, January 1610: how many stars he saw east and west of
  // Jupiter, and which moons he could not tell apart or did not notice.
  const padua = S.placeFromZone("Europe/Rome");
  for (const [day, east, west, not] of [[7, 2, 1, ["Europa"]], [8, 0, 3, ["Callisto"]], [10, 2, 0, ["Ganymede", "Io"]], [11, 2, 0, ["Io", "Europa"]], [12, 2, 1, ["Callisto"]], [13, 1, 3, []]]) {
    const near = S.closeUp(S.skyAt(new Date(Date.UTC(1610, 0, day, 18)), padua), "Jupiter"), toWest = cross(near.dir, near.pole);
    const at = near.moons.filter(moon => !moon.hidden && !not.includes(moon.name)).map(moon => -dot(moon.offset, toWest));
    assert.deepEqual([at.filter(x => x > 1).length, at.filter(x => x < -1).length], [east, west], `January ${day}: ${at.map(x => x.toFixed(1))}`);
  }
});

test("Saturn's rings open and close as published", () => {
  const tilt = at => { const near = S.closeUp(S.skyAt(new Date(at), chicago), "Saturn"); return Math.abs(Math.asin(dot(near.pole, near.dir)) * 180 / Math.PI); };
  near(tilt("2017-10-16T00:00:00Z"), 26.98, 0.15, "widest, October 2017"); near(tilt("2025-03-23T16:00:00Z"), 0, 0.05, "edge on, March 2025");
});

test("the Earth's shadow and the Moon in front of the Sun match published eclipses", () => {
  // Umbral magnitudes from NASA's catalogue of lunar eclipses.
  for (const [at, magnitude] of [["2025-03-14T06:59:56Z", 1.1804], ["2028-01-12T04:14:13Z", 0.0679], ["2024-09-18T02:45:25Z", 0.0869]]) {
    const { shadow } = S.closeUp(S.skyAt(new Date(at), chicago), "Moon"); assert.ok(shadow.on);
    near((shadow.umbra + 1 - Math.hypot(...shadow.offset)) / 2, magnitude, 0.006, at);
  }
  assert.equal(S.closeUp(S.skyAt(new Date("2027-01-15T02:00:00Z"), chicago), "Moon").shadow.on, false);
  const luxor = { name: "Luxor", lat: 25.7, lon: 32.64, zone: "Africa/Cairo" }, { cover } = S.closeUp(S.skyAt(new Date("2027-08-02T10:05:00Z"), luxor), "Sun");
  assert.ok(Math.hypot(...cover.offset) < cover.radius - 1, "totality at Luxor");
  assert.match(S.lookWords(S.skyAt(new Date("2025-03-14T06:59:56Z"), chicago), "Moon"), /inside the Earth's shadow/);
  assert.match(S.lookWords(S.skyAt(new Date("2027-08-02T10:05:00Z"), luxor), "Sun"), /in front of the Sun/);
});

test("close up, the Moon keeps its face to us and everything has its real width", () => {
  for (let month = 0; month < 12; month++) {
    const seen = S.closeUp(S.skyAt(new Date(Date.UTC(2027, month, 9)), chicago), "Moon");
    assert.ok(-dot(seen.prime, seen.dir) > Math.cos(11.5 * Math.PI / 180), `month ${month}`);
    near(dot(seen.pole, seen.prime), 0, 1e-6, "axes"); near(seen.radius * 2 * 180 / Math.PI * 60, 31.2, 2.5, "width in minutes of arc");
  }
  const jupiter = S.closeUp(S.skyAt(new Date("2023-11-03T04:00:00Z"), chicago), "Jupiter"); near(jupiter.radius * 2 * 206264.8, 49.5, 0.4, "Jupiter at its nearest");
});

test("from the wide view to a telescope: true size once the view is narrow", () => {
  assert.equal(magnify(74), 6); assert.equal(magnify(1), 1);
  for (let fov = 1; fov < 80; fov += 3) assert.ok(magnify(fov + 3) / (fov + 3) < magnify(fov) / fov, "coming closer always makes the Moon larger");
  const sky = S.skyAt(NIGHT, chicago);
  for (const name of ["Moon", "Jupiter", "Saturn", "Neptune"]) { const seen = S.closeUp(sky, name), wide = telescope(seen), share = 2 * seen.radius * 180 / Math.PI / wide; assert.ok(share >= 0.06 && share < 0.7, `${name} ${share}`); }
  const low = throughAir(1), high = throughAir(80); assert.ok(high.every(n => n > 0.88) && low[0] > low[1] && low[1] > low[2] && low[2] < 0.3, "low light is red");
});

test("the first look at Jupiter holds every moon that can be seen, Jupiter still a disc", () => {
  for (let day = 0; day < 60; day++) for (const room of [0.73, 0.9, 0.35]) {
    const sky = S.skyAt(new Date(Date.UTC(2026, 11, 1 + day, 5, day * 17 % 60)), chicago), seen = S.closeUp(sky, "Jupiter"), { wide, middle } = moonsView(seen, room), radius = seen.radius * 180 / Math.PI, { dir } = seen, far = Math.hypot(dir[0], dir[2]), right = [-dir[2] / far, 0, dir[0] / far], top = [-dir[0] * dir[1] / far, far, -dir[2] * dir[1] / far], on = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const { name, hidden, offset } of [{ name: "Jupiter", offset: [0, 0, 0] }, ...seen.moons]) { if (hidden) continue; const from = offset.map((n, k) => n - middle[k]); assert.ok(Math.abs(on(from, right)) * radius <= wide * room && Math.abs(on(from, top)) * radius <= wide / 2, `${name} on day ${day}, room ${room}`); }
    assert.ok(wide > telescope(seen), "closer is closer"); if (room > 0.7) assert.ok(2 * radius / wide > 0.02, `Jupiter is ${2 * radius / wide} of the height`);
  }
  assert.equal(moonsView({ dir: [0, 0, -1], radius: 1e-4, moons: [] }), null);
});

test("she opens on what is up, never on an empty side", () => {
  for (let hour = 0; hour < 24; hour += 2) {
    const sky = S.skyAt(new Date(NOW.getTime() + hour * 3600000), chicago), aim = S.openingAim(sky), away = body => Math.abs((body.az - aim.az + 540) % 360 - 180);
    const { Sun, Moon } = sky.bodies; if (Sun.alt > 0) assert.ok(away(Sun) < 1); else if (Moon.alt > 5 && Moon.alt < 55) assert.ok(away(Moon) < 40, `hour ${hour}: Moon ${Moon.az}, looking ${aim.az}`);
  }
});

test("the small pictures in the list are the real shapes", () => {
  const inside = figurePaths(S.findTarget("Orion")).flat(); assert.ok(inside.every(([x, y]) => Math.abs(x) < 15.1 && Math.abs(y) < 15.1));
  // Betelgeuse is upper left of Rigel, as seen from the north.
  const [b, r] = ["Betelgeuse", "Rigel"].map(name => S.findTarget(name)), spot = star => figurePaths({ lines: [[b.ra, b.dec, r.ra, r.dec]], vector: S.findTarget("Orion").vector })[0][star];
  assert.ok(spot(0)[0] < spot(1)[0] && spot(0)[1] < spot(1)[1]);
  assert.match(phasePath(90), /^M0 -13A13 13 0 0 1 0 13A0\.00/); assert.match(phasePath(270), /^M0 -13A13 13 0 0 0 0 13/);
  // Waxing: thin crescent bends the inner edge the same way as the outer one.
  assert.match(phasePath(30), /0 0 1 0 13A11\.26 13 0 0 0 /); assert.match(phasePath(150), /0 0 1 0 13A11\.26 13 0 0 1 /);
});

test("east is on the right when facing north", () => {
  const [x, , z] = S.direction(0, 90);
  near(x, 1, 1e-9, "east"); near(z, 0, 1e-9, "east"); near(S.direction(0, 0)[2], -1, 1e-9, "north");
  const { alt, az } = S.altAz(S.direction(33, 217)); near(alt, 33, 1e-9, "altitude"); near(az, 217, 1e-9, "azimuth");
});

test("asked by day she shows the coming night, and says when it never gets dark", () => {
  const tonight = S.bestTime(NOW, chicago);
  assert.equal(tonight.why, "tonight"); assert.ok(tonight.date > NOW && S.sunAltitude(tonight.date, chicago) < S.DARK);
  assert.equal(S.bestTime(NIGHT, chicago).date, NIGHT);
  const arctic = S.placeFromZone("Arctic/Longyearbyen"), june = new Date("2027-06-21T10:00:00Z"), bright = S.bestTime(june, arctic);
  assert.equal(bright.why, "bright");
  assert.match(S.tourStops(S.skyAt(bright.date, arctic), "bright", june)[0].text, /does not go far enough down/);
});

test("daylight and twilight never list what the eye cannot see", () => {
  const noon = S.skyAt(new Date("2026-12-22T18:50:00Z"), chicago);
  assert.deepEqual(S.upNow(noon).map(t => t.name), ["Sun"]);
  assert.match(S.tourStops(noon, "now", NOW)[0].text, /stars are hidden/);
  const dusk = S.skyAt(new Date("2026-12-22T22:45:00Z"), chicago);
  assert.ok(dusk.sunAlt < 0 && dusk.sunAlt > -6);
  assert.ok(S.upNow(dusk).every(t => t.kind === "moon" || t.kind === "planet" || t.kind === "sun"));
});

test("everything in the list and the tour is above the horizon", () => {
  for (const place of [chicago, sydney]) for (let h = 0; h < 24; h += 3) {
    const sky = S.skyAt(new Date(NOW.getTime() + h * 3600000), place);
    for (const target of S.upNow(sky)) if (target.kind !== "sun") assert.ok(sky.at(target).alt > 0, `${target.name} at hour ${h}`);
    for (const stop of S.tourStops(sky, "picked", NOW)) if (stop.target) assert.ok(sky.at(S.targetById(stop.target)).alt > 0);
  }
});

test("the place is a marked guess until the owner sets it", () => {
  assert.equal(chicago.guess, true);
  assert.equal(S.placeFromZone("Asia/Calcutta").name, "Kolkata");
  assert.equal(S.placeFromZone("Nowhere/Town").name, "Athens");
  assert.equal(S.findPlace("são paulo").zone, "America/Sao_Paulo");
  const at = S.findPlace("33.9 S, 18.4 E", "Africa/Johannesburg"); near(at.lat, -33.9, 1e-9, "lat"); near(at.lon, 18.4, 1e-9, "lon");
  assert.equal(S.findPlace("120, 20"), null); assert.equal(S.findPlace("Gotham"), null);
  assert.equal(S.admitPlace({ name: "x", lat: 999, lon: 0, zone: "UTC" }), null);
  assert.equal(S.admitPlace({ name: "x", lat: 1, lon: 0, zone: "<b>" }), null);
  assert.deepEqual(S.admitPlace(S.findPlace("Chicago")), { name: "Chicago", lat: chicago.lat, lon: chicago.lon, zone: "America/Chicago" });
});

test("a date more than most of a year away carries its year", () => {
  assert.equal(S.whenLabel(new Date("2028-01-12T04:13:00Z"), chicago, NOW), "January 11, 2028, 10:13 PM"); assert.equal(S.whenLabel(new Date("2028-01-12T04:13:00Z"), chicago, NOW, true), "on January 11, 2028 at 10:13 PM"); assert.equal(S.whenLabel(NOW, chicago, NOW, true), `at ${S.clock(NOW, chicago)}`);
  assert.equal(S.whenLabel(new Date("2027-01-04T03:28:00Z"), chicago, NOW), "January 3, 9:28 PM");
  assert.equal(S.whenLabel(new Date("2026-12-24T01:28:00Z"), chicago, NOW), "7:28 PM tomorrow");
});

test("asking for the sky, and not asking for it", () => {
  const all = { target: null };
  for (const text of ["What's in the sky tonight?", "Athena, show me the night sky", "show me the stars", "what is up in the sky right now", "What planets can I see tonight?", "which constellations are visible tonight", "what's overhead", "/sky", "what’s above me right now?"])
    assert.deepEqual(S.parseSkyRequest(text), all, text);
  for (const [text, id] of [["Where is Jupiter?", "body:Jupiter"], ["show me Orion", "con:Ori"], ["can I see Mars tonight?", "body:Mars"], ["find the big dipper", "con:UMa"], ["where's the moon", "body:Moon"],
    ["show me the constellation Leo", "con:Leo"], ["show me the Leo constellation", "con:Leo"], ["is Saturn visible tonight?", "body:Saturn"], ["where is Mercury in the sky", "body:Mercury"], ["what's the moon phase tonight", "body:Moon"]])
    assert.equal(S.parseSkyRequest(text)?.target ?? null, id, text);
  assert.equal(S.parseSkyRequest("when is the next eclipse?").coming, "eclipse");
  for (const [text, place, day] of [["what did the sky look like in Chicago on July 20 1969", "Chicago", "1969-07-20"], ["show me the night sky over Tokyo", "Tokyo"], ["show me the stars above Paris tonight", "Paris"], ["what did the night sky look like in London on the night of 4 March 1990?", "London", "1990-03-04"]]) { const asked = S.parseSkyRequest(text); assert.equal(asked?.place?.name, place, text); assert.equal(asked.day?.toISOString().slice(0, 10), day, text); }
  for (const text of ["what does the sky look like in Denver", "show me the stars of Hollywood", "show me the night sky over Gotham"]) assert.equal(S.parseSkyRequest(text), null, text);
  assert.equal(S.parseSkyRequest("Show me the sky on July 20, 1969").day.toISOString(), "1969-07-20T12:00:00.000Z"); assert.equal(S.parseSkyRequest("what did the night sky look like on 4 March 1990?").day.getUTCFullYear(), 1990);
  assert.deepEqual(S.parseSkyRequest("show me Saturn through a telescope"), { target: "body:Saturn", near: true }); assert.deepEqual(S.parseSkyRequest("point the telescope at Jupiter"), { target: "body:Jupiter", near: true });
  for (const text of ["show me the sky on someday", "show me a telescope", "show me the James Webb telescope"]) assert.equal(S.parseSkyRequest(text), null, text);
  for (const text of ["show me the constellation", "open the constellation", "where is my file", "show me cancer", "find mercury", "show me the lion", "find Leo", "is Orion a good name?", "what is the sky", "why is the sky blue?", "show me the stars on my repo", "what's in the news tonight", "find the sun", "", "show me Orion\nand run it"])
    assert.equal(S.parseSkyRequest(text), null, text);
});

test("an answer about one thing says where, when and how to find it", () => {
  const orion = skyAnswer({ target: "con:Ori" }, chicago, NOW);
  assert.ok(S.skyAt(orion.best.date, chicago).at(orion.target).alt > 0, "she waits until Orion has risen");
  assert.match(orion.text, /^From Chicago at .*Orion is .*belt\.$/);
  assert.match(skyAnswer({ target: null, coming: "moon" }, chicago, NOW).text, /Full Moon, 7:28 PM tomorrow/);
  assert.match(skyAnswer({ target: "con:Cru" }, chicago, NOW).text, /below the horizon, and never rises from here/);
  const close = skyAnswer({ target: "body:Saturn", near: true }, chicago, NIGHT); assert.ok(close.near); assert.match(close.text, /rings are tilted \d+ degrees/);
  const then = skyAnswer({ target: null, day: new Date("1969-07-20T12:00:00Z") }, chicago, NOW); assert.equal(then.best.why, "picked"); assert.ok(S.sunAltitude(then.best.date, chicago) < S.DARK); assert.match(then.text, /on July 20, 1969 at 10:04 PM/);
  // Asked by day: first that it is not up, or that it is too light, and then when and where.
  assert.match(skyAnswer({ target: "body:Jupiter" }, chicago, new Date("2026-12-22T21:00:00Z")).text, /^Jupiter is not up yet\. From Chicago at /); assert.match(skyAnswer({ target: "body:Saturn" }, chicago, new Date("2026-12-22T21:00:00Z")).text, /^It is still too light outside to see Saturn\. From Chicago at /);
  assert.doesNotMatch(skyAnswer({ target: "body:Saturn" }, chicago, NIGHT).text, /too light|not up/);
  const all = skyAnswer({ target: null }, chicago, NOW).text;
  assert.match(all, /worked out on this device/); assert.match(all, /cannot see clouds/);
});

test("a reminder she drafts is one she can read", () => {
  const now = new Date(2026, 11, 22, 12, 0), due = new Date(2026, 11, 25, 21, 30);
  for (const when of [new Date(2026, 11, 22, 20, 5), new Date(2026, 11, 23, 0, 30), due]) {
    const parsed = parseReminderCommand(reminderDraft("look for Jupiter", when, now), now);
    assert.equal(parsed.due?.getTime(), when.getTime()); assert.equal(parsed.text, "look for Jupiter");
  }
  assert.equal(reminderDraft("x", new Date(2027, 5, 1), now), "");
});

test("the bar runs from midday to midday with the night in the middle", () => {
  for (const place of [chicago, sydney]) {
    const start = barStart(NIGHT, place);
    assert.ok(start <= NIGHT && NIGHT - start < 86400000);
    assert.ok(S.sunAltitude(start, place) > S.sunAltitude(new Date(start.getTime() + 43200000), place));
  }
});

test("every story belongs to a real figure, and figures have shape", () => {
  for (const [code, { line, find }] of Object.entries(LORE)) { assert.ok(S.targetById(`con:${code}`), code); assert.ok(line && find); }
  const figures = S.TARGETS.filter(t => t.kind === "constellation");
  assert.equal(figures.length, 88);
  for (const figure of figures) assert.ok(figure.spread > 0.5 && framing(figure) <= 74, figure.name);
  assert.ok(starColor(-0.2)[2] > starColor(-0.2)[0] && starColor(1.8)[0] > starColor(1.8)[2], "hot stars are blue, cool ones red");
});

test("the view has no way onto the network and is reachable", () => {
  for (const file of ["sky-math.mjs", "sky-land.mjs", "sky-glass.mjs", "sky-scene.mjs", "sky-view.mjs", "vendor/sky/astronomy.min.js", "vendor/sky/sky-data.mjs", "vendor/sky/star-data.mjs"])
    assert.doesNotMatch(read(`../ui/${file}`), /\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|geolocation|invoke\(/, file);
  assert.ok(READY_TOOLS.some(tool => tool.target === "nav-sky"));
  const html = read("../ui/index.html");
  for (const name of read("../ui/sky-view.mjs").match(/fromEntries\(\[(.*?)\]\.map\(name => \[name, \$/)[1].matchAll(/"(\w+)"/g)) assert.ok(html.includes(`data-sky="${name[1]}"`), name[1]);
});

// A square is written as a product: pow() of a number below zero is not defined, and some
// graphics cards answer it with a black point.
test("the sky's shaders square by multiplying", () => {
  for (const name of ["sky-glass", "sky-land"]) assert.doesNotMatch(readFileSync(new URL(`../ui/${name}.mjs`, import.meta.url), "utf8"), /pow\([^;]*?,\s*2\.0*\)/, name);
});

test("the headland lies in the sky's sea where its picture was taken from", () => {
  const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8"), made = read("release/olympus/headland.py"), land = read("ui/sky-land.mjs");
  const [, far, eye, wide, low, high] = made.match(/FAR_OFF, EYE, WIDE, LOW, HIGH = ([\d.]+), ([\d.]+), ([\d.]+), (-[\d.]+), ([\d.]+)/).map(Number), at = land.match(/LAND=vec4\(([^)]+)\)/)[1].split(",").map(Number);
  assert.deepEqual(at.slice(0, 3), [wide, low, high]); assert.ok(Math.abs(at[3] - 2 * eye / far) < 2e-4, "the water mirrors it at the height it was seen from");
  assert.ok(statSync(new URL("../ui/assets/olympus/headland.webp", import.meta.url)).size < 120_000);
});
