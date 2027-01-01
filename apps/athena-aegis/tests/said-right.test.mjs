// SAID-RIGHT-1: every number that is said stands right in the tool: hours, dozens, halves, days and prices.
import assert from "node:assert/strict";
import test from "node:test";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { parseEntryAsk } from "../ui/calendar-add.mjs";
import { parseCalendarRequest } from "../ui/calendar-source.mjs";
import { parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { answerList, createLists, parseListRequest } from "../ui/lists.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { saidFigures, whenSaid } from "../ui/reminder-times.mjs";
import { amount, parseTrackRequest } from "../ui/track.mjs";

const now = new Date(2027, 0, 5, 10, 5), pad = n => String(n).padStart(2, "0"); // a Tuesday
const at = value => { const d = new Date(value); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

test("an invoice: how many, times what", () => {
  const sum = said => { const wish = parseInvoiceRequest(`make an invoice for Dana Cole for ${said}`); assert.equal(wish?.to, "Dana Cole", said); return wish.lines.reduce((all, line) => all + Number(line.many || 1) * Number(line.each || 0), 0); };
  for (const [said, all] of [["90 minutes of massage at 80 an hour", 120], ["a dozen cupcakes at $3 each", 36], ["2 and a half hours at 60 an hour", 150], ["4 dozen tamales at 18 a dozen", 72], ["45 a week for 4 weeks", 180],
    ["5 hours a day for 3 days at 20 an hour", 300], ["two 40 dollar cakes", 80], ["1.2k for the website", 1200], ["two hours monday and three hours tuesday at 50 an hour", 250], ["3 rooms of paint at 275 each, half up front", 825], ["500, half now and half when done", 500]])
    assert.equal(Math.round(sum(said) * 100) / 100, all, said);
  assert.equal(parseInvoiceRequest("make an invoice for Dana Cole for 500, half now").aside, "half now");
});

test("the day and the hour of an entry, and how long it is", () => {
  for (const [said, title, start, end] of [
    ["add a dentist appointment to my calendar tomorrow at quarter to 10", "Dentist appointment", "1/6 09:45", "1/6 10:45"],
    ["put a two hour meeting on my calendar tomorrow at 9", "Meeting", "1/6 09:00", "1/6 11:00"],
    ["add a two and a half hour workshop on friday at 1 to my calendar", "Workshop", "1/8 13:00", "1/8 15:30"],
    ["put lunch with Sam on my calendar friday from half past 12 to quarter to 2", "Lunch with Sam", "1/8 12:30", "1/8 13:45"],
    ["add a class to my calendar monday from one to three thirty", "Class", "1/11 13:00", "1/11 15:30"],
    ["add a trip to my calendar from the 10th to the 14th", "Trip", "1/10 00:00", "1/15 00:00"],
    ["add a 3 day conference to my calendar starting january 12", "Conference", "1/12 00:00", "1/15 00:00"],
    ["add a 2 week vacation starting june 5 to my calendar", "Vacation", "6/5 00:00", "6/19 00:00"],
    ["party saturday from 7 to midnight on my calendar", "Party", "1/9 19:00", "1/10 00:00"],
  ]) { const got = parseEntryAsk(said, now) ?? parseCalendarRequest(said, now); assert.equal(got?.title, title, said); assert.deepEqual([at(got.when.start), at(got.when.end)], [start, end], said); }
  // What was right stays so: two to three is no "two minutes to three".
  const ann = parseCalendarRequest("schedule a meeting with Ann on January 6 from 2 to 3:30pm", now); assert.deepEqual([ann.title, at(ann.when.start), at(ann.when.end)], ["Meeting with Ann", "1/6 14:00", "1/6 15:30"]);
  const mail = parseEntryAsk("block an hour tomorrow at 2 for email", now); assert.equal(mail.title, "Email");
});

test("a reminder on the day that was counted out", () => {
  for (const [said, text, due] of [["remind me two weeks from monday at 9 to call Ben", "call Ben", "1/25 09:00"], ["remind me two days from now at noon to call Ben", "call Ben", "1/7 12:00"], ["remind me in two days at noon to call Ben", "call Ben", "1/7 12:00"],
    ["remind me at 1430 to call Ben", "call Ben", "1/5 14:30"], ["remind me a week from friday at 5 pm to pay rent", "pay rent", "1/15 17:00"]]) { const got = parseReminderCommand(said, now); assert.equal(got?.text, text, said); assert.equal(at(got.due), due, said); }
});

test("years, prices and card numbers are no hours", () => {
  for (const said of ["print a calendar for 2027", "roman numeral for 2026", "i worked at target from 2019 to 2023", "my rent went from 1200 to 1350", "my card: 5500-0000-0000-0004", "how many people from 1900 to 2000"]) assert.equal(whenSaid(said, now), said);
  assert.equal(whenSaid("a shift tomorrow from 1400 to 2200", now), "a shift tomorrow from 14:00 to 22:00");
  for (const said of ["the blue one", "two or three eggs", "one hundred percent sure of it, Ben"]) assert.ok(saidFigures(said).endsWith(said.slice(-8)), said);
  assert.equal(saidFigures("a hundred and twenty on shoes"), "120 on shoes"); assert.equal(saidFigures("7 and a half hours"), "7.5 hours");
});

test("what was spent, run and slept", () => {
  const kept = said => parseTrackRequest(said, now)?.rows?.map(row => amount(row.kind === "money" ? { ...row, unit: "$" } : row)) ?? null; // without a sign it is the money of home
  for (const [said, rows] of [["I bought 3 shirts at 15 each", ["$45"]], ["I spent a hundred and twenty on groceries", ["$120"]], ["spent thirty five fifty on gas", ["$35.50"]], ["I spent 3 twenties on dinner", ["$60"]], ["spent 20 each on 3 gifts", ["$60"]],
    ["I bought 2 dozen eggs at 3.50 a dozen", ["$7"]], ["I spent 60 on groceries and got 10 back", ["$50"]], ["I paid 2 dollars and a quarter for coffee", ["$2.25"]], ["I walked 2 and three quarter miles, log it", ["2.75 miles"]],
    ["log a 3 mile run in 28 minutes", ["3 miles", "28 minutes"]], ["drank 2 and a half liters of water, log it", ["2.5 liters"]], ["my blood pressure was 128 over 82, log it", ["128 over 82"]]]) assert.deepEqual(kept(said), rows, said);
  assert.equal(parseTrackRequest("I slept from 11 to half past 6, log it", now).rows[0].value, 7.5);
  // Told in passing, it is not kept by itself.
  for (const said of ["I ran 3 miles in 28 minutes", "I slept from 11 to 6:30", "my blood pressure is 128 over 82"]) assert.equal(kept(said), null, said);
});

test("sums with a second step", () => {
  const says = (said, start) => { const got = parseQuickRequest(said, now)?.answer ?? ""; assert.ok(got.startsWith(start), `${said}: ${got}`); };
  for (const [said, start] of [["half of 250 plus 30", "**155**"], ["a quarter of a million divided by 5", "**50,000**"], ["what is 15% of 64.50 rounded up", "**10**"], ["3 dozen eggs at 4 dollars a dozen", "**$12.00**"], ["how much is 6 months of a 14.99 subscription", "**$89.94**"],
    ["how much is a year at 12.50 a month", "**$150.00**"], ["how much is 2 for 5 dollars if I buy 7", "**$17.50**"], ["what's half of three quarters", "**3/8**"], ["what's 1/3 of 2 cups", "**2/3 cup**"], ["what is 2 thirds cup doubled", "**1 1/3 cups**"], ["half of 30 people", "**15 people**"],
    ["if I make 18 an hour how much is that for 37 and a half hours", "**$675.00**"], ["how much is 90 minutes at 80 an hour", "**$120.00**"], ["150 minus a third", "**100**"], ["what's a quarter of 50 plus half of 20", "**22.5**"], ["1,200 split 3 ways minus 50", "**350**"],
    ["12 times a dozen", "**144**"], ["60 mph for 2 and a half hours how far", "**150 miles**"], ["16 oz at 4.99 how much per ounce", "**31.2 cents**"], ["7 at 2.25 each", "**$15.75**"], ["2 for 5 dollars how much is one", "**$2.50 each**"]]) says(said, start);
  for (const said of ["half of the town was there", "a third of my class left at 3", "rounded corners look better", "doubled over laughing"]) assert.equal(parseQuickRequest(said, now)?.answer, undefined, said);
});

/** A talk about a list, each sentence after the answer before it. */
function shop() {
  const kept = new Map(); let n = 0, last = null, named = null; const book = createLists({ storage: () => ({ getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) }), now: () => now.getTime() + n, id: () => `i${n++}` });
  return { say: (...all) => { for (const said of all) { const ask = parseListRequest(said, book, last, now, named), got = ask && answerList(ask, book); last = got?.list ?? null; named = got?.named ?? null; } return book.open("shopping").map(i => i.text); } };
}
test("more, less and twice as many on a list", () => {
  for (const [talk, rows] of [[["add 6 apples to my shopping list", "add 3 more apples"], ["9 apples"]], [["add 6 apples and 4 pears to my shopping list", "add 3 more apples and 2 more pears", "take 2 off the apples"], ["7 apples", "6 pears"]],
    [["add a dozen eggs to my shopping list", "we need 6 more eggs"], ["18 eggs"]], [["add 2 gallons of milk to my shopping list", "actually 3"], ["3 gallons of milk"]], [["add a box of crackers to my shopping list", "one more box of crackers"], ["2 boxes of crackers"]],
    [["add 2 loaves of bread to my shopping list", "take one loaf off the bread"], ["1 loaf of bread"]], [["add 4 pears to my shopping list", "double the pears"], ["8 pears"]], [["add a dozen eggs to my shopping list", "only half a dozen"], ["Half a dozen eggs"]],
    [["add 3 limes to my shopping list", "take 3 limes off my shopping list"], []], [["add 2 more apples to my shopping list"], ["2 apples"]], [["add a dozen eggs, 2 gallons of milk and 3 to 4 onions to my shopping list"], ["A dozen eggs", "2 gallons of milk", "3-4 onions"]],
    // "One more roll" is no more milk, and what has no number gets none made up.
    [["add 2 gallons of milk to my shopping list", "one more roll"], ["2 gallons of milk", "One more roll"]], [["add bananas to my shopping list", "double the bananas"], ["Bananas"]]]) assert.deepEqual(shop().say(...talk), rows, talk.join(" / "));
});
