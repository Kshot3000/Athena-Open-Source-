// SAID-AT-ONCE-1: everything told in the one sentence that asks for a page
// stands in its own place on it. Nothing told ends up in the wrong field.
import assert from "node:assert/strict";
import test from "node:test";
import { cardAnswer, parseCardRequest } from "../ui/cards-source.mjs";
import { ownLine, pictureOf, wordsFor } from "../ui/cards-words.mjs";
import { parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { parsePosterRequest } from "../ui/poster-source.mjs";
import { isSomebody, properName, properPlace } from "../ui/proper.mjs";
import { parseQrRequest } from "../ui/qr-source.mjs";
import { parseResumeRequest } from "../ui/resume-source.mjs";
import { parseResumeTalk, tellResume } from "../ui/resume-talk.mjs";
import { parseWallcalRequest } from "../ui/wallcal-source.mjs";

test("names and addresses are written as they belong on paper", () => {
  for (const [said, want] of Object.entries({ "mike johnson": "Mike Johnson", "mary o'brien": "Mary O'Brien", "mcdonald farms": "McDonald Farms", "bank of america": "Bank of America", "acme llc": "Acme LLC", "iPhone Repair": "iPhone Repair", "12 oak street": "12 Oak Street" })) assert.equal(properName(said), want);
  assert.equal(properPlace("the park"), "the park"); assert.equal(properPlace("grace church"), "Grace Church");
  for (const who of ["bob", "mrs jones", "the smiths", "Linda", "acme corp", "my neighbor"]) assert.ok(isSomebody(who), who); for (const what of ["painting", "the kitchen", "the windows", "a trip"]) assert.ok(!isSomebody(what), what);
});

test("an invoice knows whom it is for, wherever the name stands", () => {
  const made = said => { const got = parseInvoiceRequest(said); return [got?.to ?? "", ...(got?.lines ?? []).map(({ what, many, each }) => `${what}|${many}|${each}`)]; };
  for (const [said, ...want] of [
    ["make an invoice for 300 dollars to bob for mowing the lawn", "Bob", "Mowing the lawn||300"], ["make an invoice for $450 for sarah for painting the kitchen", "Sarah", "Painting the kitchen||450"], ["invoice mike johnson 250 for plumbing", "Mike Johnson", "Plumbing||250"],
    ["write an invoice for cleaning, 4 hours at $25 an hour, for mrs jones", "Mrs Jones", "Cleaning, per hour|4|25"], ["create an invoice for 5 cakes at $30 each for the smiths", "The Smiths", "Cakes|5|30"], ["i need an invoice for a $200 deposit from linda", "Linda", "Deposit||200"],
    ["make an invoice for dog walking for jen, 5 walks at 20 dollars", "Jen", "Dog walking, per walk|5|20"], ["make an invoice for repairs to the roof, $900, for dr lee", "Dr Lee", "Repairs to the roof||900"], ["give me an estimate for painting a fence 600 dollars for the millers", "The Millers", "Painting a fence||600"],
    ["make an invoice for $200 for paint for the kitchen", "", "Paint for the kitchen||200"], ["make an invoice for a trip to chicago $500", "", "A trip to chicago||500"], ["make an estimate for mrs lee for a fence 1800", "Mrs Lee", "A fence||1800"],
  ]) assert.deepEqual(made(said), want, said);
});

test("a receipt is an invoice that says it was paid", () => {
  const { paid, to, lines } = parseInvoiceRequest("make a rent receipt for $900 from tom baker"); assert.deepEqual([paid, to, lines[0].what, lines[0].each], [true, "Tom Baker", "Rent", "900"]);
  assert.equal(parseInvoiceRequest("make a receipt for 50 dollars from tom for a used bike").lines[0].what, "A used bike"); assert.equal(parseInvoiceRequest("make a receipt").paid, true);
  for (const other of ["where is my receipt", "make a receipt for my taxes", "scan this receipt", "i need the receipt for that"]) assert.equal(parseInvoiceRequest(other), null, other);
});

test("a card keeps what was told about the person", () => {
  const card = said => parseCardRequest(said, new Date(2027, 4, 3));
  assert.deepEqual((({ name, likes, kind }) => [name, likes, kind])(card("make a birthday card for my sister anna who loves gardening")), ["Anna", "gardening", "birthday"]);
  assert.deepEqual((({ name, age, likes }) => [name, age, likes])(card("make me a birthday card for my best friend jake, he's 30 and loves fishing")), ["Jake", 30, "fishing"]);
  assert.deepEqual((({ age, likes, from }) => [age, likes, from])(card("make a birthday card for tom who is into space and turning 9 from mom and dad")), [9, "space", "Mom and Dad"]);
  assert.deepEqual((({ kind, name, from, says }) => [kind, name, from, says])(card("make a card that says happy birthday anna, love mom")), ["birthday", "Anna", "Mom", "Happy birthday"]);
  assert.equal(card("make a christmas card from the miller family").from, "The Miller family"); assert.equal(card("make a thank you card for my neighbor for watching my dog").deed, "watching my dog"); assert.equal(card("make a card for sarah because she got a new job").kind, "congrats"); assert.equal(card("make a card for mike who is in the hospital").kind, "getwell");
  const sorry = card("make a sympathy card for my neighbor whose husband died"); assert.deepEqual([sorry.name, sorry.told], ["", true]); assert.match(cardAnswer(sorry), /general ones/);
  for (const other of ["make a card for my friend who is mean to me", "make a card game for my kids who love dinosaurs", "make flash cards for my son who is 8", "make a business card for my shop that says open daily"]) assert.equal(card(other), null, other);
  assert.match(wordsFor({ kind: "birthday", name: "Anna", likes: "gardening" })[0], /plenty of time for gardening in it\.$/); assert.equal(ownLine({ kind: "thanks", deed: "helping me move" }), "Thank you for helping me move."); assert.equal(ownLine({ kind: "sympathy", likes: "golf" }), ""); assert.equal(ownLine({ kind: "getwell", likes: "to cook" }), "I hope you're soon well enough to cook again.");
  assert.equal(pictureOf({ likes: "gardening" }), "flowers"); assert.equal(pictureOf({ likes: "golf" }), undefined);
});

test("a poster has every detail in its own place", () => {
  const on = said => { const got = parsePosterRequest(said); return got && { design: got.design, ...got.texts }; };
  assert.deepEqual(on("make a lost cat poster for whiskers, gray cat, call 555-0142"), { design: "lost", name: "Whiskers", phone: "555-0142", title: "Lost cat", details: "Gray cat" });
  assert.deepEqual(on("my dog is lost, make a poster. he is a black poodle named rex, call emma 555-0142, reward $100"), { design: "lost", name: "Rex", phone: "Emma 555-0142", details: "A black poodle, reward $100", title: "Lost dog" });
  assert.deepEqual(on("make a lost cat poster for my cat milo, orange with white paws, last seen on elm street"), { design: "lost", name: "Milo", where: "Elm Street", title: "Lost cat", details: "Orange with white paws" });
  assert.deepEqual(on("make a flyer for babysitting 15 dollars an hour call emma 555-0101"), { design: "help", name: "Emma", phone: "555-0101", price: "15 dollars an hour", title: "Babysitting" });
  assert.equal(on("make a for sale sign for my truck 2015 ford f150 $12000 call 555-0199").price, "$12,000"); assert.equal(on("make a party flyer for emmas 7th birthday saturday at 3 at our house").title, "Emma's 7th birthday"); assert.equal(on("make a flyer for a garage sale saturday 8 to 2 at 12 oak street").where, "12 Oak Street");
  assert.equal(on("make an open house flyer sunday 1 to 4 at 300 maple drive 3 bed 2 bath").details, "3 bed 2 bath"); assert.equal(on("make a help wanted sign").title, "Help wanted"); assert.equal(on("make a poster for my band playing friday night at the blue moon").title, "Live music"); assert.equal(on("make a band poster"), null);
});

test("a resume takes what was told with the wish", () => {
  const wish = parseResumeRequest("i need a resume. my name is ana lopez, my email is ana@example.com and i worked at target from 2019 to 2023 as a cashier. i am very tidy. i speak spanish");
  let now = { name: "", title: "", email: "", phone: "", place: "", web: "", about: "", skills: "", languages: "", jobs: [], schools: [], look: "modern" }; const store = { get now() { return now; }, keep(next) { now = next; return true; } };
  const { text } = tellResume(wish.facts, store); assert.deepEqual([now.name, now.email, now.languages, now.jobs[0].role, now.jobs[0].at, now.jobs[0].when], ["Ana Lopez", "ana@example.com", "Spanish", "Cashier", "Target", "2019 – 2023"]); assert.match(text, /I did not know where this goes: “i am very tidy”/);
  assert.equal(parseResumeTalk("I worked 5 years as a nurse at City Hospital", { jobs: [], schools: [] }, {}).when, "5 years"); assert.equal(parseResumeRequest("make me a resume, i am so tired of this"), null);
});

test("codes and calendars hear the whole sentence", () => {
  assert.equal(parseQrRequest("make a qr code for my wifi, network smithhome, password is apple123").fields.name, "smithhome"); assert.equal(parseWallcalRequest("make a wall calendar with my kids birthdays").count, 12);
});
