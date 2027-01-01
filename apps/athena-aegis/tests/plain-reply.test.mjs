import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { justTells, onlyTells, plainReply } from "../ui/plain-reply.mjs";

test("PLAIN-REPLY-1: the wrong yes-or-no question goes, and one that fits comes", () => {
  // All from the real 2B, 2027-01-01.
  assert.equal(plainReply("Oh no, that sounds like a tough loss. Did you win the trophy? I hope you get some ice cream to celebrate.", "my team lost the final"), "Oh no, that sounds like a tough loss. How are you doing with it?");
  assert.equal(plainReply("Ouch. That must have been hard for you. Did she miss you?", "my sister moved to spain last month"), "Ouch. That must have been hard for you. How are you doing with it?");
  assert.equal(plainReply("Welcome home, Sam. That sounds like a big step for your son. Did you tell him about the schedule?", "my son starts kindergarten on monday"), "That sounds like a big step for your son.");
  assert.equal(plainReply("Ouch. What set that off? Did she move far away?", "my sister moved to spain last month"), "Ouch. How are you doing with it?");
  assert.equal(plainReply("Ouch. What set that off? Did he do something specific?", "i had a fight with my dad"), "Ouch. What set that off?", "her own open question stays");
  assert.equal(plainReply("Don't worry. Did you find it?", "i quit smoking 3 weeks ago"), "Well, look at that! How does it feel?");
});
test("she doesn't ask the same again, and after two questions she only listens", () => {
  const first = plainReply("That sounds hard. Did she call?", "my friend is mad at me"), next = plainReply("That's a lot. Did she call?", "she yelled at me", [first]);
  assert.match(first, /How are you doing with it\?$/); assert.doesNotMatch(next, /How are you doing with it/); assert.match(next, /\?$/);
  assert.equal(plainReply("That's rough. Is she okay?", "i cried all day", [first, next]), "That's rough.");
});
test("while she writes, only whole sentences show, and nothing that goes again", () => {
  const all = "Ouch. That hurts. Did she miss you?";
  let shown = "";
  for (let n = 1; n <= all.length; n++) { const now = plainReply(all.slice(0, n), "my sister moved to spain", [], { done: false }); assert.ok(now.startsWith(shown), now); shown = now; }
  assert.ok(plainReply(all, "my sister moved to spain").startsWith(shown));
});
test("only for a line that tells, with nothing asked just before it", () => {
  for (const said of ["my team lost the final", "by one point", "im not", "hes excited", "I had a fight with my dad", "the kids are coming"]) assert.ok(onlyTells(said), said);
  for (const said of ["what should I cook", "open the weather", "I'm bored", "im hungry", "thanks", "ok thank you", "tell me a joke", "I can't find my keys", "is it cold", "that's wrong", "you're funny", "I don't know what to do", "really?", "set a timer"]) assert.ok(!onlyTells(said), said);
  assert.ok(justTells("we have a small apartment", ["we got a dog"])); assert.ok(!justTells("we have a small apartment", ["should I get a dog"]));
  assert.ok(justTells("she leaves friday", ["my sister moves away", "thanks"]));
});
test("a list, a letter and a long answer stay as they are", () => {
  for (const text of ["Try this:\n- Call her.\n- Did you write?", "Say: \"Are you free on Sunday?\"", "", "Long. ".repeat(140)]) assert.equal(plainReply(text, "my friend is mad at me"), text);
});
test("the phone's small model only", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /const tells=platform==="android"&&language==="en"[^\n]*justTells\(content,ownLines\)/);
  assert.match(app, /namesOnce\(toldReply\(/);
});
