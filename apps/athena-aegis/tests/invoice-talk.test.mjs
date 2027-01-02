// INVOICE-TALK-1: what is said about invoices that are there already, what it
// changes, what it leaves alone, and that all of it can be taken back.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { answerInvoice, parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { INVOICES_KEY, cleaned, createInvoices } from "../ui/invoice-store.mjs";
import { sumsOf } from "../ui/invoice-sums.mjs";
import { makeTranslator } from "../ui/language.mjs";

/** A chat about invoices: `say` answers like the app does, and knows what she spoke of last. */
function chat(day = "2026-12-31T10:00:00", kept = null) {
  let n = 0, last; const map = new Map(kept ? [[INVOICES_KEY, JSON.stringify({ invoices: kept })]] : []), book = createInvoices({ storage: { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }, now: () => new Date(day), id: () => `new-${++n}` });
  const heard = [], say = words => { const wish = parseInvoiceRequest(words, { here: book.begun, book, lately: last !== undefined, about: last }); if (!wish) { last = undefined; return null; } const told = answerInvoice(wish, book); last = told.about ?? ""; heard.push(told.text); return told.text; };
  return { book, say, heard, map, forget: () => { last = undefined; } };
}
const talk = (say, rows) => { for (const [words, want] of rows) assert.equal(say(words), want, words); };

