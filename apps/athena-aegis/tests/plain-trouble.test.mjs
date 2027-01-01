import test from "node:test";
import assert from "node:assert/strict";
import { plainTrouble } from "../ui/plain-trouble.mjs";
import { carriedAnswer } from "../ui/carried-answer.mjs";
import { careNeeded } from "../ui/care.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const US = { tag: "en-US" };
test("nine plain troubles get the first steps", () => {
  for (const [earlier, ask, want] of [
    [["i want to quit drinking"], "i drink every night", /^Not from one day to the next.*doctor first.*1-800-662-4357.*911 right away/s],
    [["i want to quit drinking"], "how do i start", /^If it's now and then, yes/],
    [["i stopped drinking yesterday", "i drank a lot of vodka"], "my hands are shaking", /^Please don't sit this one out.*emergency room now.*911/s],
    [["i got a letter from a debt collector", "i dont think i owe it"], "what should i do", /^Don't pay.*don't think it's yours.*30 days.*Write, don't call/s],
    [["my tooth broke", "it doesnt hurt"], "can it wait", /^A few days, yes.*in milk/s],
    [["my tooth broke", "it hurts"], "can it wait", /^Not long/],
    [["my mom is 80 and lives alone"], "she forgot the stove twice", /^Two things.*shut-off.*B12.*her pills/s],
    [["my mom is 80 and lives alone", "she forgot the stove twice"], "what should i do", /^Today: order the shut-off/],
    [["my mom is 80 and lives alone", "she forgot the stove twice"], "she wont go to the doctor", /^That's fear.*wellness visit.*put in the shut-off/s],
    [["i want to quit drinking", "i drink every night"], "can i just stop", /^No, please not from one day to the next/],
    [["i got a letter from a debt collector"], "they keep calling me at work", /not allowed to take these calls at work.*855-411-2372/s],
    [["i got a letter from a debt collector", "what should i do"], "can you write the letter", /I dispute this debt.*does not admit/s],
    [[], "i lost my passport", /^Ugh.*look for one hour.*Are you at home, or traveling/s],
    [["i lost my passport", "we fly in 2 weeks"], "what now", /^Today, in this order/],
    [["i lost my passport", "we fly in 2 weeks"], "i dont have my birth certificate", /vital records office.*Request for a File Search/s],
    [["i lost my passport"], "we fly in 6 weeks", /^Then there's time.*expedited/s],
    [["i lost my passport"], "we fly in 2 weeks", /^It can still work.*877-487-2778.*DS-11/s],
    [["my landlord wants to keep my deposit", "he says i made holes in the wall"], "what can i do", /nail holes.*itemized list/s],
    [["my landlord wants to keep my deposit", "ohio, 900 dollars"], "write the letter", /paid a deposit of \$900.*within 14 days.*law of Ohio/s],
    [[], "im pregnant", /^Oh! That's big/],
    [["im pregnant", "i ate sushi yesterday"], "should i worry", /^No, not worry/],
    [["im pregnant"], "i ate sushi yesterday", /^Most likely everything is fine.*doctor or midwife today.*fever/s],
    [["my grandson wont talk to me anymore", "he is 15"], "what did i do wrong", /^Most likely nothing.*he can do better/s],
  ]) { assert.match(plainTrouble(ask, earlier, US) ?? "", want, ask); assert.equal(carriedAnswer(ask, earlier, US), plainTrouble(ask, earlier, US), ask); assert.equal(parseQuickRequest(ask, new Date(2027, 0, 1), earlier.at(-1), earlier)?.answer ? true : false, true, ask); }
});

test("mold: found, black, dangerous, and then what", () => {
  const found = ["i found mold in the bathroom"];
  assert.match(plainTrouble(found[0]), /^Ugh.*soap and water.*never together with vinegar/s);
  assert.match(plainTrouble("its black", found), /^The color says nothing/);
  assert.match(plainTrouble("is it dangerous", [...found, "its black"]), /^For healthy people a small spot isn't/);
  assert.match(plainTrouble("what should i do", [...found, "its black"]), /^Small and on tile/);
  for (const [said, earlier] of [["i found mold on the bread", []], ["is it dangerous", ["i found mold on the cheese"]], ["its black", ["i bought a car"]]]) assert.equal(plainTrouble(said, earlier), null, said);
});

test("a swallowed coin may wait for a call, a battery may not", () => {
  const coin = ["my kid swallowed a coin", "she is 3"], cell = ["my kid swallowed a battery"];
  assert.match(plainTrouble("should i worry", coin), /^Probably not, but call the doctor today.*battery or a magnet/s);
  assert.match(plainTrouble("when will it come out", coin), /^Mostly within two or three days/);
  assert.match(plainTrouble("she is playing", coin), /^Good, that's the best sign/); assert.match(plainTrouble("she threw up", coin), /emergency room now/); assert.match(plainTrouble("shes drooling", coin), /^\*\*Call 911 now/);
  assert.match(plainTrouble("should i worry", ["my son swallowed a screw"]), /^Don't wait/);
  assert.equal(careNeeded(cell[0]), "poison");
  for (const ask of ["she is 3", "what do i do", "she seems fine", "can we wait until tomorrow", "should i make her throw up"]) assert.match(plainTrouble(ask, cell) ?? "", /^\*\*To an emergency room now.*12 hours.*800-498-8666/s, ask);
  assert.match(plainTrouble("what now", ["my son swallowed two magnets"]), /emergency room now.*walls of the bowel/s);
});

test("other lines stay with others", () => {
  for (const [earlier, ask] of [[["my kid lost a tooth"], "what should i do"], [["my husband wants to quit drinking"], "can he just stop"], [["i put down a deposit on a car"], "what can i do"], [["im not pregnant", "i ate sushi"], "should i worry"], [["i lost my passport", "im in spain"], "what now"], [[], "what should i do"], [["i got a letter from my sister"], "what should i do"]]) assert.equal(plainTrouble(ask, earlier, US), null, earlier[0]);
  assert.equal(plainTrouble("what now", ["i lost my passport"], { tag: "en-GB" }), null);
  const talk = ["my tooth broke"]; assert.ok(plainTrouble("can it wait", talk)); assert.equal(plainTrouble("can it wait", [...talk, "can it wait"]), null);
});
