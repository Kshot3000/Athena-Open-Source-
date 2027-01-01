// BILLS-REAL-1: bills as they are in real life, told the way people tell them, each with the figure that is right.
import test from "node:test";
import assert from "node:assert/strict";
import { createBills, dayNumber, rhythmFor, rhythmOf, turnDay, turnsIn } from "../ui/bills-logic.mjs";
import { answerRealBill, parseRealBill } from "../ui/bills-real.mjs";
import { answerBill, parseBillRequest } from "../ui/bills-talk.mjs";

const NOW = new Date(2027, 0, 5, 10, 5), now = () => new Date(NOW), on = (month, day, year = 2027) => dayNumber(new Date(year, month - 1, day, 12));
/** One person: what was kept stays between the sentences. */
function person() {
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) }, bills = createBills({ storage, now }); let lately = null;
  const say = text => { const wish = parseRealBill(text, bills, now(), lately) ?? parseBillRequest(text, bills, now(), lately); if (!wish) { lately = null; return ""; } const told = answerBill(wish, bills, { real: answerRealBill }); lately = told.lately; return told.text; };
  return { bills, say, again: () => createBills({ storage, now }) };
}
/** Each talk is one person: a sentence, and what her answer must hold. */
function talks(all) { for (const lines of all) { const { say } = person(); for (const [text, want] of lines) { const got = say(text); assert.ok(want ? got.includes(want) : got, `${text}: ${want}\n${got}`); } } }

