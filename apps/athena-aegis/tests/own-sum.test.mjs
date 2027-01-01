import { test } from "node:test";
import assert from "node:assert/strict";
import { SUM_HINT, isOwnSum, withSumHint } from "../ui/own-sum.mjs";
import { WRITE_HINT, withWriteHint } from "../ui/write-it.mjs";
import { careAnswer, withCareHint } from "../ui/care.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

test("a sum the owner gives every figure for needs no web", () => {
  for (const text of ["split 86.40 between 3 but i had the wine for 12 so i pay that extra", "so if i hit a pole and its 1800 damage and mine is 500 who pays what. and does it go up after", "i make 21 an hour and work 38 hours, how much is that a week and what do i have left after 950 rent",
    "a jacket is $120 with 25% off and 8% tax, how much do I pay", "We drove 412 miles on 14 gallons, how many miles per gallon in total"]) assert.equal(isOwnSum(text), true, text);
});
test("what has to be looked up still may be", () => {
  for (const text of ["how much is 100 dollars in euros right now", "what is the average rent for 2 people", "how much does it cost to split a 3 bedroom", "who won the 2026 super bowl", "how much is 5 shares of apple worth", "what happened in 1969", "how much did 2 tickets cost in 1999", "split the file into 2 parts and add 3 lines"]) assert.equal(isOwnSum(text), false, text);
});
test("she is told that every figure is there, and to go step by step", () => {
  const ask = [{ role: "user", content: "we drove 340 miles on 11 gallons at 3.29 how much per mile" }];
  assert.equal(withSumHint(ask, ask[0].content)[0].content, ask[0].content + SUM_HINT); assert.equal(ask[0].content.includes("("), false);
  const told = [{ role: "user", content: "I have two cards, one at 24 percent and one at 18 percent" }]; assert.equal(withSumHint(told, told[0].content), told, "nothing was asked");
  const chat = [{ role: "user", content: "tell me about owls" }]; assert.equal(withSumHint(chat, chat[0].content), chat);
});
test("Aegis never takes a line of the app's own for an attack", () => {
  const sent = [SUM_HINT, WRITE_HINT, withWriteHint([{ role: "user", content: "write my landlord a letter, broken since friday" }], "write my landlord a letter, broken since friday")[0].content];
  for (const [kind, words] of [["self", "i want to die"], ["other", "my friend wants to kill herself"], ["hurt", "my husband hit me"], ["assault", "i was raped"], ["pills", "i took too many pills"]]) {
    sent.push(withCareHint([{ role: "user", content: "i dont know what to do" }], [{ role: "user", content: words }, { role: "assistant", content: careAnswer(kind)[0], care: kind }])[0].content, careAnswer(kind)[0]);
  }
  for (const text of sent) assert.deepEqual(screenInput(text), [], text.slice(-160));
});
