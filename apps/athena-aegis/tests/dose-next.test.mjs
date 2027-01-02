// DOSE-NEXT-1 and FEVER-MORE-1: what is said after "how much Tylenol for my baby" and "my son has a fever".
import assert from "node:assert/strict";
import { test } from "node:test";
import { doseNext } from "../ui/dose-next.mjs";
import { feverNext } from "../ui/emergencies.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { mayShare } from "../ui/spoken-share.mjs";
import { spokenShort } from "../ui/spoken-short.mjs";

const after = (...lines) => doseNext(lines.at(-1), lines.slice(0, -1), "en-US") ?? "", fever = (...lines) => feverNext(lines.at(-1), lines.slice(0, -1), "en-US") ?? "";
const asked = (...lines) => parseQuickRequest(lines.at(-1), new Date(2027, 0, 1, 18), lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? "";
const BABY = "how much tylenol can i give my baby", TWO = "how much tylenol can i give my 2 year old", MOTRIN = "how much motrin for my daughter", ME = "how much tylenol can i take", ADVIL = "how much advil can i take";

test("the weight said afterwards gets the row of the hospitals' table", () => {
  for (const [line, ml] of [["18 pounds", "3.75"], ["about 30 lbs", "5"], ["he weighs 11 kg", "5"], ["she's 40 pounds", "7.5"], ["he is 20 pounds and 1 year old", "3.75"]]) assert.match(after(BABY, line), new RegExp(`\\*\\*${ml} mL\\*\\* of children's Tylenol`), line);
  assert.match(after(BABY, "18 pounds"), /^Under 2 years, call the doctor or a pharmacist before the first dose/);
  assert.match(after(MOTRIN, "52 pounds"), /\*\*10 mL\*\* of children's ibuprofen/);
  assert.match(after(BABY, "he is 1", "20 pounds"), /\*\*3\.75 mL\*\*/);
});
test("the age alone gets what the label says, and the small ones a doctor", () => {
  assert.match(after(BABY, "she's 3"), /^\*\*5 mL\*\* is what the label says at that age/); assert.match(after(MOTRIN, "she is 7"), /^\*\*10 mL\*\*/);
  assert.match(after(BABY, "8 weeks"), /^Under 12 weeks, give none/); assert.match(after(BABY, "4 months old"), /^Under 2 years, call the doctor.*How many pounds\?/); assert.doesNotMatch(after(BABY, "4 months old"), /\d mL/);
  assert.match(after(MOTRIN, "4 months old"), /^Under 6 months, give no ibuprofen/); assert.equal(after(BABY, "he is 13"), "13 months old, or years?"); assert.match(after(BABY, "he is 13", "years"), /^From 12 years on/);
});
test("a bare number is asked about before an amount is named", () => {
  assert.equal(after(BABY, "18"), "18 pounds, or months old? I want to be sure before I name an amount."); assert.match(after(BABY, "18", "pounds"), /\*\*3\.75 mL\*\*/); assert.doesNotMatch(after(BABY, "18", "months"), /\*\*[\d.]+ mL/);
  assert.match(after(TWO, "27"), /\*\*5 mL\*\*/); assert.match(after(TWO, "12"), /^12 pounds, or kilos\?/);
});
test("when the next one may be given", () => {
  assert.match(after(BABY, "how often"), /^Every 4 to 6 hours if it is needed, never more than 5 times/); assert.match(after(BABY, "i gave him 5 ml at 8 when is the next one"), /^\*\*At 12 at the earliest\*\*/);
  assert.match(after(MOTRIN, "i gave her some at 7pm"), /^\*\*At 1 AM at the earliest\*\*, 6 hours/); assert.match(after(TWO, "i gave it to her 3 hours ago, can she have more"), /^\*\*Not yet\.\*\*.*another hour/); assert.match(after(TWO, "i gave it 5 hours ago"), /^That was long enough ago/);
  assert.match(after(ME, "i took 2 at 9pm"), /^\*\*At 3 AM at the earliest\*\*, 6 hours/); assert.equal(after(BABY, "what time is it"), "");
});
test("thrown up, spat out, half of it: nothing on top by guess", () => {
  for (const line of ["she threw it up", "he spit it out", "she gagged and threw up"]) assert.match(after(BABY, line), /^\*\*Don't give it again right away\.\*\*.*4 hours after this one/s, line);
  assert.match(after(BABY, "she only took half of it"), /Don't top it up/); assert.match(after("my daughter spit out her medicine"), /Wait until the next one is due\.\n/, "an unknown medicine gets no hours");
  assert.equal(after("should i wake my son up for his medicine"), "", "nor is an antibiotic skipped for sleep");
});
test("both medicines, and too much", () => {
  assert.match(asked(BABY, "she's 14 months", "22 pounds", "can i give her motrin too"), /^\*\*Better one of the two/, "also once who she is has been put in");
  for (const lines of [[BABY, "can i give both"], [BABY, "can i alternate tylenol and motrin"], [MOTRIN, "she already had tylenol an hour ago"], ["can i alternate tylenol and motrin for my son"]]) assert.match(after(...lines), /^\*\*Better one of the two, not both\*\*, unless their doctor/, lines.join(" / "));
  assert.match(after("can i take advil and tylenol together"), /^For a healthy grown-up, yes/);
  for (const lines of [[BABY, "what if i gave too much"], [BABY, "he drank the rest of the bottle"], [BABY, "i gave him a double dose"]]) assert.match(after(...lines), /^\*\*Call Poison Help now: 1-800-222-1222/, lines.join(" / "));
  assert.match(after(TWO, "her dad gave her some too"), /counts as too much: call Poison Help/); assert.match(after(ADVIL, "i took 6"), /^That's more than the box says/);
  assert.match(after(MOTRIN, "is it the same as infant motrin"), /^$|twice as strong/); assert.match(after(MOTRIN, "its the infant drops"), /twice as strong, 50 mg in 1\.25 mL/);
});
test("waiting, sleeping, mixing, no scale, grown-ups' tablets", () => {
  assert.match(after(BABY, "how long does it take to work"), /1 to 2 hours/); assert.match(after(BABY, "can i wake her up to give it"), /^Let them sleep/); assert.match(after(BABY, "can i mix it with milk"), /one spoonful/);
  assert.match(after(MOTRIN, "does she need to eat first"), /some food or milk/); assert.match(after(BABY, "how many days can i give it"), /^\*\*Not longer than 3 days/); assert.match(after(BABY, "i dont have a scale"), /Step on the scale/); assert.match(after(BABY, "we only have adult tylenol"), /^\*\*Don't cut/);
  assert.match(after(ME, "can i drink with it"), /liver/); assert.match(after(ADVIL, "can i have a glass of wine"), /stomach/);
});
test("another sign, a pet, a heavy talk and everyday lines are not read as a dose", () => {
  for (const line of ["she threw up and has a stiff neck", "he is 40 pounds and he has a rash", "my kid wont sleep", "how many hours until 8am tomorrow", "how often should i change my tires", "i spent $50 on a game that doesnt work", "how long until my wifes birthday", "can i give it to my dog", "tell me a joke"]) assert.equal(after(BABY, line), "", line);
  assert.equal(after("i dont see the point anymore", ME, "how often"), "");
});
test("after a fever: the number, how long, and who it is", () => {
  const SON = "my son has a fever";
  assert.match(fever(SON, "104"), /^At 104 °F.*call the doctor now/); assert.match(fever(SON, "its 103"), /^At 103 °F.*today/); assert.match(fever(SON, "38.9"), /^How they act says more/); assert.match(fever(SON, "its gone down to 99"), /^Good, that's no fever/);
  assert.match(fever(SON, "for 3 days now"), /^Three days of fever is long enough/); assert.match(fever("my 1 year old has a fever", "for 2 days"), /^More than a day/); assert.match(fever("my daughter has a fever of 102", "it's been 2 days"), /^How they act/);
  assert.match(fever("my 2 month old has a fever", "he is playing"), /^Call the doctor now/); assert.match(fever("my 5 month old has a fever", "104"), /now, also at night/); assert.match(fever("my 4 year old has a fever of 104", "he is playing"), /^At 104/);
  assert.match(asked("my son has a fever of 104", "he is 3"), /^At 104 °F/, "the age does not take back the number"); assert.match(asked(BABY, "his fever is 102"), /^How old\? \*\*Under 3 months/); assert.match(fever("i have a fever", "103"), /call a doctor today/);
  assert.match(asked("my 3 year old has a fever", "2 days"), /^How they act/);
});
test("after a fever: what else is wrong, and what to do", () => {
  const G = "my daughter has a fever of 102";
  for (const [line, want] of [["she has a rash", /^\*\*Press a clear glass.*911 now/], ["she says her head hurts", /chin to the chest/], ["her ear hurts", /ear infection.*within a day/s], ["she won't stop crying", /^\*\*Call the doctor now/], ["she's shivering", /going up.*30 minutes/s], ["she's been sleeping all day", /Hard to wake/],
    ["she hasn't eaten all day", /Drinking is what counts/], ["should i keep her home from school", /24 hours/], ["how do i bring it down", /You don't have to bring it down/], ["it came down after tylenol", /^Good\./], ["can she take a bath", /^Not a cold one/], ["she wont drink", /^Call the doctor now/]]) assert.match(fever(G, line), want, line);
  assert.match(fever("my 8 month old has a fever", "he's teething"), /^Not from the teeth/); assert.match(asked("i have a fever", "should i go to work"), /^Stay home/); assert.match(asked(G, "does she need a doctor"), /^Call the doctor/);
  for (const line of ["how do i get to the airport", "how do i make a shopping list", "can we go back to chess", "how can i lower my bills", "i have a fever of 101", "what time is it"]) assert.equal(fever(G, line), "", line);
  assert.equal(fever("i have cabin fever", "102"), ""); assert.equal(fever("my dog has a fever", "104"), ""); assert.equal(fever("when is a fever bad", "how do i get there"), "");
});
test("aloud the table by weight is not read out: she asks for the weight", () => {
  const answer = asked(BABY), said = spokenShort(answer); assert.equal(mayShare(BABY, answer), true);
  assert.match(said, /^How old\? Under 12 weeks/); assert.match(said, /tell me how many pounds they weigh, and I say the amount\.$/); assert.doesNotMatch(said, /\||1\.25/);
  assert.equal(mayShare(BABY, asked(BABY, "18 pounds")), false, "the amount itself is never halved");
});
