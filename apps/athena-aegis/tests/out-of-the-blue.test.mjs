// OUT-OF-THE-BLUE-1: plain questions about one's own things, asked first in a new chat.
import assert from "node:assert/strict";
import test from "node:test";
import { edgeReply, lastTimeReply, nextOfAll, parseCalendarAsk, parseLastTime } from "../ui/calendar-talk.mjs";
import { makeEvent } from "../ui/calendar-source.mjs";
import { askBook } from "../ui/book-source.mjs";
import { askFamily } from "../ui/family-talk.mjs";
import { createFamily } from "../ui/family-tree.mjs";
import { createFlash } from "../ui/flash-store.mjs";
import { parseFlashRequest } from "../ui/flash-talk.mjs";
import { answerInvoice, parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { createInvoices } from "../ui/invoice-store.mjs";
import { answerList, createLists, parseListAsk } from "../ui/lists.mjs";
import { parseRich } from "../ui/markdown.mjs";
import { parsePastAsk, pastReply } from "../ui/past-asks.mjs";
import { askResume } from "../ui/resume-talk.mjs";
import { answerTrack, createTrack, parseTrackRequest } from "../ui/track.mjs";

const NOW = new Date(2026, 11, 31, 10), day = (back, hour = 9) => new Date(2026, 11, 31 - back, hour);
const shelf = () => { const kept = new Map(); return { getItem: key => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value), removeItem: key => void kept.delete(key) }; };
const event = (title, start) => makeEvent({ title, when: { start, end: new Date(start.getTime() + 3_600_000) } }, `${title}-${start.getTime()}`);

