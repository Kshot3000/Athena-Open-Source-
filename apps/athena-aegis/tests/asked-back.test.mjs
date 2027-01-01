// ASKED-BACK-1: what the tools keep is asked back in everyday words, and every figure in the answer is the right one.
import assert from "node:assert/strict";
import test from "node:test";
import { createBills, dayNumber } from "../ui/bills-logic.mjs";
import { answerBill, parseBillRequest } from "../ui/bills-talk.mjs";
import { answerInvoice, parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { createInvoices } from "../ui/invoice-store.mjs";
import { answerList, createLists, parseListRequest } from "../ui/lists.mjs";
import { plainWish } from "../ui/plain-wish.mjs";
import { thatSaid } from "../ui/that-said.mjs";
import { parseToldAsk } from "../ui/told.mjs";
import { answerTrack, createTrack, parseTrackRequest } from "../ui/track.mjs";

// A Thursday morning, the last day of the year.
const NOW = new Date(2026, 11, 31, 10, 5), shelf = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
const facts = (...lines) => lines.map((text, at) => ({ text, ts: new Date(2026, 11, 30, 9).getTime() + at })), told = (lines, ask) => parseToldAsk(ask, facts(...lines), NOW)?.answer ?? null;

test("names typed small are names", () => {
  assert.match(told(["my wife's name is sarah"], "what's my wife's name"), /^Your wife's name is Sarah\./);
  assert.match(told(["my wife's name is sarah"], "who is sarah"), /^Sarah is your wife\./);
  assert.match(told(["my dog is called biscuit"], "what's my dog's name"), /Biscuit/);
  assert.match(told(["my brother mark lives in boston"], "where does mark live"), /^Mark lives in Boston\./);
  assert.match(told(["my brother mark lives in boston"], "where does my brother live"), /^Your brother Mark lives in Boston\./);
  assert.match(told(["emma is my sister"], "what's my sister called"), /Emma/);
});
test("a word behind my sister is not always a name", () => {
  for (const [line, ask] of [["my sister will be late", "what's my sister's name"], ["my brother really likes cheese", "what's my brother's name"], ["my wife is pretty", "what's my wife's name"], ["my boss is very strict", "who is my boss"], ["my son is sick", "who is my son"],
    ["that is my brother", "who is my brother"], ["our cat is called the boss", "what's my cat's name"], ["my mom lives in a big house", "where does my mom live"]]) assert.equal(told([line], ask), null, `${line} / ${ask}`);
});
test("an allergy is read back in the owner's own words, and nobody else's", () => {
  const lines = ["my sister emma is allergic to peanuts", "i'm allergic to penicillin"];
  assert.match(told(lines, "what is emma allergic to"), /“My sister emma is allergic to peanuts\.”$/); assert.match(told(lines, "what is my sister allergic to"), /peanuts/);
  const mine = told(lines, "what am i allergic to"); assert.match(mine, /penicillin.*I only know what you told me\.$/); assert.doesNotMatch(mine, /peanuts/);
  assert.equal(told(lines, "what is bob allergic to"), null); assert.equal(told([lines[0]], "what am i allergic to"), null);
});

const log = lines => {
  const box = shelf(), book = createTrack({ storage: () => box, now: () => NOW.getTime() }); let lately = null;
  const ask = said => { const wish = parseTrackRequest(said, NOW, { raw: said, lately, book }), got = wish && answerTrack(wish, book, { now: NOW, lately }); lately = got?.lately ?? null; return got?.reply ?? null; };
  for (const line of lines) assert.ok(ask(line), line); return ask;
};
test("spending: did I buy it, how often, the last one, and a day looked back on", () => {
  const ask = log(["log $20 for gas", "log $30 for gas on december 22", "log $12 for coffee on monday", "log $4.50 for coffee on december 29", "log a 3 mile run", "dear diary today i went hiking with bob"]);
  for (const [said, want] of [["did i buy coffee this week", /^Yes: \$16\.50 on coffee this week/], ["did i buy gas this week", /^Yes, today: \$20 for gas\.$/], ["did i buy coffee last week", /^Nothing is written down for coffee last week/],
    ["how many times did i buy gas", /^Twice since December 22: \$50 on gas\.$/], ["how many times did i buy coffee this month", /^Twice this month: \$16\.50 on coffee\.$/], ["what was my last expense", /today: \$20 for gas\.$/], ["what's the last thing i bought", /today: \$20 for gas\.$/],
    ["when did i go hiking", /hiking with bob/], ["i spent 30 on gas last week", /^I write things down by the day\./]]) assert.match(ask(said) ?? "", want, said);
  const day = ask("what did i do today"); assert.match(day, /^This is what you wrote down today:/); assert.match(day, /hiking with bob/); assert.match(day, /3 miles, run/); assert.match(day, /\$20 for gas/); assert.doesNotMatch(day, /coffee/);
  for (const said of ["did i buy a boat", "what did i do in 2019", "when did i go fishing", "what did i do yesterday"]) assert.equal(ask(said), null, `${said}: nothing is known, so no answer of hers`);
});
test("blood pressure is judged by the last one kept", () => {
  assert.match(log(["log 150 over 95 yesterday", "log 118 over 76"])("is my blood pressure ok"), /^Your last one, today: 118 over 76 is normal/); assert.equal(log(["log $5 for coffee"])("is my blood pressure ok"), null);
});

test("the rent on the 1st is a bill, and what is not there is said", () => {
  const bills = createBills({ now: () => NOW }), say = said => { const wish = parseBillRequest(said, bills, NOW); return wish ? answerBill(wish, bills).text : null; };
  assert.match(say("rent is 1200 on the 1st"), /^Added to your bills: Rent, \$1,200\.00, every month\. Next on January 1/); assert.equal(say("the concert is 80 on the 3rd"), null); assert.equal(say("my birthday is on the 1st"), null);
  say("car insurance is 600 every 6 months on march 3"); say("netflix is 15 a month on the 5th");
  assert.match(say("which bill is the most expensive"), /^Rent costs \$1,200/); assert.match(say("what bill is the cheapest"), /^Netflix/); assert.match(say("how much do i pay a year for netflix"), /\$180\.00 a year/);
  for (const said of ["did i pay the electric bill", "i paid my mortgage"]) assert.match(say(said), /is not in your bills yet/, said);
  assert.equal(say("did i pay bob"), null); assert.equal(dayNumber(NOW), bills.today());
});

test("what came in, what was written, and for whom", () => {
  const box = shelf(), book = createInvoices({ storage: box, now: () => new Date(NOW) }); let last;
  const say = said => { const wish = parseInvoiceRequest(said, { here: book.begun, book, lately: last !== undefined, about: last }); if (!wish) { last = undefined; return null; } const got = answerInvoice(wish, book); last = got.about ?? ""; return got.text; };
  assert.equal(say("how much did i make this month"), null, "no invoices: the word may be about anything");
  say("make an invoice for anna for painting for $450"); say("make an invoice for john for mowing for $200"); say("anna paid");
  for (const [said, want] of [["how much did i make this month", "Marked as paid this month: $450.00."], ["how much did i earn last month", "Nothing is marked as paid in November."], ["how many invoices have i made", "2 invoices in all: $650.00."], ["what did i charge john", "Invoiced to John, in all: $200.00. None of it is paid yet."],
    ["what's my invoice total this year", "Invoiced this year: $650.00. Paid of that: $450.00. Still to come: $200.00."]]) assert.equal(say(said), want, said);
});

test("lists: the last thing, the first thing, and is it there", () => {
  const box = shelf(), lists = createLists({ storage: () => box, now: () => NOW.getTime() }); let last = null;
  const say = said => { const wish = parseListRequest(said, lists, last, NOW); if (!wish) return null; const got = answerList(wish, lists, { question: said }); last = got.list ?? last; return got.reply; };
  say("add eggs and ham to my shopping list"); last = null; assert.match(say("did i add eggs"), /^Yes, eggs are on your shopping list\./); last = null; assert.match(say("did i add milk"), /^No, milk is not on/);
  say("add pay the sitter to my to do list"); say("add mow the lawn to my to do list"); assert.match(say("what's the last thing i added"), /to-do list: mow the lawn\.$/); assert.match(say("what's the first thing on my to do list"), /pay the sitter/);
  assert.match(say("do i have to mow the lawn"), /^Yes/); assert.equal(say("do i have to go to school"), null);
});

test("other words for a question a tool knows", () => {
  for (const [said, want] of [["how much have i spent total", "how much have i spent in total"], ["how much more did i spend this week than last week", "did i spend more than last week"], ["how long until my next reminder", "when is my next reminder"], ["did you remind me to call mom?", "when do i need to call mom"],
    ["what did i ask you to remind me", "what reminders do i have"], ["what size shoe do i wear", "what's my shoe size"], ["when did i tell you about my car", "what do you know about my car"], ["what's my daily summary", "what did i do today"]]) assert.equal(plainWish(said), want, said);
  assert.equal(plainWish("how much more did i spend this month than last year"), "");
  const then = (said, before, answer) => thatSaid(said, [before], answer)?.say ?? null;
  assert.equal(then("average per day", "what did i spend this week", "$77.50 this week."), "how much do i spend a day"); assert.equal(then("compare this week and last week", "i spent 8 on lunch", "Written down: $8 for lunch."), "did i spend more than last week");
  assert.equal(then("what else do i need", "what's on my shopping list", "Your shopping list has 3 things:"), "what's left"); assert.equal(then("what's next", "remind me to call mom at 5", "I will remind you today at 5:00 pm: call mom."), "when is my next reminder");
  assert.equal(then("what's next", "how do i bake bread", "First mix the flour."), null); assert.equal(then("average per day", "how much rain falls in seattle", "About 37 inches a year."), null);
});