test("a bill comes as often as was said, also every 2 months, 3 weeks or 10 days", () => {
  assert.equal(rhythmFor(2, "month"), "months-2"); assert.equal(rhythmFor(3, "month"), "quarter"); assert.equal(rhythmFor(2, "week"), "fortnight"); assert.equal(rhythmFor(2, "year"), "months-24"); assert.equal(rhythmOf("months-0"), null); assert.equal(rhythmOf("moons-2"), null);
  const bill = { first: on(1, 31), every: "months-2" }; assert.deepEqual([0, 1, 2].map(nr => turnDay(bill, nr)), [on(1, 31), on(3, 31), on(5, 31)]); assert.deepEqual(turnsIn({ first: on(1, 5), every: "days-10" }, on(1, 6), on(1, 31)), [on(1, 15), on(1, 25)]);
  talks([[["add my water bill, 80 dollars every 2 months on the 10th", "every 2 months. Next on January 10"], ["how much are my bills a month", "$40.00 a month, $480.00 a year"], ["change the water to every 3 months", "every 3 months"]],
    [["add the cleaner 100 every 3 weeks on friday", "every 3 weeks. Next on January 8"], ["how much is the cleaner a month", "$144.44 a month"]], [["add trash 45 every other month on the 20th", "Trash, $45.00, every 2 months"]], [["add HOA 300 twice a year on march 1st", "every 6 months"]],
    [["my rent is paid twice a month, 600 on the 1st and 600 on the 15th", "Rent 15th, $600.00, next on January 15"], ["when is rent due", "January 15"]], [["add property tax 1800 due april 10 and december 10", "Property tax December"], ["I paid the property tax", "Paid: Property tax April"]]]);
});
test("a bill that is split counts with the own part, and the whole price stays known", () => {
  talks([[["add rent 950 on the 1st to my bills", "$950.00"], ["I split the rent with my roommate", "$475.00 a month, of $950.00"], ["how much are my bills a month", "$475.00 a month"], ["what does my roommate owe me for the rent", "$475.00 a month"], ["rent is 1000 now", "your part is $500.00"], ["I split the rent with my roommates", "How many of you"], ["4", "$250.00"], ["my roommate covers 600 of the rent", "$400.00"], ["I don't split the rent anymore", "$1,000.00"]],
    [["add internet 80 on the 12th to my bills, I split it with my roommate", "$40.00"]], [["add rent 1500 on the 1st split three ways", "$500.00"]], [["add wifi 60 on the 5th, my brother pays half", "$30.00"]], [["rent is 950 and my roommate pays 400 of it, add my part to my bills on the 1st", "$550.00"]], [["my half of the electric bill is 45 on the 15th", "$45.00"]]]);
  const { say, bills } = person(); assert.match(say("my brother pays me 20 a month for the phone bill"), /^Phone is not in your bills yet/); assert.equal(bills.list.length, 0);
});
test("what is paid of a bill is taken off what is still to pay", () => {
  talks([[["add rent 950 on the 1st to my bills", ""], ["I paid 500 of the rent", "$450.00 of $950.00 is still to pay"], ["I paid another 100 on it", "$350.00 of $950.00"], ["how much rent do I still owe", "$350.00 of $950.00"], ["what bills do I have in February", "Due in February, $350.00"], ["I paid the rest of the rent", "Paid: Rent, $950.00. Next on March 1"]],
    [["add car payment 300 on the 10th to my bills", ""], ["I paid half of my car payment", "$150.00 of $300.00"], ["undo that", "as they were before"], ["what do I still owe this month", "$300.00"]], [["add gas 50 on the 10th to my bills", ""], ["paid gas bill, it was 62 dollars", "Paid: Gas, $62.00. Next on February 10. Its usual price stays $50.00."]]]);
  const { say } = person(); say("add credit card 200 on the 18th to my bills"); assert.equal(say("I put 50 on my credit card"), "", "that is money spent, not paid back");
});
test("another price this month is for this month, and one from March on waits until March", () => {
  const { say, bills, again } = person(); say("add electricity 90 on the 15th to my bills"); assert.match(say("the electric bill is 112 this month"), /\$112\.00 this time, due on January 15\. Its usual price stays \$90\.00/); assert.match(say("the electric bill was 95 last month"), /\$95\.00 for December 15/); assert.match(say("what is my average electric bill"), /^\$103\.50 on average over the 2/); assert.match(say("how much was the electric bill in december"), /^\$95\.00 in December/);
  assert.match(say("starting in march my electricity is 100"), /\$100\.00 from March 15 on, and \$90\.00 until then/); assert.equal(bills.between(on(2, 1), on(3, 31)).map(({ cents }) => cents).join(), "9000,10000"); assert.match(say("how much is electricity in april"), /^\$100\.00 in April/);
  const later = createBills({ storage: { getItem: () => JSON.stringify({ v: 1, bills: again().list.map(bill => ({ ...bill, paid: [on(1, 15), on(2, 15)] })) }), setItem() {} }, now: () => new Date(2027, 2, 2) }); assert.equal(later.list[0].cents, 10000); assert.equal(later.list[0].then, undefined);
});
test("a bill that ends is counted down, and leaves when the last one is paid", () => {
  talks([[["add car loan 310 on the 10th until june 2028 to my bills", "The last one is on June 10, 2028"], ["how many car payments do I have left", "18 payments are left"], ["when is my car paid off", "June 10, 2028, after 18 more"], ["how much do I still owe on my car loan", "$5,580.00"]], [["I have 12 payments of 50 left on the couch, due on the 20th", "December 20"]], [["add student loan 200 a month on the 3rd for 24 months to my bills", "January 3, 2029"]]]);
  const { say, bills } = person(); say("add phone 60 on the 15th for 2 months to my bills"); assert.match(say("I paid the phone bill"), /Next on February 15/); assert.equal(bills.list.length, 1); bills.mark(bills.list[0].id, on(2, 15), true); assert.equal(bills.list.length, 0); assert.equal(bills.undo(), true); assert.equal(bills.list.length, 1);
  const other = person(); other.say("add netflix 15.49 on the 9th to my bills"); assert.match(other.say("I cancelled netflix but it runs until the end of the month"), /^One more payment of Netflix, the last one on January 9/);
});
test("a free trial, a rest until March, and the days before payday", () => {
  talks([[["I started a free trial of hulu, it ends january 19, then it's 7.99 a month", "free until January 19, then $7.99"], ["when does my hulu trial end", "January 19, in 14 days"]], [["add gym 40 on the 20th to my bills", ""], ["freeze the gym until march", "out of your bills until March 20"], ["start the gym again", "next on January 20"]],
    [["add rent 950 on the 1st to my bills", ""], ["add phone 60 on the 15th to my bills", ""], ["which bills are due before payday", "When do you get paid next?"], ["on the 20th", "Due until January 19, $60.00"], ["what comes out this month", "$60.00"], ["am I all caught up on my bills", "None of your bills is late"], ["can I afford a 300 dollar car payment", "$1,310.00"]]]);
});
test("older bills are read as they were, and broken ones are left out", () => {
  const open = list => createBills({ storage: { getItem: () => JSON.stringify({ v: 1, bills: list }), setItem() {} }, now }), old = { name: "Rent", cents: 95000, money: "USD", every: "month", first: on(1, 1), auto: false, paid: [], bell: "" };
  assert.deepEqual(open([old]).list[0], { id: 1, ...old }); const [bill] = open([{ ...old, whole: 100, until: "x", sums: { a: 1, [on(1, 1)]: 9000 }, part: { day: 1 }, then: 5 }]).list; assert.equal(bill.whole, undefined); assert.equal(bill.until, undefined); assert.deepEqual(bill.sums, { [on(1, 1)]: 9000 }); assert.equal(bill.part, undefined); assert.equal(bill.then, undefined);
});
test("talk that only sounds like a bill is left alone", () => {
  const { say, bills } = person(); for (const text of ["add rent 950 on the 1st to my bills", "add netflix 15.49 on the 9th to my bills", "add gym 40 on the 5th to my bills"]) say(text);
  for (const text of ["I split my pants", "split the bill with my friends", "share my netflix password", "pause", "pause it", "what do people pay for insurance", "I paid 50 for gas", "my mom pays attention", "add piano to my calendar every tuesday until june", "I started the gym again yesterday and it was hard", "what ends in june", "he pays me back tomorrow"]) assert.equal(parseRealBill(text, bills, now(), null), null, text);
});
