// GLIMMER-ROUND-1: what she got wrong with Glimmer on a real PC, 23 December 2026.
import assert from "node:assert/strict";
import test from "node:test";
import { parseSkyAsk, skyReminder } from "../ui/sky-math.mjs";
import { skyAnswer } from "../ui/sky-view.mjs";
import { parseNowRequest } from "../ui/now-ask.mjs";
import { weatherWords } from "../ui/now-feeds.mjs";
import { parseMusicRequest } from "../ui/music-source.mjs";
import { chessTalk, newGame, otherStrength } from "../ui/chess-source.mjs";
import { createLists, parseListAsk } from "../ui/lists.mjs";

process.env.TZ = "America/Chicago";
const CHICAGO = { name: "Chicago", lat: 41.85, lon: -87.65, zone: "America/Chicago" };
const NOW = new Date(2026, 11, 23, 20, 23);

test("the full moon and its reminder are worked out, and never lie in the past", () => {
  for (const ask of ["look up when the next full moon is and set a reminder the evening before", "When is the next full moon? Remind me the evening before", "remind me the evening before the next full moon"]) {
    const got = skyReminder(ask, CHICAGO, NOW); assert.equal(got?.action, "set", ask); assert.match(got.text, /^the full Moon \(\w+, January 22 at /); assert.ok(got.due > NOW); assert.equal(got.due.getHours(), 19); assert.equal(got.due.getDate(), 21);
  }
  assert.match(skyReminder("remind me 2 days before the next solar eclipse", CHICAGO, NOW)?.text ?? "none", /Sun|none/);
  for (const no of ["remind me tomorrow at 9 to call the bank", "when is the next full moon", "remind me the evening before the party"]) assert.equal(skyReminder(no, CHICAGO, NOW), null, no);
  assert.deepEqual(parseSkyAsk("look up when the next full moon is"), { target: null, coming: "moon" });
});

test("the sky: plain words, a time, and what follows", () => {
  const on = (text, last) => parseSkyAsk(text, { now: NOW, last });
  assert.deepEqual(on("what's up there tonight"), { target: null });
  const first = on("where's Jupiter"); assert.equal(first.target, "body:Jupiter");
  const then = on("what about tomorrow at 10", first); assert.equal(then.target, "body:Jupiter"); assert.equal(+then.at, +new Date(2026, 11, 24, 22));
  assert.equal(+on("where's Jupiter at 6 am tomorrow").at, +new Date(2026, 11, 24, 6));
  assert.equal(on("and Saturn?", first).target, "body:Saturn"); assert.ok(on("what about tomorrow", first).night);
  for (const no of ["what about lunch tomorrow at 12", "what about dinner", "and then?", "and", "thanks", "remind me tomorrow at 10 to call mom", "tell me a story"]) assert.equal(on(no, first), null, no);
  for (const no of ["what about tomorrow at 10", "and Saturn?", "what's up tonight", "what's up"]) assert.equal(on(no), null, no);
  assert.match(skyAnswer(then, CHICAGO, NOW).text, /^From Chicago at 10:00 PM tomorrow: .*Jupiter/);
  assert.match(skyAnswer(first, CHICAGO, NOW).text, /^Jupiter is (?:not up yet|still too low to see well)\. From Chicago at /);
});

test("what to cook is no shopping", () => {
  const lists = createLists({ getItem: () => null, setItem() {}, removeItem() {} });
  for (const no of ["i need to figure out what to cook with chicken and rice", "i need an idea for chicken and rice", "we need a recipe for chicken", "i need help with rice"]) assert.notEqual(parseListAsk(no, undefined, lists)?.do, "add", no);
  for (const yes of ["i need chicken and rice", "we need milk", "need eggs"]) assert.equal(parseListAsk(yes, undefined, lists)?.do, "add", yes);
});

test("an umbrella gets a yes or no, for the hour asked", () => {
  const ask = parseNowRequest("what's the weather in Chicago tomorrow and should I bring an umbrella to a 2 pm walk");
  assert.deepEqual(ask, { kind: "weather", place: "Chicago", when: "tomorrow", wear: "umbrella", hour: 14 });
  assert.equal(parseNowRequest("do i need an umbrella at 2pm").place, ""); assert.equal(parseNowRequest("do i need an umbrella at 2pm").hour, 14);
  assert.deepEqual(parseNowRequest("what's the weather in Denver"), { kind: "weather", place: "Denver", when: "now" });
  const H = 3600000, offset = -21600, midnight = Date.UTC(2026, 11, 24, 6), day = i => ({ time: midnight + (i - 1) * 24 * H, code: 71, high: -1.7, low: -8, rain: 8 });
  const w = { temp: 3, feels: 3, code: 3, offset, days: [0, 1, 2].map(day), hours: [], ahead: Array.from({ length: 48 }, (_, i) => ({ time: midnight + i * H, temp: -3, rain: 5, code: 3 })) }, place = { name: "Chicago", code: "US" };
  const words = weatherWords(place, w, "tomorrow", "umbrella", 14);
  assert.match(words, /^You don't need an umbrella at 2 PM\. At 2 PM it should be 27°, .*5% chance/); assert.match(words, /a slight chance of .*snow.*8% chance/);
  w.ahead = []; w.days[1].rain = 80; assert.match(weatherWords(place, w, "tomorrow", "umbrella", 14), /^Yes, take an umbrella\. /);
});

test("calmer music is another piece", () => {
  const on = (text, piece) => parseMusicRequest(text, { playing: true, piece });
  assert.deepEqual(on("something calmer", "night"), { play: true, piece: "sea" }); assert.deepEqual(on("something calmer", "sea"), { play: true, piece: "night" });
  assert.deepEqual(on("play something a bit more upbeat", "sea"), { play: true, piece: "morning" }); assert.deepEqual(on("calmer", "morning"), { play: true, piece: "sea" });
  assert.equal(parseMusicRequest("something calmer"), null); assert.equal(on("something happier to talk about", "sea"), null);
});

test("chess words in the conversation reach the board", () => {
  const game = newGame();
  for (const yes of ["e4", "knight to f3", "undo that", "make it easier", "too hard for me", "play a bit harder"]) assert.deepEqual(chessTalk(yes, game, "easy"), { said: yes }, yes);
  for (const no of ["thanks", "what's the weather", "undo my reminder", "make it shorter", "tell me about bobby fischer", "is chess hard"]) assert.equal(chessTalk(no, game, "easy"), null, no);
  assert.equal(otherStrength("make it easier", "easy").id, "gentle"); assert.equal(otherStrength("make it easier", "gentle"), null); assert.equal(otherStrength("harder", "easy").id, "steady");
});
