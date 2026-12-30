// SKY-WORDS-1: questions about the sky get their own answer, never a guess.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as A from "../ui/vendor/sky/astronomy.min.js";
import { bodyAt, comingUp, findPlace, observerAt, parseSkyAsk, sunAltitude } from "../ui/sky-math.mjs";
import { skyAnswer } from "../ui/sky-view.mjs";
import { TOTALS, parseSkyTalk } from "../ui/sky-words.mjs";

const CHICAGO = findPlace("Chicago"), SYDNEY = findPlace("Sydney"), STOCKHOLM = findPlace("Stockholm");
// Local noon-ish parts are used for "today", so the evening of December 30 is given in the machine's own time.
const EVENING = new Date("2026-12-31T01:30:00Z");
const ask = (text, { now = EVENING, place = CHICAGO, last } = {}) => {
  const request = parseSkyTalk(text, { now, last }); assert.ok(request, `not read: ${text}`);
  return { request, ...skyAnswer(request, request.place ?? place, now) };
};
const says = (text, pattern, options) => assert.match(ask(text, options).text, pattern, text);

test("yes or no comes first, and the next one after it", () => {
  for (const text of ["is it a full moon tonight", "Athena, is the moon full tonight?", "is there a full moon tonight", "is tonight a full moon"]) says(text, /^No\. Tonight the Moon is a last quarter, \d+ percent lit\. The next full Moon is on January 22 at 6:17 AM/);
  says("is it a full moon tonight", /^Yes, tonight is the full Moon/, { now: new Date("2026-12-24T02:00:00Z") });
  says("is it a full moon tonight", /^Almost\. The Moon is 9\d percent lit tonight and looks full/, { now: new Date("2026-12-25T02:00:00Z") });
  says("is venus a morning star", /^Yes\./); says("is venus an evening star", /^No, it comes up later in the night\./);
});

test("the Moon's own dates", () => {
  says("when is the next new moon", /^The next new Moon is on January 7 at 2:25 PM/);
  says("when is the full moon in march", /^In March the full Moon is on March 22 at 5:44 AM/);
  says("when was the last full moon", /was on December 23 at 7:28 PM, 7 days ago/);
  says("when is the next blue moon", /on December 31, 2028/);
  says("when is there a full moon this month", /^This month the full Moon was on December 23 .* The next one is on January 22/);
  says("what phase is the moon", /^Right now the Moon is a last quarter, \d+ percent lit, and shrinking\. It rises at 12:38 AM tomorrow/);
  says("what time does the moon rise tonight", /rises at 12:38 AM tomorrow, in the east/);
  says("why can't i see the moon", /^It is below the horizon\./);
});

