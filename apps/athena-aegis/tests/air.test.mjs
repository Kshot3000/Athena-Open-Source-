// AIR-POLLEN-1: how clean the air is and how much pollen is in it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { airAnswer, airPicture, airWord, parseAir, pollenLevel } from "../ui/air.mjs";
import { sceneOf } from "../ui/answer-scene.mjs";
import { parseNowRequest, weatherLast } from "../ui/now-ask.mjs";
import { followWeather, parseWeatherAsk } from "../ui/weather-ask.mjs";
import { air } from "./now-fixtures.mjs";

const AT = new Date(2026, 11, 22, 11), DENVER = { name: "Denver", region: "Colorado", country: "United States", code: "US", lat: 39.74, lon: -104.98 }, BERLIN = { name: "Berlin", region: "Berlin", country: "Germany", code: "DE", lat: 52.52, lon: 13.41 };
const read = raw => parseAir(JSON.stringify(raw));
const answer = (ask, place = DENVER, raw = air()) => { const said = parseWeatherAsk(ask, AT); assert.ok(said, `not read: ${ask}`); return airAnswer(place, read(raw), said); };
const clean = air({ now: 32, days: [38, 30, 35, 41, 28] }), season = air({ now: 32, days: [38, 30, 35, 41, 28], pollen: { grass: [45, 12, 3, 210], birch: [22, 4, 0, 0], ragweed: [0, 0, 0, 0] } });

test("the ways people ask about the air and pollen are read", () => {
  for (const [ask, want] of [
    ["how's the air quality", { about: "air" }], ["what's the air quality in Denver?", { about: "air", place: "Denver" }], ["What's the AQI", { about: "air" }], ["whats the aqi today", { about: "air" }], ["air quality today", { about: "air" }], ["air quality in Los Angeles", { about: "air", place: "Los Angeles" }],
    ["is the air safe to breathe", { about: "air", way: "safe" }], ["is it safe to breathe outside", { about: "air", way: "safe" }], ["is the air bad today", { about: "air", way: "bad" }], ["is the air quality good enough to run outside", { about: "air", way: "safe" }], ["how bad is the air in Delhi", { about: "air", place: "Delhi" }], ["what will the air quality be tomorrow", { about: "air", when: "tomorrow" }],
    ["is it smoky outside", { about: "smoke" }], ["is there wildfire smoke in Denver", { about: "smoke", place: "Denver" }], ["how bad is the smoke today", { about: "smoke" }],
    ["pollen count", { about: "pollen" }], ["what's the pollen count today", { about: "pollen" }], ["is the pollen high today", { about: "pollen", way: "bad" }], ["how high is the grass pollen in London tomorrow", { about: "pollen", plant: "grass", place: "London", when: "tomorrow" }], ["is there a lot of tree pollen", { about: "pollen", plant: "tree", way: "bad" }], ["any pollen today", { about: "pollen" }], ["allergy forecast", { about: "pollen" }], ["how bad are allergies today", { about: "pollen" }], ["will my allergies be bad tomorrow", { about: "pollen", way: "bad", when: "tomorrow" }],
  ]) assert.deepEqual(parseNowRequest(ask) && parseWeatherAsk(ask, AT), { kind: "weather", place: "", when: "now", ...want }, ask);
});

test("a meaning, a room or a story is no lookup", () => {
  for (const ask of ["what is air quality", "what is pollen", "what is air pollution", "what is allergy", "how does pollen work", "what causes air pollution", "is it smoky", "is there smoke", "is it smoky in the kitchen", "how are allergies treated", "are my allergies bad", "is the air fryer good", "how good is the air fryer", "how good is the MacBook Air", "air quality in my house", "best air purifier for pollen", "how to improve air quality", "why is pollen yellow", "is pollution bad for fish", "is smoke bad", "any air"]) assert.equal(parseNowRequest(ask), null, ask);
});

test("the air: the figure, what it means and what to do", () => {
  assert.equal(answer("how's the air quality", DENVER, clean), "The air quality in Denver, Colorado is good right now, 32 on the US index.");
  assert.match(answer("is the air safe to breathe", DENVER, clean), /^Yes, the air quality in Denver, Colorado is good/);
  assert.match(answer("is the air bad today", DENVER, clean), /^No, the air/);
  // Moderate now, worse in the afternoon: that and its advice are said.
  assert.match(answer("how's the air quality"), /is moderate right now, 72 on the US index\. Around \d+ PM it gets up to 160, unhealthy\. Everyone should cut back/);
  assert.match(answer("is the air safe to breathe", DENVER, air({ now: 72, days: [80, 60, 60, 60, 60] })), /^Yes for most people: the air quality .* Most of it is fine particles\. If you are unusually sensitive/);
  assert.match(answer("is the air safe to breathe", DENVER, air({ now: 340, days: [345, 60, 60, 60, 60] })), /^No, .* hazardous right now, 340 .*Stay inside/);
  assert.match(answer("what will the air quality be tomorrow"), /^The air quality in Denver, Colorado tomorrow should be unhealthy for sensitive groups, 120 on the US index at its highest, around \d+ PM\./);
  assert.match(answer("air quality this week"), /^Over the next 5 days the air in Denver, Colorado is cleanest on \w+, good at 35 on the US index, and worst today, unhealthy at 160\. Everyone/);
  assert.match(answer("air quality on Monday"), /^The air quality forecast reaches 5 days, so it does not cover Monday yet\. The air quality in Denver/);
  assert.deepEqual([50, 51, 100.4, 101, 150, 151, 200, 201, 300, 301, 500].map(airWord), ["good", "moderate", "moderate", "unhealthy for sensitive groups", "unhealthy for sensitive groups", "unhealthy", "unhealthy", "very unhealthy", "very unhealthy", "hazardous", "hazardous"]);
});

