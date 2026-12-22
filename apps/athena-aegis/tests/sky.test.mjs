// SKY-APP-1: the Night sky. Positions are checked against facts that do
// not come from this code: published event times, geometry, and values
// from astropy 7 (its built-in ephemeris and Hipparcos positions).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as S from "../ui/sky-math.mjs";
import { LORE } from "../ui/sky-lore.mjs";
import { barStart, reminderDraft, skyAnswer } from "../ui/sky-view.mjs";
import { framing, starColor } from "../ui/sky-scene.mjs";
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
  assert.equal(S.whenLabel(new Date("2028-01-12T04:13:00Z"), chicago, NOW), "January 11 2028, 10:13 PM");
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
  for (const text of ["show me the constellation", "open the constellation", "where is my file", "show me cancer", "find mercury", "show me the lion", "find Leo", "is Orion a good name?", "what is the sky", "why is the sky blue?", "show me the stars on my repo", "what's in the news tonight", "find the sun", "", "show me Orion\nand run it"])
    assert.equal(S.parseSkyRequest(text), null, text);
});

test("an answer about one thing says where, when and how to find it", () => {
  const orion = skyAnswer({ target: "con:Ori" }, chicago, NOW);
  assert.ok(S.skyAt(orion.best.date, chicago).at(orion.target).alt > 0, "she waits until Orion has risen");
  assert.match(orion.text, /^From Chicago at .*Orion is .*belt\.$/);
  assert.match(skyAnswer({ target: null, coming: "moon" }, chicago, NOW).text, /Full Moon, 7:28 PM tomorrow/);
  assert.match(skyAnswer({ target: "con:Cru" }, chicago, NOW).text, /below the horizon, and never rises from here/);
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
  for (const file of ["sky-math.mjs", "sky-scene.mjs", "sky-view.mjs", "vendor/sky/astronomy.min.js", "vendor/sky/sky-data.mjs"])
    assert.doesNotMatch(read(`../ui/${file}`), /\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|geolocation|invoke\(/, file);
  assert.ok(READY_TOOLS.some(tool => tool.target === "nav-sky"));
  const html = read("../ui/index.html");
  for (const name of read("../ui/sky-view.mjs").match(/fromEntries\(\[(.*?)\]\.map\(name => \[name, \$/)[1].matchAll(/"(\w+)"/g)) assert.ok(html.includes(`data-sky="${name[1]}"`), name[1]);
});
