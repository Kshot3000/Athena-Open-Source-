// WORLD-LIVE-1: airport weather, league games and what surfaces while the globe
// turns. Every report and game here is made up for the test and never ships.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAMES, STATIONS, crowd, gameLine, gamesScript, labelBox, matchDays, parseGames, parseGamesAsk, parseReports, pickLabels, skyWords, stories, thin, topGame, warmth } from "../ui/world-live.mjs";
import { cityPlace } from "../ui/world-cities.mjs";
import { placeScript } from "../ui/world-place.mjs";
import { regionCalled, regionNames } from "../ui/world-waters.mjs";
import { parseWorldCommand, parseWorldRequest, planBriefing } from "../ui/world-brief.mjs";
import { eventsNear } from "../ui/world-place.mjs";
import { LAYERS } from "../ui/world-feeds.mjs";
import { LEAGUES } from "../ui/now-ask.mjs";
import * as F from "./now-fixtures.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const now = F.NOW, HOUR = 3_600_000, DAY = 24 * HOUR;
const report = (icaoId, more = {}) => ({ icaoId, obsTime: (now - HOUR) / 1000, temp: 5, wspd: 5, cover: "BKN", clouds: [], lat: 40, lon: -73, ...more });
const reports = (list, options = {}) => parseReports(JSON.stringify(list), { now, ...options });