test("smoke is told as fine particles, never as a fire that was seen", () => {
  assert.match(answer("is it smoky outside", DENVER, clean), /^No sign of smoke in Denver, Colorado right now: fine particles, .* low at 8 micrograms .*may not show in these figures\.$/);
  assert.match(answer("is there wildfire smoke in Denver"), /^There could be smoke in Denver, Colorado\. .*don't say where they come from\. The air quality is moderate, 72/);
});

test("pollen by the National Allergy Bureau's steps, and none made up", () => {
  assert.equal(answer("is the pollen high today", BERLIN, season), "Yes, grass pollen is high in Berlin, Germany today, about 45 grains in a cubic meter of air. Birch is moderate.");
  assert.equal(answer("pollen count tomorrow", BERLIN, season), "Grass pollen is moderate in Berlin, Germany tomorrow, about 12 grains in a cubic meter of air. Birch is low.");
  assert.equal(answer("is there a lot of ragweed pollen", BERLIN, season), "No, there is hardly any ragweed pollen in Berlin, Germany today.");
  assert.match(answer("pollen forecast this week", BERLIN, season), /^Pollen in Berlin, Germany: today high \(grass\), tomorrow moderate \(grass\), Thursday low \(grass\), Friday very high \(grass\)\.$/);
  assert.match(answer("pollen count"), /^I can't look up pollen for Denver, Colorado: the forecast I use covers it for Europe only\. The air quality in Denver/);
  assert.match(answer("pollen count", BERLIN), /^The forecast has no pollen figures for Berlin, Germany right now\. It gives them only in pollen season\./);
  assert.deepEqual([pollenLevel("grass", 0.2), pollenLevel("grass", 4), pollenLevel("grass", 5), pollenLevel("grass", 200), pollenLevel("birch", 14), pollenLevel("birch", 90), pollenLevel("ragweed", 50)], [0, 1, 2, 4, 1, 3, 3]);
});

test("a short question after it changes only the day or the place", () => {
  const last = parseWeatherAsk("how high is the grass pollen in Berlin", AT);
  assert.deepEqual(followWeather("and in Paris?", last, AT), { ...last, place: "Paris" });
  assert.deepEqual(followWeather("what about tomorrow?", last, AT), { ...last, when: "tomorrow" });
  assert.equal(weatherLast(["how's the air quality in Denver", "and in Boston?"]).about, "air");
});

test("missing figures stay missing", () => {
  const bare = air(); for (const name of Object.keys(bare.current)) if (!["time", "us_aqi"].includes(name)) delete bare.current[name];
  for (const ask of ["how's the air quality", "is it smoky outside", "pollen count", "air quality at 5pm", "air quality tonight", "air quality this weekend"]) assert.doesNotMatch(answer(ask, DENVER, bare), /undefined|null|NaN|Infinity/, ask);
  const none = air(); none.current.us_aqi = null; none.hourly.us_aqi = none.hourly.us_aqi.map(() => null);
  assert.throws(() => read(none), /no air quality figures/); assert.throws(() => parseAir("<html>"), /cannot read/); assert.throws(() => parseAir("{}"), /changed its answer/);
});

test("her screen shows the same figure as the sentence", () => {
  const scene = (ask, place, raw) => sceneOf({ kind: "air", tell: true, asked: parseWeatherAsk(ask, AT), data: { items: [read(raw)], place, at: AT.getTime() } });
  const now = scene("air quality", DENVER, clean); assert.deepEqual([now.title, now.note, now.big, now.under, now.way], ["Denver, Colorado", "Air quality", "32", "Good", "up"]); assert.match(now.source, /Open-Meteo, CAMS/);
  const grass = scene("pollen count", BERLIN, season); assert.deepEqual([grass.big, grass.word, grass.under, grass.facts[0]], ["High", true, "Grass pollen, today", ["Grass", "High"]]);
  assert.equal(scene("pollen count", DENVER, clean).note, "Air quality", "no pollen, so no picture of it");
  assert.match(airPicture(read(air()), { about: "air" }).care, /^Everyone should cut back/, "moderate now, unhealthy later today");
  assert.equal(airPicture(read(air()), parseWeatherAsk("air quality tomorrow", AT)).big, "120");
});

test("the native address asks for every value the answers use", () => {
  const rust = readFileSync(new URL("../src-tauri/src/now_feeds.rs", import.meta.url), "utf8"), raw = air({ pollen: { grass: [1] } });
  for (const name of [...Object.keys(raw.current), ...Object.keys(raw.hourly)]) if (name !== "time") assert.match(rust, new RegExp(`[",]${name}[",]`), name);
});

test("AIR-SCALE-1: the ball stands in the step that is named, for the air and for pollen, and each day has its bar", () => {
  for (const when of ["air", "air quality tomorrow"]) {
    const look = airPicture(read(air()), when === "air" ? { about: "air" } : parseWeatherAsk(when, AT)), { at, tone, steps } = look.scale;
    assert.equal(steps, 6); assert.ok(at > tone / steps - .001 && at <= (tone + 1) / steps + .001, `${at} in ${tone}`);
    assert.ok(look.days.length); for (const day of look.days) { assert.ok(day.at > 0 && day.at <= 1); assert.ok(day.at > day.tone / 6 - .001 && day.at <= (day.tone + 1) / 6 + .001, JSON.stringify(day)); }
  }
});
