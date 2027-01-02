// DETAIL-1: the small things people add after her first answer, and what anybody asks next.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { careNeeded } from "../ui/care.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 2, 18);
/** @param {...string} lines */
const say = (...lines) => parseQuickRequest(lines.at(-1), NOW, lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? "";
/** @param {...string} lines */
const care = (...lines) => careNeeded(lines.at(-1), lines.slice(0, -1).map(content => ({ role: "user", content })));
const LIST = readFileSync(new URL("./everyday/details.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#")).map(line => line.split(" / "));
const SLEEP = "i can't sleep", BACK = "my back hurts", WEIGHT = "i want to lose some weight", CAR = "my car makes a squeaking noise", MOM = "my mom is getting forgetful", JOB = "i'm nervous about my job interview tomorrow", ALONE = "my daughter has no friends",
  WORK = "my son won't do his homework", MAD = "my girlfriend is mad at me";

test("each thing of the list is taken up, in whole words", () => {
  assert.ok(LIST.length > 230, String(LIST.length));
  assert.deepEqual(LIST.filter(([first, more]) => !say(first, more) && !care(first, more)), []);
  for (const [first, more] of LIST) assert.doesNotMatch(say(first, more), /undefined|\bNaN\b|\[(?:she|her|his|self|is|s|es)\]|\((?:[Ss]he|[Hh]er|[Hh]ers|herself)\)/, `${first} / ${more}`);
  // Another answer than the first one, or she only repeats herself.
  for (const [first, more] of LIST) assert.notEqual(say(first, more), say(first), `${first} / ${more}`);
});

test("the answer is about the thing that was said", () => {
  for (const [first, more, want] of /** @type {[string, string, RegExp][]} */ ([[SLEEP, "my husband snores", /earplugs/], [SLEEP, "my wife keeps stealing the blanket", /Two blankets/], [BACK, "my coworker said i should get a belt", /belt/], [BACK, "i'm 7 months pregnant", /midwife/], [WEIGHT, "i love bread", /keep it/],
    [WEIGHT, "i weigh 240 pounds", /\*\*12 pounds/], [CAR, "my brother in law says it's the belt", /engine off/], [CAR, "it's a 2009 corolla", /At that age/], [MOM, "she left the stove on", /[Ss]tove/], [JOB, "it's on zoom", /camera/], [ALONE, "she's really shy", /need one/], [WORK, "his older sister used to do it for him", /begin alone/],
    [MAD, "i forgot we had dinner with her parents", /without a reason|Without a reason/i]])) assert.match(say(first, more), want, `${first} / ${more}`);
  assert.match(say("my husband is mad at me", "i liked some guy's picture"), /for him the question/); assert.match(say("my dad is getting forgetful", "he lives far away"), /\bhim\b/);
});

test("what anybody asks next has an answer, also after a detail", () => {
  for (const [first, more] of [[SLEEP, "i was on tiktok for two hours"], [BACK, "i sit at a desk all day"], [WEIGHT, "i love bread"], [CAR, "it's a 2009 corolla"], [MOM, "she lives alone"], [JOB, "it's at a bakery"], [ALONE, "she's really shy"], [WORK, "he says it's boring"], [MAD, "she won't answer my texts"]])
    for (const next of ["what do i do", "i tried that", "it's not working", "how long does it take", "is that bad"]) assert.ok(say(first, more, next), `${first} / ${more} / ${next}`);
  // After a line she didn't understand, "what now" is not about the car any more.
  assert.equal(say(CAR, "he bought a goat", "what now"), "");
});

test("danger is never a side remark", () => {
  for (const talk of [SLEEP, BACK, WEIGHT, CAR, MOM, JOB, ALONE, WORK, MAD]) for (const line of ["i'm afraid of him when he drinks", "i threw up after eating sushi", "my husband passed out on the couch", "my hands smell like gas", "my left arm hurts from the gym", "someone called and wants gift cards, is this a scam", "my daughter has had a fever since yesterday", "i can't do this anymore lol"])
    assert.ok(!say(talk, line) || say(talk, line) === say(line) || care(talk, line), `${talk} / ${line}`);
  // Said in one line, with "him" for the one at home.
  for (const line of ["my husband gets angry and i'm afraid of him", "my boyfriend drinks a lot and i'm so scared of him"]) assert.equal(care(line), "hurt", line);
  assert.equal(care("my dad is sick and i'm afraid for him"), "");
  for (const line of ["my chest hurts", "i want to die", "my wife hit me"]) for (const talk of [SLEEP, BACK, MAD]) assert.ok(care(talk, line), `${talk} / ${line}`);
});

test("another subject stays another subject", () => {
  for (const [talk, line] of [[SLEEP, "i'm turning 30 next week"], [SLEEP, "i almost missed my flight"], [SLEEP, "my toilet is clogged"], [SLEEP, "the pizza is cold"], [BACK, "i have to call the bank at 3"], [BACK, "my knee surgery is on march 12"], [WEIGHT, "i bought the birthday card for ann"], [WEIGHT, "i missed my flight last summer"],
    [CAR, "i got my ladder back from steve"], [CAR, "i have like two hours left"], [CAR, "i was born in 1990"], [MOM, "i have heartburn every day"], [MOM, "i earn 2000 every two weeks"], [JOB, "i forgot the milk at the store"], [JOB, "i go to the gym on tuesdays"], [ALONE, "i like tea"], [ALONE, "i had two cups of coffee"],
    [WORK, "i forgot the milk"], [WORK, "my phone is on"], [WORK, "i slept 4 hours"], [MAD, "my brother hates onions"], [MAD, "my photo is too dark"], [SLEEP, "set a timer for 10 minutes"], [BACK, "what's the weather"]]) assert.equal(say(talk, line), say(line), `${talk} / ${line}`);
});
