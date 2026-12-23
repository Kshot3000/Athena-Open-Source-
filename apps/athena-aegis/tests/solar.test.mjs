import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BODIES, FIRST_DAY, LAST_DAY, LINE, MAP_EDGE, PLANETS, TOUR, dayFrom, distanceAU, factsOf, findBody, lightTime, mapPlace, moonsOf, overview, parseSolarRequest, pathOf, placeOf, reachOf, solarAnswer, stanceOf, starAt, tellOf, tiltOf, tourLine } from "../ui/solar-source.mjs";
import { parseSkyRequest } from "../ui/sky-math.mjs";
import { openView } from "../ui/view-tool.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const AT = new Date("2026-12-22T12:00:00Z"), dot = (a, b) => a.reduce((s, n, k) => s + n * b[k], 0), unit = v => v.map(n => n / Math.hypot(...v)), away = v => v.map(n => -n);
const near = (a, b, by, note) => assert.ok(Math.abs(a - b) <= by, `${note ?? ""} ${a} is not within ${by} of ${b}`);

test("planets are where they should be", () => {
  // J2000 heliocentric longitudes from the published orbital elements.
  const then = new Date("2000-01-01T12:00:00Z"), longitude = id => { const [x, , z] = placeOf(id, then); return (Math.atan2(-z, x) * 180 / Math.PI + 360) % 360; };
  near(longitude("earth"), 100.4, 0.5); near(longitude("jupiter"), 36.3, 0.6); near(longitude("saturn"), 45.7, 0.6); near(longitude("mars"), 359.4, 0.6);
  near(distanceAU("earth", "sun", AT), 0.984, 0.002); near(distanceAU("moon", "earth", AT) * 149597870.7, 380000, 27000);
  for (const p of PLANETS) assert.ok(Math.abs(unit(placeOf(p.id, AT))[1]) < (p.id === "pluto" ? 0.31 : 0.13), `${p.id} keeps near the common plane`);
});

test("the Sun is over Greenwich at noon, low in the north in December", () => {
  const sunward = unit(away(placeOf("earth", AT))), { north, prime } = stanceOf("earth", AT);
  near(dot(north, sunward), -Math.sin(23.43 * Math.PI / 180), 0.002); near(dot(prime, sunward), Math.cos(23.43 * Math.PI / 180), 0.002);
  const later = stanceOf("earth", new Date(AT.getTime() + 6 * 3600000)); near(dot(later.prime, sunward), 0, 0.03);
  // Six hours on, the Sun stands over 90 degrees west: north, prime and west make the turn eastward.
  const east = [later.north[1] * later.prime[2] - later.north[2] * later.prime[1], later.north[2] * later.prime[0] - later.north[0] * later.prime[2], later.north[0] * later.prime[1] - later.north[1] * later.prime[0]];
  assert.ok(dot(east, sunward) < -0.9);
});

test("the Moon and Jupiter's moons keep one face inward; tilts are the known ones", () => {
  assert.ok(dot(stanceOf("moon", AT).prime, unit(away(placeOf("moon", AT)))) > 0.98);
  for (const m of moonsOf("jupiter")) { const { north, prime } = stanceOf(m.id, AT); assert.ok(dot(prime, unit(away(placeOf(m.id, AT)))) > 0.9999); near(dot(north, prime), 0, 1e-9); near(Math.hypot(...north), 1, 1e-9); }
  for (const [id, tilt] of [["earth", 23.4], ["mars", 25.2], ["jupiter", 3.1], ["saturn", 26.7], ["uranus", 82.2], ["neptune", 28.3]]) near(tiltOf(id, AT), tilt, 0.6, id);
});

test("the squeezed map keeps every direction", () => {
  for (const p of PLANETS) assert.ok(dot(unit(mapPlace(p.id, AT)), unit(placeOf(p.id, AT))) > 0.999999, p.id);
  const io = mapPlace("io", AT).map((n, k) => n - mapPlace("jupiter", AT)[k]); assert.ok(dot(unit(io), unit(placeOf("io", AT))) > 0.999999);
  const path = pathOf("mars", AT, 60); assert.equal(path.length, 60); assert.deepEqual(path[0], placeOf("mars", AT));
  assert.ok(dot(starAt(37.95, 89.26), stanceOf("earth", AT).north) > 0.999, "the pole star stands over Earth's north");
});

