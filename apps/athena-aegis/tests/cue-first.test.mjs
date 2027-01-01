// CUE-FIRST-1: a cheap look for a word stands before patterns that take long to build. It must not lose a sentence.
import assert from "node:assert/strict";
import test from "node:test";
import { cuedCards } from "../ui/cards-source.mjs";
import { cuedCoding } from "../ui/coding-source.mjs";
import { cuedCollages } from "../ui/collage-source.mjs";
import { cuedCuts } from "../ui/cut-source.mjs";
import { cuedFaces } from "../ui/face-source.mjs";
import { cuedPhotos } from "../ui/fix-source.mjs";
import { cuedJigsaws } from "../ui/jigsaw-source.mjs";
import { cuedKids } from "../ui/kids-source.mjs";
import { cuedEnds } from "../ui/music-until.mjs";
import { cued } from "../ui/settings-asks.mjs";
import { cuedSkies } from "../ui/skies.mjs";
import { lostSentences } from "./pattern-samples.mjs";

for (const [name, pairs] of [["settings", cued()], ["home skies", cuedSkies()], ["photo changes", cuedPhotos()], ["hiding faces", cuedFaces()],
  ["cutting out", cuedCuts()], ["jigsaws", cuedJigsaws()], ["collages", cuedCollages()], ["coding blocks", cuedCoding()], ["greeting cards", cuedCards()], ["the kids' corner", cuedKids()], ["the end of the music", cuedEnds()]]) test(`no sentence about ${name} is lost by the first look`, () => {
  const { lost, matched, silent } = lostSentences(pairs);
  assert.deepEqual(lost, []); assert.ok(matched > pairs.length * 20, `${matched} sentences from ${pairs.length} patterns`); assert.equal(silent, 0, "every pattern was tried");
});
