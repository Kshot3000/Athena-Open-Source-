// CUE-FIRST-1: a cheap look for a word stands before patterns that take long to build. It must not lose a sentence.
import assert from "node:assert/strict";
import test from "node:test";
import { calendarAsk } from "../ui/calendar-asks.mjs";
import { cuedBills } from "../ui/bills-real.mjs";
import { cuedCards } from "../ui/cards-source.mjs";
import { cuedCoding } from "../ui/coding-source.mjs";
import { cuedCollages } from "../ui/collage-source.mjs";
import { cuedCuts } from "../ui/cut-source.mjs";
import { dateSum } from "../ui/date-sums.mjs";
import { cuedFaces } from "../ui/face-source.mjs";
import { cuedPhotos } from "../ui/fix-source.mjs";
import { cuedJigsaws } from "../ui/jigsaw-source.mjs";
import { kept, keptFor, noteCues } from "../ui/kept-pattern.mjs";
import { cuedKids } from "../ui/kids-source.mjs";
import { cuedEnds } from "../ui/music-until.mjs";
import { cued } from "../ui/settings-asks.mjs";
import { cuedSkies } from "../ui/skies.mjs";
import { COUNTS, LOG, PAID } from "../ui/track-words.mjs";
import { lostSentences } from "./pattern-samples.mjs";

for (const [name, pairs] of [["settings", cued()], ["home skies", cuedSkies()], ["photo changes", cuedPhotos()], ["hiding faces", cuedFaces()],
  ["cutting out", cuedCuts()], ["jigsaws", cuedJigsaws()], ["collages", cuedCollages()], ["coding blocks", cuedCoding()], ["greeting cards", cuedCards()], ["the kids' corner", cuedKids()], ["the end of the music", cuedEnds()], ["bills", cuedBills()]]) test(`no sentence about ${name} is lost by the first look`, () => {
  const { lost, matched, silent } = lostSentences(pairs);
  assert.deepEqual(lost, []); assert.ok(matched > pairs.length * 20, `${matched} sentences from ${pairs.length} patterns`); assert.equal(silent, 0, "every pattern was tried");
});

test("no question about clocks is lost by the first look, and no sum of money", () => {
  const pairs = []; noteCues(pairs);
  for (const ask of [calendarAsk, dateSum]) ask("what shall we eat", new Date(2027, 0, 1, 9), () => null);
  noteCues(null); assert.equal(pairs.length, 7);
  for (const around of [PAID, `${LOG} ${PAID}`, `it was ${PAID}`]) pairs.push([COUNTS, new RegExp(`^${around}$`, "i")]);
  const { lost, matched, silent } = lostSentences(pairs, 1500);
  assert.deepEqual(lost, []); assert.equal(silent, 0); assert.ok(matched > 2000, String(matched));
});

test("REST-KEEPS-1: a pattern put together while a question is read is built once", () => {
  assert.equal(kept("^a (?:b|c)$", "i"), kept("^a (?:b|c)$", "i")); assert.notEqual(kept("^a$"), kept("^a$", "i"));
  // These remember a place in the text, so two readers never share one.
  assert.notEqual(kept("a", "g"), kept("a", "g")); assert.notEqual(kept("a", "y"), kept("a", "y"));
  assert.equal(keptFor(/b/i, "^a b$").exec("A B")?.[0], "A B"); assert.equal(keptFor(/z/, "^a b$").exec("a b"), null);
});