test("true sizes are true and nothing overlaps", () => {
  near(LINE.jupiter.r / LINE.earth.r, 10.97, 0.01); near(LINE.sun.r / LINE.jupiter.r, 9.95, 0.01);
  const row = Object.entries(LINE).filter(([id]) => id !== "end").map(([, v]) => v).sort((a, b) => a.at[0] - b.at[0]);
  for (let i = 1; i < row.length; i++) assert.ok(row[i].at[0] - row[i].r > row[i - 1].at[0] + row[i - 1].r);
});

test("plain requests fly there, and other views keep theirs", () => {
  const to = (text, body, sizes = false) => assert.deepEqual(parseSolarRequest(text), { body, sizes }, text);
  for (const text of ["show me the solar system", "Athena, open the solar system please", "/planets", "where are the planets right now?", "take me through the solar system"]) to(text, null);
  to("take me to Saturn", "saturn"); to("Fly to Mars!", "mars"); to("go to the moon", "moon"); to("can you take me to planet Neptune", "neptune"); to("show me Saturn’s rings", "saturn"); to("show me Jupiter up close", "jupiter"); to("/planets europa", "europa");
  to("compare the sizes of the planets", null, true); to("how big is Jupiter compared to Earth?", null, true);
  for (const text of ["show me Saturn tonight", "where is Saturn", "show me the planets tonight", "show me the Earth", "take me to Paris", "take me to Mercury, Nevada", "explain the solar system", "go to sleep", "fly to Venus Beach", "write a poem about Mars", "", "take me to mars\nand back"]) assert.equal(parseSolarRequest(text), null, text);
  to("show me Saturn", "saturn"); to("show me the moon", "moon"); to("What does Neptune look like?", "neptune"); to("show me the planets", null);
  for (const text of ["show me Saturn tonight", "where is Saturn", "show me Saturn in the sky", "show me the planets tonight"]) assert.ok(parseSkyRequest(text), text);
  const app = read("../ui/app.js"); assert.ok(app.indexOf("parseSolarRequest(asked)") < app.indexOf("&&parseWorldRequest(asked)"), "a planet is asked for before a town");
});

test("any day from 1700 to 2199 can be shown, typed or said", () => {
  const noon = day => new Date(`${day}T12:00:00Z`).getTime(), said = (text, day) => assert.equal(dayFrom(text)?.getTime() ?? null, day && noon(day), text);
  said("July 20, 1969", "1969-07-20"); said("20 July 1969", "1969-07-20"); said("the 4th", null); said("Dec 1st, 2031", "2031-12-01"); said("1st of March 1875", "1875-03-01"); said("1969-07-20", "1969-07-20");
  for (const text of ["February 30, 2020", "July 1969", "1699-12-31", "2200-01-01", "May 5", ""]) said(text, null);
  assert.deepEqual(parseSolarRequest("show me the planets on July 20, 1969"), { body: null, sizes: false, day: new Date("1969-07-20T12:00:00Z") });
  assert.deepEqual(parseSolarRequest("where were the planets on 14 March 1879?"), { body: null, sizes: false, day: new Date("1879-03-14T12:00:00Z") }); assert.equal(parseSolarRequest("show me the planets on Friday"), null);
  assert.match(solarAnswer({ body: null, day: noon("1969-07-20") }, new Date("1969-07-20T12:00:00Z")), /on July 20, 1969\. The closest planet to us then was \w+, [\d.]+ million km away/); assert.match(overview(new Date("2150-01-01T12:00:00Z"), true), /then will be/);
  // The map holds every world on the first day and the last.
  for (const at of [FIRST_DAY, LAST_DAY - 1]) for (const p of PLANETS) assert.ok(Math.hypot(...mapPlace(p.id, new Date(at))) < MAP_EDGE * 1.09, p.id); assert.ok(reachOf(1) === 20 && reachOf(30) > reachOf(19));
});

