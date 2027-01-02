// CROSS-LIVE-1: one's own words on the board while they are written.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { trialOf } from "../ui/crossword-trial.mjs";
import { readWords } from "../ui/crossword-source.mjs";

test("the same words always lie the same way, and every word that has a place can be read", () => {
  const words = ["GARDEN", "RIVER", "ANNA", "DOG"], one = trialOf(words); assert.deepEqual(trialOf(words), one); assert.deepEqual(one.left, []);
  const sheet = Array(one.cols * one.rows).fill(" "); for (const { at, letter } of one.tiles) { assert.equal(sheet[at], " "); sheet[at] = letter; }
  const across = Array.from({ length: one.rows }, (_, row) => sheet.slice(row * one.cols, (row + 1) * one.cols).join("")), down = Array.from({ length: one.cols }, (_, col) => across.map(row => row[col]).join("")), lines = [...across, ...down].join("|");
  for (const word of words) assert.ok(lines.includes(word), word);
});
test("one word, none, and words that share no letter", () => { assert.equal(trialOf([]), null); assert.equal(trialOf(["CAT"]).tiles.length, 3); assert.deepEqual(trialOf(["CAT", "FUZZ"]).left.length, 1); });
test("the example in the field is a crossword itself", () => {
  const example = /data-cw="list"[^>]*placeholder="([^"]+)"/.exec(readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"))[1].replaceAll("&#10;", "\n");
  assert.deepEqual(trialOf(readWords(example).words.map(each => each.word)).left, []);
});
