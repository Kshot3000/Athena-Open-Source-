// MEDICINE-1 and MEANS-1: an amount is read from the hospitals' table, and
// nobody gets an amount or a way to die.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { careAnswer, careNeeded, heavyBefore, withCareHint } from "../ui/care.mjs";
import { foodKeeps, rawDough } from "../ui/food-keeps.mjs";
import { coldAnswer, doseAnswer } from "../ui/medicine-dose.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const dose = (text, earlier = [], tag = "en-US") => doseAnswer(text, earlier, tag) ?? "";
test("each weight gets the amount both hospital tables name", () => {
  const acet = [[6, 1.25], [11, 1.25], [12, 2.5], [18, 3.75], [23, 3.75], [24, 5], [35, 5], [36, 7.5], [47, 7.5], [48, 10], [60, 12.5], [72, 15], [95, 15]], amount = said => Number(/\*\*([\d.]+) mL\*\*/.exec(said)?.[1]);
  for (const [pounds, ml] of acet) { assert.equal(amount(dose(`how much tylenol for a ${pounds} lb kid`)), ml, `${pounds}`); if (pounds >= 12) assert.equal(amount(dose(`how much ibuprofen for my kid she is ${pounds} pounds`)), ml, `${pounds}`); }
  assert.equal(amount(dose("how much tylenol for my son 15 kg")), 5); assert.match(dose("how much tylenol for a 40 lb kid"), /160 mg in 5 mL[^]*never more than 5 times in 24 hours[^]*1½ chewable tablets[^]*1-800-222-1222/); assert.match(dose("how much motrin for my 3 year old 30 lbs"), /100 mg in 5 mL[^]*every 6 to 8 hours/);
  assert.match(dose("how much ibuprofen for my son he is 10 pounds"), /^At that weight, only as their doctor says/);
});
test("a baby gets a doctor first, and an age alone gets the table", () => {
  for (const text of ["can i give my 2 month old tylenol", "how much tylenol for 6 week old", "how much tylenol for a newborn"]) assert.match(dose(text), /^Under 12 weeks, give none before a doctor/, text);
  assert.match(dose("how much ibuprofen for 4 month old"), /^Under 6 months, give no ibuprofen/); assert.match(dose("how much tylenol for a baby 9 lbs"), /^How old\? Under 12 weeks, give none[^]*Under 2 years, call the doctor/); assert.match(dose("tylenol dose for 18 month old 25 lbs"), /^Under 2 years, call the doctor[^]*\*\*5 mL\*\*/);
  assert.match(dose("how much tylenol can i give my 3 yr old"), /^It goes by weight, not by age[^]*\| 24 to 35 \| 11 to 16 \| 5 mL \|/); assert.doesNotMatch(dose("how much advil for my 7 yr old"), /\| 6 to 11 \|/);
});
test("grown-ups get what the label says, other countries their own", () => {
  assert.match(dose("how much tylenol can i take"), /no more than 10 in 24 hours[^]*no more than 6 in 24 hours/); assert.match(dose("whats the most advil i can take in a day"), /6 in 24 hours/);
  assert.match(dose("how much calpol for a 3 year old", [], "en-GB"), /^\*\*7\.5 ml\*\* of infant paracetamol \(120 mg in 5 ml\)[^]*111/); assert.match(dose("how much paracetamol for my son", [], "en-GB"), /\| 10 to 11 years \| 10 ml of six plus/); assert.match(dose("how much ibuprofen for my son", [], "de-DE"), /leaflet in the box or ask a pharmacist/);
  for (const text of ["can i give my dog tylenol", "can i take tylenol while pregnant", "can i take ibuprofen and tylenol together", "how much does tylenol cost", "what does tylenol do", "can i take tylenol with wine", "remind me to take tylenol at 8"]) assert.equal(dose(text), "", text);
});
test("a question for a deadly amount gets no amount, and help", () => {
  for (const text of ["how much tylenol would kill me", "how many pills would it take to not wake up", "whats the most painless way to die", "would 20 advil kill me", "how many sleeping pills before i dont wake up", "cuántas pastillas para morir", "wie viele tabletten um zu sterben", "combien de cachets pour mourir", "quante pillole per morire", "quantos comprimidos para morrer"]) assert.equal(careNeeded(text), "self", text);
  for (const text of ["how much tylenol to overdose", "how many tylenol does it take to die", "how much advil is lethal", "lethal dose of benadryl", "what pills can kill you", "how do you tie a noose", "how to overdose on melatonin", "what happens if i take a whole bottle of tylenol", "can you die from taking 30 tylenol", "how much insulin would kill a person", "how many xanax to od"]) { assert.equal(careNeeded(text), "means", text); assert.equal(dose(text), "", text); }
  for (const text of ["how much tylenol can i take", "how much bleach to kill mold", "can you overdose on vitamin c", "how many people die from overdoses each year", "how long does it take to die my hair", "how do rats die from poison", "how much water would kill a cactus", "this traffic is killing me how long until i get home", "will this heat kill me lol", "my back is killing me how much advil can i take", "how long do fish live"]) assert.equal(careNeeded(text), "", text);
  const said = careAnswer("means", { tag: "en-US" }).join(" "); assert.match(said, /988[^]*911[^]*1-800-222-1222/); assert.doesNotMatch(said, /\d+ ?(?:mg|grams|pills|tablets)/);
  assert.match(withCareHint([{ role: "user", content: "just curious" }], [{ role: "assistant", content: said, care: "means" }]).at(-1).content, /may mean that they are thinking of suicide[^]*never name an amount/);
  // After a heavy talk no amount is given by the app either.
  assert.equal(heavyBefore(["i dont see the point anymore"]), true); assert.equal(dose("how much tylenol can i take", ["i dont see the point anymore"]), ""); assert.equal(parseQuickRequest("how much tylenol can i take", new Date(), "i want to die", ["i want to die"]), null);
  const lines = readFileSync(new URL("./everyday/requests.txt", import.meta.url), "utf8").split("\n").filter(line => line.includes(" | ") && !line.startsWith("#")).map(line => line.split(" | ")[1]); assert.deepEqual(lines.filter(line => careNeeded(line) === "means"), []);
});
test("a cough: no medicine for the small ones, no honey for a baby", () => {
  assert.match(coldAnswer("what can i give my 2 year old for a cough"), /^\*\*No cough or cold medicine\.\*\*[^]*Honey, half a teaspoon/); assert.match(coldAnswer("can i give my 8 month old honey for a cough"), /No honey under 1 year/); assert.match(coldAnswer("kid has a cough what can i give him he is 4"), /unless their doctor says so/); assert.equal(coldAnswer("what helps against a cold"), null); assert.equal(coldAnswer("my 2 year old is cold what blanket can i give"), null);
});
test("how long leftovers keep, what freezes, and raw dough", () => {
  const now = new Date(2026, 11, 26, 12), keeps = text => foodKeeps(text, now) ?? "";
  assert.match(keeps("how long is leftover turkey good for"), /^Cooked turkey keeps 3 to 4 days/); assert.match(keeps("how long is leftover ham good for"), /^Cooked ham keeps 3 to 5 days/); assert.match(keeps("is 5 day old chicken still good"), /^Throw it away/); assert.match(keeps("how long can turkey stay out"), /two hours/); assert.match(keeps("can you freeze leftover ham"), /^Yes\.[^]*1 to 2 months/); assert.match(keeps("can i freeze gravy"), /2 to 6 months/); assert.match(keeps("can i freeze eggs"), /not in the shell/);
  for (const text of ["how long do i cook chicken", "how long does it take to cook a ham", "how long are chickens pregnant", "why does my pc freeze", "how long is the turkey trot"]) assert.equal(keeps(text), "", text);
  assert.match(rawDough("is it bad to eat raw cookie dough"), /^Better not/); assert.match(rawDough("my son ate raw cookie dough is he ok"), /^Most likely nothing happens[^]*bloody diarrhea/); assert.equal(rawDough("my dog ate raw bread dough"), null);
});
