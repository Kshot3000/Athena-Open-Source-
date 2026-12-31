// WEATHER-ASK-2: which day, the next day of a kind, warmer or colder, numbers, dates and two towns.
import test from "node:test";
import assert from "node:assert/strict";
import { parseNowRequest } from "../ui/now-ask.mjs";
import { followWeather, parseWeatherAsk } from "../ui/weather-ask.mjs";
import { bothWords, weatherAnswer } from "../ui/weather-words.mjs";
import { parseWeather, usesFahrenheit, weatherWords } from "../ui/now-feeds.mjs";
import { planCards } from "../ui/now-view.mjs";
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

const PHOENIX = { name: "Phoenix", region: "Arizona", country: "United States", code: "US" }, warm = sky(1); warm.temp = 16; for (const d of warm.days) d.high += 6;

test("questions that look across the days are read", () => {
  for (const [ask, want] of [
    ["when is the next sunny day", { when: "week", about: "next", want: "sun" }], ["when will the sun come out", { when: "week", about: "next", want: "sun" }], ["hottest day this week", { when: "week", about: "pick", want: "warm" }], ["what day of the week is the coldest", { when: "week", about: "pick", want: "cold" }],
    ["coldest night this week", { when: "week", about: "pick", want: "cold", night: true }], ["which days will it rain", { when: "week", about: "days", want: "rain" }], ["is it going to be dry all week", { when: "week", about: "days", want: "dry", yes: true }], ["when will it warm up", { when: "week", about: "turn", want: "warm" }],
    ["is tomorrow warmer than today", { when: "tomorrow", about: "than", want: "warm" }], ["will it get above 80 today", { about: "limit", way: "over", limit: 80 }], ["is it below freezing outside", { about: "limit", way: "under", limit: 0, unit: "c", still: true }], ["will it get below freezing tonight", { about: "freeze", part: "night" }], ["is it above freezing", { about: "limit", way: "over", limit: 0, unit: "c", still: true }],
    ["which day is better, Saturday or Sunday", { when: "week", about: "between", days: ["saturday", "sunday"] }], ["what's the best day to mow the lawn", { when: "week", about: "best" }], ["what's it like outside", {}], ["rain today?", { about: "rain", fall: "rain" }], ["snow tomorrow?", { when: "tomorrow", about: "rain", fall: "snow" }],
    ["can I hang the washing out", { about: "nice" }], ["do I need gloves tomorrow", { when: "tomorrow", about: "clothes", item: "warm" }], ["do I need to water the lawn", { about: "water" }], ["any weather alerts", { about: "alert" }],
    ["is it warmer in Dallas or Phoenix", { place: "Dallas", other: "Phoenix", want: "warm" }], ["compare the weather in Miami and Denver tomorrow", { place: "Miami", other: "Denver", when: "tomorrow" }], ["weather in Boston and New York", { place: "Boston", other: "New York" }], ["weather in Trinidad and Tobago", { place: "Trinidad and Tobago" }],
  ]) assert.deepEqual(parseWeatherAsk(ask, AT), { kind: "weather", place: "", when: "now", ...want }, ask);
});