test("the app asks for the airports the page knows", () => {
  const native = read("../src-tauri/src/world_feeds.rs"), block = /const REPORTS[\s\S]*?;/.exec(native)[0];
  assert.match(block, /https:\/\/aviationweather\.gov\/api\/data\/metar\?format=json&ids=/);
  assert.deepEqual([...block.matchAll(/\b[A-Z]{4}\b(?=[,"])/g)].map(m => m[0]), Object.keys(STATIONS));
  assert.match(LAYERS.find(l => l.id === "weather").note, new RegExp(`${Object.keys(STATIONS).length} cities`));
  for (const league of LAYERS.find(l => l.id === "sports").scores) assert.ok(GAMES[league] && LEAGUES.some(l => (l.id ?? l[0]) === league), league);
});

test("an airport report becomes plain weather", () => {
  const [e] = reports([report("KJFK", { wgst: 20 })], { fahrenheit: true });
  assert.equal(e.title, "New York: 41°F, mostly cloudy");
  assert.deepEqual(e.facts, ["41°F (5°C)", "Mostly cloudy", "Wind 6 mph, gusts 23 mph", "Measured at the airport, from NOAA's Aviation Weather Center"]);
  assert.equal(reports([report("EGLL", { wspd: 0, cover: "CAVOK" })])[0].title, "London: 5°C, mostly clear");
  assert.ok(reports([report("EGLL", { wspd: 0 })])[0].facts.includes("No wind"));
  assert.equal(reports([report("RJTT", { wspd: 40 })])[0].sky, "Strong wind");
  assert.equal(warmth(-0.3, false), "0°C");
  for (const [wx, words] of [["+TSRA BR", "Thunderstorm"], ["-RA BR", "Light rain"], ["-SN", "Light snow"], ["+SN BLSN", "Heavy snow"], ["FZRA", "Freezing rain"], ["MIFG", "Fog"], ["HZ", "Haze"]]) assert.equal(skyWords(wx, "").label, words, wx);
  // Rain near the airport is not rain at the airport.
  assert.equal(skyWords("VCSH", "SCT").label, "Partly cloudy");
});

test("old, impossible and unknown reports are left out", () => {
  assert.equal(reports([report("KJFK", { obsTime: (now - 4 * HOUR) / 1000 }), report("KLAX", { temp: 99 }), report("KDEN", { temp: null }), report("KORD", { lat: 120 }), report("KXXX"), report("constructor"), null]).length, 0);
  const [e] = reports([report("KJFK", { temp: 1, obsTime: (now - 2 * HOUR) / 1000 }), report("KJFK", { temp: 9 })]);
  assert.equal(e.temp, 9);
  assert.throws(() => reports({ status: "error" }), /changed its feed/);
  assert.throws(() => parseReports("<html>"), /not a feed/);
});

const games = structuredClone(F.scores);
for (const [i, city, state] of [[0, "Los Angeles", "CA"], [1, "Chicago", "IL"], [2, "San Francisco", "CA"], [3, "Miami", "FL"]]) games.events[i].competitions[0].venue = { fullName: `Hall ${i}`, address: { city, state } };
games.events[0].competitions[0].headlines = [{ type: "Recap", shortLinkText: "Lakers pull away late" }];

test("a game stands at the city of its stadium", () => {
  const list = parseGames(JSON.stringify(games), "nba", now), [done, live, next] = list;
  assert.equal(list.length, 3, "a postponed game is not shown");
  assert.equal(live.title, "Celtics 77, Bulls 71");
  assert.ok(live.live && live.weight > done.weight && done.weight > next.weight);
  assert.ok(Math.abs(live.lat - 41.88) < 0.3 && Math.abs(live.lon + 87.63) < 0.3);
  assert.deepEqual(done.facts.slice(1), ["Hall 0, Los Angeles", "Lakers pull away late"]);
  assert.equal(next.title, "Lakers at Warriors");
  games.events[1].competitions[0].venue.address.city = "Nowhere Falls";
  const lost = parseGames(JSON.stringify(games), "nba", now)[1];
  games.events[1].competitions[0].venue.address.city = "Chicago";
  assert.equal(lost.lat, null, "never placed by guesswork");
  assert.equal(topGame(list, now), live);
  assert.match(gameLine(live, now), /^In the NBA: Celtics 77, Bulls 71, and it is still on\.$/);
  assert.match(gamesScript({ leagues: ["nba"], name: "NBA" }, list, now).text, /^One NBA game is on right now\. Celtics 77, Bulls 71\. Scores are from ESPN\.$/);
  assert.match(gamesScript({ leagues: ["mls"], name: "MLS" }, list, now).text, /lists no MLS games/);
  // Two days on, last night's basketball is gone.
  assert.equal(parseGames(JSON.stringify(games), "nba", now + 6 * DAY).filter(e => e.done).length, 0);
});

test("cities resolve by region, and unknown ones do not", () => {
  const near = (place, lat, lon) => { const p = cityPlace(place); assert.ok(p && Math.abs(p.lat - lat) < 0.4 && Math.abs(p.lon - lon) < 0.4, JSON.stringify([place, p])); };
  near({ city: "Kansas City", state: "MO", country: "USA" }, 39.1, -94.6);
  near({ city: "London", state: "", country: "England" }, 51.5, -0.1);
  near({ city: "Madrid", state: "", country: "Spain" }, 40.4, -3.7);
  for (const place of [{ city: "" }, { city: "Atlantis", country: "Greece" }, undefined]) assert.equal(cityPlace(place), null);
});

test("soccer's other match days come from its own calendar", () => {
  const slate = { leagues: [{ calendar: ["2026-12-20T05:00Z", "2026-12-22T05:00Z", "2026-12-26T05:00Z", "2027-01-20T05:00Z", 7, "x"] }], events: [{ date: "2026-12-22T20:00Z" }] };
  assert.deepEqual(matchDays(JSON.stringify(slate), "epl", now), ["20261220", "20261226"]);
  assert.deepEqual(matchDays(JSON.stringify(slate), "nfl", now), []);
  assert.deepEqual(matchDays("nonsense", "epl", now), []);
});

test("asking for games", () => {
  for (const [ask, leagues] of [["show me the NFL games", ["nfl"]], ["what games are on?", null], ["Premier League", ["epl"]], ["show me soccer", ["epl", "ucl", "laliga", "mls"]], ["any hockey games tonight", ["nhl"]], ["show me the live scores", null]])
    assert.deepEqual(parseGamesAsk(ask)?.leagues, leagues, ask);
  for (const ask of ["play a game", "game of thrones", "show me Tokyo", "video games", ""]) assert.equal(parseGamesAsk(ask), null, ask);
  // In the chat, scores stay with Right now unless the globe is named.
  assert.equal(parseWorldRequest("NFL scores"), null);
  assert.deepEqual(parseWorldRequest("show me the NFL games on the globe"), { action: "command", text: "show me the NFL games" });
  assert.equal(parseWorldCommand("show me the NFL games").action, "games");
  assert.equal(parseWorldCommand("spin the globe").action, "home");
  assert.equal(parseWorldCommand("hide the weather").action, parseWorldCommand("hide the news").action);
  assert.notEqual(parseWorldCommand("fly to Tokyo").action, "games");
});

const mark = (id, layer, lat, lon, more = {}) => ({ id, layer, lat, lon, time: now - HOUR, weight: 0.5, title: id, source: "x", ...more });

test("few marks from space, all of them up close", () => {
  assert.deepEqual([20_000_000, 6_000_000, 500_000].map(crowd), [2, 1, 0]);
  const fires = Array.from({ length: 300 }, (_, i) => mark(`f${i}`, "events", 35 + (i % 20) * 0.5, -120 + Math.floor(i / 20), { weight: i / 300 }));
  const [far, mid, close] = [2, 1, 0].map(level => thin("events", fires, level));
  assert.ok(far.length <= 16 && mid.length < 20 && close.length === 300, `${far.length} ${mid.length}`);
  assert.ok(mid.includes(fires[299]), "the strongest stays");
  assert.ok(thin("events", fires, 2, "f0").includes(fires[0]), "the chosen one stays");
  assert.equal(thin("aircraft", fires, 2).length, 300);
  const news = ["a", "b"].map(id => mark(id, "news", 10, 10, { country: "Chile" }));
  assert.equal(thin("news", news, 2).length, 1, "one mark for each country");
});

test("a label needs a fresh story with a place", () => {
  const list = [mark("new", "news", 1, 1), mark("old", "news", 1, 1, { time: now - 5 * DAY }), mark("small", "quakes", 1, 1, { mag: 3 }), mark("big", "quakes", 1, 1, { mag: 6 }), mark("nowhere", "news", null, null), mark("fire", "events", 1, 1, { kind: "Wildfires" }), mark("plane", "aircraft", 1, 1)];
  assert.deepEqual(stories(list, now).map(e => e.id), ["new", "big"]);
});

test("labels stay inside, apart and varied", () => {
  const area = { left: 0, top: 0, right: 1200, bottom: 800 }, size = { width: 232, height: 100, stem: 46, rise: 34 };
  const at = { n1: [400, 200], n2: [420, 210], n3: [380, 600], q1: [800, 300], w1: [820, 600], edge: [500, 400] };
  const spot = e => ({ x: at[e.id][0], y: at[e.id][1], edge: e.id === "edge" });
  const list = [mark("edge", "sports", 0, 0, { weight: 1 }), mark("n1", "news", 0, 0, { weight: 0.9 }), mark("n2", "news", 0, 0, { weight: 0.8 }), mark("n3", "news", 0, 0, { weight: 0.7 }), mark("q1", "quakes", 0, 0), mark("w1", "weather", 0, 0, { weight: 0.2 })];
  const options = { spot, area, size, max: 3, middle: 600 }, picked = pickLabels(list, options);
  assert.deepEqual(picked, [{ id: "n1", side: "left" }, { id: "q1", side: "right" }, { id: "w1", side: "right" }]);
  // What is on show stays; what was seen lately does not come back.
  assert.deepEqual(pickLabels(list, { ...options, max: 1, shown: [{ id: "w1", side: "right" }] }), [{ id: "w1", side: "right" }]);
  assert.ok(!pickLabels(list, { ...options, seen: new Map([["n1", 0]]) }).some(p => p.id === "n1"));
  assert.deepEqual(pickLabels(list, { ...options, max: 1, narrow: true })[0].side, "above");
  assert.deepEqual(labelBox({ x: 400, y: 200 }, "left", size, area), { left: 122, top: 116, right: 354, bottom: 216 });
});

test("a briefing closes with one game, after the news that matters", () => {
  const live = parseGames(JSON.stringify(games), "nba", now).find(e => e.live), quake = mark("q", "quakes", 1, 1, { mag: 6.4, weight: 0.8, place: "Chile" });
  assert.deepEqual(planBriefing({ entities: [live, quake], now }).map(s => s.entity.layer), ["quakes", "sports"]);
  assert.deepEqual(planBriefing({ entities: [live], now }), [], "a score alone is not the state of the world");
});

test("a place card names a game only in its own city, after real events", () => {
  const live = parseGames(JSON.stringify(games), "nba", now).find(e => e.live), quake = mark("q", "quakes", 40, -90, { mag: 4 });
  assert.deepEqual(eventsNear([live, quake], { lat: 41.9, lon: -87.7 }, now).map(e => e.entity.layer), ["quakes", "sports"]);
  assert.deepEqual(eventsNear([live], { lat: 39.8, lon: -89.6 }, now), []);
});

test("World opens on the whole Earth, without the last visit's words", () => {
  const view = read("../ui/world-view.mjs"), fresh = /function fresh\(\) \{[\s\S]*?\n  \}/.exec(view)[0];
  assert.match(view, /if \(!dialog\.open\) \{ if \(!keep\) fresh\(\); dialog\.showModal\(\);/);
  for (const part of ["choose(null)", 'caption("")', "setTime(null)", "globe?.home("]) assert.ok(fresh.includes(part), part);
});

test("closer, farther, the whole Earth, and the seas by name", () => {
  for (const [said, closer] of [["zoom in", true], ["go closer", true], ["zoom out", false], ["further away", false], ["zoom out a bit", false]]) assert.deepEqual([parseWorldCommand(said).action, parseWorldCommand(said).closer], ["zoom", closer], said);
  assert.equal(parseWorldCommand("zoom out a lot").far, true); assert.equal(parseWorldCommand("zoom all the way out").action, "home");
  assert.deepEqual(parseWorldCommand("zoom in on Paris"), { action: "find", name: "Paris" }); assert.equal(parseWorldCommand("go back").action, "ask");
  assert.deepEqual([regionCalled("the Red Sea").title, regionCalled("red sea").named, regionCalled("Siberia").named, regionCalled("Red Sea Hills")], ["Red Sea", "the Red Sea", "Siberia", null]);
  assert.equal(new Set(regionNames()).size, regionNames().length);
  for (const name of regionNames()) { const { lat, lon, height } = regionCalled(name); assert.ok(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && height >= 1e5 && height <= 2e7, name); }
  const said = placeScript({ title: "Red Sea", region: "the Red Sea", country: null, sea: null, weather: { celsius: 26, offset: 0 }, about: null });
  assert.equal(said, "This is the Red Sea.");
});
