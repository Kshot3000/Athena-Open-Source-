// CHATS-BY-DAY-1 (owner, 2026-12-23: "improving visuals, improving Gui ...
// improving User experience and interface"): the Chats window sorts kept chats
// under the day they were used last, says when and shows their newest words;
// both lists of chats fade where more lies beyond their edge; and the greeting
// names the chat used last, not the one kept at the top.
// Run: node --test tests/chat-days.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DAYS, byDay, dayOf, litPieces, moreIn, newestWords, plainLine, usedLast, whenFull, whenShort } from "../ui/chat-days.mjs";

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
// A Wednesday afternoon, in the clock of whoever runs the test.
const now = +new Date(2026, 11, 23, 17, 30), at = (...when) => +new Date(...when);
const chat = (title, when, more = {}) => ({ title, messages: when ? [{ role: "user", content: `${title}?`, ts: new Date(when).toISOString() }, { role: "assistant", content: `About ${title}.`, ts: new Date(when).toISOString() }] : [], ...more });

test("a chat stands under the day it was used last", () => {
  assert.equal(dayOf(at(2026, 11, 23, 0, 5), now), "Today");
  assert.equal(dayOf(at(2026, 11, 22, 23, 55), now), "Yesterday", "five minutes before midnight is yesterday, not today");
  assert.equal(dayOf(at(2026, 11, 22, 0, 0), now), "Yesterday");
  assert.equal(dayOf(at(2026, 11, 21, 12), now), "Past 7 days");
  assert.equal(dayOf(at(2026, 11, 17, 1), now), "Past 7 days");
  assert.equal(dayOf(at(2026, 11, 16, 23), now), "Past 30 days");
  assert.equal(dayOf(at(2026, 10, 24, 9), now), "Past 30 days");
  assert.equal(dayOf(at(2026, 10, 23, 9), now), "Earlier");
  assert.equal(dayOf(at(2025, 11, 23), now), "Earlier");
  assert.equal(dayOf(0, now), "Earlier", "a chat without a time is not passed off as today's");
  assert.equal(dayOf(now + 60_000, now), "Today", "a clock that was set back does not hide a chat");
});

test("the list keeps its order, pinned chats come first under their own heading, and no heading stands empty", () => {
  const threads = [chat("Lasagna", at(2026, 11, 18), { pinned: true }), chat("Dinner", at(2026, 11, 23, 16)), chat("Door", at(2026, 11, 23, 9)), chat("Story", at(2026, 11, 22, 20)), chat("Taxes", at(2026, 9, 1))];
  const days = byDay(threads, now);
  assert.deepEqual(days.map(day => [day.name, day.chats.map(c => c.title)]), [["Kept at the top", ["Lasagna"]], ["Today", ["Dinner", "Door"]], ["Yesterday", ["Story"]], ["Earlier", ["Taxes"]]]);
  assert.deepEqual(byDay([], now), []);
  assert.equal(DAYS.length, 6);
  assert.equal(usedLast(threads[1]), at(2026, 11, 23, 16));
  assert.equal(usedLast(chat("Empty")), 0); assert.equal(usedLast(null), 0);
});

test("when is said as short as it can be: a time, a weekday, a date, and the year only when it is another one", () => {
  assert.equal(whenShort(at(2026, 11, 23, 15, 46), now, "en-US"), "3:46 PM");
  assert.equal(whenShort(at(2026, 11, 22, 21, 46), now, "en-US"), "9:46 PM", "yesterday stands under its own heading, so the time says more than the day");
  assert.equal(whenShort(at(2026, 11, 19, 8), now, "en-US"), "Saturday");
  assert.equal(whenShort(at(2026, 11, 3, 8), now, "en-US"), "Dec 3");
  assert.equal(whenShort(at(2025, 10, 18, 8), now, "en-US"), "Nov 18, 2025");
  assert.equal(whenShort(at(2026, 11, 19, 8), now, "de"), "Samstag");
  assert.equal(whenShort(0, now, "en-US"), "");
  assert.equal(whenShort(at(2026, 11, 3, 8), now, "no such language"), "Dec 3", "a language the device does not know falls back, it does not throw");
  assert.match(whenFull(at(2026, 11, 3, 8, 5), "en-US"), /Thursday, December 3, 2026.*8:05/u);
  assert.equal(whenFull(0), "");
});

