// COUNT-UP-1: what she adds up from the things kept with her is right, and a question about them is never left to her model.
import test from "node:test";
import assert from "node:assert/strict";
import { createBills } from "../ui/bills-logic.mjs";
import { createCalendarBook } from "../ui/calendar-book.mjs";
import { createInvoices } from "../ui/invoice-store.mjs";
import { keptFigures } from "../ui/kept-figures.mjs";
import { createLists, parseListRequest } from "../ui/lists.mjs";
import { logFigures } from "../ui/log-figures.mjs";
import { createTrack } from "../ui/track.mjs";
import { KEPT, LOGGED, NOW, store } from "./kept-month.mjs";

const now = () => new Date(NOW);
function person(own = store()) {
  const storage = { getItem: key => own[key] ?? null, setItem() {}, removeItem() {} }, log = createTrack({ storage: () => storage, now: () => NOW.getTime() }), book = createCalendarBook({ storage: () => storage, now, id: () => "x", native: () => false, call() {}, changed() {}, draw() {} });
  const kept = { bills: createBills({ storage, now }), invoices: createInvoices({ storage, now }), lists: createLists({ storage: () => storage, now: () => NOW.getTime() }), events: (from, to) => book.events(from, to) };
  let lately = null; return { told: said => { const got = logFigures(said, log, now(), { lately }); lately = got?.lately ?? null; return got?.reply ?? null; }, kept: (said, more = {}) => keptFigures(said, { now: now(), fresh: true, ...kept, ...more }) };
}
const flat = text => String(text).replace(/\s+/g, " ");

test("money, runs, sleep, water, weight and medicine add up to what was worked out beforehand", () => {
  for (const [said, want] of LOGGED) { const got = flat(person().told(said)); assert.ok(got.includes(want), `${said}: ${want}\n${got}`); }
});
test("bills, invoices, appointments and lists add up to what was worked out beforehand", () => {
  const { kept } = person(); for (const [said, want] of KEPT) { const got = flat(kept(said)?.text); assert.ok(got.includes(want), `${said}: ${want}\n${got}`); }
});
test("the next question keeps what the last one was about", () => {
  const { told } = person(); assert.match(told("how much did I spend on gas and coffee last month"), /^\$129\.25 on gas and coffee/); assert.match(told("and since christmas"), /\$84\.85 on gas and coffee/); assert.match(told("and in november"), /\$35 on gas and coffee/);
  assert.match(told("how much did I spend without rent last month"), /\$722\.54/); assert.match(told("what about this month"), /\$134\.40/);
});
test("a pill is counted to the hour and named, and one nobody wrote down is not answered for", () => {
  const { told } = person();
  assert.match(told("how many ibuprofen have I taken in the last 24 hours"), /twice/); assert.match(told("how many ibuprofen have I taken in the last 6 hours"), /once/);
  assert.match(told("did I take my pills today"), /^You told me you took ibuprofen today: at 8:00 am\. I only know of the ones you told me about\.$/); assert.match(told("when did I last take my medicine"), /ibuprofen, today at 8:00 am, about 2 hours ago/);
  for (const said of ["did I take my ibuprofen with food", "how much tylenol did I take today", "can I take another ibuprofen", "how many ibuprofen can I take a day"]) assert.equal(told(said), null, said);
});
test("what is not about the kept things is left alone", () => {
  const { told, kept } = person();
  for (const said of ["how much does a run of 5 miles burn", "how much should I spend on rent", "how much water should I drink", "how many miles is a marathon", "what is the average rent in Chicago", "how much sleep does a baby need", "how much did World War 2 cost", "I spent the weekend with Anna"]) assert.equal(told(said), null, said);
  for (const said of ["how much is a phone", "how many eggs are in a dozen", "who was the first president", "what comes after Tuesday", "how long is a flight to Denver", "how much does a dentist cost", "how many days are in January", "what is the longest river", "thanks, that is all"]) assert.equal(kept(said), null, said);
  // Somebody who keeps nothing with her gets no "nothing is written down" for a question about the world.
  const empty = person({}); for (const [said] of LOGGED) assert.ok(!/\d/.test(empty.told(said) ?? ""), said);
});
test("a list is made with the things named after it", () => {
  for (const [said, items] of [["make a packing list with socks, passport and charger", ["socks", "passport", "charger"]], ["make a list for the party with chips, cups and ice", ["chips", "cups", "ice"]]]) { const got = JSON.stringify(parseListRequest(said)).toLowerCase(); for (const item of items) assert.ok(got.includes(item), `${said}: ${got}`); }
});
test("a budget says what is left by the day, whether it goes well, and by how much not", () => {
  const own = {}, book = createTrack({ storage: () => ({ getItem: key => own[key] ?? null, setItem: (key, value) => { own[key] = value; } }), now: () => NOW.getTime() }); let lately = null; const say = said => { const got = logFigures(said, book, now(), { lately }); lately = got?.lately ?? null; return got?.reply ?? null; };
  assert.equal(say("am I on track with my budget"), null); book.limit({ what: "groceries", value: 400, unit: "$", per: "month" }); assert.match(say("am I on track with my budget"), /^Yes: nothing of your \$400 for groceries/);
  book.add([{ kind: "money", value: 120, unit: "$", text: "groceries", at: NOW.getTime() }]); assert.match(say("how much can I spend on groceries per week"), /^\$72\.59 a week for groceries: \$280 of \$400 is left this month, with 27 days to go/); assert.match(say("am I on track for groceries"), /^Not quite: \$120 of \$400/); assert.match(say("what's left now"), /^\$280 left/);
  book.add([{ kind: "money", value: 300, unit: "$", text: "groceries", at: NOW.getTime() }]); assert.match(say("how much can I spend a day"), /^Nothing for groceries: .* \$20 over\.$/); assert.match(say("by how much"), /^\$20 over your \$400 for groceries/); for (const said of ["how much do people spend a day", "what's left to do", "am I on track to graduate"]) assert.equal(say(said), null, said);
});
