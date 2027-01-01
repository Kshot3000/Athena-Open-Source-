import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { MEETING, NOT_ALONE, whatNow } from "../ui/what-now.mjs";

const over = (reader, ...lines) => lines.map((line, at) => reader(line, lines.slice(Math.max(0, at - 4), at)));
const on = new Date(2027, 0, 1), talk = (...lines) => over((line, earlier) => whatNow(line, earlier, { tag: "en-US", now: on }), ...lines), last = (...lines) => talk(...lines).at(-1);
const quick = (...lines) => over((line, earlier) => parseQuickRequest(line, on, earlier.at(-1) ?? "", earlier, [], earlier), ...lines);

test("A lump goes to a doctor, and nobody says wait and see", () => {
  const wait = last("i found a lump", "im scared", "should i wait"); assert.match(wait, /^Don't wait, and don't panic[^]*today or tomorrow[^]*I found a lump/); assert.doesNotMatch(wait, /911|wait and see/);
  assert.match(last("i felt a lump in my breast", "is it cancer"), /^Nobody can tell from here[^]*In a breast every new lump/); assert.match(last("my wife found a lump", "what do we do"), /We found a lump/);
  for (const other of [["i have a lump in my gravy", "what do i do"], ["i bumped my head and i have a lump", "should i wait"], ["my dog has a lump", "should i wait"], ["what is it"], ["i found a lump", "whats the weather", "should i wait"]]) assert.equal(last(...other), null, other[0]);
});

test("A letter from the tax office is checked, a call is not believed", () => {
  assert.match(last("i got a tax letter from the irs", "it says i owe 800", "is it real"), /top right corner[^]*irs\.gov[^]*800-829-1040[^]*payment plan/); assert.match(last("the irs called me", "is it real"), /^Almost surely not[^]*Hang up/);
  assert.match(last("i got a letter from the irs", "it says CP14"), /^CP14 is the \*\*first bill[^]*payment plan/); assert.match(last("what is a cp2000 notice"), /not a bill yet[^]*by the date on the letter/); assert.match(last("what does cp12 mean"), /good news/); assert.equal(last("what is cp99"), null);
  assert.equal(last("is it real"), null); assert.equal(whatNow("is it real", ["i got a letter from the irs"], { tag: "de-DE", now: on }), null);
});

test("A toothache without insurance, a towed car", () => {
  assert.match(last("my tooth hurts", "its been 3 days", "i dont have insurance"), /hurt for days[^]*findahealthcenter\.hrsa\.gov[^]*dental school[^]*emergency room/); assert.equal(last("i dont have insurance"), null);
  const [, now, cost] = talk("my car got towed", "what do i do", "how much is that gonna cost"); assert.match(now, /Find out where it is[^]*normal[^]*not 911/); assert.match(cost, /grows \*\*every day\*\*[^]*Boston/); assert.equal(last("how much is that gonna cost"), null);
});

test("Meeting somebody from the internet: a grown-up, a child, a parent", () => {
  assert.equal(last("i met someone online", "he wants to meet", "is that safe"), MEETING); assert.equal(last("im 13 and i met a boy on discord", "he wants to meet me", "is that ok"), NOT_ALONE); assert.match(last("my daughter met a boy online", "he wants to meet her", "is that safe"), /^Not alone, and not without you[^]*Ask her tonight/);
  assert.equal(quick("i met someone online", "he wants to meet", "is that safe")[2].young, NOT_ALONE); assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /if\(childHere&&quickRequest\?\.young\)quickRequest\.answer=quickRequest\.young;/);
  assert.equal(last("i met my wife at work", "is that safe"), null);
});

test("A speech, a teenager's boyfriend, a party nobody wants", () => {
  assert.match(last("i have to give a speech at work", "im terrified", "any tips"), /first two sentences by heart/); assert.equal(last("im terrified", "any tips"), null);
  assert.match(last("my 15 year old has a boyfriend", "i dont like him", "should i say something"), /^Yes, but about what you \*see\*/); assert.match(last("my daughter has a new boyfriend", "i dont trust him", "what should i say"), /^Talk about what you[^]*who she may see/);
  assert.match(last("whats a good excuse to get out of a party", "its my cousins", "i just dont want to go"), /^That's reason enough/); assert.equal(last("i just dont want to go"), null);
});

test("A baby who wakes every hour, a balcony, putting things off", () => {
  assert.match(last("how do i get my baby to sleep", "shes 5 months", "she wakes up every hour"), /Put her down sleepy, but still awake[^]*on the back/); assert.match(last("my newborn is 3 weeks", "he wakes up every hour"), /^At 3 weeks that's still normal[^]*100\.4/); assert.equal(last("my dog is old", "he wakes up every hour"), null);
  assert.match(last("i only have a balcony", "what grows easy"), /3 to 5 hours[^]*Now in winter/); assert.doesNotMatch(whatNow("what grows easy", ["i only have a balcony"], { tag: "en-US", now: new Date(2027, 5, 1) }), /winter/); assert.match(last("i keep putting everything off"), /ridiculously small/);
  for (const text of [...talk("my kid has a boyfriend", "i dont like him", "what do i do"), ...talk("my baby is 6 months old", "the baby wakes up every hour")].filter(Boolean)) assert.doesNotMatch(text, /undefined|null|\bthey is\b|—/);
});