test("words are worked out for the day", () => {
  assert.match(overview(AT), /closest planet to us is Venus, 87\.\d million km/);
  assert.match(tellOf("saturn", AT), /^This is Saturn, 1\.\d+ billion km from Earth\. Its light takes 1 hour \d+ minutes to reach us\./);
  assert.match(tellOf("earth", AT), /147 million km from the Sun/); assert.match(solarAnswer({ body: "io" }, AT), /a moon of Jupiter/); assert.match(solarAnswer({ body: null, sizes: true }, AT), /true sizes/);
  assert.equal(lightTime(1), "8 minutes"); assert.equal(lightTime(0.00257), "1.3 seconds");
  for (const b of BODIES) { for (const [name, value] of factsOf(b.id, AT)) assert.ok(name && value && !/undefined|NaN/.test(value), `${b.id} ${name}`); assert.ok(!/undefined|NaN/.test(tellOf(b.id, AT) + tourLine(b.id, AT))); }
  assert.ok(TOUR.every(id => BODIES.some(b => b.id === id)));
});

test("a typed name finds its world", () => {
  assert.equal(findBody("The Moon").id, "moon"); assert.equal(findBody("jup").id, "jupiter"); assert.equal(findBody("Io").id, "io");
  for (const text of ["titan", "x", "", "constructor"]) assert.equal(findBody(text), null, text);
});

test("she can open it herself, and an unknown world opens nothing", () => {
  const opened = [], hosts = { solar: { open: (...given) => { opened.push(given[0]); return "words"; } }, chess: { open: () => { opened.push("chess"); return "board"; } }, aloud: false };
  for (const [subject, want] of [["", { body: null, sizes: false }], ["the solar system", { body: null, sizes: false }], ["the planet Mars", { body: "mars", sizes: false }], ["Saturn's rings", { body: "saturn", sizes: false }], ["sizes of the planets", { body: null, sizes: true }]]) { openView({ view: "solar_system", subject }, hosts); assert.deepEqual(opened.at(-1), want, subject); }
  const count = opened.length; assert.throws(() => openView({ view: "solar_system", subject: "Tatooine" }, hosts), /has nothing called Tatooine/); assert.equal(opened.length, count);
  openView({ view: "chess" }, hosts); assert.equal(opened.at(-1), "chess");
});

test("every picture is on the device, credited, and honest about what was painted in", () => {
  const licence = read("../ui/vendor/planets/LICENSE");
  for (const b of BODIES) { assert.ok(existsSync(new URL(`../ui/vendor/planets/${b.id}.webp`, import.meta.url)), b.id); assert.ok(b.map && licence.includes(b.id), b.id); }
  for (const maker of ["Solar System Scope", "Shady Tex", "Nestaeric", "John Morris"]) assert.ok(licence.includes(maker), maker);
  assert.deepEqual(BODIES.filter(b => b.painted).map(b => b.id), ["io", "europa", "ganymede", "callisto", "pluto"]);
  assert.match(read("../ui/solar-view.mjs"), /filled in by an image model/);
});

test("it is reached like the other views", () => {
  const html = read("../ui/index.html"); assert.match(html, /id="nav-solar"/); assert.match(html, /<dialog id="solar"/); assert.match(read("../ui/tool-library.mjs"), /"nav-solar"/); assert.match(read("../ui/olympus-entities.mjs"), /"nav-solar": "solar"/); assert.ok(existsSync(new URL("../ui/assets/olympus/app-solar.svg", import.meta.url)));
  for (const file of ["solar-source", "solar-scene", "solar-view"]) assert.doesNotMatch(read(`../ui/${file}.mjs`), /\bfetch\(|https?:/, "nothing leaves the device");
});

test("the date box opens on the day that is written beside it", () => {
  // In the evening in America it is already tomorrow in Greenwich.
  const code = readFileSync(new URL("../ui/solar-view.mjs", import.meta.url), "utf8");
  assert.match(code, /ui\.date\.value = dayOf\(date\)/); assert.match(code, /dayOf = when => new Intl\.DateTimeFormat\("en-CA", \{ \.\.\.\(held \? \{ timeZone: "UTC" \} : \{\}\)/);
});
