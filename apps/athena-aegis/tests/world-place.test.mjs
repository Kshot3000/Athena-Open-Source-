// ATHENA-WORLD-2: clicking the globe. Feed text here is made up for the test.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sunnySide, ahead, coordinates, countryAt, countryShapes, distanceKm, eventsIn, eventsNear, localTime, nearestCountry, newsFrom, parseAbout, parseFind, parseNearby, parseWeather, placeFacts, placeScript, placeTitle, quakeScript, quakesNear, townOf, whereIs, freeArea, standFor } from "../ui/world-place.mjs";
import { firstSentences } from "../ui/world-brief.mjs";
import { spokenCountry } from "../ui/world-places.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const shapes = countryShapes(JSON.parse(read("../ui/vendor/world-atlas/countries-50m.json")));
const now = Date.UTC(2026, 5, 10, 12), H = 3_600_000;

test("a click finds its country, across 180 degrees, inside holes and at the pole", () => {
  for (const [name, lat, lon] of [["Japan", 35.7, 139.7], ["United States of America", 40.7, -74.1], ["Brazil", -15.8, -47.9], ["Russia", 55.7, 37.6], ["Russia", 66.5, -173],
    ["Lesotho", -29.6, 28.2], ["South Africa", -29, 24], ["Antarctica", -85, 10], ["Antarctica", -80, -120], ["New Zealand", -43.5, 171.5], ["Fiji", -17.8, 178]])
    assert.equal(countryAt(shapes, lat, lon), name, `${lat},${lon}`);
  for (const [lat, lon] of [[0, -30], [-20, -130], [45, 180], [-60, 100]]) assert.equal(countryAt(shapes, lat, lon), null, `${lat},${lon}`);
  assert.equal(whereIs(shapes, { lat: 21.3, lon: -157.9 }).country, "United States of America", "Honolulu is on the simplified coast");
  assert.equal(whereIs(shapes, { lat: 33, lon: 142 }).country, null);
  assert.equal(nearestCountry(shapes, 33, 142).country, "Japan");
  assert.ok(Math.abs(distanceKm({ lat: 51.5, lon: -0.1 }, { lat: 48.9, lon: 2.35 }) - 340) < 15);
});

const weather = parseWeather(JSON.stringify({ utc_offset_seconds: 32400, current: { temperature_2m: 7.6, relative_humidity_2m: 50, wind_speed_10m: 12.4, weather_code: 0 } }));
const wiki = list => JSON.stringify({ query: { pages: list } });
const nearby = parseNearby(wiki([
  { title: "Test Station", description: "Railway station in Testville", extract: "Test Station is a station.", coordinates: [{ dist: 300 }] },
  { title: "Testville, Mock Prefecture", description: "City in Japan", extract: "Testville is a <b>city</b>.", coordinates: [{ dist: 1200 }] },
  { title: "Far", description: "Town", extract: "Far.", coordinates: [{ dist: 9000 }] }, { title: "Gone", missing: true }, { title: "No place" }]));

test("weather, local time and nearby places are read from their sources", () => {
  assert.deepEqual([weather.sky, weather.offset], ["clear", 32400]);
  assert.equal(localTime(32400, now), "Wednesday 9:00 PM".replace(" 9", localTime(32400, now).slice(9, 11)));
  assert.deepEqual(nearby.map(p => p.title), ["Test Station", "Testville, Mock Prefecture", "Far"]);
  assert.equal(nearby[1].summary, "Testville is a city .");
  assert.equal(nearby[1].url, "https://en.wikipedia.org/wiki/Testville%2C_Mock_Prefecture");
  assert.equal(townOf(nearby).title, "Testville, Mock Prefecture", "a station is not a town");
  assert.deepEqual(parseNearby(JSON.stringify({ batchcomplete: true })), [], "the open sea has no articles");
  for (const [parse, name] of [[parseWeather, /Open-Meteo/], [parseNearby, /Wikipedia/], [parseAbout, /Wikipedia/]]) assert.throws(() => parse("busy"), name);
  assert.throws(() => parseNearby(JSON.stringify({ error: { code: "ratelimited" } })), /Wikipedia/);
});

