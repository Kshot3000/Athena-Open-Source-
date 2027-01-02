// WHO-IS-HE-1: "his name is biscuit" is told about the dog of the line before (ui/note-truth.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { saysWho } from "../ui/note-truth.mjs";
import { proposeMemory } from "../ui/memory-proposals.mjs";
import { earlierStatements } from "../ui/earlier-chats.mjs";
import { parseToldAsk } from "../ui/told.mjs";

test("a name, an age or an allergy goes to the one who was spoken of", () => {
  for (const [lines, said, want, asked] of [
    [["my dog sat on my feet", "it was so sweet"], "his name is biscuit", "My dog's name is Biscuit."],
    [["my dog sat on my feet"], "biscuit", "My dog's name is Biscuit.", "Aww, how sweet. What's his name?"],
    [["we got a puppy"], "we named her nora", "Our dog's name is Nora."],
    [["i have a son"], "he's allergic to eggs", "My son is allergic to eggs."],
    [["my daughter Mia is home"], "she's allergic to peanuts", "My daughter Mia is allergic to peanuts."],
    [["my sister is coming"], "her birthday is may 3", "My sister's birthday is May 3."],
    [["my dad called"], "he's a mechanic", "My dad is a mechanic."],
    [["I have to call my mom"], "she's 81", "My mom is 81."],
  ]) assert.equal(proposeMemory(saysWho(said, lines, asked))?.note, want, said);
});

test("where it is a guess, nothing is offered", () => {
  for (const [lines, said, asked] of [
    [["my neighbor has a dog"], "his name is rex"], [["my husband and my son left"], "he's 7"], [["my boss is great", "i saw tom hanks"], "he's 70"],
    [["my dog died"], "his name is max"], [["my dog is silly"], "he's a good boy"], [["my dog is silly"], "his name is funny"], [["should i get a dog"], "his name is rex"],
    [["my wife is home"], "he's 7"], [["my sister just had a baby"], "she's allergic to milk"], [["my daughter's teacher called"], "she's vegan"],
    [["my son is home", "i watched a movie about the war last night"], "he's 7"], [["my dog ran off"], "no", "What's his name?"], [["my dog ran off"], "biscuit", "Do you want a snack?"], [[], "his name is rex"],
  ]) assert.equal(saysWho(said, lines, asked), "", `${lines} / ${said}`);
  for (const said of ["his birthday is may 3", "her birthday is June 9"]) assert.equal(proposeMemory(said), null, said);
});

test("in the next chat she knows the dog's name", () => {
  const ts = Date.UTC(2027, 0, 1), threads = [{ id: "a", title: "x", messages: [{ role: "user", content: "my dog sat on my feet", ts }, { role: "assistant", content: "That is sweet. What's his name?", ts }, { role: "user", content: "biscuit", ts }] }];
  const facts = earlierStatements(threads);
  assert.ok(facts.some(fact => fact.text === "My dog's name is Biscuit"));
  assert.match(parseToldAsk("what's my dog's name", facts, new Date(ts + 9e7)).answer, /^Your dog's name is Biscuit\./);
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.equal(app.split("whoSaid(content,t)||content").length, 3);
});
