import assert from "node:assert/strict";
import test from "node:test";
import { carriedAnswer } from "../ui/carried-answer.mjs";
import { firstTimes } from "../ui/first-times.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const over = (reader, ...lines) => lines.map((line, at) => reader(line, lines.slice(Math.max(0, at - 4), at)));
const on = new Date(2027, 0, 1), talk = (...lines) => over((line, earlier) => firstTimes(line, earlier, { tag: "en-US", now: on }), ...lines), last = (...lines) => talk(...lines).at(-1);
const quick = (...lines) => over((line, earlier) => parseQuickRequest(line, on, earlier.at(-1) ?? "", earlier, [], earlier)?.answer ?? null, ...lines);

test("The first load of laundry", () => {
  const wash = last("can you help me with something", "its kind of embarrassing", "i dont know how to do laundry"); assert.match(wash, /^Nothing embarrassing[^]*Empty the pockets[^]*Cold is right when you aren't sure[^]*lint screen/);
  assert.match(last("how do you wash clothes"), /^Once, and you know it/); assert.equal(last("how do i wash clothes with blood on them"), null); assert.equal(last("remind me to do my laundry"), null);
});

test("A mortgage, escrow, and whether 7 percent is high", () => {
  const [, how, pot, rate] = talk("we want to buy a house", "can you explain how a mortgage works", "whats escrow", "is 7 percent high"); assert.match(how, /\$1,996 a month/); assert.match(pot, /^A side pot/); assert.match(rate, /^No, that's about normal[^]*7\.21 percent just before Christmas 2026/);
  const monthly = (sum, percent) => { const r = percent / 1200; return sum * r / (1 - (1 + r) ** -360); }; assert.equal(Math.round(monthly(300000, 7)), 1996); assert.equal(Math.round(monthly(300000, 7) * 360 / 1000), 719); assert.equal(Math.round((monthly(300000, 7.25) - monthly(300000, 6.75)) / 10), 10);
  assert.match(last("we want to buy a house", "is a 6.5% rate good"), /^No, that's good/); assert.match(last("im buying a house", "is 8 percent high"), /^A bit high/); assert.equal(last("is 7 percent high"), null); assert.equal(last("how do i set up an escrow smart contract"), null);
  assert.match(last("how does a mortgage work", "whats escrow", "is 7 percent high", "what would it be for 250000 with 20 percent down"), /^At 7 percent: about \$1,330\.60 a month for 30 years[^]*a loan of \$200,000/); assert.match(last("how does a mortgage work", "$400k with 50k down at 6.5% for 15 years"), /^At 6\.5 percent: about \$3,0\d\d\.\d\d a month for 15 years/); assert.match(last("how does a mortgage work", "the house is 300000"), /did not name a rate/);
  assert.equal(last("how does a mortgage work", "remind me to send 250000 emails"), null); assert.equal(last("what would it be for 250000 with 20 percent down"), null);
  const later = firstTimes("is 7 percent high", ["how does a mortgage work"], { tag: "en-US", now: new Date(2027, 5, 1) }); assert.match(later, /^It depends on the week/); assert.doesNotMatch(later, /7\.21/);
  assert.equal(firstTimes("is 7 percent high", ["how does a mortgage work"], { tag: "de-DE", now: on }), null);
});

test("A grandmother who sent gift cards: the company on the card first", () => {
  const [news, cards, next] = talk("my grandma fell for a scam", "she sent them gift cards", "what do we do"); assert.match(news, /two quick questions[^]*How was it paid/); assert.equal(last("my grandma got scammed years ago"), null); assert.match(cards, /1\. \*\*Call the company on the gift card,\*\*[^]*receipt[^]*reportfraud\.ftc\.gov[^]*gentle with her/); assert.match(next, /^The call first[^]*Does she still have the card/);
  assert.match(last("my dad got scammed", "he wired them money"), /1\. \*\*Call the bank[^]*gentle with him/); assert.match(last("my dad got scammed", "he wired them money", "what should he do"), /^The call first[^]*the bank or the app/); assert.match(last("i got scammed", "what do i do"), /How was it paid[^]*don't be hard on yourself/);
  for (const other of ["whats the price of bitcoin", "my credit card was stolen", "i want a credit card", "i paid 1200 for rent", "I paid it yesterday"]) if (!/1200/.test(other)) assert.equal(last("my grandma fell for a scam", other), null, other);
  assert.equal(last("my grandma fell for a scam", "whats the weather", "play some music", "what should i do"), null);
});

test("Quitting with a plan, a friend gone quiet", () => {
  assert.match(last("i think i want to quit my job", "my boss is awful", "but i need the money"), /^Then quit in your head today/); assert.equal(last("i want to quit my job because my boss touched me", "what do i do"), null); assert.equal(last("my husband wants to quit his job", "what do i do"), null); assert.equal(last("i need the money"), null);
  assert.match(last("my best friend hasnt texted me back in a week", "i think shes mad at me", "should i text her again"), /^Yes, once[^]*call her once/); assert.match(last("my brother isnt answering my calls", "what do i say"), /^Something small[^]*call him once/); assert.equal(last("should i text her again"), null);
});

test("College, a proposal, a cat, a suspended son, a round birthday", () => {
  assert.match(last("my daughter is going to college", "im gonna miss her so much", "what should i give her"), /Letters to open when[^]*key to the house/); assert.doesNotMatch(last("my nephew is off to college next month", "any gift ideas"), /kitchen|key to/);
  const [, ideas, shy] = talk("i want to propose to my girlfriend", "any ideas", "shes shy"); assert.match(ideas, /Back to the start[^]*Does she like a big moment/); assert.match(shy, /^Then just the two of you/); assert.match(last("im going to propose to my boyfriend", "he hates attention"), /his favorite dinner/); assert.equal(last("she is quiet while she waits"), null);
  assert.match(last("im thinking of getting a cat", "i work all day", "is that mean"), /^No\. A grown cat/); assert.match(last("i want a kitten", "im gone all day", "would it be lonely"), /only be alone for a few hours/); assert.equal(last("i work all day", "is that mean"), null);
  assert.match(last("my son got suspended from school", "he hit another kid", "i dont know how to handle this"), /^First breathe[^]*You don't hit[^]*Schoolwork in the morning/); assert.doesNotMatch(last("my daughter got in trouble at school", "what do i do"), /no vacation/); assert.equal(last("my son got his license suspended", "what do i do"), null);
  const [, old, party] = talk("im turning 30 next week", "i feel so old", "what should i do for my birthday"); assert.match(old, /29 and a half/); assert.match(party, /30 small things while you're 30/); assert.equal(last("what should i do for my birthday"), null);
});

test("The app asks these readers, and plain sentences", () => {
  assert.match(quick("my grandma fell for a scam", "she sent them gift cards")[1], /company on the gift card/); assert.match(carriedAnswer("is that mean", ["im thinking of getting a cat", "i work all day"], { tag: "en-US" }), /^No\. A grown cat/);
  for (const line of [...talk("my kid got suspended", "what do i do"), ...talk("my kid is going to college", "what should i give them")].filter(Boolean)) { assert.doesNotMatch(line, /undefined|null|\bthey (?!always\b)\w+s\b|—/); }
});
