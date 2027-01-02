// LAB-TALK-1: what is said beside the molecules, the physics playground, the real places and the coding blocks.
import assert from "node:assert/strict";
import test from "node:test";
import { codingTalk, moleculeTalk, physicsTalk, placesTalk } from "../ui/lab-talk.mjs";
import { nearTo } from "../ui/near-talk.mjs";

const aspirin = said => moleculeTalk(said, { id: "aspirin" }), tower = said => physicsTalk(said, { kind: "tower" }), race = said => physicsTalk(said, { kind: "race" }), garden = said => placesTalk(said, { place: "garden" }), puzzle = (said, more) => codingTalk(said, { number: 3, many: 15, done: 2, task: "Bring the light to the gate.", hint: "One block is one step.", ...more });

test("molecules: the figures come from the shape itself", () => {
  assert.match(aspirin("how heavy is it").say, /180\.16 grams per mole, which is 10 times/);
  assert.match(aspirin("whats the white ones").say, /hydrogen. Aspirin has 8/); assert.match(aspirin("what are the blue ones").say, /none of that color/); assert.match(moleculeTalk("compare it to alcohol", { id: "water" }).say, /Ethanol: C2H6O, 9 atoms/);
});
test("molecules: another one, and the view", () => {
  assert.equal(aspirin("what about caffeine").open.id, "caffeine"); for (const [said, does] of [["zoom in", "in"], ["zoom out", "out"], ["make it spin", "turn"]]) assert.equal(aspirin(said).do, does, said);
  for (const said of ["is it bad for you", "set a timer for 5 minutes", "what's the weather", "why does water expand when it freezes", "delete everything"]) assert.equal(aspirin(said), null, said);
});
test("physics: the page's own buttons, and times worked out by its sums", () => {
  assert.deepEqual([tower("make it slow motion").press, tower("make it slow motion").want], ["slow", true]); assert.equal(tower("reverse time").press, "back"); assert.match(race("reverse time").say, /temple, the tower and the dominoes/);
  assert.match(race("what falls faster a bowling ball or a feather").say, /1\.4 seconds, a feather in 8\.7 seconds/); assert.match(race("which one wins on the moon").say, /^Neither.*3\.5 seconds/); assert.ok(tower("do it again"));
  for (const said of ["what's the capital of france", "drop the meeting on friday", "add milk to my list", "how long does it take to boil an egg"]) assert.equal(tower(said), null, said);
});
test("real places: only what is known about the scan", () => {
  assert.match(garden("what is this place").say, /I don't know which town/); assert.match(garden("can you show me the beach").say, /no beach here/); assert.equal(garden("walk me around").press, "walk"); assert.notEqual(garden("take me somewhere else").open.place, "garden"); assert.match(garden("is this real").say, /CC BY/);
  for (const said of ["take me to paris", "find cities near me", "show me the eiffel tower", "walk the dog at 5"]) assert.equal(garden(said), null, said);
});
test("coding blocks: a hint, never a lost child", () => {
  assert.match(puzzle("hes 7 is that ok").say, /works well/); assert.match(puzzle("what puzzle is he on").say, /Puzzle 3 of 15/); assert.match(puzzle("give me a hint").say, /One block is one step/); assert.match(puzzle("it doesnt work").say, /hang under the green one/); assert.equal(puzzle("next one").goto, 4); assert.equal(puzzle("can he draw something").tab, "draw");
  assert.match(puzzle("next one", { number: 15 }).say, /This is/); for (const said of ["well done", "add milk to my list", "what time is it", "he's 45"]) assert.equal(puzzle(said), null, said);
});
test("an answer of her brain in between ends no talk, another tool does", () => {
  const t = (...sources) => ({ messages: sources.map(source => ({ role: "assistant", source, content: "Words." })) });
  assert.equal(nearTo(t("molecule", undefined), ["molecule"]).now, false); assert.equal(nearTo(t("molecule"), ["molecule"]).now, true); assert.equal(nearTo(t("molecule", "list"), ["molecule"]), null);
});
