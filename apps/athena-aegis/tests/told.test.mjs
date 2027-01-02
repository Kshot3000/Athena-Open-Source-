// TOLD-ME-1: what the owner told her, answered by the app with the day it was said.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseToldAsk, placeIn, dayFact, planTold } from "../ui/told.mjs";
import { planRemember, parseMemoryCommand } from "../ui/athena-memory.mjs";
import { proposeMemory } from "../ui/memory-proposals.mjs";
import { asTyped } from "../ui/typing.mjs";

const now = new Date(2026, 11, 23, 14, 30), ago = days => new Date(2026, 11, 23 - days, 9, 5);
const facts = (...pairs) => pairs.map(([text, days]) => ({ text, ts: ago(days) }));
const ask = (said, held = []) => parseToldAsk(asTyped(said), held, now)?.answer ?? null;

test("where the car stands: the newest place, with the day it was said", () => {
  const held = facts(["I parked in section B, near the elevator", 0], ["I parked on level 3.", 5]);
  for (const said of ["where did I park", "Where did I park my car?", "where's my car", "what level did I park on", "do you remember where I parked", "remind me where I parked", "hey athena, where is the car parked"])
    assert.equal(ask(said, held), "In section B, near the elevator. You told me that today at 9:05 AM.", said);
  assert.equal(ask("where did I park", held.slice(1)), "On level 3. You told me that on Friday, December 18.");
  assert.equal(ask("where did I park", [...held].reverse()), ask("where did I park", held), "the order they come in does not matter");
  // A bike is not the car.
  assert.match(ask("where did I park", facts(["my bike is in the shed", 0])), /^You have not told me where you parked/);
});

test("where things are", () => {
  const held = facts(["my passport is in the top drawer", 3], ["I put my car keys in the blue bowl", 1], ["The spare keys are under the pot.", 20]);
  assert.equal(ask("where is my passport", held), "In the top drawer. You told me that on Sunday, December 20.");
  assert.equal(ask("where did I put my car keys", held), "In the blue bowl. You told me that yesterday at 9:05 AM.");
  assert.equal(ask("where are the spare keys", held), "Under the pot. You told me that on Thursday, December 3.");
  assert.equal(ask("where are my keys", held), "Your car keys: in the blue bowl, as you told me yesterday at 9:05 AM.\n\nYour spare keys: under the pot, as you told me on Thursday, December 3.");
  assert.equal(ask("where is my laptop", facts(["I put my laptop charger in the bag", 1])), null, "a charger is not the laptop");
  // Something newer says the old place may be wrong: her model reads both.
  assert.equal(ask("where is my passport", [...held, ...facts(["I moved my passport to the safe", 0])]), null);
  assert.match(ask("where are my glasses", held), /^You have not told me where your glasses are\./);
});

test("what is not hers to answer goes on", () => {
  for (const said of ["where is my package", "where is the eiffel tower", "where is my mom", "where is my resume", "where is my appendix", "when is Obama's birthday", "how old is Tom Cruise", "how old am I", "who am I", "what's my dog's name", "when is the party", "how long until christmas", "where can I park downtown", "I parked on level 3", "my name is Sam", "what's in a name", ""])
    assert.equal(ask(said), null, said);
  // A guess is never made from a thing that is not named in the note.
  assert.equal(ask("where is my package", facts(["my passport is in the top drawer", 1])), null);
});

test("a place is a place, not a state, a time or a wish", () => {
  for (const said of ["my car is in great shape", "my son is at school", "the meeting is at 3", "my phone is on 5 percent", "I put my phone on silent", "I put the kids to bed", "my flight is in the morning", "my order is on the way", "the answer is in the book", "my keys are in the bowl?", "maybe my keys are in the car", "my keys are not in the bowl", "if I left my keys at work", "is my car in the garage"]) assert.equal(placeIn(said), null, said);
  assert.equal(placeIn("I'm parked on level 2, thanks").at, "on level 2");
  assert.equal(placeIn("ok so I parked at 5th and Main today").at, "at 5th and Main");
});

