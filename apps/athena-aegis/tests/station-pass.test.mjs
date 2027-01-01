// STATION-PASS-1: when the space station can be seen, worked out from its orbit, and the ways people ask for it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseOwnHowTo } from "../ui/own-howto.mjs";
import { skyNext } from "../ui/press-next.mjs";
import { findPlace } from "../ui/sky-math.mjs";
import { parseStationAsk } from "../ui/station-ask.mjs";
import { AHEAD, orbitAge, passReminder, passesBetween, stationAnswer, stationOrbit } from "../ui/station-pass.mjs";
import { routeOf } from "./everyday/route.mjs";

const orbit = stationOrbit(readFileSync(new URL("./fixtures/station-orbit.csv", import.meta.url), "utf8"));
const NOW = new Date("2027-01-01T11:00:00Z"), DAY = 86_400_000, DENVER = findPlace("Denver"), SINGAPORE = findPlace("Singapore");
const YES = [
  "when can I see the space station",
  "when will the ISS be visible",
  "when does the space station fly over my house",
  "what time does the iss pass over tonight",
  "is the space station visible tonight",
  "can I see the ISS tomorrow night",
  "when is the next ISS pass",
  "when is the next space station flyover in Denver",
  "ISS passes this week",
  "space station tonight",
  "where do I look for the space station",
  "when is the space station overhead",
  "will the space station pass over Fresno tonight",
  "is the iss above me right now",
  "when is the next time the ISS flies over",
  "can you see the space station with the naked eye",
  "remind me when the space station passes over",
  "let me know when the ISS is overhead",
  "when does the ISS pass over and remind me 10 minutes before",
  "how do I see the space station",
  "what time should I go outside to see the ISS",
  "show me when the ISS passes",
  "international space station sightings near me",
  "iss sighting times",
  "is there a space station pass tonight",
  "did I miss the space station",
  "best time to see the space station",
  "Athena, can you tell me when the space station will be visible from here?",
  "when can we see the international space station in Portland, Maine",
  "when can I see the space station from Milwaukee tomorrow",
  "what time will the ISS fly over Chicago tonight?",
  "will I be able to see the space station on Saturday",
  "when does the space station pass by",
  "when is the space station going to be visible again",
  "next iss flyover",
  "are there any ISS flyovers this weekend",
  "when's the next space station pass",
  "is the space station up right now",
  "can I see the space station right now",
  "when can you see the iss tonight",
  "what nights can I see the space station",
  "how can I spot the ISS tonight",
  "remind me to look for the space station",
  "where in the sky is the space station visible tonight",
  "is the ISS passing over tonight",
  "will the ISS be visible in the morning",
  "when can I see the ISS on January 5",
  "when is the best time to see the ISS",
  "what time is the space station tonight",
  "set a reminder for the next space station pass",
  "will the ISS fly over London",
  "is the ISS over Dallas tonight",
];
const NO = [
  "where is the space station",
  "where is the ISS right now",
  "show me the space station",
  "follow the space station",
  "what is the iss",
  "who is on the space station",
  "how fast does the space station go",
  "how many people are on the ISS",
  "when was the space station built",
  "when will the space station be retired",
  "when will the ISS come down",
  "what does the space station look like",
  "can you go to the space station",
  "how do people get to the space station",
  "how long does it take to get to the space station",
  "is the space station real",
  "how high is the space station",
  "write a story about the space station",
  "when does the space station movie come out",
  "remind me to buy the space station lego",
  "what time is it on the space station",
  "how many times does the ISS orbit the earth",
  "draw the space station",
  "when can I see the doctor",
  "I missed the bus",
  "is this an issue",
  "can I see my list",
  "is the ISS still up there",
  "will the space station fall",
  "can I visit the space station",
];