test("an invoice in one sentence keeps every price", () => {
  const { say } = chat();
  talk(say, [
    ["invoice Maria 5 hours cleaning at $25/hour plus $30 supplies", "Here is the invoice for Maria, $155.00 in all. Check it, then save it as a PDF."],
    ["write up a bill for Dave for $300", "Here is the invoice for Dave, $300.00 in all. Check it, then save it as a PDF."],
    ["invoice Kim for a cake, twelve dollars and fifty cents", "Here is the invoice for Kim, $12.50 in all. Check it, then save it as a PDF."],
    ["invoice Bob for 3 hours of gardening at $40/hr", "Here is the invoice for Bob, $120.00 in all. Check it, then save it as a PDF."],
  ]);
  assert.deepEqual(parseInvoiceRequest("invoice Maria 5 hours cleaning at $25/hour plus $30 supplies").lines, [{ what: "Cleaning, per hour", many: "5", each: "25" }, { what: "Supplies", many: "", each: "30" }]);
});
test("a question about paying is a question, and never marks anything", () => {
  const { say, book } = chat(); say("invoice Bob Baker for $120"); say("invoice Ann for $5");
  const due = "Not paid yet: Bob Baker, $120.00, due on January 14, 2027.";
  talk(say, [["has Bob paid his invoice?", due], ["has Bob paid", due], ["did Bob pay me yet?", due], ["is Bob's invoice paid", due], ["how much does Bob owe me", due], ["when is Bob's invoice due", due], ["Bob hasn't paid yet", due], ["has Zed paid his invoice", "There is no invoice for Zed."]]);
  assert.equal(book.unpaid.length, 2); assert.equal(parseInvoiceRequest("has Bob paid his invoice", { here: true }), null, "nor where the store is not known");
  const late = chat("2027-02-01T10:00:00", [cleaned({ id: "a", number: "001", to: "Bob", date: "2026-12-31", lines: [{ what: "x", many: "", each: "9" }] })]);
  assert.equal(late.say("who is late with their invoices"), "Not paid yet: Bob, $9.00. It was due on January 14, 2027."); assert.equal(late.say("who owes me money"), "One invoice is unpaid: $9.00. It is for Bob, and it is late.");
});
test("who paid, how much of it, and back again", () => {
  const { say, book } = chat(); say("invoice Bob for $120"); say("invoice Mrs. Lee for $80");
  talk(say, [
    ["Bob paid me $50", "Written down: Bob paid $50.00. It is part of $120.00. $70.00 is left, and the page says so."], ["mark it as paid", "Invoice 001 for Bob is marked as paid."],
    ["undo that", "Taken back. Bob paid $50.00 of $120.00. $70.00 is left, due on January 14, 2027."], ["Bob paid me", "Invoice 001 for Bob is marked as paid."], ["mark invoice 1 as unpaid", "Marked as unpaid: Bob, $120.00."],
    ["Mrs Lee paid in full", "Invoice 002 for Mrs. Lee is marked as paid."], ["how much has Mrs. Lee paid me this year", "Paid by Mrs. Lee, this year: $80.00."],
    ["how much have I invoiced this year", "Invoiced this year: $200.00. Paid of that: $130.00. Still to come: $70.00."], ["how much did I bill last month", "Nothing was invoiced in November."],
    ["add $20 for travel to Mrs. Lee's invoice", "That one is paid already, so I left it as it is."],
  ]);
  say("invoice Bob for $60"); assert.equal(say("Bob paid me $60"), "Invoice 003 for Bob is marked as paid."); say("invoice Bob for $70"); assert.match(say("Bob paid me"), /^More than one/); assert.equal(say("Bob paid everything"), "2 invoices for Bob are marked as paid."); assert.equal(book.unpaid.length, 0); say("undo that"); assert.equal(book.unpaid.length, 2);
});
test("lines, tax, discount, day and name are changed by saying so", () => {
  const { say, book } = chat(); say("invoice Bob for 3 hours of gardening at $40");
  talk(say, [
    ["make it 4 hours", "Changed for Bob: Gardening, per hour, 4 × $40.00. It comes to $160.00 now."], ["no, $30", "Changed for Bob: Gardening, per hour, 4 × $30.00. It comes to $120.00 now."],
    ["add 2 bags of soil at $8.25", "Added for Bob: Bags of soil, 2 × $8.25. It comes to $136.50 now."], ["add $30 for supplies to Bob's invoice", "Added for Bob: Supplies, $30.00. It comes to $166.50 now."],
    ["take the soil off", "Taken off for Bob: Bags of soil, 2 × $8.25. It comes to $150.00 now."], ["add 8% tax", "The tax for Bob is 8% now. It comes to $162.00 now, with tax."], ["take 10% off", "A discount of $15.00 for Bob. It comes to $145.80 now, with tax."],
    ["undo that", "Taken back. Not paid yet: Bob, $162.00, due on January 14, 2027."], ["remove the tax", "There is no tax for Bob now. It comes to $150.00 now."], ["change the gardening to $45", "Changed for Bob: Gardening, per hour, 4 × $45.00. It comes to $210.00 now."],
    ["make it $50", "There is more than one line it could be. Change it here."], ["make it due in 30 days", "Due on January 30, 2027 now: Bob."], ["make it due in 20 days", "Due on January 20, 2027 now: Bob."], ["make it due in 400 days", "It can be due at once, or within any number of days up to a year."], ["add €20 for paint", "It is in another currency, so I left it as it is."], ["take $900 off", "That is more than it comes to: $210.00."],
    ["add travel to Bob's invoice", "Added for Bob: Travel. Write what it costs."], ["add a logo to the invoice", "You can write that on the page. It is open."],
  ]);
  book.change({ toReach: "12 Garden Street" }); assert.equal(say("it's for Tom Miller, not Bob"), "It is made out to Tom Miller now."); assert.equal(book.now.toReach, "", "nobody gets the address of somebody else"); say("undo that"); assert.equal(book.now.toReach, "12 Garden Street"); say("make it out to Bob Baker"); assert.equal(book.now.toReach, "12 Garden Street");
});
test("opened, saved, deleted, and an estimate becomes an invoice", () => {
  const { say, book, map } = chat(); say("invoice Bob for $120"); say("make an estimate for Ann for a fence for $900");
  talk(say, [
    ["is Ann's estimate paid", "That is an estimate, so nothing is owed on it yet."], ["turn the estimate into an invoice", "The estimate for Ann is invoice 002 now. It comes to $900.00 now."], ["open Bob's invoice", "Here is the invoice for Bob, $120.00 in all."], ["save it as a PDF", "Write your own name first."],
    ["open invoice 7", "There is no invoice 7."], ["delete invoice 2", "Deleted: Ann, $900.00. Say “undo that” to have it back."], ["undo that", "Taken back. Not paid yet: Ann, $900.00, due on January 14, 2027."],
  ]);
  const { id } = book.list[1]; say("delete Bob's invoice"); say("delete Ann's invoice"); assert.equal(map.size, 0); assert.match(say("undo that"), /^Taken back/, "also when it was the last one"); assert.equal(book.list.length, 1); assert.equal(book.find(id), null);
  say("invoice Zoe for $5"); assert.equal(say("undo that"), "Taken back."); assert.equal(book.list.length, 1, "a new one is taken back as well"); assert.equal(say("undo that"), "There is nothing to take back.");
  say("add $5 for tea to Ann's invoice"); book.change({ from: "Kim" }); say("undo that"); assert.equal(sumsOf(book.now).total, 90000n, "the owner's name filled in by the page is no change"); say("add $5 for tea to Ann's invoice"); book.change({ note: "Written by hand" }); assert.match(say("undo that"), /^It was changed on the page/); assert.equal(book.now.note, "Written by hand");
  say("invoice Bob for $1"); assert.equal(parseInvoiceRequest("delete the invoice", { book, here: true }).loose, true); assert.match(answerInvoice(parseInvoiceRequest("delete the invoice", { book, here: true }), book).text, /^Which one do you mean: 003 \(Bob\), 002 \(Ann\)\?$/); assert.equal(book.list.length, 2, "never a guess which one");
});
test("everything else goes on as before", () => {
  const { book, say } = chat(); say("invoice Tom for $5"); say("invoice Sarah Lee for $5"); say("invoice Mom for $5");
  for (const words of ["add 8% tax", "he paid", "undo that", "delete it", "make it $50", "add $20 for lunch", "save it as a PDF", "Tom paid me back for lunch", "Zed paid me", "open Zed's invoice", "Tom paid for dinner", "how much does a car owe me", "how much is a dozen eggs", "what does the bill come to", "remove Tom from the list", "add milk to the shopping list", "call Tom", "has Tom called", "when is my rent due", "delete my last note", "how much have I spent this year"]) assert.equal(parseInvoiceRequest(words, { here: true, book }), null, words);
  // Right after an invoice, too, unless the words are about one.
  for (const words of ["add milk to my shopping list", "add $20 to my savings", "add milk", "I paid the rent", "who is Tom", "make it shorter", "take a note", "delete my last note", "remove milk from the list", "print this", "what time is it", "open the calendar"]) assert.equal(parseInvoiceRequest(words, { here: true, book, lately: true, about: book.list[0].id }), null, words);
  // Nobody of the everyday list is taken for a customer.
  for (const row of readFileSync(new URL("everyday/requests.txt", import.meta.url), "utf8").split("\n")) { const [place, words] = row.split(" | "); if (!words || place.startsWith("#") || place === "invoice") continue; for (const lately of [false, true]) assert.equal(parseInvoiceRequest(words, { here: true, book, lately, about: lately ? book.list[0].id : "" }), null, words); }
});
test("every answer is known in every language", async () => {
  const { say, heard, book } = chat("2027-01-20T10:00:00", ["Ann", "Bob"].map((to, at) => cleaned({ id: to, number: `00${at + 1}`, to, date: "2026-12-31", lines: [{ what: "Garten", many: "2", each: "10" }] })));
  for (const words of ["who owes me money", "which invoices are late", "has Ann paid", "how much have I invoiced", "how much have I invoiced this month", "how much did I invoice Ann this month", "how much have I made from invoices", "how much has Ann paid me this year", "Ann paid me $5", "mark it as paid", "has Ann paid", "how much have I made from invoices this year", "how much has Ann paid me this year", "how much have I invoiced", "add 5% tax to Ann's invoice", "mark it as unpaid", "undo that", "Bob paid me", "how much did I invoice Ann", "how much did I invoice Bob", "which invoices are late", "undo that", "undo that", "add 5% tax to Bob's invoice", "add tax to Bob's invoice", "remove the tax", "take 10% off", "take $99 off", "add €5 for Tee", "add $5 for Tee", "take the Tee off", "take the Kuchen off the invoice", "make it 3", "undo that", "make it due in 30 days", "make it due in 5 days", "it's for Eva", "add Fahrt to Eva's invoice", "make it $5", "add a note to the invoice", "delete invoice 9", "mark Zed's invoice as paid", "delete Zed's estimate", "delete estimate 9", "delete the invoice", "delete invoice 2", "undo that", "make an estimate for Max", "take 5% off", "is Max's estimate paid", "turn the estimate into an invoice", "turn it into an invoice", "open the last invoice", "delete it", "invoice Ann for $5", "open Ann's invoice", "how much does Ann owe me", "Ann paid everything", "which invoices are late", "save invoice 2 as a PDF"]) assert.ok(say(words), words);
  book.change({ note: "x" }); say("add $5 for tea to invoice 2"); book.change({ note: "y" }); say("undo that"); book.change({ from: "Kim" }); say("save invoice 2 as a PDF"); assert.ok(new Set(heard).size > 50);
  for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of heard) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.doesNotMatch(told.replace(/[“„«].*?[”“»]/g, ""), /\b(?:the|from|what|now|paid|due|this|invoice)\b/i, `${code}: ${told}`); } }
});

test("prices that were kept as numbers are read as prices", () => {
  const { lines, tax, got } = cleaned({ id: "a", tax: 8.25, lines: [{ what: "Work", many: 2, each: 45.5 }], got: [{ on: "2027-01-02", sum: 20 }] });
  assert.deepEqual([lines[0].many, lines[0].each, tax, got[0].sum], ["2", "45.5", "8.25", "20"]);
});
