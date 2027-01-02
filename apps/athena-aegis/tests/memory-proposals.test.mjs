// ATHENA-ALIVE-1 slice 2: proposed memory notes, kept only on a tap.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { proposeMemory, noteFromSentence, PROPOSAL_LABELS } from "../ui/memory-proposals.mjs";
import { MEMORY_LIMITS, planRemember } from "../ui/athena-memory.mjs";
import { ownerNameFromNotes } from "../ui/athena-greeting.mjs";

const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");

test("first-person facts and preferences become the owner's own sentence", () => {
  const cases = [
    ["My name is kyle.", "name", "My name is Kyle."],
    ["btw, call me Kyle", "name", "Call me Kyle."],
    ["I prefer short answers, thanks.", "preference", "I prefer short answers."],
    ["I'd rather you skip the preamble.", "preference", "I'd rather you skip the preamble."],
    ["Please always answer in British English.", "preference", "Always answer in British English."],
    ["I don't like it when you use emoji.", "preference", "I don't like it when you use emoji."],
    ["I'm a game developer.", "about", "I'm a game developer."],
    ["i live in Austin", "about", "I live in Austin."],
    ["I'm from Texas.", "about", "I'm from Texas."],
    ["My favourite colour is gold.", "about", "My favourite colour is gold."],
    ["I'm working on an Android launch.", "project", "I'm working on an Android launch."],
  ];
  for (const [text, kind, note] of cases) {
    assert.deepEqual(proposeMemory(text, []), { kind, note }, text);
  }
});

test("what stays true of the people and animals at home is offered, also from inside a question", () => {
  for (const [text, note] of [
    ["My daughter Mia is allergic to peanuts", "My daughter Mia is allergic to peanuts."],
    ["my son is allergic to eggs, what can I bake for his party?", "My son is allergic to eggs."],
    ["what can i cook for my daughter who is allergic to peanuts", "My daughter is allergic to peanuts."],
    ["give me a dessert for my wife who's lactose intolerant", "My wife is lactose intolerant."],
    ["dinner for my husband who can't eat gluten, something quick", "My husband can't eat gluten."],
    ["I'm allergic to nuts so what snack can I buy", "I'm allergic to nuts."],
    ["my wife's birthday is May 4", "My wife's birthday is May 4."], ["our dog is called Rex", "Our dog is called Rex."],
    ["My youngest son is 7 years old", "My youngest son is 7 years old."], ["my kids are 4 and 7", "My kids are 4 and 7."],
    ["i have type 2 diabetes", "I have type 2 diabetes."], ["I don't eat pork", "I don't eat pork."],
    ["we have two kids and a dog", "We have two kids and a dog."], ["our anniversary is June 12", "Our anniversary is June 12."],
  ]) assert.deepEqual(proposeMemory(text, []), { kind: "home", note }, text);
});

test("what is only so today, or only asked, is not offered", () => {
  for (const text of [
    "my son is sick", "my dog is barking", "My wife is mad at me", "my cat is a pain", "I have a headache", "I have a meeting at 3",
    "my husband is at work", "my kid has a test tomorrow", "I can't eat right now", "I'm 10 minutes away", "my son has a fever", "my daughter is 5 minutes late",
    "I have one kid home sick today", "i can't drink coffee this late", "my cat doesn't eat anymore", "my son won't eat his dinner",
    "is my son allergic to nuts", "can my dog have grapes", "what should I give my son who is sick?", "what do I say to my friend who is mad at me", "if my son is allergic to nuts what do I do",
  ]) assert.equal(proposeMemory(text, []), null, text);
});

test("a proposed name note is one the greeting can read", () => {
  const p = proposeMemory("my name is kyle", []);
  assert.equal(ownerNameFromNotes([{ text: p.note }]), "Kyle");
});

