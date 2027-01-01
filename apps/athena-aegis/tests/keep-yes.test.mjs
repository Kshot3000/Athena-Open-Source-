import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keepsOffer, yesMeansKeep } from "../ui/note-say.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { fittingMeals, tableRules, withNoteDiet } from "../ui/note-diet.mjs";
import { promisedNote, stillSo } from "../ui/note-truth.mjs";
import { parseToldAsk } from "../ui/told.mjs";
import { afterOldPage } from "../ui/model-bridge.js";
import { weekdayOfThat } from "../ui/quick-next.mjs";

test("KEEP-YES-1: her offer to keep a note takes a yes or a no", () => {
  for (const said of ["yes", "Yes please", "sure", "ok", "yes, keep it", "remember that", "please save it", "sí", "oui", "ja", "sim"]) assert.equal(keepsOffer(said, true), "yes", said);
  for (const said of ["no", "no thanks", "nope", "don't keep that", "nein", "no gracias"]) assert.equal(keepsOffer(said, true), "no", said);
  for (const said of ["yes", "no", "ok", "sure"]) assert.equal(keepsOffer(said, false), "", "another question stood at the end: " + said);
  assert.equal(keepsOffer("remember it", false), "yes"); assert.equal(keepsOffer("don't remember that"), "no");
  for (const said of ["yes I like it there", "no I work days", "what", "ok what should I cook", "remember when we met", "save it to my list"]) assert.equal(keepsOffer(said, true), "", said);
});
test("a question by rote goes from beside the offer", () => assert.equal(promisedNote("I will remember that. Would you like me to help with anything else?").rest, ""));
test("the offer is a question, in every language, and app.js takes the answer", () => {
  const read = name => readFileSync(new URL("../ui/" + name, import.meta.url), "utf8"), app = read("app.js"), ask = /const KEEP_ASK="([^"]+)"/.exec(app)[1];
  assert.match(ask, /^Shall I keep that\? Say yes/); assert.match(app, /offer\?keepsOffer\(content,offer\.asked\)/);
  for (const code of ["es", "it", "pt", "fr", "de"]) for (const line of [ask, "All right, I won’t keep it."]) assert.ok(read(`lang/${code}.mjs`).includes(`"${line}": "`), code + " " + line);
});
test("DAY-SLEEP-1: somebody who works nights gets help for sleeping by day", () => {
  const known = [{ text: "I work night shifts at the hospital.", from: "note" }], day = new Date(2027, 0, 4, 11), night = new Date(2027, 0, 4, 23);
  const ask = (said, k = [], now = day) => parseQuickRequest(said, now, "", [], k)?.answer ?? "";
  for (const said of ["I can't sleep during the day", "I can't sleep", "how do I sleep after a night shift"]) assert.match(ask(said, known), /^Working nights/, said);
  assert.match(ask("I work nights and I can't sleep"), /^Working nights/);
  for (const [said, k, now] of [["I can't sleep", known, night], ["I can't sleep", [], day], ["I can't sleep during the day", [{ text: "I don't work night shifts anymore." }], day]]) assert.match(ask(said, k, now), /don't force it/, said);
  assert.ok(!/^Working nights/.test(ask("my baby won't sleep during the day", known)));
});
test("NOTE-DIET-1: what the people at the table don't eat stands beside a question about meals", () => {
  const notes = ["My name is Dave.", "My wife carol is vegetarian.", "I hate mushrooms.", "My son Ben doesn't like onions.", "My boss is vegan.", "My daughter Lily hates Mondays."].map(text => ({ text }));
  const rules = (ask, told = []) => tableRules(ask, notes, told).join(" / ");
  assert.equal(rules("what should I cook for Carol tonight"), "My wife carol is vegetarian");
  assert.equal(rules("what should I cook for her", ["carol eats fish now"]), "My wife carol is vegetarian / carol eats fish now");
  assert.equal(rules("what should I cook tonight"), "My wife carol is vegetarian / I hate mushrooms / My son Ben doesn't like onions");
  assert.equal(rules("dinner ideas for just me"), "I hate mushrooms"); assert.equal(rules("what should I cook for my boss"), "My boss is vegan");
  for (const ask of ["how long does chicken keep in the fridge", "recipe for lasagna", "what does my dog eat", "what should I cook for 10 people", "what should I wear", "what food should I bring to a potluck"]) assert.equal(rules(ask), "", ask);
  const sent = withNoteDiet([{ role: "user", content: "carol eats fish now" }, { role: "user", content: "what should I cook for her" }], "what should I cook for her", notes).at(-1).content;
  assert.match(sent, /^what should I cook for her\n\n\([^]*or fish, and nothing else from an animal/);
});
test("STILL-SO-1: what is no longer so goes, and the newest word about a job counts", () => {
  const facts = (...lines) => lines.map((text, i) => ({ text, ts: new Date(2026, 11, i + 1).toISOString() })), now = new Date(2027, 0, 4);
  const job = (...lines) => parseToldAsk("do you remember where i work", facts(...lines), now)?.answer ?? "", left = (...lines) => stillSo(facts(...lines)).map(f => f.text);
  const old = "I work night shifts at the hospital", gone = "I don't work at the hospital anymore";
  assert.match(job(old), /^You work night shifts at the hospital\./); assert.match(job(old, gone), /^You don't work at the hospital anymore\.[^]*haven't told me yet\.$/);
  assert.match(job(old, gone, "I start at a bakery on monday"), /^You start at a bakery on Monday\./); assert.match(job(gone, "I work at a school"), /^You work at a school/);
  assert.match(job("I work at a bakery", "I don't work nights anymore"), /^You work at a bakery/);
  assert.deepEqual(left(old, gone), [gone]); assert.deepEqual(left("I work at a bakery", "I don't work nights anymore"), ["I work at a bakery", "I don't work nights anymore"]);
  assert.deepEqual(left("I don't eat meat anymore", "I eat meat every day"), ["I don't eat meat anymore", "I eat meat every day"]);
});
test("THAT-DAY-1: the weekday of the one date she just named", () => {
  const now = new Date(2027, 0, 1);
  assert.equal(weekdayOfThat("what day of the week is that", "Your anniversary is March 12. The next one is a Friday, in 70 days.", now), "A Friday: March 12, 2027.");
  assert.equal(weekdayOfThat("what day is that", "It falls on July 4, 2028.", now), "A Tuesday: July 4, 2028.");
  assert.equal(weekdayOfThat("what day is that", "March 12 or April 3.", now), null); assert.equal(weekdayOfThat("what day is it", "March 12.", now), null);
});
test("KNOW-ME-1: do you remember me", () => {
  const facts = ["My name is Dave.", "My wife Carol is vegetarian.", "I work night shifts at the hospital.", "I hate mondays"].map((text, i) => ({ text, ts: new Date(2026, 11, i + 1).toISOString() }));
  const ask = (said, known) => parseToldAsk(said, known, new Date(2027, 0, 4))?.answer;
  assert.match(ask("do you remember me?", facts), /^Of course, Dave\. You told me: “I work night shifts at the hospital\.” And: “My wife Carol is vegetarian\.”/);
  assert.match(ask("do you remember me", []), /^Not yet/); assert.equal(ask("do you remember me telling you about my boss", facts), undefined);
});
test("a yes means the note where nothing else was asked that a yes would answer", () => {
  const ask = "Shall I keep that? Say yes, or press Remember under your message.";
  for (const said of ["Nice. " + ask, "That explains the night sky. How's work going?", "Nice. What are their names?", "It's only January now."]) assert.ok(yesMeansKeep(said, ask), said);
  for (const said of ["Would you like a recipe?", "Nice. How about a game of chess?", "What shall it be, tea or coffee?", "Do you like it there? What do you do?"]) assert.ok(!yesMeansKeep(said, ask), said);
});
test("FREE-START-2: the first message waits for the answer of a page that is gone", async () => {
  let asked = 0; const busy = () => { if (++asked < 3) throw new Error("Finish or cancel the current generation first"); return "hello"; };
  assert.equal(await afterOldPage(busy, { wait: 1 }), "hello"); assert.equal(asked, 3);
  asked = 0; await assert.rejects(afterOldPage(busy, { wait: 1, since: 0 }), /current generation/); assert.equal(asked, 1, "later it is a real answer that runs");
  await assert.rejects(afterOldPage(() => { throw new Error("no model"); }, { wait: 1 }), /no model/);
});
test("a meal that doesn't fit leaves her list", () => {
  const list = "- Quick salmon with lemon.\n- Pasta with white beans.\n- Roasted chicken with potatoes, not this one.\n- Chicken-free bolognese with lentils.\n\nWhich one?";
  assert.equal(fittingMeals(list, ["My wife Carol is vegetarian", "Carol eats fish now"]), list.replace("- Roasted chicken with potatoes, not this one.\n", ""));
  assert.equal(fittingMeals(list, ["My wife Carol is vegetarian"]), "- Pasta with white beans.\n- Chicken-free bolognese with lentils.\n\nWhich one?");
  assert.equal(fittingMeals(list, ["I hate mushrooms"]), list); assert.equal(fittingMeals("- Roast beef.\n- Ham.", ["I am vegetarian"]), "- Roast beef.\n- Ham.");
  assert.equal(fittingMeals("1. Beef stew\n2. Soup\n3. Veggie sausage rolls", ["I'm vegetarian"]), "1. Soup\n2. Veggie sausage rolls");
  assert.equal(promisedNote("Remember that, and it's saved. I will remember that.")?.rest, "");
});
