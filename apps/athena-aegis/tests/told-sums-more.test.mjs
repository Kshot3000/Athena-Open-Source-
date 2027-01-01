// TOLD-SUMS-2: what an office, a house, an old parent and a trip bring with them, told over several sentences.
import assert from "node:assert/strict";
import test from "node:test";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { toldSum } from "../ui/told-sums.mjs";

const NOW = new Date(2027, 0, 5, 10, 5), worked = ask => parseQuickRequest(ask, NOW)?.answer ?? null;
function talk(...asks) {
  const pairs = [], before = [];
  return asks.map(ask => {
    const [said, told] = Array.isArray(ask) ? ask : [ask], answer = told ?? toldSum(said, pairs, worked, { now: NOW }) ?? parseQuickRequest(said, NOW, before.at(-1) ?? "", before, [], before)?.answer ?? toldSum(said, pairs, worked, { late: true, now: NOW }) ?? "";
    before.push(said); pairs.push([said, answer]); return answer.replaceAll("*", "");
  });
}
const has = (answers, ...parts) => parts.forEach((part, at) => part && assert.ok([part].flat().every(each => answers[at].includes(each)), `${at + 1}: ${answers[at]}`));

test("at work: the hour to leave, lunch for eight, a raise, work days", () => {
  has(talk("I clocked in at 8:12 and took a 45 minute lunch, when can I leave if I need 8 hours", "and if I skip lunch", "what about a 30 minute lunch", "8 hours"), "4:57 pm", "4:12 pm", "4:42 pm");
  has(talk("it's 8 people at 15 dollars each for lunch, how much", "plus 20 percent tip", "can you split that between 3 departments"), "$120.00", "$144.00", "$48.00 each");
  // 62,000 × 4% = 2,480. 64,480 / 26 = 2,480.
  has(talk("I make 62000 a year, how much is that an hour", "how much would a 4% raise be", "what's that per paycheck every two weeks"), "29.81", ["$2,480.00", "$64,480.00"], "$2,480.00 a paycheck");
  has(talk("how many work days until January 29", "what about without the holiday"), "17", "18");
  has(talk("what's 15% of 2340", "and 20%", "add those two"), "351", "468", "819");
});
test("a house: two bills, two quotes, paint, bags, lumber, lead", () => {
  has(talk("our mortgage is 1850 a month and the hoa is 120", "how much is that a year", "and what percent of 7200 is that"), "$1,970.00", "$23,640.00", "27.4%");
  has(talk("the plumber quoted 450 and the other guy 380 plus 95 for parts", "which one is cheaper", "by how much"), ["plumber is cheaper", "$25.00"], "plumber is cheaper", "$25.00");
  has(talk("the wall is 14 feet long and 9 feet high, how much paint for two coats", "there are two windows", "how much is that at 38 a gallon"), ["1 gallon", "126 square feet"], "96 square feet", "$38.00");
  has(talk("how much mulch do I need for a 20 by 4 foot bed 3 inches deep", "how many bags is that", "at 3.50 a bag"), "10 bags", "10 bags", "$35");
  has(talk("how many 12x12 tiles do I need for a 9 by 11 floor", "what about 18 inch tiles", "add 10 percent"), "109", "49", "10% more in them already");
  has(talk("what size is a 2x4 really", "and a 2x6"), "1.5 by 3.5", "1.5 by 5.5");
  has(talk("what's 5/8 minus 3/16", "in decimals", "in millimeters"), "7/16", "0.4375", "11.11 mm");
  has(talk("convert 1/4 acre to square feet", "how long would a fence around it be"), "10,890", "418 feet");
  has(talk("the water heater was installed in 2014", "how old is it"), "", "12 or 13 years"); assert.equal(talk("the water heater was installed in 2014", "how old is my dog")[1], "");
  has(talk("it was built in 1950", "should I worry about lead paint"), "", "Before you sand"); has(talk("my house was built in 1999", "does it have lead paint"), "", "No:");
});
test("an old parent: pills, weight, the aide, a drink", () => {
  // 90 by 2 is 45 days from January 5.
  has(talk("the pharmacy gave us 90 pills and she takes 2 a day, when do we run out"), ["45 days", "February 19"]);
  has(talk("how much is 2.5 mg twice a day for 30 days", "how many 5 mg pills is that"), "150 mg", ["30 pills", "half a pill", "pharmacist"]);
  has(talk("mom weighs 128 pounds now, she was 136 in october", "how much did she lose", "is that a lot"), ["8 pounds", "5.9%"], "8 pounds", ["Yes", "doctor"]);
  has(talk("mom weighs 134 pounds now, she was 136 in october", "is that a lot"), "2 pounds", "Not yet");
  // 4 hours, 3 days, $28: 336 a week, by 52 and 12 it is 1,456.
  has(talk("the home aide comes 4 hours a day 3 days a week at 28 an hour", "how much is that a week", "a month"), "$336.00", "$336.00 a week", "$1,456.00");
  has(talk("she drank 3 glasses of water today", "how much is that in ounces"), "", "24 ounces");
  has(talk("the vet said 1 tablet every 12 hours for 10 days", "how many tablets is that"), "20 tablets", "20");
});
test("on the way: hotel, layover, arrival, a bag, a dog", () => {
  has(talk("the hotel is 139 a night for 4 nights plus 14% tax", "how much is that altogether", "split it with my sister"), ["$633.84", "$77.84"], "$633.84", "$316.92 each");
  has(talk("my flight lands at 9:50 and the next one leaves at 11:05", "how long is my layover", "is that enough time"), "1 hour 15 minutes", "1 hour 15 minutes", "inside the US");
  has(talk("we leave at 5 am and it's an 8 hour drive with two 30 minute stops, when do we get there", "it's an hour earlier there"), "2:00 pm", "1:00 pm");
  has(talk("my bag weighs 53 pounds", "the limit is 50"), "", ["3 pounds too much", "1.4 kilos"]);
  has(talk("how much water should a 40 pound dog drink", "how many cups is that"), "40 ounces", "5 cups");
  has(talk("the dog gets 2 and a half cups a day, how long does a 30 pound bag last", "there are 4 cups in a pound"), ["48 days", "about 4 cups"], "48 days");
  has(talk(["mom has an appointment with Dr. Lee on the 21st at 10:40", "I put it on your calendar: Mom: appointment with Dr. Lee, on Thursday, January 21 from 10:40 am to 11:40 am."], "it takes 35 minutes to get there", "what time do we have to leave"), "", "10:05 am", "10:05 am");
});
test("a sentence about something else stays with the other tools", () => {
  const after = (first, next) => talk(first, next)[1];
  assert.equal(after("it's 8 people at 15 dollars each", "share this with everyone"), ""); assert.equal(after("I make 62000 a year", "write a poem about rain"), "");
  assert.equal(after("my bag weighs 53 pounds", "how old is the universe"), ""); assert.equal(talk("the movie was made in 1994")[0], "");
});
