import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { lineColor, middleOf, nearestLine, packLine, parseLines, stepped, unpackLine } from "../ui/world-lines.mjs";
import { BARS, CAMERAS, CAMERA_KEY, bars, cameraPlace, cameraPlaces, parseAdvice, parseCameras, parseHotspots, parseStability, safety, safetyScript, trendOf } from "../ui/world-watch.mjs";
import { DAY, GROUPS, LAYER, LAYERS } from "../ui/world-feeds.mjs";
import { parseWorldCommand } from "../ui/world-brief.mjs";
import { countryCentres } from "../ui/world-places.mjs";

const read = name => readFileSync(new URL(name, import.meta.url), "utf8");
const centres = countryCentres(JSON.parse(read("../ui/vendor/world-atlas/countries-50m.json")));

test("a line keeps its place to a hundredth of a degree", () => {
  const line = [[-74.01, 40.19], [-65, 32.53], [-65, 32.53], [179.99, -89.5]];
  assert.deepEqual(unpackLine(packLine(line)), [line[0], line[1], line[3]]);
});

test("the shipped cables and pipelines all draw, with facts and a licence", () => {
  assert.match(read("../ui/vendor/lines/LICENSE"), /ODbL[\s\S]*Creative Commons Attribution 4\.0/);
  for (const [layer, least] of [["cables", 140], ["pipelines", 900]]) {
    const items = parseLines(JSON.parse(read(`../ui/vendor/lines/${layer}.json`)), layer);
    assert.ok(items.length >= least);
    assert.equal(new Set(items.map(e => e.id)).size, items.length);
    for (const e of items) {
      assert.ok(e.title && e.facts.length && e.source && Math.abs(e.lat) <= 90 && Number.isFinite(e.lon), e.title);
      assert.doesNotMatch(e.facts.join(" "), /undefined|NaN|null/);
      assert.match(lineColor(e), /^#[0-9a-f]{6}$/);
    }
  }
});

test("a press finds the line under it, also across 180 degrees, and nothing far off", () => {
  const items = [{ id: "a", lines: [[[-40, 10], [-20, 10]]] }, { id: "b", lines: [[[-40, 12], [-20, 12]]] }, { id: "c", lines: [[[179, 0], [181, 0]]] }];
  assert.equal(nearestLine(items, -30, 10.4, 1.2), "a");
  assert.equal(nearestLine(items, -30, 11.7, 1.2), "b");
  assert.equal(nearestLine(items, -30, 20, 1.2), null);
  assert.equal(nearestLine(items, -179.5, 0.2, 1), "c");
  // What the globe draws passes through the point the camera flies to.
  const long = [[-65, 32.53], [-35.46, 1.1]], mid = middleOf([long]);
  assert.equal(nearestLine([{ id: "x", lines: [stepped(long)] }], mid.lon, mid.lat, 0.01), "x");
  assert.ok(stepped(long).every(([lon, lat], i, all) => !i || Math.max(Math.abs(lon - all[i - 1][0]), Math.abs(lat - all[i - 1][1])) <= 1.5 + 1e-9));
});

test("hot spots close together are one fire, and doubtful ones are dropped", () => {
  const head = "latitude,longitude,brightness,scan,track,acq_date,acq_time,satellite,confidence,version,bright_t31,frp,daynight";
  const row = (lat, lon, sure, power, at = "0135") => `${lat},${lon},320,1,1,2026-12-25,${at},T,${sure},6.1NRT,290,${power},N`;
  const fires = parseHotspots([head, row(10.01, 20.01, 90, 50), row(10.02, 20.03, 80, 70, "5"), row(-5, 30, 20, 500), row("", "", 90, 5)].join("\n"));
  assert.equal(fires.length, 1);
  assert.equal(fires[0].title, "2 hot spots seen from space");
  assert.deepEqual([fires[0].lat, fires[0].power, fires[0].time, fires[0].first], [10.02, 120, Date.UTC(2026, 11, 25, 1, 35), Date.UTC(2026, 11, 25, 0, 5)]);
  assert.throws(() => parseHotspots("<html>"), /NASA changed its feed/);
});

const advice = (title, summary = "") => ({ Title: title, Summary: summary, Updated: "2026-08-31T00:00:00Z" });
test("travel advice finds its country, says why once and keeps the stricter level", () => {
  const list = parseAdvice(JSON.stringify([
    advice("Libya - Level 4: Do Not Travel", "<p><b>Do not travel to Libya for any reason</b> due to crime and terrorism. Do not travel to Libya for any reason. Read entire <a href='x'>Travel Advisory</a>.</p><h3>More</h3>"),
    advice("Cote d'Ivoire - Level 2: Exercise Increased Caution", "<p>Exercise increased caution. Read the entire Travel Advisory.</p>"),
    advice("Gaza - Level 4: Do Not Travel"), advice("The West Bank - Level 3: Reconsider Travel"), advice("Atlantis - Level 1: Exercise Normal Precautions"), { Title: 7 },
  ]), centres);
  assert.equal(list.get("Libya").why, "Do not travel to Libya for any reason due to crime and terrorism.");
  assert.equal(list.get("Côte d'Ivoire").why, "Exercise increased caution.");
  assert.equal(list.get("Palestine").level, 4);
  assert.equal(list.size, 3);
  assert.throws(() => parseAdvice("[]", centres), /changed its feed/);
});

test("the stability score is compared with five years before", () => {
  const row = (value, date, score) => ({ country: { value }, date: String(date), value: score });
  const scores = parseStability(JSON.stringify([{}, [row("Egypt, Arab Rep.", 2025, 40.4), row("Egypt, Arab Rep.", 2020, 30), row("Egypt, Arab Rep.", 2019, 10), row("World", 2025, 50), row("Libya", 2025, null)]]), centres);
  assert.deepEqual([...scores], [["Egypt", { year: 2025, score: 40, before: 2020, was: 30 }]]);
  assert.equal(trendOf(scores.get("Egypt")), "up 10 since 2020");
  assert.equal(trendOf({ score: 30, was: 31, before: 2020 }), "about the same as in 2020");
  const [egypt] = safety(null, scores, centres);
  assert.equal(egypt.level, null);
  assert.equal(safetyScript(egypt), "Egypt. Political stability 40 of 100 in 2025, up 10 since 2020.");
});

test("cameras: only working ones, with a key the native side accepts", () => {
  const tfl = parseCameras(JSON.stringify([
    { id: "JamCams_00001.07450", commonName: "A2 Old Kent Rd", lat: 51.48, lon: -0.05, additionalProperties: [{ key: "available", value: "true" }] },
    { id: "JamCams_00001.07451", commonName: "Closed", lat: 51.48, lon: -0.05, additionalProperties: [{ key: "available", value: "false" }] },
    { id: "../../secret", commonName: "Odd", lat: 51.48, lon: -0.05 }]), "london");
  assert.deepEqual(tfl.map(e => [e.id, e.title]), [["cameras:london:00001.07450", "A2 Old Kent Rd"]]);
  const hk = parseCameras("<image-list><image><key>H429F</key><description>Aberdeen Praya [H429F]</description><latitude>22.24</latitude><longitude>114.15</longitude></image></image-list>", "hongkong");
  assert.equal(hk[0].title, "Aberdeen Praya");
  assert.deepEqual(cameraPlaces([...tfl, ...hk]).map(e => e.site), ["london", "hongkong"]);
  assert.throws(() => parseCameras("<html>", "hongkong"), /list changed/);
  const native = read("../src-tauri/src/world_feeds.rs");
  for (const site of CAMERAS) { assert.ok(CAMERA_KEY[site.id]); assert.ok(native.includes(`"${site.feed}"`), site.feed); assert.ok(LAYER.cameras.feeds.includes(site.feed)); }
  assert.equal(cameraPlace("the UK").id, "london"); assert.equal(cameraPlace("Paris"), null);
});

test("the bars count what began in each three hours of the week", () => {
  const now = Date.UTC(2026, 11, 25), all = bars({ news: [{ time: now - 1000 }, { time: now - 8 * DAY }, { time: null }], quakes: [{ time: now - 1000, mag: 5 }, { time: now - 1000, mag: 3 }] }, now);
  assert.equal(all.length, BARS);
  assert.deepEqual(all.at(-1), { total: 2, parts: { news: 1, quakes: 1 } });
  assert.equal(all.reduce((sum, bar) => sum + bar.total, 0), 2);
});

test("she understands asks for the new layers", () => {
  for (const [ask, plan] of [
    ["show me the cameras in London", { action: "cameras", name: "London" }], ["show the traffic cameras", { action: "cameras", name: "" }],
    ["how safe is Mexico", { action: "safety", country: "Mexico" }], ["is Egypt safe to visit", { action: "safety", country: "Egypt" }],
    ["show undersea cables", { action: "layer", layer: "cables", on: true }], ["hide pipelines", { action: "layer", layer: "pipelines", on: false }],
    ["show fires from space", { action: "layer", layer: "hotspots", on: true }], ["show country safety", { action: "layer", layer: "safety", on: true }],
  ]) { const got = parseWorldCommand(ask); for (const [key, value] of Object.entries(plan)) assert.equal(got?.[key], value, `${ask}: ${key}`); }
});

test("the new layers start off, and every layer has its place in the list", () => {
  for (const id of ["hotspots", "safety", "cameras", "cables", "pipelines"]) assert.ok(!LAYER[id].start && !LAYER[id].on, id);
  assert.deepEqual(GROUPS.flatMap(([, ids]) => ids).sort(), LAYERS.map(l => l.id).sort());
  for (const layer of LAYERS) if (layer.file) assert.ok(existsSync(new URL(`../ui/vendor/lines/${layer.file}.json`, import.meta.url)));
});
