// WHO-FOR-1: who a medicine is for, told over several lines ("my baby has a fever", "she's 2 months old", "should I give her Tylenol").
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { whoFor } from "../ui/who-for.mjs";

Object.defineProperty(globalThis, "navigator", { value: { language: "en-US" }, configurable: true });
const last = (...lines) => parseQuickRequest(lines.at(-1), new Date(2027, 0, 1, 12), lines.at(-2) ?? "", lines.slice(-5, -1), [], lines.slice(-9, -1))?.answer ?? "";
const GROWN = /healthy grown-up/;

test("a child told about before gets the child's answer, never the grown-up's amount", () => {
  assert.match(last("my baby has a fever", "shes 2 months old", "should i give her tylenol"), /^Under 12 weeks, give none before a doctor/);
  assert.match(last("my son is 4", "he weighs 38 pounds", "how much motrin"), /^\*\*7\.5 mL\*\* of children's ibuprofen/);
  for (const talk of [["my daughter has a fever", "how much tylenol"], ["my daughter has a fever", "its 103", "can she have motrin"], ["my son is 4", "he has a fever", "can i give him advil"], ["my daughter has a fever of 102", "shes 5", "what about tylenol"]]) { const said = last(...talk); assert.match(said, /by weight|5 mL/, talk.join(" / ")); assert.doesNotMatch(said, GROWN); }
  assert.match(last("my daughter has hives", "shes 4", "can i give her benadryl"), /^\*\*Not under 6 years/); assert.match(last("my son has a cough", "hes 3", "what can i give him"), /^\*\*No cough or cold medicine/); assert.match(last("my son has a bad cold", "hes 3", "can i give him dayquil"), /^\*\*No cough or cold medicine/);
  assert.match(last("my baby is 8 months old", "can i give him honey"), /^No honey before the first birthday/);
  // Far back in the talk, and a son who is grown up.
  assert.match(last("my baby has a fever", "shes 2 months old", "its been since this morning", "im so tired", "my husband is at work", "should i give her tylenol"), /^(?:Under 12 weeks|Who is it for)/); assert.match(last("my son is 34", "he has a headache", "can i give him advil"), GROWN);
});

test("a pet gets none of it", () => {
  assert.match(last("my dog is limping", "can i give him tylenol"), /^No\. Painkillers for people can harm a dog/); assert.match(last("my cat is in pain", "can i give her ibuprofen"), /can kill a cat/);
  assert.match(last("my dog is limping", "i have a headache", "can i take advil"), GROWN);
});

test("what somebody said about themselves counts a moment later", () => {
  assert.match(last("im pregnant", "my head hurts so bad", "can i take advil"), /\*\*Not ibuprofen/); assert.match(last("my daughter is pregnant", "can she take advil"), /\*\*Not ibuprofen/); assert.match(last("im on warfarin", "can i take advil"), /^Ask first/); assert.match(last("i had a few beers", "can i take tylenol"), /^Better not on the same day/);
  assert.match(last("i have an ulcer", "can i take advil"), /^No, not on your own\.[^]*ulcer bleed/); assert.match(last("i have kidney disease", "my back hurts", "can i take ibuprofen"), /slow the blood through the kidneys/); assert.match(last("my dad has heart failure", "can he take aleve"), /a weak heart has to work harder/); assert.match(last("i have cirrhosis", "can i take tylenol"), /^Ask the doctor or a pharmacist/); assert.match(last("im breastfeeding", "can i take ibuprofen"), /fine while you breastfeed/);
  // Somebody else's, or not so at all.
  assert.match(last("my wife is pregnant", "i have a headache", "can i take advil"), GROWN); assert.match(last("im not pregnant", "can i take advil"), GROWN); assert.match(last("i drank a lot of water", "can i take advil"), GROWN);
  assert.match(last("i already took 2 tylenol", "can i take more"), /no more than 10 in 24 hours/);
  for (const talk of [["i accidentally took 6 tylenol at once"], ["i took 8 extra strength tylenol today"], ["i took 12 tylenol", "can i take more"]]) assert.match(last(...talk), /^Call Poison Help now/, talk.join(" / "));
});

test("nobody said who it is for: she asks, and gives no amount for a grown-up", () => {
  const said = last("can i give her tylenol"); assert.match(said, /^Who is it for\?/); assert.doesNotMatch(said, GROWN); assert.match(last("my mom has a headache", "can i give her tylenol"), GROWN);
});

test("other questions stay as they are", () => {
  for (const line of ["what time is it", "can i give her a hug", "should i take the car", "how many days until my trip", "how much is aspirin", "should i give him another chance"]) { const before = ["my son is 4", "my dog is limping"]; if (!/aspirin/.test(line)) assert.equal(whoFor(line, before), line); }
  assert.equal(whoFor("can i take advil", []), "can i take advil"); assert.equal(whoFor("can i give my dog tylenol", ["my son is 4"]), "can i give my dog tylenol");
});