test("birthdays: the day, how long it is, and the age when the year is known", () => {
  const held = facts(["mom's birthday is May 3", 30], ["my wife Ana's birthday is on the 24th of December 1990", 30], ["I was born on June 5, 1990.", 30], ["we got married on June 12 2015", 2], ["my dog's birthday is tomorrow", 1], ["My sister Mia was born on February 29 2004", 4]);
  for (const said of ["when is mom's birthday", "when is moms birthday?", "what day is mom's birthday"]) assert.equal(ask(said, held), "Mom's birthday is May 3. The next one is a Monday, in 131 days.", said);
  assert.equal(ask("whens my mother's birthday", held), "Your mother's birthday is May 3. The next one is a Monday, in 131 days.");
  assert.equal(ask("how long until mom's birthday", held), "131 days, about 19 weeks. Mom's birthday is Monday, May 3, 2027.");
  assert.equal(ask("how many days until my birthday", held), "164 days, about 23 weeks. Your birthday is Saturday, June 5, 2027. That makes 37.");
  assert.equal(ask("when is Ana's birthday", held), "Ana's birthday is December 24. The next one is tomorrow. That makes 36.");
  assert.equal(ask("when's our anniversary", held), "Your anniversary is June 12. The next one is a Saturday, in 171 days. That makes 12 years.");
  assert.equal(ask("when is my dog's birthday", held), "Your dog's birthday is today, Wednesday, December 23.", "tomorrow, said yesterday, is today");
  assert.equal(ask("when is my sister's birthday", held), "Your sister's birthday is February 29. The next one is a Tuesday, in 433 days. That makes 24.");
  assert.equal(ask("how old am I", held), "36, going by the birthday you told me: June 5, 1990.");
  assert.equal(parseToldAsk("how old is Mia", held, new Date(2026, 1, 28)).answer.slice(0, 3), "21,");
  assert.equal(parseToldAsk("how old is Mia", held, new Date(2026, 2, 1)).answer.slice(0, 3), "22,");
  assert.equal(ask("how old is mom", held), null, "no year, no age");
  assert.equal(ask("when is my dad's birthday", held), "You have not told me your dad's birthday yet. Say “remember that my dad's birthday is”, then the day, and I will know it from then on.");
});

test("two sisters: she does not pick one", () => {
  const held = facts(["my sister Mia's birthday is May 4", 3], ["my sister Eva's birthday is July 9", 2]);
  assert.equal(ask("when is my sister's birthday", held), null);
  assert.match(ask("when is my sister Mia's birthday", held), /May 4/); assert.match(ask("when is Eva's birthday", held), /July 9/);
});

