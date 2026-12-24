// MEMORY-WINDOW-1: what the Memory window shows, and in which order.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIND_FROM, FIRST_NOTES, keptOn, litNotePieces, notesToShow } from "../ui/memory-view.mjs";
import { parseMemoryCommand } from "../ui/athena-memory.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const some = count => Array.from({ length: count }, (_, n) => ({ id: `n${n}`, text: `Note ${n}`, ts: "2026-12-01T12:00:00.000Z" }));

test("the day a note was kept is said the way a person says it", () => {
  const now = new Date(2026, 11, 23, 9).getTime(), on = (...day) => keptOn(new Date(...day).toISOString(), now, "en-US");
  assert.equal(on(2026, 11, 23, 0, 5), "Today");
  assert.equal(on(2026, 11, 22, 23, 55), "Yesterday");
  assert.equal(on(2026, 11, 20, 12), "Sunday");
  assert.equal(on(2026, 9, 4, 12), "Oct 4");
  assert.equal(on(2025, 9, 4, 12), "Oct 4, 2025");
  assert.equal(on(2026, 11, 24, 12), "Today", "a clock that was ahead never says tomorrow");
  assert.equal(keptOn(undefined, now), ""); assert.equal(keptOn("not a time", now), "");
});

test("newest first, a few at a time, and never one lonely note behind a button", () => {
  assert.deepEqual(notesToShow(some(3)).shown.map(note => note.id), ["n2", "n1", "n0"]);
  assert.equal(notesToShow(some(FIRST_NOTES + 1)).shown.length, FIRST_NOTES + 1);
  assert.equal(notesToShow(some(40)).shown.length, FIRST_NOTES);
  assert.equal(notesToShow(some(40)).found.length, 40);
  assert.equal(notesToShow(some(40), "", true).shown.length, 40);
  assert.ok(FIND_FROM > FIRST_NOTES);
});

test("finding looks for every word, in any order, without accents or capitals, among all notes", () => {
  const notes = [{ text: "José parks on level 3" }, ...some(30), { text: "Jose likes tea" }];
  assert.deepEqual(notesToShow(notes, "JOSE").shown.map(note => note.text), ["Jose likes tea", "José parks on level 3"]);
  assert.deepEqual(notesToShow(notes, " level  josé ").shown.map(note => note.text), ["José parks on level 3"]);
  assert.equal(notesToShow(notes, "elephant").shown.length, 0);
  assert.equal(notesToShow(notes, "note").shown.length, 30, "a search shows all it found");
});

test("what is lit is what the finder matched: every word, any order, accents and capitals aside", () => {
  const lit = (text, looked) => litNotePieces(text, looked).filter(piece => piece.found).map(piece => piece.text);
  assert.deepEqual(lit("José parks on level 3", "JOSE"), ["José"], "an accent on the note is no bar to lighting it");
  assert.deepEqual(lit("José parks on level 3", "level josé"), ["José", "level"], "the words may stand in any order");
  assert.deepEqual(lit("peanut oil and peanut butter", "peanut"), ["peanut", "peanut"], "every standing of the word is lit, not only the first");
  assert.deepEqual(lit("My notebook is blue", "note"), ["notebook"], "a word the looked-for word is part of is lit whole, never cut");
  assert.deepEqual(lit("Dinner", "soup"), []);
  assert.deepEqual(litNotePieces("Dinner", ""), [{ text: "Dinner", found: false }]);
  assert.deepEqual(litNotePieces("", "soup"), []);
  // Whatever the finder shows for a look, something in it is lit.
  for (const [text, looked] of [["José parks on level 3", "JOSE"], ["José parks on level 3", "level josé"], ["peanut oil and peanut butter", "peanut"]])
    assert.ok(notesToShow([{ text }], looked).shown.length === 1 && lit(text, looked).length > 0, `${looked} in ${text}`);
});

test("what the window puts in the Ask bar is a note once it is finished", () => {
  const starts = [...read("../ui/index.html").matchAll(/data-start="(Remember that [^"]*)"/g)].map(found => found[1]);
  assert.equal(starts.length, 3);
  for (const start of starts) assert.equal(parseMemoryCommand(`${start}Sam`)?.action, "remember", start);
});
