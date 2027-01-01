// IN-PARTS-1: danger told in pieces ("my dog got into my purse", "he ate my ibuprofen").
import { test } from "node:test";
import assert from "node:assert/strict";
import { careNeeded } from "../ui/care.mjs";
import { inOne } from "../ui/in-parts.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

Object.defineProperty(globalThis, "navigator", { value: { language: "en-US" }, configurable: true });
const care = (...lines) => careNeeded(lines.at(-1), lines.slice(0, -1).flatMap(content => [{ role: "user", content }, { role: "assistant", content: "I see." }]));
const last = (...lines) => parseQuickRequest(lines.at(-1), new Date(2027, 0, 1, 12), lines.at(-2) ?? "", lines.slice(-5, -1), [], lines.slice(-9, -1))?.answer ?? "";

test("a pet that was named a line before is in danger too", () => {
  for (const talk of [["my dog got into my purse", "he ate my ibuprofen"], ["my dog found the candy", "he ate chocolate"], ["my cat is drooling", "she chewed on a lily"], ["My dog found the candy", "It ate the raisins"]]) assert.equal(care(...talk), "pet", talk.join(" / "));
  assert.match(last("my dog is 12", "he cant stand up"), /^Did it come on today\? Then call the nearest animal emergency clinic/); assert.match(last("my dog is 12", "his belly is swollen"), /animal emergency clinic/);
  assert.equal(care("my dog is old", "he ate his dinner"), ""); assert.equal(care("i had pizza", "he ate chocolate"), "");
});

test("age, a baby on the way and blood thinners are not forgotten a line later", () => {
  assert.match(last("my baby is 5 weeks old", "he has a fever"), /^Call the doctor now, also at night/); assert.match(last("my baby is 8 weeks old", "she feels hot"), /^Call the doctor now/); assert.match(last("my baby is 8 weeks old", "she wont eat"), /Two feeds in a row refused\? Call the doctor now/);
  assert.match(last("my wife is 30 weeks along", "she has a bad headache"), /^Call your doctor, midwife or the hospital now/); assert.match(last("im 30 weeks pregnant", "i see spots"), /^Call your doctor, midwife/); assert.match(last("im pregnant", "can i have sushi"), /^\*\*Not while pregnant/);
  assert.match(last("im on blood thinners", "i hit my head"), /^On blood thinners/); assert.match(last("my grandma is on blood thinners", "she hit her head on the counter"), /^Have a doctor look today/); assert.match(last("my dad is diabetic", "hes acting confused"), /Sugar now/); assert.match(last("im diabetic", "i feel shaky and sweaty"), /Sugar now/);
  assert.match(last("my son is allergic to peanuts", "he ate a cookie with nuts"), /EpiPen/); assert.match(last("im allergic to shrimp", "i think i ate some"), /EpiPen/); assert.equal(care("my son is allergic to peanuts", "his lip is swelling"), "urgent"); assert.match(last("my daughter is 1", "she fell off the bed"), /^Call 911 if they passed out/);
});

test("the age that was asked for is answered at once", () => {
  assert.match(last("my baby has a fever", "shes 2 months old"), /^Call the doctor now, also at night/); assert.match(last("my baby has a fever", "4 months"), /^Then call the doctor today if it is 101/); assert.match(last("my son has a fever", "hes 3"), /longer than three days/); assert.match(last("my daughter has a fever", "18 months"), /longer than a day/);
  assert.doesNotMatch(last("my dog has a fever", "hes 3"), /At that age/); assert.doesNotMatch(last("i have a fever", "im 40"), /At that age/); assert.doesNotMatch(last("my son has a fever", "its 102"), /At that age/);
});

test("nothing is added that nobody said", () => {
  const same = (text, ...before) => assert.equal(inOne(text, before), text);
  same("he has a fever"); same("she has a fever", "my son is 4"); same("my mom has a fever", "my baby is 5 weeks old"); same("what time is it", "my dog is old"); same("i have a headache", "my wife is pregnant"); same("i have a headache", "im not pregnant"); same("my headache is gone", "im pregnant"); same("can i have ice cream", "im pregnant"); same("my back hurts", "im pregnant"); same("can he eat pesto, hes allergic to peanuts", "my son is 5");
  assert.equal(inOne("She fell off the bed", ["my daughter is 1", "my husband is at work"]), "my 1 year old daughter fell off the bed"); assert.equal(inOne("his face is red", ["my son is 3"]), "my 3 year old sons face is red"); assert.equal(inOne("i cant wake her up", ["my daughter is sick"]), "i cant wake her up");
});