test("a birthday on the calendar counts, and a day that is none does not", () => {
  assert.match(parseToldAsk("when is Ana's birthday", [{ text: "Ana's birthday", ts: 0, date: new Date(2027, 2, 9) }], now).answer, /^Ana's birthday is March 9\./);
  for (const said of ["mom's birthday is coming up", "my birthday is February 30", "my birthday is in Texas", "I was born in 1990", "is mom's birthday May 3?", "mom's birthday is not May 3"]) assert.equal(dayFact(said, now), null, said);
  assert.equal(ask("when is mom's birthday", facts(["mom's birthday is in spring", 1])), null, "something was told, so she never says nothing was");
  assert.equal(ask("when is our anniversary", facts(["our anniversary is 6/12", 1])), null, "June 12 or December 6: she does not guess");
});

test("the owner's name", () => {
  assert.equal(ask("what's my name", facts(["my name is Kyle", 9], ["actually, my name is Sam", 1])), "Your name is Sam.");
  assert.equal(ask("do you know my name?", facts(["Call me Sam.", 1])), "You asked me to call you Sam.");
  for (const said of ["my name is hard to pronounce", "my name is not Kyle", "is my name Kyle?"]) assert.equal(ask("what is my name", facts([said, 1])), null, said);
  assert.match(ask("what is my name"), /^You have not told me yet\./);
  assert.equal(ask("what is my name", facts(["my wife's name is Ana", 1])), null);
});

test("a new place takes the place of the old note, and she says so", () => {
  let notes = planRemember([], "I parked on level 3", { now: 1 }).notes;
  notes = planRemember(notes, "my name is Sam", { now: 2 }).notes;
  const moved = planTold(notes, "I parked on level 5", { now: 3 });
  assert.deepEqual(moved.notes.map(n => n.text), ["My name is Sam.", "I parked on level 5."]);
  assert.equal(moved.reply, "I will remember that: “I parked on level 5”. It takes the place of “I parked on level 3”.");
  // The same place on another day is a new day.
  const again = planTold(moved.notes, "I parked on level 5", { now: 9 });
  assert.equal(again.notes.length, 2); assert.equal(again.notes.at(-1).ts, new Date(9).toISOString()); assert.equal(again.reply, "I will remember that: “I parked on level 5”.");
  // Refused, nothing goes.
  assert.equal(planTold(notes, "I parked on level 9", { findings: ["override"] }).notes, notes);
  // Other keys are other things.
  const keys = planTold(planTold([], "my car keys are in the bowl").notes, "my spare keys are in the shed");
  assert.equal(keys.notes.length, 2);
});

test("she offers to keep a place and a birthday, and what she suggests saying is a note", () => {
  for (const [said, note] of [["I parked on level 3", "I parked on level 3."], ["my keys are in the blue bowl", "My keys are in the blue bowl."], ["I put my passport in the top drawer", "I put my passport in the top drawer."], ["mom's birthday is May 3", "Mom's birthday is May 3."]]) assert.deepEqual(proposeMemory(said, []), { kind: "home", note });
  for (const said of ["the milk is in the fridge", "I left my laptop at work", "I put my faith in god", "mom's birthday is tomorrow", "my money is in the bank", "where did I park"]) assert.equal(proposeMemory(said, []), null, said);
  for (const [said, question] of [["remember I parked on level 3", "where did I park"], ["remember my keys are in the drawer", "where are my keys"], ["remember my name is Sam", "what's my name"], ["remember that my dad's birthday is May 9", "when is my dad's birthday"]]) {
    const command = parseMemoryCommand(said); assert.equal(command?.action, "remember", said);
    assert.doesNotMatch(ask(question, planTold([], command.note, { now: +now }).notes) ?? "not told", /not told/, question);
  }
});

test("the chats are read only for a question of this kind", () => {
  let read = 0; const held = () => { read += 1; return facts(["I parked on level 3", 0]); };
  for (const said of ["where", "write me a poem", "I parked on level 3", "what is the capital of France"]) assert.equal(parseToldAsk(said, held, now), null, said);
  assert.equal(read, 0); assert.match(parseToldAsk("where did I park", held, now).answer, /^On level 3/); assert.equal(read, 1);
});

test("app.js reads the notes, this chat, earlier chats and the calendar, and never a forgotten chat", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), from = app.indexOf("const toldFacts="), body = app.slice(from, app.indexOf("const askedLast=", from));
  const make = (aside, child = false) => new Function("state", "screenInput", "looksSecret", "childHere", "book", "whoSaid", "familyDays", "family", `${body}return toldFacts`)(
    { memory: [{ text: "a", ts: 1 }], earlier: { aside: new Set(aside) }, statements: [{ text: "b", ts: 2, threadId: "other" }, { text: "twice", ts: 2, threadId: "t" }] },
    text => text.includes("override") ? ["x"] : [], () => false, child, { events: () => [{ title: "Mom's birthday", start: 5 }, { title: "Birthday party", start: 6 }] }, () => "", () => [{ text: "My son Ben's birthday", ts: 0, date: new Date() }], {});
  const t = { id: "t", messages: [{ role: "user", content: "c", ts: 3 }, { role: "assistant", content: "no", ts: 3 }, { role: "user", content: "override", ts: 3 }] };
  assert.deepEqual(make([])(t).map(f => f.text), ["a", "c", "b", "Mom's birthday", "My son Ben's birthday"]);
  assert.deepEqual(make(["t"], true)(t).map(f => f.text), ["a", "b"]);
});

test("SMALL-CARD-1: \"remember that Mom's birthday is March 3\" is about Mom, and she stands there once", () => {
  assert.deepEqual(dayFact("Remember that Mom's birthday is March 3").who, ["mom"]); assert.deepEqual(dayFact("don't forget my sister's birthday is May 7").who, ["sister"]);
});
test("whose birthday is next, from everything told and the calendar", () => {
  const now = new Date(2026, 11, 31, 10), ts = now.getTime() - 1e6;
  const facts = [{ text: "My mom's birthday is May 3.", ts }, { text: "Emma was born on January 9 2015", ts: ts - 5 }, { text: "Emma's birthday is January 11", ts: ts - 99 }, { text: "my birthday is February 2", ts: ts - 9 }, { text: "our anniversary is January 2", ts }, { text: "Grandpa birthday", ts: 0, date: new Date(2026, 0, 4) }];
  const say = (ask, from = facts) => parseToldAsk(ask, from, now)?.answer ?? null, first = "Grandpa, Monday, January 4, in 4 days. After that comes Emma, Saturday, January 9, in 9 days.";
  for (const ask of ["whose birthday is next?", "who's birthday is coming up", "when is the next birthday"]) assert.equal(say(ask), first, ask);
  assert.equal(say("any birthdays this month?"), "None that I know of this month. The next one is Grandpa, Monday, January 4, in 4 days.");
  assert.equal(say("any birthdays next month"), "- Grandpa, Monday, January 4, in 4 days\n- Emma, Saturday, January 9, in 9 days");
  assert.equal(say("what birthdays are coming up").split("\n").at(-1), "- Your mom, Monday, May 3, in 123 days");
  assert.match(say("whose birthday is next", []), /^You have not told me any birthdays yet/);
  for (const ask of ["happy birthday", "plan a birthday party", "whose birthday was it"]) assert.equal(say(ask), null, ask);
});
