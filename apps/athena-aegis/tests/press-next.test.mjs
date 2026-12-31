// PRESS-NEXT-1: the next sentence to a game, an instrument, the sky, the body, the globe or a page she watches.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { boardNext, bodyNext, crosswordNext, guessNext, jigsawNext, physicsNext, pressNext, repsNext, skyNext, tunerNext, wallcalNext, watchNext, worldNext } from "../ui/press-next.mjs";
import { STOPS } from "../ui/body-source.mjs";
import { COUNTS } from "../ui/jigsaw-logic.mjs";
import { createGuess } from "../ui/guess-game.mjs";

const NOW = new Date(Date.UTC(2026, 11, 31, 18));
const OTHER = ["what should I get her", "how old is the pope", "thank you", "tell me a joke", "I am tired", "what's the weather tomorrow", "add milk to my shopping list", "add a dentist appointment on Friday", "remind me to call mom at 5", "and my mom is coming too", "write a poem about the sea", "set a timer for 5 minutes", "what is 12 times 12", "play some music", "who won the game", "and then what", "why", "yes", "how do I cook rice", "add a chart about sales", "put a reminder for 5"];
const PAGES = ["solitaire", "guess", "crossword", "jigsaw", "songbook", "draw", "recorder", "prompter", "reps", "sheet", "wallcal"];

test("nothing else is taken, and nothing without the page before it", () => {
  const all = [[c => jigsawNext(c, 48, COUNTS)], [c => guessNext(c, 5)], [c => crosswordNext(c, "today")], [boardNext], [tunerNext], [c => physicsNext(c, { scene: "tower", world: "earth" })], [c => repsNext(c, { move: "pushup", goal: 0 })], [c => wallcalNext(c, { start: { year: 2027, month: 0 }, count: 12 }, NOW)], [c => skyNext(c, { target: "body:Jupiter" })], [c => bodyNext(c, { stop: "heart" }, STOPS)], [c => worldNext(c, { place: "Paris" })]];
  for (const other of OTHER) { for (const source of PAGES) assert.equal(pressNext(other, source), null, `${source}: ${other}`); for (const [read] of all) assert.equal(read(other), null, `${read}: ${other}`); if (other !== "yes") assert.equal(watchNext(other), null, other); }
  for (const words of ["give me a hint", "undo", "stop", "slower"]) assert.equal(pressNext(words, "local"), null, words);
  for (const read of [physicsNext, repsNext, wallcalNext, skyNext, worldNext]) assert.equal(read("start over"), null); assert.equal(bodyNext("what does it do", null, STOPS), null);
});

test("every button that is pressed stands on its page", () => {
  const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), table = app.slice(app.indexOf("const PRESSED="), app.indexOf("async function pressHere")), source = readFileSync(new URL("../ui/press-next.mjs", import.meta.url), "utf8"), rows = source.slice(source.indexOf("const PRESSES"), source.indexOf("const TABLE"));
  for (const page of PAGES) {
    const data = new RegExp(`\\b${page}:\\["[^"]+","([^"]+)"`).exec(table)?.[1], own = rows.slice(rows.indexOf(`\n  ${page}: `)).split(/\n  [a-z]+: /)[1]; assert.ok(data, page);
    for (const [, press] of own.matchAll(/", "([a-z]+)", "[A-Z]/g)) assert.ok(html.includes(`data-${data}="${press}"`) || readFileSync(new URL(`../ui/${({ draw: "draw", songbook: "songbook" })[page] ?? page}-view.mjs`, import.meta.url), "utf8").includes(`.${press}`), `${page}: ${press}`);
  }
});

test("a game", () => {
  const press = (words, page) => pressNext(words, page)?.press;
  assert.equal(press("give me a hint", "solitaire"), "hint"); assert.equal(press("I'm stuck", "crossword"), "letter"); assert.equal(press("undo that please", "solitaire"), "undo"); assert.equal(press("new game", "solitaire"), "fresh"); assert.equal(press("next clue", "crossword"), "next"); assert.equal(press("I give up on this one", "crossword"), "word"); assert.equal(press("only the edges", "jigsaw"), "rims");
  assert.deepEqual(guessNext("is it crane?", 5), { word: "crane" }); assert.deepEqual(guessNext("crane", 5), { word: "crane" }); assert.equal(guessNext("tale", 5), null); assert.deepEqual(guessNext("I give up", 5), { give: true }); assert.deepEqual(guessNext("harder", 5), { kind: "6" }); assert.deepEqual(guessNext("again", 5), { skip: true });
  assert.deepEqual(crosswordNext("make it easier", "today"), { kind: "small" }); assert.deepEqual(crosswordNext("harder", "small"), { kind: "medium" }); assert.deepEqual(crosswordNext("a big one", "today"), { kind: "large" }); assert.deepEqual(crosswordNext("a new one", "today"), { kind: "medium" }); assert.equal(crosswordNext("a new one", "small"), null);
  assert.equal(jigsawNext("more pieces", COUNTS[0], COUNTS).count, COUNTS[1]); assert.equal(jigsawNext("more pieces", COUNTS.at(-1), COUNTS).count, COUNTS.at(-1)); assert.deepEqual(jigsawNext("another picture", 48, COUNTS), { unknown: true });
});

