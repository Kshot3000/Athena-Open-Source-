// BILLS-WORDS-1: bills the way people talk about them, on a filled page.
import assert from "node:assert/strict";
import test from "node:test";
import { createBills, dayNumber } from "../ui/bills-logic.mjs";
import { answerBill, parseBillRequest } from "../ui/bills-talk.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { requests } from "./everyday/route.mjs";

// A Wednesday evening, with the electricity late and the phone due tomorrow.
const NOW = new Date(2026, 11, 30, 18, 30), day = (y, m, d) => dayNumber(new Date(y, m - 1, d, 12));
const HOME = [["Rent", 120000, day(2026, 12, 1)], ["Electricity", 8450, day(2026, 12, 28)], ["Netflix", 1549, day(2026, 12, 12), "month", true], ["Spotify", 1199, day(2026, 12, 20), "month", true], ["Car insurance", 42000, day(2026, 7, 15), "half"], ["Phone", 5500, day(2026, 12, 31)], ["Internet", 7000, day(2026, 12, 5)]];
function home(list = HOME) {
  const bills = createBills({ now: () => NOW }); for (const [name, cents, first, every = "month", auto = false] of list) assert.ok(bills.add({ name, cents, first, every, auto, money: "USD" }), name);
  if (list === HOME) for (const id of [1, 5, 7]) bills.mark(id, bills.find(id).first, true); return bills;
}
/** A chat: every sentence knows what the answer before it was about, and which reminders were set. */
function chat(bills = home(), ways = {}) {
  let lately = null; const rung = [];
  const say = text => { const wish = parseBillRequest(text, bills, NOW, lately); if (!wish) { lately = null; return null; } const told = answerBill(wish, bills, { ...ways, ring(bill, early) { rung.push([bill.name, early]); bills.ring(bill.id, early === null ? "" : "r"); return null; } }); lately = told.lately; return told.text; };
  return { say, bills, rung };
}
const one = text => chat().say(text), paid = (text, bills = home()) => { const before = bills.list.map(({ paid }) => paid.length); chat(bills).say(text); return bills.list.filter(({ paid }, at) => paid.length > before[at]).map(({ name }) => name); };