test("when something was last, from the calendar, and nothing made up", () => {
  const all = [event("Dentist", day(40)), event("Dentist", day(300)), event("Dentist", day(-10)), event("Soccer practice at the field", day(6, 15))], events = (from, to) => all.filter(e => e.start >= from && e.start < to);
  for (const said of ["when did I last go to the dentist", "when was the last time I went to the dentist", "when was my last dentist appointment"]) { const got = parseLastTime(said, events, NOW); assert.equal(got?.event.start.getTime(), day(40).getTime(), said); }
  assert.match(lastTimeReply(parseLastTime("when was my last soccer practice", events, NOW).event, NOW), /Soccer practice at the field, on Friday, December 25.*6 days ago\.$/);
  for (const said of ["when did I last see the moon", "when was my last haircut", "when did I last see it", "when was the last ice age"]) assert.equal(parseLastTime(said, events, NOW), null, said);
});
test("what comes next, whatever tool it is in", () => {
  for (const said of ["what's the next thing I have to do", "what do I have to do next", "what's coming up next"]) assert.deepEqual(parseCalendarAsk(said, NOW), { do: "next", any: true }, said);
  const told = nextOfAll([event("Dentist", day(0, 15))], [{ text: "take the trash out", due: day(0, 12) }], [{ name: "Rent", cost: "$1,500.00", at: day(0), late: false }], NOW);
  assert.match(told, /^Next: take the trash out, today at 12 pm\. After that: Dentist.*To pay today: Rent, \$1,500\.00\.$/);
  const first = parseCalendarAsk("what's the first thing I have to do tomorrow", NOW); assert.equal(first?.all, true); assert.equal(first.last, false);
  assert.match(edgeReply([event("Dentist", day(-1, 9))], first.span, false, NOW, [{ text: "feed the cat", due: day(-1, 7) }]), /^The first thing tomorrow: feed the cat, at 7 am\. After that: Dentist, from 9 am to 10 am\.$/);
  assert.match(edgeReply([], first.span, false, NOW, []), /^Nothing is on your calendar tomorrow/);
});
test("chats gone by: did we, when did we, how many", () => {
  const ask = (content, ts) => ({ role: "user", content, ts }), threads = [{ id: "now", messages: [ask("hello", day(0))] }, { id: "a", messages: [ask("recipe for banana bread", day(4))] }, { id: "b", messages: [ask("I want to die, like the banana plants", day(1))] }];
  const say = said => { const wish = parsePastAsk(said); return wish && pastReply(wish, threads, { now: NOW, current: "now", private: m => /want to die/.test(m.content) }); };
  assert.match(say("did we ever talk about banana bread"), /^Yes, on Sunday, December 27\. You asked: “recipe for banana bread”/); assert.match(say("when did we talk about banana bread"), /Sunday, December 27/);
  assert.match(say("have we talked about cats"), /^No, /); assert.match(say("how many chats do we have"), /^There are 3 chats/); assert.ok(!/die/.test(say("did we ever talk about plants")));
});
test("the family tree, in any chat", () => {
  const family = createFamily(), me = family.start({ first: "Sam", last: "Cole", born: "1990" }), mom = family.add("parent", me, { first: "Linda", last: "Cole", sex: "f", born: "1960-03-02", place: "Ohio" }); family.add("parent", mom, { first: "Rose", last: "Hill", sex: "f", born: "1931-05-04" }); family.add("child", me, { first: "Ben", last: "Cole", sex: "m" });
  const say = said => askFamily(said, family, { now: NOW })?.text ?? null;
  for (const [said, want] of [["how old is my grandmother", /^Rose Hill (?:is 95|was born)/], ["when was my mom born", /^Linda Cole was born on March 2, 1960\.$/], ["what's my grandmother's name", /Rose Hill\.$/], ["where was my mom born", /Ohio for Linda Cole/], ["how many kids does my mom have", /^In your family tree, Linda Cole has 1: Sam Cole\.$/], ["who in my family was born first", /^Rose Hill, born/]]) assert.match(say(said) ?? "", want, said);
  for (const said of ["how old is my son", "how old is my cat", "when did my mom die", "how old is the earth", "what's my brother's name"]) assert.equal(say(said), null, said);
  assert.equal(askFamily("how old is my grandmother", createFamily()), null);
});
test("the resume is read back", () => {
  const resume = { name: "Sam", phone: "555 0100", email: "", place: "", web: "", jobs: [{ role: "Cashier", at: "City Food Bank", when: "2014 to 2016", did: "" }], schools: [] };
  assert.equal(askResume("how long did I work at the food bank", resume), "On your resume: Cashier at City Food Bank, 2014 to 2016, about 2 years."); assert.equal(askResume("what's the phone number on my resume", resume), "Your resume says 555 0100.");
  assert.match(askResume("what email is on my resume", resume), /^There is no email/); for (const said of ["how long did I work at the zoo", "how long did I sleep", "when did I start"]) assert.equal(askResume(said, resume), null, said);
});
test("invoices: who paid last, who is the best, what came in", () => {
  const book = createInvoices({ storage: shelf(), now: () => new Date(NOW) }), say = said => { const wish = parseInvoiceRequest(said, { here: book.begun, book }); return wish && answerInvoice(wish, book).text; };
  for (const said of ["who is my best customer", "what's my income for december", "what was my first invoice"]) assert.equal(say(said), null, said);
  say("make an invoice for anna for painting for $450"); say("make an invoice for john for mowing for $200"); say("anna paid");
  for (const [said, want] of [["when did anna last pay me", /^Anna last paid on December 31, 2026: \$450\.00, invoice 001\.$/], ["when did john last pay me", /^No invoice for John is marked as paid\.$/], ["who is my best customer", /^By what you invoiced: Anna, \$450\.00 on 1 invoice\. Then John, \$200\.00 on 1 invoice\.$/],
    ["what's my income for december", /^Marked as paid in December: \$450\.00\.$/], ["what was my first invoice", /^Invoice 001 for Anna/], ["what's my oldest unpaid invoice", /^Invoice 002 for John.*not paid yet\.$/], ["when did I last invoice john", /002, from December 31, 2026: \$200\.00\.$/], ["what's the total of my unpaid invoices", /^1 invoice is unpaid: \$200\.00\.$/]]) assert.match(say(said) ?? "", want, said);
});
test("lists: what came on it when, and a list by part of its name", () => {
  let clock = day(1).getTime(); const box = shelf(), lists = createLists({ storage: () => box, now: () => clock }), say = said => { const wish = parseListAsk(said, null, lists, { now: NOW }); return wish && answerList(wish, lists, { question: said }).reply; };
  say("add eggs to my shopping list"); say("make a list called Christmas gifts with a scarf"); say("make a list called Books to read with Emma"); clock = NOW.getTime(); say("add ham to my shopping list");
  assert.match(say("what did I add to my shopping list yesterday"), /^You put eggs on your shopping list yesterday\.$/i); assert.match(say("what did I put on my shopping list today"), /ham/i); assert.match(say("what's the oldest thing on my shopping list"), /^Eggs have been on your shopping list since Wednesday, December 30/);
  assert.match(say("what's on my gift list"), /scarf/i); assert.match(say("what books are on my reading list"), /Emma/); assert.equal(say("what countries are on the equator"), null); assert.equal(say("what planets are in the solar system"), null);
});
test("the log: the best run, the last page, the biggest expense", () => {
  const box = shelf(), book = createTrack({ storage: () => box, now: () => NOW.getTime() }), say = said => { const wish = parseTrackRequest(said, NOW, { book }); return wish && answerTrack(wish, book, { now: NOW })?.reply; };
  for (const said of ["what was my best run", "what's the biggest expense this month", "what was the last thing I wrote in my journal"]) assert.equal(say(said) ?? null, null, said);
  book.add([{ kind: "exercise", value: 3, unit: "mi", text: "run", at: day(3).getTime() }, { kind: "exercise", value: 5, unit: "km", text: "run", at: day(2).getTime() }, { kind: "money", value: 20, unit: "$", text: "gas", at: day(2).getTime() }, { kind: "money", value: 90, unit: "$", text: "vet", at: day(1).getTime() }, { kind: "journal", value: 0, unit: "", text: "It rained at the lake", at: day(1).getTime() }]);
  assert.match(say("what was my best run"), /^The longest was 5 k/); assert.match(say("what's the biggest expense this month"), /\$90 for vet/); assert.match(say("what was the last thing I wrote in my journal"), /It rained at the lake/);
});
test("the cards that wait, and the book that lies open", () => {
  const flash = createFlash({ storage: shelf(), now: () => NOW }); flash.add({ name: "French verbs", cards: [{ front: "être", back: "to be" }, { front: "avoir", back: "to have" }] });
  for (const said of ["what cards should I study today", "how many French verbs do I have to learn"]) assert.equal(parseFlashRequest(said, "en", { flash })?.do, "due", said);
  for (const said of ["what should I learn", "what should I do today", "how many verbs are there", "how many people are there"]) assert.equal(parseFlashRequest(said, "en", { flash }), null, said);
  const alice = { title: "Alice", author: "Lewis Carroll", done: .32 }; assert.match(askBook("what book am I reading", alice), /^“Alice” by Lewis Carroll\. You are 32% through it/); assert.equal(askBook("how far am I in my book?", alice), "You are 32% through “Alice” by Lewis Carroll."); assert.equal(askBook("what book am I reading", null), ""); assert.equal(askBook("how far am I from the sun", alice), "");
});
test("a name with signs in it stands as it was written", () => assert.ok(!JSON.stringify(parseRich("O\\<b\\>Mack\\</b\\>")).includes("\\\\")));