test("another word is another word, found or not, and the day's word stays", async () => {
  const held = new Map(), storage = { getItem: key => held.get(key) ?? null, setItem: (key, value) => held.set(key, value), removeItem: key => held.delete(key) }, play = createGuess({ storage, now: () => NOW, book: { find: async () => ({}) } });
  play.choose("day"); const day = play.game.word; play.skip(); assert.equal(play.kind, "5"); play.skip(); assert.equal(play.game.tries.length, 0); play.choose("day"); assert.equal(play.game.word, day);
});

test("an instrument, a recording, words that roll", () => {
  const press = (words, page) => pressNext(words, page)?.press;
  assert.equal(press("play it", "songbook"), "play"); assert.equal(press("a bit slower", "songbook"), "slower"); assert.equal(press("a bit higher", "songbook"), "higher"); assert.equal(press("print it", "songbook"), "save"); assert.equal(press("stop", "recorder"), "done"); assert.equal(press("play it back", "recorder"), "play"); assert.equal(press("bigger text", "prompter"), "more"); assert.equal(press("too fast", "prompter"), "slower"); assert.equal(press("save it", "draw"), "save"); assert.equal(press("start on Monday", "wallcal"), "monday");
  assert.deepEqual(tunerNext("now the low E"), { string: true }); assert.deepEqual(tunerNext("stop"), { listen: false }); assert.ok(tunerNext("it's a ukulele").open);
  assert.deepEqual(boardNext("draw a tree"), { action: "sketch", about: "a tree" }); assert.deepEqual(boardNext("add a house"), { action: "sketch", about: "a house" }); assert.equal(boardNext("clear it").action, "clear");
});

test("a workout, a calendar, the physics playground", () => {
  assert.deepEqual(repsNext("do 3 sets of 10", { move: "pushup", goal: 0 }), { open: { move: "pushup", goal: 10 }, sets: 3 }); assert.equal(repsNext("now squats", { move: "pushup", goal: 10 }).open.goal, 10);
  const year = { start: { year: 2027, month: 0 }, count: 12 }; assert.equal(wallcalNext("only January", year, NOW).start.month, 0); assert.equal(wallcalNext("make it 2028", year, NOW).start.year, 2028);
  const here = { scene: "tower", world: "earth" }; assert.deepEqual(physicsNext("turn off gravity", here), { open: { scene: "tower", world: "space" } }); assert.deepEqual(physicsNext("and on the moon", here), { open: { scene: "tower", world: "moon" } }); assert.equal(physicsNext("start over", here).press, "reset");
});

test("the sky, the body, the globe, a watched page", () => {
  assert.equal(skyNext("when does it set", { target: "body:Jupiter" }), "when does Jupiter set"); assert.equal(skyNext("where do I look", { target: "body:Jupiter" }), "where is Jupiter in the sky"); assert.equal(skyNext("when does it set", {}), null);
  assert.match(bodyNext("what does it do", { stop: "heart" }, STOPS).answer, /^Heart: /); assert.equal(bodyNext("and the lungs", { stop: "heart" }, STOPS).open.stop, "lungs");
  assert.deepEqual(worldNext("and Rome", { place: "Paris" }), { command: "fly me to Rome", place: "Rome" }); assert.equal(worldNext("what time is it there", { text: "take me to Paris" }).ask, "what time is it in Paris"); assert.equal(worldNext("what's the weather there", { place: "Paris" }).ask, "what's the weather in Paris");
  assert.deepEqual(watchNext("check it now"), { do: "look" }); assert.deepEqual(watchNext("every hour"), { every: "hour" }); assert.deepEqual(watchNext("stop watching it"), { do: "pause" });
});
