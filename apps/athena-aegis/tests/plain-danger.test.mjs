// PLAIN-DANGER-1: danger in the words people use, alone and told over two lines.
import { test } from "node:test";
import assert from "node:assert/strict";
import { careNeeded } from "../ui/care.mjs";
import { together } from "../ui/in-parts.mjs";
import { plainDanger } from "../ui/plain-danger.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

Object.defineProperty(globalThis, "navigator", { value: { language: "en-US" }, configurable: true });
const care = (...lines) => careNeeded(lines.at(-1), lines.slice(0, -1).map(content => ({ role: "user", content })));
const last = (...lines) => parseQuickRequest(lines.at(-1), new Date(2027, 0, 1, 12), lines.at(-2) ?? "", lines.slice(-5, -1), [], lines.slice(-9, -1))?.answer ?? "";

test("plain words for danger get an answer at once", () => {
  for (const [line, says] of [["I'm short of breath", /^\*\*Call 911 now if\*\* it came on suddenly/], ["i cant catch my breath", /^\*\*Call 911 now if/], ["my mom is talking funny", /can be a stroke/], ["my mom is slurring", /can be a stroke/], ["my grandpa is confused", /Did it come on suddenly/], ["i cant keep water down", /one small sip every few minutes/], ["ive been throwing up all night", /one small sip/], ["my baby wont stop crying", /Lay the baby on the back in the crib/], ["i cant swallow", /drooling, trouble breathing/], ["my left arm hurts", /That can be the heart/], ["i feel like im going to die", /^I'm here\.[^]*988/], ["my calf hurts and its warm", /can be a blood clot/], ["i found my pill bottle open", /Call Poison Help now/]]) assert.match(last(line), says, line);
  assert.equal(care("it smells like rotten eggs"), "gas"); assert.equal(care("someone is trying to get in my house"), "intruder");
});

test("two lines that are only dangerous together", () => {
  assert.match(last("my daughter hit her head", "she threw up"), /^Get help now: call 911/); assert.match(last("my friend drank a lot", "hes throwing up"), /can't be woken/); assert.match(last("my husband is sweating a lot", "his left arm hurts"), /^\*\*Call 911 now\.\*\* Sweating/); assert.match(last("i had surgery last week", "im short of breath"), /^\*\*Call 911 now\.\*\* Short of breath/); assert.match(last("my mom fell", "shes 82", "she says her hip hurts"), /broken hip/); assert.match(last("i hurt my ankle", "i cant walk on it"), /^\*\*Emergency room now/); assert.match(last("my roommate took something", "she wont tell me what"), /^Treat it as serious/);
  assert.equal(care("my son ate something", "i think it was a berry from the yard"), "poison"); assert.equal(care("i smell something weird", "like rotten eggs"), "gas"); assert.equal(care("the alarm is beeping", "we all have headaches"), "monoxide");
  // The same said twice: the part that decides, not the whole list again.
  const again = last("ive been throwing up all night", "i cant keep water down"); assert.match(again, /^That counts too\. \*\*Have someone drive you/); assert.ok(again.length < 400);
});

test("everyday lines stay out of it", () => {
  for (const line of ["i was out of breath after running up the stairs", "my son is confused about fractions", "my grandpa is confused by his phone", "we laughed so hard i felt like i was going to die", "i cant swallow my pride", "why do babies cry", "my wife is talking funny on purpose", "i left the door open", "my left arm hurts from the gym"]) assert.equal(plainDanger(line), null, line);
  for (const [before, line] of [["my friend drank a lot", "its cold on friday"], ["my daughter hit her head", "my laptop wont wake up"], ["my daughter hit her head", "am i weird"], ["i smell something weird", "gas is 3.49 a gallon"], ["my mom fell", "what time is it"], ["my daughter hit her head", "i threw up last night"], ["my friend drank a lot", "she wont talk to me"]]) assert.equal(together(line, [before]), "", line);
});
