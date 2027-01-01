// CHANGED-BY-TALKING-1: what a tool holds is changed the way people say it, and the figure that comes out is the right one.
import assert from "node:assert/strict";
import test from "node:test";
import { createBills } from "../ui/bills-logic.mjs";
import { answerBill, parseBillRequest } from "../ui/bills-talk.mjs";
import { parseChangeAsk } from "../ui/calendar-change.mjs";
import { answerFlash, parseFlashRequest } from "../ui/flash-talk.mjs";
import { createFlash } from "../ui/flash-store.mjs";
import { createHabits } from "../ui/habits-logic.mjs";
import { answerHabit, parseHabitRequest } from "../ui/habits-source.mjs";
import { answerInvoice, parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { createInvoices } from "../ui/invoice-store.mjs";
import { answerList, createLists, parseListRequest } from "../ui/lists.mjs";
import { noteNews } from "../ui/note-find.mjs";
import { parseResumeRequest } from "../ui/resume-source.mjs";
import { thatSaid } from "../ui/that-said.mjs";
import { answerTrack, createTrack, parseTrackRequest } from "../ui/track.mjs";
import { swapOnWheel } from "../ui/wheel-source.mjs";

// A Thursday morning, the last day of the year.
const NOW = new Date(2026, 11, 31, 10, 5), shelf = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
const talk = (say, rows) => { for (const [words, want] of rows) want === null ? assert.equal(say(words), null, words) : want instanceof RegExp ? assert.match(say(words) ?? "", want, words) : assert.equal(say(words), want, words); };

function invoices() {
  const book = createInvoices({ storage: shelf(), now: () => new Date(NOW) }); let last;
  return { book, say: said => { const wish = parseInvoiceRequest(said, { here: book.begun, book, lately: last !== undefined, about: last }); if (!wish) { last = undefined; return null; } const got = answerInvoice(wish, book); last = got.about ?? ""; return got.text; } };
}
test("a new price is a price, not how many", () => {
  const { book, say } = invoices();
  talk(say, [["make an invoice for john for mowing for $200", /\$200\.00 in all/], ["change the price to 180", "Changed for John: Mowing, $180.00. It comes to $180.00 now."], ["set the rate to 30", /It comes to \$30\.00 now/], ["change mowing to 3", /3 × \$30\.00\. It comes to \$90\.00 now/]]);
  assert.equal(book.list[0].lines[0].many, "3");
});
test("the rest of an invoice: name, note, day, number, address, estimate", () => {
  const { book, say } = invoices();
  talk(say, [["make an invoice for john for mowing for $200", /John/], ["it's for john smith", "It is made out to John Smith now."], ["change john to john t. smith", "It is made out to John T. Smith now."], ["add a note thank you for your business", "The note stands at the bottom now: “Thank you for your business”"],
    ["change the due date to january 14", "Due on January 14, 2027 now: John T. Smith."], ["change the due date to january 20", /The nearest to that is January 14, 2027\. Say “make it due in 14 days”/], ["change the invoice number to 105", /^The number is 105 now/], ["his phone number is 555-1234", /: 555-1234\.$/], ["his address is 12 main street", /: 12 main street\.$/],
    ["change it to an estimate", /^It is estimate E-001 for John T\. Smith now\./], ["turn it into an invoice", /is invoice/]]);
  const [one] = book.list; assert.equal(one.note, "Thank you for your business"); assert.equal(one.toReach, "555-1234\n12 main street"); assert.equal(one.days, 14);
  const other = invoices(); assert.equal(other.say("add a note thank you for your business"), null, "no invoice was spoken of");
});

test("a bill that is 'it', and one that comes more or less often", () => {
  const bills = createBills({ now: () => NOW }); let lately = null;
  const say = said => { const wish = parseBillRequest(said, bills, NOW, lately); if (!wish) { lately = null; return null; } const got = answerBill(wish, bills); lately = got.lately; return got.text; };
  talk(say, [["netflix is 15 a month on the 5th", /^Added/], ["change it to 16", /^Netflix costs \$16\.00 now\. That is \$12\.00 more a year\.$/], ["move it to the 9th", /Next on January 9\.$/], ["make it yearly", /^Changed: Netflix, \$16\.00, every year\./], ["call it movies", "Netflix is called Movies now."], ["movies is monthly now", /every month/], ["i pay movies every 3 months now", /every 3 months/]]);
  assert.deepEqual([bills.list[0].name, bills.list[0].cents, bills.list[0].every], ["Movies", 1600, "quarter"]); lately = null; talk(say, [["change it to 20", null], ["lunch is weekly now", null]]);
});

test("a habit gets a new name or a new rhythm and keeps its days", () => {
  const habits = createHabits({ now: () => NOW }), say = said => { const wish = parseHabitRequest(said, habits, NOW); return wish ? answerHabit(wish, habits).text : null; };
  say("add a habit read 10 pages every day"); say("i read 10 pages");
  talk(say, [["change my read 10 pages habit to 20 pages", /^Changed: Read 20 pages\. Every day\./], ["change my reading habit to weekdays only", /^Changed: Read 20 pages\. Every weekday\./], ["make reading 3 times a week", /3 times a week/], ["rename my reading habit to read a book", /^Changed: Read a book\. 3 times a week\./], ["which habits do i have", "You have 1 habit:\n\n- Read a book: 3 times a week"], ["change my run to 4 miles", null]]);
  assert.equal(habits.list[0].marks.length, 1, "the day it was done stays");
  assert.equal(thatSaid("change it to 20 pages", ["add a habit read 10 pages every day"], "Your new habit: Read 10 pages. Every day. Tell me when you did it, or press its circle.")?.say, "change my Read 10 pages habit to 20 pages");
});

test("her log: a walk and not a run, both numbers, and a budget raised", () => {
  const box = shelf(), book = createTrack({ storage: () => box, now: () => NOW.getTime() }); let lately = null;
  const say = said => { const wish = parseTrackRequest(said, NOW, { raw: said, lately, book }), got = wish && answerTrack(wish, book, { now: NOW, lately }); lately = got?.lately ?? null; return got?.reply ?? null; };
  talk(say, [["log a 3 mile run", /3 miles, run/], ["it was a walk not a run", "Changed to 3 miles, walk."], ["log 120 over 80", /120 over 80/], ["it was 125 over 82", "Changed to 125 over 82."], ["set a budget of 200 for groceries", /\$200 a month/], ["raise it by 50", /\$250 a month, instead of \$200/], ["lower it by 20 dollars", /\$230 a month/], ["lower it by 500", null]]);
});

test("lists: from one to the other, one less, and all of them", () => {
  const box = shelf(), lists = createLists({ storage: () => box, now: () => NOW.getTime() }); let last = null;
  const say = said => { const wish = parseListRequest(said, lists, last, NOW); if (!wish) return null; const got = answerList(wish, lists, { question: said }); last = got.list ?? last; return got.reply; };
  say("add paint and glue to my hardware list"); say("add 2 milks and eggs to my shopping list");
  talk(say, [["i only need 1 milk", "I changed 2 milks to 1 milk on your shopping list."], ["put glue on my shopping list instead", /^I moved glue from your Hardware list to your shopping list\./], ["uncross eggs", "Yes, eggs are on your shopping list."], ["what's on all my lists", /Your shopping list has 3 things:[\s\S]+Your Hardware list has 1 thing:\n- Paint/]]);
});

test("cards, the wheel, a street, a resume with a name", () => {
  const flash = createFlash({ storage: shelf(), now: () => NOW }); let lately = null;
  const say = said => { const wish = parseFlashRequest(said, "en", { flash, lately }); if (!wish?.do) return null; const got = answerFlash(wish, flash); lately = got.lately; return got.text; };
  say("make flash cards: dog = perro, cat = gato, house = casa"); talk(say, [["change dog to puppy", /: puppy = perro$/], ["fix the spelling of gato to gatto", /: cat = gatto$/]]);
  assert.deepEqual(swapOnWheel("change sushi to ramen", ["Pizza", "Sushi"])?.items, ["Pizza", "Ramen"]); assert.equal(swapOnWheel("change soup to ramen", ["Pizza"]), null);
  const dentist = { id: "a", title: "Dentist", start: new Date(2027, 0, 1, 15), end: new Date(2027, 0, 1, 16), source: "own" }; assert.equal(parseChangeAsk("it's at 12 main street", NOW, [dentist], dentist)?.place, "12 main street"); assert.equal(parseChangeAsk("it's at 12 or so", NOW, [dentist], dentist)?.place, undefined);
  assert.equal(parseResumeRequest("make a resume for john smith")?.facts, "my name is John Smith");
});

test("a note that is out of date: she asks, and yes changes it", () => {
  const notes = [{ id: "1", text: "The gate code is 4412.", ts: NOW }, { id: "2", text: "My shoe size is 11.", ts: NOW }];
  const asked = noteNews("the gate code is now 5521", notes); assert.equal(asked, "Your note says “The gate code is 4412.” Shall I change the gate code to 5521?");
  assert.equal(thatSaid("yes please", ["the gate code is now 5521"], asked)?.say, "change the gate code to 5521"); assert.equal(thatSaid("no", ["the gate code is now 5521"], asked), null);
  assert.equal(thatSaid("yes", ["my shoe size changed to 12"], noteNews("my shoe size changed to 12", notes))?.say, "change my shoe size to 12");
  for (const said of ["the gate code is 5521", "the gate code is now 4412", "the weather is now better", "is the gate code now 5521?", "my car is now clean"]) assert.equal(noteNews(said, notes), "", said);
  const calendar = "It is on your calendar: Dentist, tomorrow from 3 pm to 4 pm."; assert.match(thatSaid("add a note to it bring insurance card", ["add dentist to my calendar friday at 3pm"], calendar)?.reply ?? "", /no room for a note/);
  assert.equal(thatSaid("add to that the back gate is 1234", ["note that the gate code is 4412"], "I will remember that: “The gate code is 4412”.")?.say, "note that the back gate is 1234");
});