// Made with another program, PyEphem 4.2.1, from the same orbit: seen from, until, highest degrees.
const OTHER = {
  Chicago: [["2027-01-01T11:53:35Z", "2027-01-01T11:56:15Z", 18.6], ["2027-01-02T11:07:25Z", "2027-01-02T11:08:30Z", 18.0], ["2027-01-11T00:29:55Z", "2027-01-11T00:32:40Z", 50.2]],
  Denver: [["2027-01-01T11:53:35Z", "2027-01-01T11:54:55Z", 22.0], ["2027-01-02T12:40:20Z", "2027-01-02T12:42:20Z", 21.6], ["2027-01-09T02:03:55Z", "2027-01-09T02:05:05Z", 19.6], ["2027-01-10T01:15:50Z", "2027-01-10T01:18:55Z", 26.5], ["2027-01-11T00:28:15Z", "2027-01-11T00:32:15Z", 15.2], ["2027-01-11T02:03:25Z", "2027-01-11T02:05:35Z", 36.0]],
  Singapore: [["2027-01-01T12:49:35Z", "2027-01-01T12:51:20Z", 28.9], ["2027-01-02T12:01:35Z", "2027-01-02T12:05:25Z", 28.4], ["2027-01-03T12:50:05Z", "2027-01-03T12:52:25Z", 19.8], ["2027-01-04T12:00:55Z", "2027-01-04T12:06:35Z", 46.8], ["2027-01-06T21:59:50Z", "2027-01-06T22:04:55Z", 20.9], ["2027-01-08T22:00:50Z", "2027-01-08T22:05:10Z", 67.3], ["2027-01-09T21:14:50Z", "2027-01-09T21:16:30Z", 25.6]],
};
test("the passes are those another program finds", () => {
  for (const [city, wanted] of Object.entries(OTHER)) {
    const { seen } = passesBetween(orbit, findPlace(city), new Date("2027-01-01T04:00:00Z"), new Date("2027-01-11T04:00:00Z"));
    assert.equal(seen.length, wanted.length, city);
    wanted.forEach(([start, end, top], i) => {
      assert.ok(Math.abs(seen[i].start.date - Date.parse(start)) <= 30_000 && Math.abs(seen[i].end.date - Date.parse(end)) <= 30_000, `${city} ${start}`);
      assert.ok(Math.abs(seen[i].top.alt - top) < 4, `${city} ${start}: ${seen[i].top.alt}`);
    });
  }
});

test("every way of asking is read, and facts about the station go on to her", () => {
  for (const ask of YES) { assert.equal(parseStationAsk(ask, { now: NOW })?.ask, "station", ask); assert.equal(parseOwnHowTo(ask)?.id, undefined, ask); }
  for (const ask of NO) assert.equal(parseStationAsk(ask, { now: NOW }), null, ask);
  for (const ask of ["when can I see the space station", "is the ISS visible tonight", "remind me when the space station passes over"]) assert.equal(routeOf(ask), "station", ask);
  for (const ask of ["where is the ISS right now", "where is the space station", "show me the space station"]) assert.equal(routeOf(ask), "world", ask);
});

test("the day, the town and the reminder are taken out of the question", () => {
  const now = new Date(2027, 0, 1, 12, 30), read = (text, last) => { const { ask, ...rest } = parseStationAsk(text, { now, last }) ?? { none: true }; return rest; };
  assert.deepEqual(read("will the space station pass over Fresno tonight"), { days: 0, town: "Fresno" });
  assert.deepEqual(read("when can we see the international space station in Portland, Maine"), { town: "Portland, Maine" });
  assert.deepEqual(read("ISS passes this week"), { days: 0, span: 7 }); assert.deepEqual(read("can I see the space station right now"), { now: true });
  assert.deepEqual(read("when does the ISS pass over and remind me 10 minutes before"), { remind: true, ahead: 10 });
  const last = { ask: "station", at: 5, town: "Denver" };
  for (const [text, want] of [["what about tomorrow", { days: 1, town: "Denver" }], ["and the one after that?", { town: "Denver", after: 5 }], ["where do I look", { at: 5, town: "Denver", about: "where" }], ["do I need a telescope", { at: 5, town: "Denver", about: "bright" }], ["how long will it be visible", { at: 5, town: "Denver", about: "long" }], ["remind me 15 minutes before", { at: 5, town: "Denver", remind: true, ahead: 15 }], ["I'm in Milwaukee", { town: "Milwaukee" }], ["what about Seattle tomorrow", { days: 1, town: "Seattle" }]]) assert.deepEqual(read(text, last), want, text);
  for (const text of ["thanks", "what about my list", "what's the weather tomorrow", "remind me to call mom tomorrow at 5", "I'm tired", "how long is the movie Titanic", "what's the brightest star", "tell me a joke", "I'm going to bed", "where is my phone", "when is my dentist appointment", "how long do turtles live", "I'm hungry", "I am happy"]) assert.equal(parseStationAsk(text, { now, last }), null, text);
  assert.equal(skyNext("which one is the brightest", last), null);
});

