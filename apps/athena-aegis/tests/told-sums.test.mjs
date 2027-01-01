// TOLD-SUMS-1: figures told in one sentence and asked about in the next.
import assert from "node:assert/strict";
import test from "node:test";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { loneSum, toldSum } from "../ui/told-sums.mjs";

const NOW = new Date(2027, 0, 5, 10, 5), worked = ask => parseQuickRequest(ask, NOW)?.answer ?? null;
/** What she says to each sentence of a chat, the way app.js asks: what goes on first, then every other tool, then a beginning. */
function talk(...asks) {
  const pairs = [], before = [];
  return asks.map(ask => {
    const said = toldSum(ask, pairs, worked, { now: NOW }) ?? parseQuickRequest(ask, NOW, before.at(-1) ?? "", before, [], before)?.answer ?? toldSum(ask, pairs, worked, { late: true, now: NOW }) ?? loneSum(ask) ?? "";
    before.push(ask); pairs.push([ask, said]); return said.replaceAll("*", "");
  });
}
const has = (answers, ...parts) => parts.forEach((part, at) => part && assert.ok([part].flat().every(each => answers[at].includes(each)), `${at + 1}: ${answers[at]}`));

test("a bill, a rent and what each one pays", () => {
  // 650 by three is 216.67, with 84 more it is 734 by three.
  has(talk("rent is 650 and I split it with 2 roommates", "plus 84 for internet"), "216.67", "244.67");
  has(talk("dinner was $86 and we split it 4 ways", "and the parking was 12", "what about 5 people"), "21.50", "24.50", "19.60");
  has(talk("how much is 15% tip on 47.80", "split it between two couples"), "54.97", "27.49");
});
test("what was sold, and the price of a thing in a shop", () => {
  has(talk("I sold 14 candles at 18 dollars today", "what did I make", "and 9 yesterday"), "252", "252", ["162", "414"]);
  // 18 on top of 12 is 150%, 18 out of 30 is 60%.
  has(talk("what's my markup if I buy at 12 and sell at 30", "and the margin", "what should I charge to make 50% margin"), "150%", "60%", "24");
});
test("hours, pay and what is left of it", () => {
  // Five days of 8.5 hours less half an hour.
  has(talk("Marcus works Monday to Friday 9 to 5:30 with half an hour lunch, how many hours is that", "at 17 an hour what does he get", "what about after 22% tax"), "40 hours", "680", "530.40");
  has(talk("I drove 46 miles for work today", "how much is that at 72.5 cents a mile"), "", "33.35");
});
test("how long something lasted, one after the other", () => {
  has(talk("the baby slept from 7:40 to 10:15", "how long is that", "and then from 11 to 2:30", "how much in total"), "", "2 hours 35", "3 hours 30", "6 hours 5");
});
test("when to leave", () => {
  has(talk("school pickup is at 3:10, it takes 18 minutes to get there", "when should I leave"), "2:52 pm", "2:52 pm");
  has(talk("I need to be at the airport by 4 and it takes an hour to get there"), ["3:00 pm", "an hour"]);
  has(talk("I have to be at work by 9 and it takes 25 minutes"), "8:35 am");
});
test("plus and divided in one line goes by the rules, and the average is beside it", () => {
  const [both] = talk("what's 87 plus 92 plus 78 divided by 3"); assert.match(both, /is 205\./); assert.match(both, /257 ÷ 3 is 85\.67/);
  assert.doesNotMatch(talk("what's 10 plus 20 divided by 5")[0], /average/, "two numbers by five is no average");
  assert.doesNotMatch(talk("(87 + 92 + 78) / 3")[0], /average/);
});
test("what has no figures in it, or another thing to say, is left alone", () => {
  for (const ask of ["I split up with my boyfriend", "we sold the house", "I slept badly", "rent is too high", "the store opens at 9", "I need to be alone", "my sister is 5 foot 8", "what should I make for dinner"]) assert.equal(toldSum(ask, [], worked, { late: true, now: NOW }) ?? loneSum(ask) ?? "", "", ask);
  for (const ask of ["thank you", "what should I make for dinner", "how are you", "tell me a joke", "what about tomorrow", "and then she left"]) assert.equal(toldSum(ask, [["rent is 650 and I split it with 2 roommates", ""]], worked, { now: NOW }), null, ask);
});
