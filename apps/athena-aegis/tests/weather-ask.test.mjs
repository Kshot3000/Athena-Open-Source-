// WEATHER-ASK-1: ordinary weather questions, and the answer to what was asked.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseNowRequest, weatherLast } from "../ui/now-ask.mjs";
import { followWeather, parseWeatherAsk } from "../ui/weather-ask.mjs";
import { weatherAnswer } from "../ui/weather-words.mjs";
import { daysAsked, parseWeather, weatherWords } from "../ui/now-feeds.mjs";
import { parseRoutineCommand } from "../ui/routines.mjs";
process.env.TZ = "UTC"; // The degrees follow the owner's clock; this one names no country.

const AT = new Date(2026, 11, 22, 11), DENVER = { name: "Denver", region: "Colorado", country: "United States", code: "US" };
// Tuesday 22 December 2026, 11 AM in Denver: rain from 3 to 8 PM, snow on Friday.
const NOW = Date.parse("2026-12-22T18:00:00Z") / 1000, midnight = NOW - 11 * 3600, H = Array.from({ length: 168 }, (_, i) => i), D = [0, 1, 2, 3, 4, 5, 6];
const sky = (code = 3, drop = []) => {
  const raw = { utc_offset_seconds: -25200, current: { time: NOW, temperature_2m: 6, apparent_temperature: 3, relative_humidity_2m: 41, weather_code: code, wind_speed_10m: 14, is_day: 1 },
    hourly: { time: H.map(i => midnight + i * 3600), temperature_2m: H.map(i => 5 - 7 * Math.cos((i % 24 - 3) / 12 * Math.PI) + Math.floor(i / 24)), precipitation_probability: H.map(i => (i >= 15 && i < 20 ? [55, 70, 80, 60, 50][i - 15] : i >= 72 && i < 90 ? 65 : 5)),
      weather_code: H.map(i => (i >= 15 && i < 20 ? 61 : i >= 72 && i < 90 ? 73 : i % 24 < 12 ? 1 : 3)), wind_speed_10m: H.map(i => 10 + i % 24), relative_humidity_2m: H.map(i => 40 + i % 24) },
    daily: { time: D.map(d => midnight + d * 86400), weather_code: [61, 3, 3, 73, 3, 1, 3], temperature_2m_max: D.map(d => 12 + d), temperature_2m_min: D.map(d => d - 2), precipitation_probability_max: [80, 5, 5, 65, 5, 5, 5], sunrise: D.map(d => midnight + d * 86400 + 26280), sunset: D.map(d => midnight + d * 86400 + 59760),
      uv_index_max: [2.1, 3.4, 5, 1, 6, 2, 2], wind_speed_10m_max: D.map(() => 33), wind_gusts_10m_max: [60, 40, 40, 40, 40, 40, 40], precipitation_sum: [6, 0, 0, 10, 0, 0, 0], snowfall_sum: [0, 0, 0, 12, 0, 0, 0] } };
  for (const name of drop) { delete raw.hourly[name]; delete raw.daily[name]; }
  return parseWeather(JSON.stringify(raw));
};
const answer = (ask, w = sky()) => { const said = parseWeatherAsk(ask, AT); assert.ok(said, `not read: ${ask}`); return weatherAnswer(DENVER, w, said) ?? weatherWords(DENVER, w, said.when, said.wear, said.hour); };

test("everyday weather wordings are read as one lookup", () => {
  for (const [ask, want] of [
    ["how hot will it get today", { about: "high" }], ["how cold is it going to be tonight", { about: "low", part: "night" }], ["what's the low tonight?", { about: "low", part: "night" }],
    ["What's the wind like", { about: "wind" }], ["what's the UV index in Miami", { about: "uv", place: "Miami" }], ["do I need sunscreen tomorrow", { about: "sunscreen", when: "tomorrow" }],
    ["when will the rain stop", { about: "stop", fall: "rain" }], ["what time is it supposed to snow", { about: "start", fall: "snow" }], ["how much snow are we getting on Friday", { about: "amount", fall: "snow", when: "friday" }],
    ["can you tell me if it's going to rain tomorrow", { about: "rain", fall: "rain", when: "tomorrow" }], ["is it raining", { about: "falling", fall: "rain" }], ["any storms coming", { about: "rain", fall: "storm", when: "week" }],
    ["will it rain at 5", { about: "rain", fall: "rain", hour: 17 }], ["what will the weather be at 6pm", { hour: 18 }], ["will I need an umbrella at 3", { wear: "umbrella", hour: 15 }],
    ["weather on Saturday", { when: "saturday" }], ["Chicago weather Saturday", { when: "saturday", place: "Chicago" }], ["what's the weather like tomorrow morning in Paris", { when: "tomorrow", part: "morning", place: "Paris" }],
    ["hourly forecast", { about: "hours" }], ["10 day forecast", { when: "week" }], ["is it going to be nice this weekend", { about: "nice", when: "weekend" }], ["when's the best time to walk the dog today", { about: "best" }],
  ]) assert.deepEqual(parseWeatherAsk(ask, AT), { kind: "weather", place: "", when: "now", ...want }, ask);
  // The hour has gone by, so it is tomorrow's.
  assert.equal(parseWeatherAsk("will it rain at 9 am", AT).when, "tomorrow");
});

test("talk that only sounds like weather goes on to her model", () => {
  for (const ask of ["is it clear", "is it nice", "is it good", "will it stop", "will it storm the castle", "good time to buy a house", "what's the best time to run", "is it okay to eat out", "what's the high score", "low", "any snow leopards left",
    "weather for my trip", "how much snow did we get", "will it rain on my wedding day", "how cold is it in the freezer", "is it windy in the garage", "is there going to be a storm in the stock market", "what's the temperature of the sun", "how long will it take"]) assert.equal(parseNowRequest(ask), null, ask);
});

