// VIEW-NEXT-1: the next sentence about a graph, a planet, a molecule, a price, a sudoku, a book or a lesson.
import test from "node:test";
import assert from "node:assert/strict";
import { booksNext, crossings, graphNext, lessonNext, marketsNext, moleculeNext, parseSudokuNext, priceNext, solarNext } from "../ui/view-next.mjs";
import { hearBeats } from "../ui/beats-source.mjs";
import { hearMetronome } from "../ui/metronome-source.mjs";

const NOW = new Date(Date.UTC(2026, 11, 31, 12));
const OTHER = ["what should I get her", "how old is the pope", "thank you", "tell me a joke", "I am tired", "what's the weather tomorrow", "add milk to my shopping list", "remind me to call mom at 5", "and my mom is coming", "what about dinner", "how big is Texas", "how far is Denver", "write a poem about autumn", "how cold is it in Boston", "make it a double"];

test("nothing else is taken, and nothing without the page before it", () => {
  const all = [[parseSudokuNext, { level: "easy" }, "give me a hint"], [solarNext, { body: "saturn" }, "how big is it"], [moleculeNext, { id: "water" }, "what is it made of"], [marketsNext, { kind: "chart", symbol: "AAPL" }, "and Tesla"], [priceNext, { kind: "quote", symbol: "AAPL" }, "and Tesla"], [graphNext, { formula: "y=x^2" }, "and y = 2x + 1"], [booksNext, { found: true, read: true }, "open the first one"]];
  for (const [read, last, own] of all) { assert.ok(read(own, last), own); assert.equal(read(own), null, `${own} with nothing before`); for (const other of OTHER) assert.equal(read(other, last), null, `${read.name}: ${other}`); }
  for (const other of OTHER) assert.equal(lessonNext(other), null, other);
});

test("sudoku", () => {
  const easy = { level: "easy" };
  assert.deepEqual(parseSudokuNext("make it harder", easy), { level: "medium" }); assert.deepEqual(parseSudokuNext("too easy", { level: "expert" }), { level: "expert" }); assert.deepEqual(parseSudokuNext("this is too hard for me", { level: "hard" }), { level: "medium" });
  assert.deepEqual(parseSudokuNext("I'm stuck", easy), { do: "hint" }); assert.deepEqual(parseSudokuNext("undo that", easy), { do: "undo" }); assert.deepEqual(parseSudokuNext("start over", easy), { do: "another" }); assert.deepEqual(parseSudokuNext("an expert one", easy), { level: "expert" });
});

test("a planet's own figures", () => {
  const tell = (words, body = "saturn") => solarNext(words, { body }, NOW)?.answer;
  assert.equal(tell("how big is it"), "Saturn is 116,464 km across, 9.1 times as wide as Earth."); assert.match(tell("how far away is it"), /^Saturn is 1\.\d\d billion km from Earth right now\. Its light takes 1 hour/); assert.match(tell("how far is it from the sun"), /from the Sun right now\.$/);
  assert.match(tell("does it have rings"), /^Yes/); assert.match(tell("does it have rings", "mars"), /^No/); assert.equal(tell("how many moons does it have", "mars"), "Mars has two moons, Phobos and Deimos."); assert.equal(tell("does it have any moons", "venus"), "Venus has no moons."); assert.equal(tell("how many moons does it have", "neptune"), "Neptune has 16 known moons.");
  assert.equal(tell("how long is a year there", "mars"), "One year on Mars lasts 687 days."); assert.equal(tell("how long is a day there", "jupiter"), "One day on Jupiter lasts 9 hours 56 minutes."); assert.match(tell("how hot is it there", "venus"), /465 °C/);
  assert.deepEqual(solarNext("what about Jupiter?", { body: "saturn" }), { open: { body: "jupiter", sizes: false } }); assert.equal(solarNext("how big is Mars", { body: "saturn" }).body, "mars");
});