const answer = (request, place = SINGAPORE, now = NOW) => stationAnswer({ ask: "station", ...request }, orbit, place, now);
test("she tells when, where and how long, and says so when there is none", () => {
  const first = answer({});
  assert.match(first.text, /^You can next see the space station from Singapore tonight at 8:49 PM\. You can see it for about 2 minutes\. It comes up in the southwest and fades out .* in the Earth's shadow, at 8:51 PM\./);
  // That one is short, so the good one is named as well, and not a second time below.
  assert.match(first.text, /A better one comes on Monday at 8:00 PM: about 6 minutes, high in the northwest\./); assert.equal(first.text.match(/Monday/g).length, 1);
  assert.doesNotMatch(first.said, /Other times/);
  const at = first.pass.start.date.getTime(), second = answer({ after: at });
  assert.match(second.text, /^The one after that is tomorrow at 8:01 PM/);
  assert.match(answer({ at: second.pass.start.date.getTime(), about: "long" }).text, /^For about 4 minutes, from 8:01 PM to 8:05 PM\.$/);
  assert.equal(answer({ at: second.pass.start.date.getTime(), remind: true }).pass.start.date.getTime(), second.pass.start.date.getTime());
  assert.match(answer({ days: 0 }, DENVER, new Date(NOW.getTime() + 7 * 3_600_000)).text, /^Not tonight\. It does pass over, but in the Earth's shadow.* tomorrow at 5:40 AM/);
  assert.match(answer({ days: 0 }, findPlace("London")).text, /can't be seen from London in the next 10 days/);
  assert.match(answer({}, findPlace("Longyearbyen")).text, /never comes high enough over Longyearbyen/);
  assert.match(answer({ days: 19 }, DENVER).text, /^That is too far ahead/);
  const during = answer({ now: true }, SINGAPORE, new Date(at + 60_000)); assert.match(during.text, /^Yes, right now! Look .* until 8:51 PM\.$/);
});

test("a guessed place and an old orbit are said", () => {
  assert.match(answer({}, { ...DENVER, guess: true }).text, /I took Denver, the city of your time zone/); assert.doesNotMatch(answer({}).text, /time zone|newest orbit/);
  const late = new Date(NOW.getTime() + 5 * DAY); assert.match(answer({}, SINGAPORE, late).text, /The newest orbit I have is from January 1, so the times can be off/);
  assert.ok(orbitAge(orbit, late) > 4 && AHEAD === 10);
  assert.throws(() => stationOrbit("OBJECT_NAME,MEAN_MOTION,NORAD_CAT_ID\nCSS (TIANHE),15.6,48274\n"), /without the space station/); assert.throws(() => stationOrbit("<html>"), /changed its feed/);
});

test("the reminder comes before the pass and names the way to look", () => {
  const { pass } = answer({}), set = passReminder(pass, SINGAPORE, NOW, 15);
  assert.equal(pass.start.date - set.due, 15 * 60_000); assert.equal(set.text, "go out and see the space station at 8:49 PM, low in the southwest");
  assert.equal(passReminder(pass, SINGAPORE, pass.start.date), null);
});