test("place search and articles reject what does not help", () => {
  assert.deepEqual(parseFind(JSON.stringify({ results: [{ name: "Tokyo", admin1: "Tokyo", latitude: 35.7, longitude: 139.7, population: 9 }] })), { title: "Tokyo", region: "", lat: 35.7, lon: 139.7, population: 9, facts: ["Tokyo"] });
  assert.equal(parseFind("{}"), null);
  assert.equal(parseFind(JSON.stringify({ results: [{ name: "x", latitude: 900, longitude: 0 }] })), null);
  assert.equal(parseAbout(wiki([{ title: "Mercury", extract: "Mercury may refer to: a planet" }])), null);
  assert.equal(parseAbout(wiki([{ title: "Nope", missing: true }])), null);
  assert.equal(parseAbout(wiki([{ title: "Japan", extract: "Japan is an island country." }])).url, "https://en.wikipedia.org/wiki/Japan");
});

test("she says only what arrived, and names what did not", () => {
  const quake = (id, lat, hours) => ({ id, layer: "quakes", mag: 5.1, title: "Magnitude 5.1", lat, lon: 139.7, time: now - hours * H });
  const point = { lat: 35.7, lon: 139.7 };
  const events = eventsNear([quake("far", 60, 1), quake("near", 36.7, 5), quake("old", 35.8, 24 * 90), { id: "n", layer: "news", lat: 35.7, lon: 139.7, time: now }], point, now);
  assert.deepEqual(events.map(e => e.entity.id), ["near"]);
  const news = newsFrom([{ layer: "news", country: "Japan", time: now - H, title: "A test headline", source: "BBC News" }, { layer: "news", country: "Chad", time: now }], "Japan");
  const title = placeTitle({ town: "Testville", country: "Japan" });
  assert.equal(title, "Testville, Japan");
  const words = placeScript({ title, country: "Japan", weather, about: { summary: "Testville is a city." }, events, news, missing: ["adsb.lol"] }, now);
  assert.match(words, /^This is Testville, Japan\. It's Wednesday, 9:00\sPM there, 8 degrees Celsius or 46 Fahrenheit, with clear skies\. Testville is a city\./);
  assert.match(words, /a magnitude 5\.1 earthquake, 111 kilometres away, 5 hours ago\. In the news, from BBC News, an hour ago: A test headline\. I could not reach adsb\.lol\.$/);
  assert.equal(placeScript({ title: "Open water", sea: { country: "Japan", km: 640 } }, now), "This is open water, about 640 kilometres from Japan.");
  assert.equal(placeScript({ title: placeTitle({ country: "United States of America" }), country: "United States of America" }, now), "This is the United States.");
  assert.deepEqual(placeFacts({ point: { lat: -20, lon: -130 }, country: null, sea: { country: "Chile", km: 3000 }, weather: null, aircraft: 0 }, now), ["20.00° S, 130.00° W", "Nearest land: Chile, about 3,000 km", "0 aircraft within 460 km"]);
  assert.equal(coordinates({ lat: 1, lon: 2 }), "1.00° N, 2.00° E");
});

test("a long summary ends at a sentence", () => {
  const text = `${"One full sentence that is long enough to keep here. "}${"word ".repeat(80)}`;
  assert.equal(firstSentences(text, 240), "One full sentence that is long enough to keep here.");
  assert.match(firstSentences("word ".repeat(80), 60), /word…$/);
  assert.equal(firstSentences("Short.", 60), "Short.");
});

test("every place source is named to the owner before it is asked", () => {
  const native = read("../src-tauri/src/world_feeds.rs"), view = read("../ui/world-view.mjs");
  const body = native.slice(native.indexOf("const WIKIPEDIA"), native.indexOf("pub fn plan("));
  const hosts = [...body.matchAll(/https:\/\/([^/"]+)/g)].map(m => m[1]);
  assert.equal(hosts.length, 3);
  for (const host of hosts) assert.ok(view.includes(`"${host}"`), host);
  assert.match(view, /if \(!consented\(\)\) \{ await consent\(\(\) => place\(point, known\)\); return; \}/);
});

test("the map's shortened names are said in full", () => {
  for (const [short, long] of [["Pitcairn Is.", "the Pitcairn Islands"], ["Turks and Caicos Is.", "Turks and Caicos Islands"], ["N. Mariana Is.", "the Northern Mariana Islands"], ["Fr. Polynesia", "French Polynesia"], ["St. Kitts and Nevis", "Saint Kitts and Nevis"], ["Japan", "Japan"]]) assert.equal(spokenCountry(short), long);
  const topology = JSON.parse(readFileSync(new URL("../ui/vendor/world-atlas/countries-50m.json", import.meta.url)));
  for (const { properties } of topology.objects.countries.geometries) assert.doesNotMatch(spokenCountry(properties.name).replace("U.S.", ""), /\./, properties.name);
});

test("a whole country lists what happened inside it, heaviest first", () => {
  const event = (id, layer, lat, lon, weight, days) => ({ id, layer, lat, lon, weight, title: "Flood", mag: null, time: now - days * 24 * H });
  const found = eventsIn([event("small", "quakes", 41.9, 12.6, 1, 1), event("big", "disasters", 44.5, 11.3, 9, 6), event("abroad", "quakes", 48.8, 2.3, 9, 1), event("old", "quakes", 41.9, 12.6, 9, 8)], shapes, "Italy", now);
  assert.deepEqual(found.map(e => [e.entity.id, e.km]), [["big", null], ["small", null]]);
  assert.doesNotMatch(placeScript({ title: "Italy", country: "Italy", events: found }, now), /kilometres/);
});

test("a moving aircraft is carried forward along its heading, two minutes at most", () => {
  const plane = { lat: 0, lon: 179.9, heading: 90, speed: 250, time: now };
  const minute = ahead(plane, now + 60_000);
  assert.ok(Math.abs(distanceKm(plane, minute) - 15) < 0.1);
  assert.ok(minute.lon < -179.9, "it crosses 180 degrees");
  assert.deepEqual(ahead(plane, now + 3_600_000), ahead(plane, now + 120_000));
  assert.deepEqual(ahead({ ...plane, heading: null }, now + 60_000), { lat: 0, lon: 179.9 });
});

test("earthquakes near a place are counted from the feed, strongest first", () => {
  const quake = (id, mag, lat, lon, hours) => ({ id, layer: "quakes", mag, place: "10 km S of Testville", lat, lon, time: now - hours * H });
  const all = [quake("weak", 4.5, 36, 140, 5), quake("strong", 5.5, 35, 139, 20), quake("older", 6, 35, 139, 40), quake("far", 7, 10, 10, 2)], point = { lat: 35.7, lon: 139.7 };
  const today = quakesNear(all, { point, shapes, whole: null }, 24, now);
  assert.deepEqual(today.map(q => q.entity.id), ["strong", "weak"]);
  assert.equal(quakeScript({ title: "Tokyo", whole: null, hours: 24, found: today }, now), "USGS lists 2 earthquakes within 500 kilometres of Tokyo in the last 24 hours. The strongest was magnitude 5.5, 20 hours ago, 10 kilometres south of Testville.");
  assert.deepEqual(quakesNear(all, { point, shapes, whole: "Japan" }, 168, now).map(q => q.entity.id), ["older", "strong", "weak"]);
  assert.match(quakeScript({ title: "Tokyo", whole: null, hours: 24, found: [] }, now), /^USGS lists no earthquakes/);
  // Real USGS places, 2026-12-22: most of Japan's earthquakes are under the sea.
  const sea = (id, mag, place, lat, lon) => ({ ...quake(id, mag, lat, lon, 9), place });
  const week = [sea("hokkaido", 7.1, "East of Hokkaido, Japan", 44.0264, 147.6085), sea("bonin", 5.7, "Bonin Islands, Japan region", 27.4159, 138.92), sea("land", 4.6, "15 km S of Oarai, Japan", 36.1702, 140.5808),
    sea("unnamed", 5, "Philippine Sea", 34, 138), sea("tonga", 5.2, "Tonga region", -20, -175), sea("alaska", 6, "south of Alaska", 50, -160)];
  const japan = quakesNear(week, { point, shapes, whole: "Japan" }, 168, now);
  assert.deepEqual(japan.map(q => q.entity.id), ["hokkaido", "bonin", "unnamed", "land"]);
  assert.match(quakeScript({ title: "Japan", whole: "Japan", hours: 168, found: japan }, now), /^USGS lists 4 earthquakes in and around Japan in the past seven days\. The strongest was magnitude 7\.1/);
});

test("satellite pictures are read as bytes, also when Windows hands over a list of numbers", async () => {
  assert.equal(new Blob([new Uint8Array([255, 216, 255])]).size, 3);
  assert.notEqual(new Blob([[255, 216, 255]]).size, 3);
  const source = readFileSync(new URL("../ui/world-globe.mjs", import.meta.url), "utf8");
  assert.match(source, /createImageBitmap\(new Blob\(\[new Uint8Array\(bytes\)\]/);
});

test("the still clouds are put on the globe at once", () => {
  // Seen while filming: setClouds(null) ran before `draw` was named, threw, and the catch kept it quiet.
  // The globe had no clouds until the live cover arrived.
  const source = readFileSync(new URL("../ui/world-globe.mjs", import.meta.url), "utf8");
  const named = source.indexOf("const draw = () => scene.requestRender();"), first = source.indexOf("void setClouds(null)");
  assert.ok(named > 0 && first > named, "draw is named before the first clouds ask for a picture");
  assert.equal(source.split("const draw = ").length, 2);
});

test("the air around the Earth is a soft glow that can never blacken the picture", () => {
  const source = readFileSync(new URL("../ui/world-globe.mjs", import.meta.url), "utf8");
  const air = /const AIR = `([^`]+)`/.exec(source)[1];
  // Near the ground the engine draws in several depths; measured from the far end of the last one
  // every point of the picture became "not a number", which is black.
  assert.doesNotMatch(air, /czm_inverseProjection/);
  assert.match(air, /vec3 sight = normalize\(vec3\(at\.x \/ czm_projection\[0\]\[0\], at\.y \/ czm_projection\[1\]\[1\], -1\.0\)\);/);
  // Over the ground the height above the edge is negative: its power of e would be endless.
  assert.match(air, /up = max\(above, 0\.0\)/);
  assert.doesNotMatch(air, /exp\(-above/);
  assert.match(air, /max\(length\(near\), 0\.001\)/);
  assert.match(air, /czm_sunDirectionWC/, "lit by where the sun stands, none on the night side");
  // On a phone this pass is all the air there is, so there it also pales the ground toward the edge.
  assert.match(source, /fragmentShader: AIR, uniforms: \{ haze: isLight\(\) \? 1 : 0 \}/); assert.match(air, /exp\(min\(above, 0\.0\)/);
  // The engine sets hard squares whenever it draws fewer points than the screen has.
  assert.match(source, /imageRendering = "auto"/);
  assert.doesNotMatch(source, /atmosphereRayleighScaleHeight/, "the engine's own air is left as thin as it is");
  // Coming nearer the thin clouds go first; far away (near = 1) every cloud is kept as it was.
  assert.match(source, /float gone = 1\.0 - near, kept = smoothstep\(gone \* 1\.6 - 0\.6, gone \* 1\.6, seen\.r\);/);
  assert.match(source, /shone = glint \* near, all = cloud \+ shone \+ shadow;/);
});

test("World opens on the sunny side of the Earth", () => {
  const at = hour => sunnySide(Date.UTC(2026, 11, 23, hour));
  assert.deepEqual([at(2), at(7), at(12), at(18)], [130, 80, 15, -85]);
  for (let hour = 0; hour < 24; hour++) assert.ok([-85, 15, 80, 130].includes(at(hour)));
});

test("a place is shown in the free part of the window", () => {
  const all = { left: 0, top: 0, right: 1200, bottom: 900 }, bar = { left: 0, top: 0, right: 1200, bottom: 64 }, card = { left: 860, top: 76, right: 1184, bottom: 700 }, words = { left: 16, top: 600, right: 636, bottom: 790 };
  assert.deepEqual(freeArea(all, []), all);
  assert.deepEqual(freeArea(all, [bar, card, words]), { left: 0, top: 64, right: 860, bottom: 600 });
  // On a phone the card spans the window, so the room is below it.
  assert.deepEqual(freeArea({ left: 0, top: 0, right: 390, bottom: 844 }, [{ left: 12, top: 170, right: 378, bottom: 420 }]), { left: 0, top: 420, right: 390, bottom: 844 });
  const focal = 600 / Math.tan(Math.PI / 6), height = 6_500_000, rad = Math.PI / 180;
  assert.deepEqual(standFor({ lat: 39, lon: -95 }, { x: 0, y: 0 }, height, focal), { lat: 39, lon: -95 });
  for (const [place, off] of [[{ lat: 39, lon: -95 }, { x: -170, y: -118 }], [{ lat: -33, lon: 179 }, { x: 150, y: 60 }], [{ lat: 60, lon: 10 }, { x: 0, y: -100 }]]) {
    const s = standFor(place, off, height, focal), east = ((place.lon - s.lon + 540) % 360 - 180) * rad, a = s.lat * rad, b = place.lat * rad, R = 6_371_000;
    // Where a camera above `s`, looking straight down with north up, sees the place.
    const right = R * Math.cos(b) * Math.sin(east), up = R * (Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(east)), depth = R + height - R * (Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(east));
    assert.ok(Math.abs(right / depth * focal - off.x) < 1 && Math.abs(-up / depth * focal - off.y) < 1, JSON.stringify([place, right / depth * focal, -up / depth * focal]));
  }
});