test("what a molecule is made of", () => {
  assert.equal(moleculeNext("what is it made of", { id: "water" }).answer, "One molecule of water has 3 atoms: 2 hydrogen and 1 oxygen."); assert.equal(moleculeNext("and caffeine", { id: "water" }).open.id, "caffeine");
  assert.doesNotMatch(moleculeNext("what is it made of", { id: "diamond" })?.answer ?? "", /\d/, "a crystal has no number of atoms");
});

test("prices", () => {
  const last = { kind: "chart", symbol: "AAPL", range: "1y" };
  assert.deepEqual(marketsNext("and Tesla", last), { kind: "chart", symbol: "TSLA", range: "1y" }); assert.equal(marketsNext("over the last 5 years", last).range, "5y"); assert.deepEqual(marketsNext("compare it with Microsoft", last), { kind: "compare", symbol: "AAPL", other: "MSFT", range: "1y" });
  assert.deepEqual(priceNext("what about bitcoin", { kind: "quote", symbol: "AAPL" }), { now: { kind: "coin", id: "bitcoin" } }); assert.equal(priceNext("over the last month", { kind: "quote", symbol: "AAPL" }).markets.range, "1m");
  assert.equal(priceNext("and Tesla", { kind: "weather" }), null);
});

test("a second curve, and where the two meet", () => {
  const two = { formula: "y = x^2, y = 2x + 1" }, tell = (words, formula) => graphNext(words, { formula })?.answer;
  assert.deepEqual(graphNext("and y = 2x + 1", { formula: "y = x^2" }), { open: { formula: "y = x^2, y = 2x + 1" } }); assert.deepEqual(graphNext("what about y = x^3", two), { open: { formula: "y = x^3" } });
  assert.match(tell("where do they cross", two.formula), /meet at \(−0\.41, 0\.17\) and \(2\.41, 5\.83\)\. Rounded/); assert.match(tell("where do they meet", "y=x^2, y=2x-1"), /meet at \(1, 1\)\.$/, "a touch counts"); assert.match(tell("do they ever meet", "y=x^2, y=x-5"), /don't meet between/);
  assert.match(tell("where do they cross", "y=sin(x), y=cos(x)"), /^They meet many times/); assert.equal(tell("what is y when x is 3", "y=x^2"), "At x = 3, y is 9."); assert.equal(tell("what is y when x is 0", "y=1/x"), "At x = 0, y has no value.");
  assert.equal(crossings(x => 1 / x, () => 0).length, 0, "a pole is no meeting"); assert.deepEqual(crossings(x => x * x, x => x).map(x => Math.round(x * 1e6) / 1e6), [0, 1]); assert.equal(crossings(x => Math.abs(x - 3), () => 0).length, 1);
  assert.match(tell("and y = 5", "y=x, y=2x, y=3x, y=4x"), /at once/); assert.deepEqual(graphNext("zoom out", two), { zoom: .5 });
});

test("books, lessons and the beat", () => {
  assert.deepEqual(booksNext("open the first one", { found: true }), { pick: 1 }); assert.deepEqual(booksNext("read the second one to me", { found: true }), { pick: 2, aloud: true }); assert.deepEqual(booksNext("next chapter", { read: true }), { by: "chapter", step: 1 }); assert.deepEqual(booksNext("go back a page", { read: true }), { by: "page", step: -1 }); assert.deepEqual(booksNext("read it to me", { read: true }), { aloud: true }); assert.equal(booksNext("read it to me", { found: true }), null);
  for (const words of ["I don't understand", "explain it more simply", "too hard"]) assert.equal(lessonNext(words), "again", words); assert.equal(lessonNext("next"), "next"); assert.equal(lessonNext("read it to me"), "read");
  assert.deepEqual(hearMetronome("3 4 time"), { beats: 3 }); assert.deepEqual(hearMetronome("make it 120"), { bpm: 120 }); assert.deepEqual(hearBeats("make it 120"), { bpm: 120 });
});