test("when something can be seen is worked out: high enough, and dark enough", () => {
  for (const text of ["when can i see jupiter", "what time can I see Jupiter tonight", "when will jupiter be visible", "best time to see jupiter", "is jupiter visible tonight"]) {
    const { text: said, target, best } = ask(text);
    assert.match(said, /you can see Jupiter tonight: from about 9:00 PM, low in the east, until dawn/, text); assert.equal(target.id, "body:Jupiter");
    assert.ok(bodyAt("Jupiter", best.date, observerAt(CHICAGO)).alt > 6 && sunAltitude(best.date, CHICAGO) < -5, "the view opens when it is up");
  }
  says("can i see mercury", /^No\. Mercury can't be seen from Chicago tonight: it is too close to the Sun\. From about \w+ \d+/);
  says("when can i see the southern cross", /^The Southern Cross can't be seen from Chicago/); says("when can i see the southern cross", /you can see the Southern Cross tonight/, { place: SYDNEY });
  says("when does polaris set", /^Polaris never sets in Chicago/);
  says("what planets can i see tonight", /no planet can be seen .* tonight\.$/, { place: STOCKHOLM, now: new Date("2027-06-20T12:00:00Z") });
});

test("the planets of a night are all of them, not only those up this minute", () => {
  for (const text of ["what planets can I see tonight?", "which planets are visible right now", "what planets are out tonight", "planets tonight", "are the planets aligned tonight"]) {
    const { text: said, said: aloud } = ask(text);
    assert.deepEqual([...said.matchAll(/^- (\w+):/gm)].map(m => m[1]), ["Saturn", "Jupiter", "Mars", "Venus"], text);
    assert.ok(!/\n|- |[^.] Not /.test(aloud), `read aloud it is plain sentences: ${aloud}`);
  }
});

test("before sunrise, now is this morning and tonight is the coming night", () => {
  const now = new Date("2026-12-30T12:35:00Z");
  says("which planets are visible right now", /three planets with your own eyes this morning:/, { now }); says("what planets can I see tonight", /four planets with your own eyes tonight:/, { now });
  says("when can i see saturn", /^Saturn can't be seen from Chicago any more this morning: it has gone down\. The next night you can see it from about 5:\d\d PM/, { now });
  says("can i see jupiter tonight", /up now/, { now: new Date("2027-01-02T08:30:00Z") });
});

test("that bright star is named by where it stands", () => {
  says("what's that bright star in the west", /^The brightest point in the west now is Vega, a star in Lyra, low in the northwest/);
  says("what's the bright red star", /^The brightest red point now is Betelgeuse/);
  says("what planet is that in the east", /^I know of no planet in the east now/);
  says("what's that bright star next to the moon", /^The bright point nearest to the Moon now is Jupiter, a planet/, { place: SYDNEY, now: new Date("2027-02-20T12:00:00Z") });
  says("what's next to the moon tonight", /^The Moon is not up yet\. .* Spica/);
  says("what's that bright star in the west", /^It is still light, so I looked at the sky once it is dark/, { now: new Date("2026-12-30T18:30:00Z") });
});

test("showers, eclipses, seasons and darkness", () => {
  says("when are the perseids", /^The Perseids peak on August 13/); says("is there a meteor shower tonight", /^No big one tonight\..*Quadrantids, on January 3/);
  says("is there a meteor shower tonight", /^Yes, the Geminids/, { now: new Date("2026-12-14T03:00:00Z") });
  // Within two days of a peak or a solstice the yearly search found nothing.
  for (const hours of [2, 20, 40, 60]) { const now = new Date(Date.parse("2026-12-14T13:40:00Z") - hours * 3600000); assert.equal(comingUp(now, CHICAGO).find(event => event.kind === "meteors").title, "Geminids meteor shower", `${hours} hours before`); }
  says("when is the winter solstice", /^The first day of winter is today, at 2:50 PM/, { now: new Date("2026-12-21T06:00:00Z") });
  says("when is the next total solar eclipse", /on August 2, 2027\..*can't be seen from Chicago/); says("when is the next total lunar eclipse", /on June 25, 2029/);
  says("when is the next eclipse in Sydney", /^Seen from Sydney/);
  says("when is the winter solstice", /December 21, 2027.*9 hours and 8 minutes in Chicago/); says("when is the winter solstice", /on June 22/, { place: SYDNEY, now: new Date("2027-02-20T12:00:00Z") });
  says("when is the first day of autumn", /^The first day of autumn is on September 23/);
  says("what time do the stars come out", /first bright stars show at about 5:00 PM this evening/, { now: new Date("2026-12-30T18:30:00Z") });
  says("can i see the milky way tonight", /^Only its faint part tonight/);
});

test("the list of total eclipses agrees with astronomy-engine", () => {
  for (const [day, path, [lat, lon]] of TOTALS) {
    const found = A.SearchLocalSolarEclipse(new Date(Date.parse(day) - 86400000), new A.Observer(lat, lon, 0));
    assert.ok(Math.abs(found.peak.time.date - Date.parse(`${day}T12:00:00Z`)) < 86400000, `${day}: ${found.peak.time.date.toISOString()}`);
    assert.ok(found.obscuration > .97, `${day} over ${path}: ${found.obscuration}`);
  }
});

test("what follows stays on the subject", () => {
  const { request } = ask("when can i see saturn");
  const next = ask("what about tomorrow", { last: request }); assert.match(next.text, /you can see Saturn tomorrow night/);
  assert.match(ask("and mars?", { last: next.request }).text, /you can see Mars/);
  assert.match(ask("and the next new moon", { last: ask("when is the full moon").request }).text, /^The next new Moon/);
  assert.equal(parseSkyTalk("what about tomorrow", { now: EVENING }), null); assert.equal(parseSkyTalk("thanks", { now: EVENING, last: request }), null);
});

test("other sentences go on to their own reader", () => {
  for (const text of ["when can i see leo", "when can i see leo at school", "when will phoenix be up", "what's that light in the kitchen", "what's that light", "what is the red planet", "who is orion", "when is the next moon landing", "is mars habitable", "when does it get dark", "what time is sunset", "when does the sun rise",
    "tell me about saturn", "what is a blue moon", "when can i see you", "what planet is the biggest", "what is the brightest", "what's the weather tonight", "remind me when the full moon is", "how far away is the moon", "when does winter break start", "when was the last supermoon", "the moon", "what's in the sky at 10 tonight", ""])
    assert.equal(parseSkyTalk(text, { now: EVENING }), null, text);
  // Without a night named these were already answered with where to look.
  for (const text of ["where is jupiter", "is mars up", "when is the next eclipse"]) { assert.equal(parseSkyTalk(text, { now: EVENING }), null, text); assert.ok(parseSkyAsk(text)); }
});

test("the chat asks this reader first, and speaks its plain sentences", async () => {
  const [app, view] = await Promise.all(["app.js", "sky-view.mjs"].map(name => readFile(new URL(`../ui/${name}`, import.meta.url), "utf8")));
  assert.match(app, /parseSkyTalk\(said,\{last:skyBefore\}\)\?\?parseSkyAsk\(asked/); assert.match(view, /answer\.said \?\? answer\.text/);
});