test("a date is a day of the forecast, never a town", () => {
  for (const [ask, when] of [["weather on December 24", "thursday"], ["weather for Christmas", "friday"], ["forecast for the 23rd", "tomorrow"], ["weather on the 22nd of December", "now"], ["weather for New Year's Eve", "december 31"], ["weather on January 3rd", "january 3"], ["weather the day after tomorrow", "thursday"], ["weather in 3 days", "friday"], ["weather for the 4th of July", "july 4"]])
    assert.deepEqual(parseWeatherAsk(ask, AT), { kind: "weather", place: "", when }, ask);
  assert.equal(parseWeatherAsk("weather in Paris on January 3rd", AT).place, "Paris");
  assert.match(answer("weather for New Year's Eve"), /^The forecast reaches 7 days, so it does not cover December 31 yet\. It's 43° in Denver/);
  assert.equal(parseWeatherAsk("weather on February 30", AT), null);
});

test("talk that only sounds like it goes on to her model", () => {
  for (const ask of ["what is a tornado watch", "is wool warmer than cotton", "is my coffee getting colder", "is it over 100 dollars", "will bitcoin hit 100", "what day is best for the meeting", "when can I go swimming", "should I water my plants", "rain", "is it dry", "what days do I work this week", "what's the hottest day ever recorded",
    "compare Dallas and Phoenix", "weather in Denver and the news", "what's it like to be you", "how is it looking today", "when will the sun die", "I'm cold today", "storm the castle tomorrow", "will it be done tomorrow", "is it warmer than yesterday", "will it cool down", "clear my calendar on New Year's Eve"]) assert.equal(parseNowRequest(ask), null, ask);
});

test("each is answered as asked, from the forecast", () => {
  for (const [ask, want] of [
    ["hottest day this week", /^The warmest day in Denver, Colorado in the next 7 days is Monday: up to 64°\. Next comes Sunday, up to 63°\.$/], ["driest day this week", /^The driest days .* are tomorrow, Thursday, Saturday, Sunday, and Monday: 5%/], ["snowiest day this week", /is Friday: about 4\.7 inches\.$/], ["windiest day this week", /^Every day looks about the same/],
    // The low of this morning is over; the night to come is meant.
    ["coldest night this week", /is tonight: down to 30°/], ["will it get below 29 today", /^No, the lowest is 30° .* tonight\.$/], ["when is the next dry day", /looks like tomorrow: high 55°/], ["next snowy day", /looks like Friday/], ["next sunny day", /^No clearly sunny day/],
    ["which days will it rain", /^Rain is likely in Denver, Colorado today\.$/], ["which days will it snow", /^Snow is likely .* on Friday\.$/], ["is it going to be dry all week", /^No, rain or snow is likely in Denver, Colorado today and on Friday\.$/], ["will it be dry this weekend", /^Yes, it looks dry/],
    ["when will it warm up", /clearly warmer .* on Friday: a high of 59°, against 54° today\. The warmest is Monday, at 64°\.$/], ["will it be warmer tomorrow", /^About the same .* 55°, against 54° today/], ["will it be colder on Sunday", /^No, warmer .* 63°, against 54°/],
    ["will it get above 60 this week", /^Yes, it gets above 60° in Denver, Colorado on Saturday, Sunday, and Monday\. The highest is 64°, on Monday\.$/], ["will it get above 80 today", /^No, the high .* is 54°\.$/], ["will it reach 12 celsius today", /^Yes, the high .* is 54°/], ["is it above freezing", /^Yes, it is 43° in Denver, Colorado right now\.$/],
    ["which day is better, today or tomorrow", /^Tomorrow looks better/], ["will it be nice this week", /^It looks good .* tomorrow and on Thursday, Saturday, Sunday, and Monday, up to 64°\. Rain or snow is likely today and on Friday\.$/], ["will it be sunny this weekend", /^This weekend in Denver, Colorado: Saturday cloudy, Sunday cloudy\.$/],
    ["can I wear shorts today", /^Better not, it is too cool\./], ["do I need boots on Friday", /^Yes, snow is in the forecast\./], ["do I need to water the lawn", /^Better not .* could freeze\.$/], ["is there a tornado warning", /^I can't see official warnings, .*weather\.gov.*no thunderstorms/],
  ]) assert.match(answer(ask), want, ask);
  const bare = sky(3, ["uv_index_max", "wind_speed_10m_max", "wind_gusts_10m_max", "precipitation_sum", "snowfall_sum", "precipitation_probability", "precipitation_probability_max", "weather_code", "wind_speed_10m", "relative_humidity_2m"]);
  for (const ask of ["hottest day this week", "wettest day this week", "sunniest day this week", "snowiest day this week", "windiest day this week", "next sunny day", "which days will it rain", "is it going to be dry all week", "will it be windier tomorrow", "do I need to water the lawn", "which day is better, Saturday or Sunday", "do I need sunglasses today", "any weather alerts", "will it be sunny this weekend"]) {
    const said = answer(ask, bare); assert.ok(said && !/undefined|null|NaN|Infinity/.test(said), `${ask}: ${said}`);
  }
});

test("two towns are read once each and put beside each other", async () => {
  const both = (ask, two = warm) => bothWords([DENVER, sky()], [PHOENIX, two], parseWeatherAsk(ask, AT));
  assert.match(both("is it warmer in Denver or Phoenix"), /^Phoenix, Arizona is 18° warmer right now\. Denver, Colorado: 43°, cloudy, high 54°/); assert.match(both("is it colder in Denver than in Phoenix"), /^Denver, Colorado is 18° colder right now/);
  assert.match(both("is it raining in Denver and Phoenix"), /nothing falling in Denver.*nothing falling in Phoenix/); assert.match(both("compare the weather in Denver and Phoenix this week"), /highs from 54° to 64°, rain or snow likely on Tuesday and Friday/); assert.match(both("weather in Denver and Phoenix on January 3rd"), /does not cover January 3 yet/);
  const asked = [], look = { place: async name => (asked.push(name), name === "Denver" ? DENVER : PHOENIX), weather: async place => (asked.push(place.name), { items: [place === DENVER ? sky() : warm], place, at: 1, stale: false }) };
  const { cards } = planCards(parseWeatherAsk("is it warmer in Denver or Phoenix", AT), look, () => look.place("Denver")), [one, two] = await Promise.all(cards.map(card => card.load()));
  assert.deepEqual([one.place.name, two.place.name, asked.length], ["Denver", "Phoenix", 4]); assert.match(cards[0].say(one), /^Phoenix, Arizona is 18° warmer/);
});

test("a short question afterwards changes only what it names", () => {
  const than = parseWeatherAsk("is it warmer in Dallas or Phoenix", AT);
  assert.deepEqual(followWeather("what about tomorrow", than, AT), { ...than, when: "tomorrow" });
  assert.deepEqual(followWeather("and in Boston", than, AT), { kind: "weather", place: "Boston", when: "now" });
  assert.deepEqual(followWeather("what about Friday", parseWeatherAsk("hottest day this week", AT), AT), { kind: "weather", place: "", when: "friday" });
});

test("somebody in Chicago hears of Rome in the degrees they know, and which ones they are", () => {
  const rome = { ...DENVER, name: "Rome", region: "", country: "Italy", code: "IT" }, was = process.env.TZ, say = (place, ask) => { const asked = parseWeatherAsk(ask, AT); return weatherAnswer(place, sky(), asked) ?? weatherWords(place, sky(), asked.when); };
  try {
    process.env.TZ = "America/Chicago"; assert.match(say(rome, "weather in Rome"), /^It's 43°F in Rome, Italy/); assert.match(say(rome, "hottest day this week"), /up to 64°F\. Next comes Sunday, up to 63°\.$/); assert.match(say(DENVER, "weather in Denver"), /^It's 43° in Denver/);
    process.env.TZ = "Europe/Berlin"; assert.match(say(DENVER, "weather in Denver"), /^It's 6°C in Denver/); assert.match(say(rome, "weather in Rome"), /^It's 6° in Rome/);
    assert.equal(usesFahrenheit({ code: "US" }, "UTC"), true, "a clock without a country leaves it to the place");
  } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; }
});
