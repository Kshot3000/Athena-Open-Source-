// TOLD-LIFE-1: what was told in one chat is there in the next: a cat's name, where a friend lives, a job.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recallReply } from "../ui/athena-memory.mjs";
import { toldBesides } from "../ui/memory-proposals.mjs";
import { parseToldAsk } from "../ui/told.mjs";

const NOW = new Date(2027, 0, 1, 14), facts = (...lines) => lines.map((text, at) => ({ text, ts: new Date(2026, 11, 29 + at % 2, 9, 5).getTime() + at }));
const LIFE = facts("my son Ben starts kindergarten on monday", "we adopted a cat, her name is Olive", "I take blood pressure pills every morning", "my knee surgery is on march 12", "I work nights at the hospital", "my best friend Carla moved to Denver last month",
  "my boss is called Linda", "I drive a 2015 Honda Civic", "Our dog is called Rex.", "my sister Maria lives in Austin", "we live in Columbus, Ohio");
const ask = (said, told = LIFE) => parseToldAsk(said, told, NOW)?.answer ?? null;

test("names, homes, work, pills and days are read from what was told", () => {
  for (const [said, want] of [["what's my cat's name", /^Your cat's name is Olive\. You told me that on \w+, December/], ["what is my cat called?", /Olive/], ["do you remember the name of my dog", /Rex/], ["what's the name of my dog", /Rex/], ["what's my boss's name", /Linda/],
    ["where does Carla live", /^Carla lives in Denver\./], ["where does my best friend live now", /^Your best friend Carla lives in Denver\./], ["where does my sister live", /Austin/], ["who is Carla", /^Carla is your best friend\./], ["where do I live", /^You live in Columbus, Ohio\./],
    ["what do I do for work", /^You work nights at the hospital\./], ["where do I work", /hospital/], ["which pills do I take", /“I take blood pressure pills every morning\.”.*ask your pharmacist/], ["what car do I drive", /2015 Honda Civic/],
    ["when is my surgery", /“My knee surgery is on march 12\.”/], ["when does Ben start kindergarten", /December \d+.*: “My son Ben starts kindergarten on Monday\.”/]]) assert.match(ask(said) ?? "", want, said);
});
test("she doesn't pick, guess or read back what is over", () => {
  const two = facts("my sister Maria lives in Austin", "my sister Eva lives in Boston");
  assert.equal(ask("where does my sister live", two), null); assert.match(ask("where does Eva live", two), /Boston/);
  assert.match(ask("what's my cat's name", facts("we have a cat named Tom", "we adopted a cat, her name is Olive")), /^You told me about Olive and Tom\. The last one, Olive,/);
  assert.equal(ask("what do I do for work", facts("I work at Target", "I lost my job")), null); assert.equal(ask("what's my cat's name", facts("maybe I get a cat named Tom", "should I call my cat Tom?")), null);
  assert.equal(ask("when is my surgery", facts("remind me of my surgery on monday")), null); assert.equal(ask("when is my surgery", facts("I'm scared of my surgery")), null);
  for (const said of ["who is Beyonce", "where does Santa live", "what's a good cat's name", "what is my horoscope", "when is the next full moon", "who is my congressman"]) assert.equal(ask(said), null, said);
});
test("what was said in other chats is read also without the file for meaning", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /function syncMeaning\(delay=1200\)\{\n  clearTimeout/); assert.match(app, /if\(meaning\.available\)void meaning\.learn/); assert.ok(!/\$\("earlier-chats"\)\.disabled/.test(app));
});
test("what she knows about somebody, and about the owner, counts what was said in chats", () => {
  const told = facts("my best friend Carla moved to Denver", "Carla has two boys", "what should I get Carla?", "we adopted a cat, her name is Olive", "Olive sleeps all day");
  const carla = ask("what did I tell you about Carla", told); assert.match(carla, /moved to Denver/); assert.match(carla, /two boys/); assert.ok(!/should I get/.test(carla));
  const cat = ask("what do you know about my cat", told); assert.match(cat, /her name is Olive/); assert.match(cat, /sleeps all day/); assert.equal(ask("what do you know about Rome", told), null);
  const besides = toldBesides([{ text: "I work nights at the hospital." }], LIFE); assert.ok(besides.includes("Our cat is called Olive.")); assert.ok(!besides.includes("I work nights at the hospital.")); assert.equal(besides.length, 6);
  assert.match(recallReply([], { told: besides }), /^I hold no notes yet, but you told me this in our chats:\n- /); assert.match(recallReply([{ text: "A." }], { told: ["B."] }), /^I hold 1 note.*\n- A\.\n\nYou also told me in our chats:\n- B\./); assert.match(recallReply([]), /I hold nothing yet/);
});
