// LOOSE-ENDS-1: everyday asks that went past the tool that holds the answer.
import assert from "node:assert/strict";
import test from "node:test";
import { parseChance } from "../ui/chance.mjs";
import { parseFlashRequest } from "../ui/flash-source.mjs";
import { parseInvoiceRequest, answerInvoice } from "../ui/invoice-source.mjs";
import { createInvoices } from "../ui/invoice-store.mjs";
import { answerList, createLists, parseListRequest } from "../ui/lists.mjs";
import { answerOffer } from "../ui/list-talk.mjs";
import { parseNoteAsk } from "../ui/note-asks.mjs";
import { parseOwnHowTo } from "../ui/own-howto.mjs";
import { parsePosterRequest, posterAnswer } from "../ui/poster-source.mjs";
import { parseThisPc } from "../ui/this-pc.mjs";
import { parseTrackRequest } from "../ui/track.mjs";
import { whereTo } from "../ui/where-to.mjs";

const shelf = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };

test("a poster is made in the color that was asked for", () => {
  for (const [said, title, palette] of [["make a red poster for a bake sale", "Bake sale", "berry"], ["a yard sale flyer in blue", "Yard sale", "sky"]]) { const wish = parsePosterRequest(said); assert.equal(wish.texts.title, title, said); assert.equal(wish.palette, palette, said); }
  const purple = parsePosterRequest("make a purple poster for a concert"); assert.equal(purple.palette, undefined); assert.match(posterAnswer(purple), /A poster can be yellow, blue, red, green, dark or white\./);
  assert.equal(parsePosterRequest("make a lost black cat poster").texts.title, "Lost black cat"); assert.equal(parsePosterRequest("make a lost black cat poster").palette, undefined);
});
test("tax and the day it is due are not part of the price", () => {
  const wish = parseInvoiceRequest("make an invoice for Ann, 3 hours at $50, with 8 percent tax, due in 14 days");
  assert.deepEqual([wish.to, wish.lines[0].many, wish.lines[0].each, wish.tax, wish.days], ["Ann", "3", "50", "8", 14]);
  const vat = parseInvoiceRequest("invoice for Ann for $200 plus 20% VAT"); assert.deepEqual([vat.lines[0].each, vat.tax, vat.taxName], ["200", "20", "VAT"]);
  const own = shelf(), book = createInvoices({ storage: () => own }), made = answerInvoice(parseInvoiceRequest("invoice Ann $100 due in 20 days"), book);
  assert.match(made.text, /due within 14 days, the nearest to 20/); assert.equal(book.list[0].days, 14);
  assert.equal(parseInvoiceRequest("invoice for dummies"), null); assert.equal(parseInvoiceRequest("what is an invoice for"), null);
});
test("an invoice nobody spoke of before can be mailed, and she says how", () => {
  const own = shelf(), book = createInvoices({ storage: () => own }); answerInvoice(parseInvoiceRequest("invoice Ann $100 for painting"), book); answerInvoice(parseInvoiceRequest("invoice Bob $70 for weeding"), book);
  const mail = said => { const wish = parseInvoiceRequest(said, { book }); return wish && answerInvoice(wish, book); }, ann = book.list.find(one => one.to === "Ann").id, bob = book.list.find(one => one.to === "Bob").id;
  assert.match(mail("email my invoice to ann").text, /save it as a PDF and send that/); assert.equal(mail("email my invoice to ann").about, ann); assert.equal(mail("send the invoice for bob").about, bob);
});
test("chance picks a movie, a letter or a color, and says when it has nothing to pick from", () => {
  for (const [said, answer] of [["pick a movie: Up, Jaws or Heat", "Up. Picked at random from 3 choices."], ["you choose: pizza or tacos", "Pizza. Picked at random from 2 choices."], ["flip a coin: heads pizza, tails tacos", "Heads: pizza."], ["pick a random letter", "A."], ["pick a random color", "Red."]]) assert.equal(parseChance(said, "", () => 0), answer, said);
  assert.match(parseChance("pick a restaurant", "", () => 0), /Name the ones you like/); assert.equal(parseChance("pick a color", "", () => 0), null);
  assert.equal(parseChance("pizza, tacos or sushi", "pick a restaurant", () => 1), "Tacos. Picked at random from 3 choices."); assert.equal(parseChance("pizza or tacos", "hello", () => 0), null); assert.equal(parseChance("thanks, that helps", "pick a restaurant", () => 0), null);
});
test("a list goes out as a letter, and a list for people or a shop is made empty", () => {
  for (const [said, list, to] of [["email ann my shopping list", "shopping", "ann"], ["email my shopping list to bob@example.com", "shopping", "bob@example.com"], ["email me my to-do list", "todo", "me"]]) { const ask = parseListRequest(said); assert.deepEqual([ask.do, ask.list, ask.mail, ask.to], ["read", list, true, to], said); }
  assert.equal(parseListRequest("text my wife the grocery list").mail, undefined); assert.equal(parseListRequest("read my shopping list out loud").loud, true); assert.equal(parseListRequest("email for my shopping list"), null);
  const own = shelf(), book = createLists({ storage: () => own }); const say = text => answerList(parseListRequest(text, book, null), book).reply;
  assert.match(say("make a guest list for the party"), /Guests for the party list is ready/); assert.match(say("start a list for costco"), /Costco list is ready/);
  assert.deepEqual(answerOffer("a scarf for mom, socks for dad", { offer: "fill", list: "x" }, () => null).items, ["a scarf for mom", "socks for dad"]); assert.equal(answerOffer("what is good for dad", { offer: "fill", list: "x" }, () => null), null);
  say("add milk and eggs to my shopping list"); assert.match(say("clear everything on my shopping list"), /shopping list is empty now/);
});
test("the chat and the notes go out on paper", () => {
  for (const said of ["email this chat", "save this conversation as a word file", "email this conversation to ann"]) assert.deepEqual(parseThisPc(said), { do: "chat" }, said);
  assert.deepEqual(parseThisPc("print my notes"), { do: "print", notes: true }); assert.equal(parseThisPc("share this idea"), null);
  for (const said of ["summarize my notes", "email my notes", "read my notes out loud"]) assert.equal(parseNoteAsk(said)?.paper, true, said);
  assert.equal(parseOwnHowTo("send my calendar to my wife")?.id, "calendar-out"); assert.equal(parseOwnHowTo("export my calendar")?.id, "calendar-out"); assert.notEqual(parseOwnHowTo("share my story")?.id, "calendar-out");
});
test("the bare name of a tool opens it only when nothing else is being spoken of", () => {
  for (const [said, name] of [["calendar", "Calendar"], ["my reminders", "Reminders"], ["invoices", "Invoices"], ["spending", "Spending"], ["camera", "Camera"]]) { assert.equal(whereTo(said, { bare: true })?.name, name, said); assert.equal(whereTo(said), null, said); }
  assert.deepEqual(parseFlashRequest("new flash cards about planets"), { action: "ready", ready: "planets" });
  assert.equal(parseTrackRequest("add a bike"), null); assert.equal(parseTrackRequest("log a run")?.what, "run");
});