test("the newest words of a chat are one plain line", () => {
  assert.equal(plainLine("Here is a plan with **five dinners**, one pot each:\n\n1. Monday: lentil soup\n2. Tuesday: baked salmon"), "Here is a plan with five dinners, one pot each: Monday: lentil soup Tuesday: baked salmon");
  assert.equal(plainLine("## What to gather\n\n- W-2 from each job\n- [ ] 1099 forms\n> and last year's return"), "What to gather W-2 from each job 1099 forms and last year's return");
  assert.equal(plainLine("See [the guide](https://example.com/a) and `npm test`, then *rest*."), "See the guide and npm test, then rest.");
  assert.equal(plainLine("| Day | Cost |\n| --- | --- |\n| Monday | $6 |"), "Day Cost Monday $6");
  assert.equal(plainLine("```js\nconst a = 1;\n```"), "const a = 1;");
  assert.equal(plainLine("a file named my_long_name.txt and 2 * 3 * 4"), "a file named my_long_name.txt and 2 * 3 * 4", "underscores and stars that are no formatting stay");
  const long = plainLine("word ".repeat(80), 60);
  assert.ok(long.length <= 61 && long.endsWith("…") && !long.endsWith(" …"), long);
  assert.equal(plainLine(null), ""); assert.equal(plainLine("   \n "), "");
  assert.deepEqual(newestWords({ messages: [{ role: "user", content: "hello" }, { role: "assistant", content: "**Hi.**" }] }), { by: "Athena", words: "Hi." });
  assert.deepEqual(newestWords({ messages: [{ role: "user", content: "hello" }, { role: "assistant", content: "" }] }), { by: "You", words: "hello" }, "an answer that is still empty does not leave the row blank");
  assert.deepEqual(newestWords({ messages: [{ role: "assistant", mode: "aegis", content: "Checked." }] }), { by: "Aegis", words: "Checked." });
  assert.equal(newestWords({ messages: [] }), null); assert.equal(newestWords(undefined), null);
});

test("the words that were looked for are lit once, where they stand", () => {
  assert.deepEqual(litPieces("Dinner plan for the week", "PLAN"), [{ text: "Dinner ", found: false }, { text: "plan", found: true }, { text: " for the week", found: false }]);
  assert.deepEqual(litPieces("plan a plan", "plan"), [{ text: "plan", found: true }, { text: " a plan", found: false }]);
  assert.deepEqual(litPieces("Dinner", "soup"), [{ text: "Dinner", found: false }]);
  assert.deepEqual(litPieces("Dinner", ""), [{ text: "Dinner", found: false }]);
  assert.deepEqual(litPieces("", "soup"), []);
  assert.deepEqual(litPieces("İstanbul trip", "trip"), [{ text: "İstanbul trip", found: false }], "where lower case changes the length nothing is lit rather than the wrong letters");
});

test("a list says where more of it lies", () => {
  assert.equal(moreIn({ scrollTop: 0, scrollHeight: 977, clientHeight: 187 }), "below");
  assert.equal(moreIn({ scrollTop: 300, scrollHeight: 977, clientHeight: 187 }), "both");
  assert.equal(moreIn({ scrollTop: 790, scrollHeight: 977, clientHeight: 187 }), "above");
  assert.equal(moreIn({ scrollTop: 0, scrollHeight: 187, clientHeight: 187 }), "");
  assert.equal(moreIn({ scrollTop: 0, scrollHeight: 188.4, clientHeight: 187 }), "", "a pixel of rounding is not more chats");
  assert.equal(moreIn(), "");
});

test("the app draws the Chats window from these, and its looks are in the redesign's sheet", () => {
  const app = read("ui/app.js"), css = read("ui/olympus.css");
  const drawn = app.slice(app.indexOf("function renderSearch(){"), app.indexOf("function openSearch("));
  assert.match(drawn, /byDay\(results\.map\(result=>result\.thread\),now\)/u);
  assert.match(drawn, /state\.threads\.filter\(thread=>thread\.messages\.length\)/u, "an empty chat is the home screen, not a row");
  assert.doesNotMatch(drawn, /" messages"/u, "a count of messages told nobody which chat was which");
  assert.match(drawn, /whenShort\(at,now,LOCALE\)/u); assert.match(drawn, /newestWords\(t\)/u);
  assert.match(drawn, /title\.translate=false/u, "a chat's own name is nobody's to translate");
  assert.match(drawn, /deleteButton\(t,\(\)=>el\.searchResults\)/u, "every chat can still be deleted from here");
  assert.match(app, /watchEdges\(el\.threads\);watchEdges\(el\.searchResults\);/u);
  assert.match(app, /const kept=state\.threads\.filter\([^\n]*\)\.reduce\(\(last,t\)=>!last\|\|usedLast\(t\)>usedLast\(last\)\?t:last,null\);/u, "the greeting names the chat used last");
  assert.match(css, /#search-dialog\[open\]\{display:flex/u, "only an open window is laid out: a closed one must stay closed");
  assert.match(css, /#search-dialog \.search-results li\.chat-day\{position:sticky/u);
  assert.match(css, /\.sidebar \.threads\[data-more=below\]\{[^}]*mask-image/u);
  // The cross is hidden only where a mouse can bring it back.
  assert.match(css, /@media\(hover:hover\) and \(pointer:fine\)\{#search-dialog \.search-results li\{position:relative\}#search-dialog \.search-results \.thread-delete\{[^}]*opacity:0/u);
});

test("the new headings are in every language", async () => {
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const pack = read(`ui/lang/${code}.mjs`);
    for (const words of DAYS) assert.ok(pack.includes(`"${words}": "`), `${code}: ${words}`);
  }
});