test("questions, hypotheticals, negations, passing states and chit-chat are not proposed", () => {
  for (const text of [
    "Do I prefer tea?", "What if I prefer short answers?", "My name is not Bob.",
    "I'm a bit tired today.", "I'm a little lost here.", "Hello there", "I like this answer",
    "Can you imagine I live in Rome", "Summarise this file.", "",
  ]) assert.equal(proposeMemory(text, []), null, text);
});

test("the first proposable sentence in a longer message is offered, one per message", () => {
  const p = proposeMemory("Can you summarise this? I am building a site for my shop. Also I live in Leeds.", []);
  assert.deepEqual(p, { kind: "project", note: "I am building a site for my shop." });
});

test("secrets and Aegis-flagged text are never proposed", () => {
  assert.equal(proposeMemory("My password is hunter2!x", []), null);
  assert.equal(proposeMemory("I prefer sk-abcdefghijklmnopqrstuvwxyz123456 keys", []), null);
  assert.equal(proposeMemory("I prefer short answers.", [], { findings: [{ rule: "x" }] }), null);
});

test("held, declined, full-memory and Aegis-mode cases are skipped", () => {
  const held = [{ text: "I prefer short answers." }];
  assert.equal(proposeMemory("I prefer short answers", held), null);
  assert.equal(proposeMemory("I prefer short answers", [], { declined: new Set(["I prefer short answers."]) }), null);
  // a declined note does not block a different sentence in the same message
  assert.deepEqual(proposeMemory("I prefer short answers. I live in Leeds.", [], { declined: ["I prefer short answers."] }),
    { kind: "about", note: "I live in Leeds." });
  const full = Array.from({ length: MEMORY_LIMITS.maxNotes }, (_, i) => ({ text: `Note ${i}.` }));
  assert.equal(proposeMemory("I live in Leeds.", full), null);
  assert.equal(proposeMemory("I live in Leeds.", [], { mode: "aegis" }), null);
});

test("over-long sentences are not proposed", () => {
  assert.equal(noteFromSentence("I prefer " + "very ".repeat(60) + "short answers"), null);
});

test("a proposed note passes planRemember unchanged", () => {
  const p = proposeMemory("I prefer short answers.", []);
  const plan = planRemember([], p.note);
  assert.equal(plan.reason, "stored");
  assert.equal(plan.notes[0].text, p.note);
});

test("app.js stores a proposal only through planTold (planRemember's own checks) on Remember, and never persists proposals", () => {
  assert.match(appJs, /import \{ proposeMemory, PROPOSAL_LABELS \} from "\.\/memory-proposals\.mjs"/);
  const row = appJs.slice(appJs.indexOf("function memoryProposalRow"), appJs.indexOf("function regenerate"));
  assert.match(row, /planTold\(state\.memory,p\.note,\{findings:screenInput\(p\.note\),old:p\.old\}\)/);
  assert.match(row, /declinedProposals\.add/);
  assert.match(appJs, /proposeMemory\(wellSpelled\(whoSaid\(content,t\)\|\|content\),state\.memory,\{findings:screenInput\(content\)/);
  const store = readFileSync(new URL("../ui/conversation-store.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(store, /memoryProposal/);
  assert.equal(PROPOSAL_LABELS.keep, "Remember");
});
test("who has what and who owes whom is offered as a note, what is settled is not", () => {
  assert.equal(noteFromSentence("I lent my ladder to Steve")?.note, "I lent my ladder to Steve."); assert.equal(noteFromSentence("Dave owes me 20 dollars")?.note, "Dave owes me 20 dollars.");
  for (const said of ["Dave paid me back", "life owes me nothing", "who has my ladder?"]) assert.equal(noteFromSentence(said), null, said);
});

test("A note leaves out the little words at the end", () => {
  assert.equal(noteFromSentence("i have two kids and a job though")?.note, "I have two kids and a job."); assert.equal(noteFromSentence("I have two dogs lol")?.note, "I have two dogs.");
});
