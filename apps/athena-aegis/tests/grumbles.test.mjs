import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { grumbleAnswer } from "../ui/grumbles.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

// GRUMBLE-1
const small = ["long day. my boss moved the deadline up again", "my boss yelled at me today", "Ugh, traffic was terrible today!", "I was stuck in traffic for two hours", "my coworker took credit for my work", "the wifi was out all day", "I had to work a double shift", "I had back to back meetings all day", "the kids were wild all day", "I spent all day on the phone with insurance", "I was on hold for an hour", "I burned dinner", "I missed my bus", "I overslept", "I was late for work", "I stepped on a lego", "I was at the DMV all morning", "I got a bad haircut", "my package is late again", "my team lost", "I got a parking ticket", "I have so much laundry", "I hate Mondays", "I didn't get anything done today", "work was crazy today", "what a day", "gas is so expensive", "somebody ate my lunch at work", "I didn't sleep at all last night", "I failed my math test", "nothing is going right today", "the printer is jammed again"];
test("a small complaint gets one dry line at once, and at most one question", () => {
  for (const said of small) for (const day of [1, 2]) { const answer = grumbleAnswer(said, [], new Date(2027, 0, day)); assert.ok(answer, said); assert.ok(answer.length < 190, answer); assert.ok((answer.match(/\?/g) ?? []).length <= 1, answer); assert.doesNotMatch(answer, /—|\bhope you\b/i); }
  assert.notEqual(grumbleAnswer("I burned dinner", [], new Date(2027, 0, 1)), grumbleAnswer("I burned dinner", [], new Date(2027, 0, 2)), "not the same every day");
});

test("a question, something heavy, or more than the grumble is not answered with it", () => {
  for (const said of ["why is traffic so bad today?", "is the wifi down", "traffic was terrible and I hit another car", "I burned my hand", "my boss fired me", "it was crazy", "I missed my dad today", "I lost my job", "the baby was up all night with a fever", "how do I fix the printer", "I need a break from life", "my dog ate my medicine", "my team"]) assert.equal(grumbleAnswer(said), "", said);
  assert.equal(grumbleAnswer("traffic was terrible today", ["my dad died last night"]), "");
  assert.match(parseQuickRequest("I spilled coffee on my shirt", new Date()).answer, /Blot/); assert.equal(parseQuickRequest("traffic was terrible today", new Date()).grumble, true);
  assert.ok(readFileSync(new URL("../ui/grumbles.mjs", import.meta.url), "utf8").split("\n").every(line => !/\\p\{Lu\}/.test(line)));
});