test("the answer is about what was asked", () => {
  for (const [ask, want] of [
    ["will it rain this afternoon", /^Yes, rain is likely in Denver, Colorado this afternoon: 80% at its highest, around 5 PM\. It could start around 3 PM\.$/], ["chance of rain tomorrow", /^No rain expected in Denver, Colorado tomorrow: the chance stays at 5% or less\.$/],
    ["will it snow tonight", /^No snow in the forecast .* but there is a 60% chance of rain\.$/], ["will it rain on Friday", /^It looks more like snow than rain/], ["any storms coming", /^No thunderstorms .* an 80% chance of rain/],
    // The rain of today is no chance of snow.
    ["any snow coming", /^Yes, snow is likely .*: 65% at its highest, around 12 AM on Friday\.$/],
    ["is it raining", /^No, .*nothing falling.*around 3 PM, 55%\.$/], ["when is it going to snow", /^Snow is likely in Denver, Colorado from about 12 AM on Friday, 65%\.$/], ["how much snow are we getting on Friday", /about 5 inches of snow .* on Friday/], ["how much snow are we getting today", /^The forecast shows no snow/],
    ["how hot will it get today", /^The high in Denver, Colorado today is 54°/], ["how cold will it get tonight", /^Tonight it gets down to 30° .* around 3 AM\.$/], ["will it freeze tonight", /^Yes, it drops to freezing or below/],
    ["how windy is it", /is 9 mph right now, a light breeze\. It gets up to 21 mph today, with gusts to 37 mph\.$/], ["what's the humidity", /is 41% right now/], ["how humid will it be tomorrow", /between 40% and 63%/],
    ["what's the UV index", /peaks at 2 today, which is low\.$/], ["do I need sunscreen tomorrow", /^Yes, wear sunscreen/], ["weather on Saturday", /^Saturday in Denver, Colorado: cloudy, high 61°/], ["weather next Tuesday", /^The forecast reaches 7 days, so it does not cover next Tuesday yet/],
    ["what will the weather be at 6pm", /^At 6 PM in Denver, Colorado it should be 50°, light rain, 60% chance of rain or snow\.$/], ["hourly forecast", /11 AM 47°, mostly clear; 2 PM 53°/], ["weather tomorrow morning", /^Tomorrow morning in Denver, Colorado: mostly clear, between 34° and 49°/],
    ["is it a good day for a bike ride", /^Not ideal .*rain or snow is likely/], ["when's the best time to walk the dog today", /from about 1 PM to 3 PM/],
  ]) assert.match(answer(ask), want, ask);
  const wet = sky(61);
  assert.match(answer("when will the rain stop", wet), /light rain in Denver, Colorado right now\. It should be over by 12 PM\. More is likely from about 3 PM\.$/);
  assert.match(answer("is it snowing", wet), /^Not snow right now/);
});

test("what the forecast does not hold is left out, never made up", () => {
  const bare = sky(3, ["uv_index_max", "wind_speed_10m_max", "wind_gusts_10m_max", "precipitation_sum", "snowfall_sum", "wind_speed_10m", "relative_humidity_2m"]);
  for (const ask of ["what's the UV index", "do I need sunscreen", "how much rain will we get today", "how windy will it be on Friday", "how humid will it be tomorrow", "how windy is it", "is it a good day for a picnic", "will it rain on Friday", "is it going to be windy this weekend"]) {
    const said = answer(ask, bare); assert.ok(said && !/undefined|null|NaN|Infinity/.test(said), `${ask}: ${said}`);
  }
  assert.match(answer("what's the UV index", bare), /^It's 43° in Denver/);
  assert.deepEqual([daysAsked(sky(), "tuesday"), daysAsked(sky(), "next tuesday"), daysAsked(sky(), "monday")], [[0], [], [6]]);
});

test("a short question after a weather answer changes only the day or the place", () => {
  const last = parseWeatherAsk("will it rain in Denver on Saturday", AT);
  assert.deepEqual(followWeather("what about Sunday?", last, AT), { ...last, when: "sunday" });
  assert.deepEqual(followWeather("and in Boston", last, AT), { ...last, place: "Boston" });
  assert.deepEqual(followWeather("what about Boston tomorrow", last, AT), { ...last, place: "Boston", when: "tomorrow" });
  assert.equal(weatherLast(["weather in Denver", "and in Boston?"]).place, "Boston");
  for (const ask of ["what about my dentist", "what about dinner", "thanks", "Boston", "and you", "tell me a joke"]) assert.equal(followWeather(ask, last, AT), null, ask);
  assert.equal(weatherLast(["weather in Denver", "tell me a joke"]), null, "only straight after the weather");
  assert.equal(followWeather("what about tomorrow", null, AT), null);
});

test("the hourly forecast is looked at once and starts no routine", () => {
  for (const ask of ["hourly forecast", "show me the hourly forecast", "daily forecast"]) assert.equal(parseRoutineCommand(ask), null, ask);
  assert.equal(parseRoutineCommand("tell me the weather every day at 7")?.action, "add");
});

test("the native address asks for every value the answers use", () => {
  const rust = readFileSync(new URL("../src-tauri/src/now_feeds.rs", import.meta.url), "utf8"), feeds = readFileSync(new URL("../ui/now-feeds.mjs", import.meta.url), "utf8");
  for (const [, name] of feeds.matchAll(/at\((?:hourly|daily)\.(\w+), i\)/g)) assert.match(rust, new RegExp(`[",]${name}[",]`), name);
});
