import assert from "node:assert/strict";
import test from "node:test";
import { letterAt, poemAt, sayer } from "../ui/written.mjs";

const parts = text => text.split("\n\n");
test("WRITTEN-1: a letter is found from its greeting to its name, with the subject above it and without the words around it", () => {
  assert.deepEqual(letterAt(parts("Here you go:\n\nSubject: Dinner\n\nDear Maria,\n\nThank you.\n\nIt was lovely.\n\nWarm regards,\nSam\n\nShall I make it shorter?")), [1, 5]);
  assert.deepEqual(letterAt(parts("Hi Tom,\n\nI'm running late.\n\nThanks,\n\nAnna")), [0, 3]); assert.deepEqual(letterAt(parts("Liebe Oma,\n\ndanke für alles.\n\nViele Grüße\nPaul")), [0, 2]); assert.deepEqual(letterAt(parts("Querida Ana:\n\ngracias.\n\nUn abrazo,\nLuis")), [0, 2]);
  for (const words of ["Hi Tom, how are you today?\n\nI can help with that.\n\nThanks!", "Hello!\n\nWhat would you like to do?", "Dear is a word.\n\nIt means loved.\n\nLove is another.", "Just a line."]) assert.equal(letterAt(parts(words)), null, words);
  assert.equal(letterAt(["Dear Sam,", "x", "Love,\nAnna"], ["P", "PRE", "P"]), null, "code is no letter");
});
test("a poem is short lines under each other, and a list, an address or a recipe is not", () => {
  assert.deepEqual(poemAt(parts("**Sea**\n\nThe lamp goes round, the sea lies dark,\nA gull asleep upon the stone,\n\nAnd every night the same small spark\nTells someone they are not alone.\n\nDo you like it?")), [1, 2]);
  for (const words of ["Eggs\nMilk\nBread\nButter", "Sam Hill\n12 Main Street\nBoston, MA 02101\nUSA", "Monday: rice and beans\nTuesday: soup, bread\nWednesday: fish, salad.\nThursday: pasta.", "One long answer in a single line that goes on.\n\nAnd a second one."]) assert.equal(poemAt(parts(words)), null, words);
});
test("the one who said it stands after a dash", () => { for (const words of ["— Steve Jobs", "– Maya Angelou, Still I Rise", "- Martin Luther King Jr.", "—Lao Tzu"]) assert.ok(sayer(words), words); for (const words of ["Steve Jobs", "- and then he left.", "— This is what he said.", ""]) assert.ok(!sayer(words), words); });
