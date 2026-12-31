// ANSWER-SCENES-1: her answers in the space around her.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RIBBON, ribbonOf, sceneOf } from "../ui/answer-scene.mjs";
import { parseCoinSpot, parseCoins, parsePlace, parseQuote, parseWeather } from "../ui/now-feeds.mjs";
import * as F from "./now-fixtures.mjs";
process.env.TZ = "UTC"; // The degrees follow the owner's clock; this one names no country.

const got = (item, more = {}) => ({ at: F.NOW, stale: false, items: [item], withheld: 0, ...more });
const text = value => typeof value === "string" ? value : JSON.stringify(value);

test("a forecast becomes a scene made only of what the source reported", () => {
  const place = parsePlace(text(F.place), {}), weather = parseWeather(text(F.weather()));
  const scene = sceneOf({ kind: "weather", data: got(weather, { place }) });
  assert.match(scene.title, /Denver/);
  assert.equal(scene.big, "28°");
  assert.deepEqual(scene.line.values, weather.hours.map(hour => hour.temp));
  assert.equal(scene.days.length, Math.min(7, weather.days.length));
  assert.equal(scene.days[0].name, "Today");
  assert.match(scene.source, /^Open-Meteo · /);
  assert.equal(scene.sky.icon, "snow");
  assert.equal(sceneOf({ kind: "weather", data: got(weather, { place: { ...place, guess: true } }) }).note, "Guessed from your time zone");
  assert.match(sceneOf({ kind: "weather", data: got(weather, { place, stale: true }) }).source, /older copy from/);
  const next = sceneOf({ kind: "weather", when: "tomorrow", data: got(weather, { place }) });
  assert.match(next.under, /^Tomorrow: cloudy$/); assert.equal(next.big, next.days[1].high); assert.deepEqual(next.days.map(day => day.asked).slice(0, 3), [false, true, false]); assert.equal(next.facts.at(-1)[0], "Right now");
  assert.match(sceneOf({ kind: "weather", when: "weekend", data: got(weather, { place }) }).under, /^S(?:atur|un)day: /);
});

test("a price draws the line it was given and claims nothing else", () => {
  const coin = parseCoins(text(F.crypto))[0], scene = sceneOf({ kind: "price", data: got(coin) });
  assert.equal(scene.big, "$100,000.00");
  assert.equal(scene.way, "up");
  assert.deepEqual(scene.line.values, coin.line);
  assert.match(scene.source, /CoinGecko.*Not financial advice/);
  assert.equal(scene.sky, null, "a price does not touch the weather");
  const stock = sceneOf({ kind: "price", data: got(parseQuote(text(F.quote("AAPL")))) });
  assert.match(stock.under, /previous close/);
  // Coinbase knows only the price.
  const spot = sceneOf({ kind: "price", data: got(parseCoinSpot(text({ data: { amount: "5", currency: "USD" } }), { id: "x", symbol: "XYZ" })) });
  assert.deepEqual([spot.big, spot.under, spot.facts, ribbonOf(spot.line.values)], ["$5.00", "", [], null]);
});

test("nothing found, or another kind of answer, is no scene", () => {
  for (const nothing of [undefined, {}, { kind: "weather", data: null }, { kind: "price", data: { items: [] } }, { kind: "news", data: got({}) }]) assert.equal(sceneOf(nothing), null);
});

test("her stars follow the line exactly, end to end", () => {
  const heights = ribbonOf([0, 10, 5]);
  assert.equal(heights.length, RIBBON);
  assert.deepEqual([heights[0], Math.max(...heights), heights.at(-1)], [0, heights[Math.round((RIBBON - 1) / 2)], 128]);
  assert.ok(Math.max(...heights) >= 252);
  assert.ok(ribbonOf([3, 3, 3]).every(height => height === 0), "a flat line is flat");
  for (const bad of [null, [], [1], [1, NaN]]) assert.equal(ribbonOf(bad), null);
});

test("a scene needs the same permission as Right now", () => {
  const view = readFileSync(new URL("../ui/now-view.mjs", import.meta.url), "utf8");
  assert.match(view, /gate\.ok && !gate\.ask\)\(planNow\(wordsOf\(next\)/);
});