test("paid, however it is said, marks the right ones and no others", () => {
  for (const [text, names] of [["paid rent", "Rent"], ["rent paid", "Rent"], ["the rent has been paid", "Rent"], ["I paid the rent yesterday", "Rent"], ["Yesterday I paid the rent", "Rent"], ["I paid the electric bill on Monday", "Electricity"], ["I paid my internet bill last week", "Internet"], ["took care of the phone bill", "Phone"], ["the phone payment went through", "Phone"], ["I paid the rent and the internet", "Rent,Internet"], ["I paid the phone and electric bills", "Electricity,Phone"], ["paid rent, phone and internet today", "Rent,Phone,Internet"], ["I paid all my bills", "Electricity,Phone"], ["all my bills are paid", "Electricity,Phone"]]) assert.equal(paid(text).join(), names, text);
  for (const text of ["I got paid", "I got paid today", "I paid the bill at the restaurant", "I paid the rent and the plumber", "the rent is not paid", "I paid half the rent", "I paid 50 for the phone", "my sister paid the rent", "who paid the rent", "is the rent paid", "when will the rent be paid", "I paid it", "I paid them all"]) assert.equal(paid(text).join(), "", text);
  assert.equal(one("I paid all my bills"), "Marked as paid, $139.50: Electricity, Phone. Say “undo that” if one is wrong.");
  const twice = chat(); twice.say("I paid all my bills"); assert.equal(twice.say("all my bills are paid"), "All of that is marked as paid already."); assert.equal(twice.bills.find(6).paid.length, 1);
});
test("what is still to pay, late, or paid", () => {
  const month = "Still to pay this month, $139.50: Electricity, $84.50, late; Phone, $55.00, December 31.";
  for (const [text, want] of [["what do I owe", month], ["how much do I owe this month?", month], ["how much do I still have to pay this month", month], ["what's left to pay", month], ["have I paid everything this month?", month], ["are all my bills paid", month], ["how much is due tomorrow", "Due tomorrow, $55.00: Phone, $55.00, December 31."], ["how much do I owe next week", "Due next week, $70.00: Internet, $70.00, January 5."],
    ["am I behind on any bills", "Late, $84.50: Electricity, $84.50, December 28."], ["did I miss any bills?", "Late, $84.50: Electricity, $84.50, December 28."], ["what bills are overdue", "Late, $84.50: Electricity, $84.50, December 28."], ["what bills are due before Friday", "Due until December 31, $139.50: Electricity, $84.50, late; Phone, $55.00, December 31."], ["what bills are due by January 5", "Due until January 5, $1,409.50: Electricity, $84.50, late; Phone, $55.00, December 31; Rent, $1,200.00, January 1; Internet, $70.00, January 5."],
    ["what bills do I have in July", /^Due in July, \$1,856\.98: Rent, /], ["how much are my bills in December", month], ["which bills have I paid", /^Paid this month, \$1,297\.48: Rent, \$1,200\.00, December 1; /]]) { const told = one(text); if (typeof want === "string") assert.equal(told, want, text); else assert.match(told, want, text); }
  const clear = chat(); clear.say("I paid all my bills"); assert.equal(clear.say("am I behind on any bills"), "None of your bills is late."); assert.equal(clear.say("have I paid everything"), "Yes, everything for this month is paid.");
});
test("the largest, how many, what one saves, and what is left of the pay", () => {
  for (const [text, want] of [["what's my biggest bill", "Rent costs $1,200.00, every month. That is $14,400.00 a year."], ["what's my cheapest subscription", "Spotify costs $11.99, every month. That is $143.88 a year."], ["how much would I save if I cancelled Netflix", "Without Netflix you pay $15.49 less a month, $185.88 less a year."], ["what if I cancel Netflix and Spotify", "Without Netflix, Spotify you pay $27.48 less a month, $329.76 less a year."],
    ["I make 4000 a month, how much is left after my bills", "After your bills $2,493.02 a month is left, $29,916.24 a year."], ["how much is left after bills if I make 4000 a month?", "After your bills $2,493.02 a month is left, $29,916.24 a year."], ["I make 50k a year, what's left after my bills", "After your bills $2,659.69 a month is left, $31,916.24 a year."], ["I earn 2000 every two weeks, what do I have left after bills", "After your bills $2,826.35 a month is left, $33,916.24 a year."], ["I make 1000 a month, what's left after my bills", "Your bills are $506.98 a month more than that, $6,083.76 a year."]]) assert.equal(one(text), want, text);
  assert.match(one("how many subscriptions do I have"), /^You have 2 subscriptions\. Your subscriptions come to \$27\.48 a month/); assert.match(one("what are my fixed costs"), /^Your bills come to/); assert.equal(chat(home([])).say("I make 4000 a month, what's left after my bills"), "You have no bills here yet. What do you have to pay?");
});
test("a price, a day, a name or how it is paid is changed by saying so", () => {
  const { say, bills } = chat();
  for (const [text, want] of [["rent went up by 50", "Rent costs $1,250.00 now. That is $600.00 more a year."], ["my landlord raised the rent by 2%", "Rent costs $1,275.00 now. That is $300.00 more a year."], ["Netflix is 17.99 now", "Netflix costs $17.99 now. That is $30.00 more a year."], ["the electric bill came, it's 92 dollars", "Electricity costs $92.00 now. That is $90.00 more a year."], ["add Netflix 15.49 monthly", "Netflix is one of your bills already."],
    ["move the phone bill to the 15th", "Changed: Phone, $55.00. Next on January 15."], ["my rent is due on the 5th now", "Changed: Rent, $1,275.00. Next on January 5."], ["rename phone to Verizon", "Phone is called Verizon now."], ["is Verizon on autopay?", "You pay this one yourself: Verizon. Next on January 15."], ["put Verizon on autopay", "Verizon pays itself, next on January 15."], ["take Verizon off autopay", "You pay this one yourself: Verizon. Next on January 15."], ["when did I last pay the rent", "The last one marked as paid was due on December 1: Rent, $1,275.00."]]) assert.equal(say(text), want, text);
  assert.deepEqual(bills.list.length, HOME.length);
  // Another day never asks for a month again that is paid.
  const early = createBills({ now: () => new Date(2026, 11, 2) }); early.add({ name: "Rent", cents: 5, every: "month", first: day(2026, 12, 1) }); early.mark(1, day(2026, 12, 1), true); const wish = parseBillRequest("change rent to the 20th", early, new Date(2026, 11, 2)); assert.equal(wish.day, day(2027, 1, 20));
  for (const text of ["my phone dropped 20 percent", "my phone was 900 dollars", "my phone is at 20 percent", "the internet is down", "the electricity went out", "cancel the gym", "move the gym to the 15th", "make the rent later"]) { const gym = home([...HOME, ["Gym", 3000, day(2026, 12, 9)]]), before = JSON.stringify(gym.list); assert.equal(chat(gym).say(text), null, text); assert.equal(JSON.stringify(gym.list), before); }
});
test("a new one needs no word like bill, but it needs a price that comes again", () => {
  for (const [text, name, cents] of [["add Hulu 7.99 a month", "Hulu", 799], ["Hulu 7.99 a month", "Hulu", 799], ["I signed up for Hulu, 7.99 a month", "Hulu", 799], ["I got a new subscription, Hulu for 7.99", "Hulu", 799], ["add rent 1200 monthly", "Rent", 120000]]) { const wish = parseBillRequest(text, null, NOW); assert.deepEqual([wish?.do, wish?.name, wish?.cents, wish?.every ?? "month"], ["add", name, cents, "month"], text); }
  for (const text of ["I started running 5 miles a week", "add running 5 miles a week", "add standup every week at 10", "gym 3 times a week", "track 8 glasses of water a week", "add milk to my list", "max 10 a month", "I got a dog for 200 dollars", "I got a raise of 200 dollars a month", "hulu"]) assert.equal(parseBillRequest(text, home(), NOW), null, text);
});
test("what she asks for can be answered in the chat", () => {
  const { say, bills } = chat(home([["Car loan", 30000, day(2027, 1, 4)], ["Car insurance", 42000, day(2027, 1, 9)]]));
  assert.equal(say("add Hulu 7.99 a month"), "When is it due next: Hulu, $7.99?"); assert.equal(say("on the 5th"), "Added to your bills: Hulu, $7.99, every month. Next on January 5.");
  assert.equal(say("new bill: water"), "How much is it, and when is it due: Water?"); assert.equal(say("60 dollars every 3 months"), "When is it due next: Water, $60.00?"); assert.equal(say("the 20th"), "Added to your bills: Water, $60.00, every 3 months. Next on January 20.");
  assert.equal(say("I paid the car"), "Which one do you mean: Car loan, Car insurance?"); assert.equal(say("the loan"), "Paid: Car loan, $300.00. Next on February 4."); assert.equal(bills.find(2).paid.length, 0);
  say("add chess 7.99 a month"); assert.equal(say("what should I do tomorrow"), null); say("add chess 7.99 a month"); assert.equal(say("what's the weather on the 5th"), null); assert.equal(bills.list.length, 4);
});
test("it, them and undo are about her last answer", () => {
  const { say, bills } = chat(); say("when is the electric bill due"); assert.equal(say("I paid it"), "Paid: Electricity, $84.50. Next on January 28."); assert.equal(say("undo that"), "I took that back. Your bills are as they were before."); assert.equal(bills.find(2).paid.length, 0); assert.equal(say("undo that"), null);
  say("what do I owe"); assert.match(say("I paid them all"), /^Marked as paid, \$139\.50: Electricity, Phone\./); assert.ok(say("undo")); assert.deepEqual([bills.find(2).paid.length, bills.find(6).paid.length], [0, 0]);
  say("rent went up by 50"); bills.change(3, { cents: 1999 }); assert.equal(say("undo that"), null); assert.equal(bills.find(3).cents, 1999);
  assert.equal(say("cancel Netflix"), "I can't cancel this for you: Netflix. Say “I cancelled it” when it is done, and it leaves your bills."); assert.match(say("I cancelled it"), /^Removed from your bills: Netflix\./); assert.ok(say("undo that")); assert.ok(bills.find(3));
  assert.equal(say("pay my electric bill"), "I can't pay anything for you. Say “I paid it” when it is done: Electricity, $84.50, due on December 28."); assert.equal(bills.find(2).paid.length, 0);
});
test("a reminder on the day or the day before, and none any more", () => {
  const { say, rung } = chat(); assert.equal(say("remind me when the rent is due"), "I remind you at 9 in the morning on the day it is due: Rent."); assert.equal(say("remind me the day before the rent is due"), "I remind you at 9 in the morning, the day before it is due: Rent."); assert.match(say("remind me two days before my bills are due"), /^The day before is the earliest I can do\. .*: Rent, Electricity, Car insurance, Phone, Internet\.$/);
  assert.deepEqual(rung.slice(0, 3), [["Rent", 0], ["Rent", 1], ["Rent", 1]]); assert.equal(rung.length, 7); assert.equal(say("stop reminding me about the rent"), "No reminder any more: Rent."); assert.equal(say("stop reminding me about the rent"), null);
  for (const text of ["remind me to pay the rent", "remind me when the rent is due at 8 pm", "remind me when dinner is due", "remind me about the dentist"]) assert.equal(say(text), null, text);
});
test("talk stays talk, and no everyday request of another page is caught", () => {
  for (const text of ["what do I owe on my car", "what do I owe Sam", "how much is left", "what's the biggest bill in the world", "did my rent go up", "why did the rent go up", "is my phone paid off", "split the rent with 3 people", "how much is a tesla", "electric bill", "the rent", "should I cancel Netflix", "how do I pay the rent online", "who sings pay my bills"]) assert.equal(one(text), null, text);
  const filled = home(), missing = requests.filter(({ want, ask }) => !want.includes("bill") && !want.includes("chat") && parseBillRequest(ask, filled, NOW)).map(({ want, ask }) => `${want}: ${ask}`); assert.deepEqual(missing, []);
});
test("her new answers are there in every language", async () => {
  for (const code of ["de", "es", "fr", "it", "pt"]) {
    const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default), words = text => say(text) ?? text, ways = { words, locale: code === "pt" ? "pt-BR" : code };
    const lines = ["am I behind on any bills", "are all my bills paid", "which bills have I paid", "what bills are due by the 15th", "what bills do I have in march", "how many bills do I have", "how many subscriptions do I have", "I make 4000 a month, what's left after my bills", "I make 400 a month, what's left after my bills", "what's left after my bills", "what if I cancel netflix", "is the rent on autopay", "when did I pay the rent", "pay the rent", "cancel netflix", "remind me when rent is due", "remind me two days before rent is due", "stop reminding me about the rent", "rename phone to Verizon", "move the rent to the 9th", "I paid all my bills", "undo that", "I paid all my bills", "I paid all my bills", "am I behind on any bills", "are all my bills paid"];
    const talk = chat(home(), ways); for (const line of lines) { const told = talk.say(line); assert.ok(told, line); const out = say(told); assert.ok(out, `${code}: ${told}`); assert.ok(!/\b(?:is|are|your|due|Next|late|bills)\b/.test(out.replace(/undo that|I paid it|I cancelled it/g, "")), `${code}: ${out}`); }
    const empty = home([["Rent", 5, day(2027, 3, 1), "year"]]); for (const line of ["which bills have I paid", "what bills are due by the 15th", "what bills do I have in may", "how many bills do I have"]) assert.ok(say(chat(empty, ways).say(line)), `${code}: ${line}`);
  }
});
