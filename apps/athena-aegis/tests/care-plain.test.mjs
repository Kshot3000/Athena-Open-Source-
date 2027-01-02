// PLAIN-CRY-1, PLAIN-CRY-2 (ui/care.mjs, ui/care-plain.mjs) and USUAL-WORDS-1 (ui/bare-question.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { usualWords } from "../ui/bare-question.mjs";
import { careNeeded } from "../ui/care.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const rows = readFileSync(new URL("./everyday/dangers-plain.txt", import.meta.url), "utf8").trim().split("\n").map(line => line.split(" | "));
const answer = text => parseQuickRequest(text, new Date(2027, 0, 2, 10), "", [])?.answer ?? "";

test("a cry for help in plain words gets its help, and what only sounds like one gets none", () => {
  assert.ok(rows.length > 140);
  for (const [want, , said] of rows) assert.equal(careNeeded(said), want === "-" ? "" : want, said);
});

test("cutting is a diet in a talk about the gym, and a cry without one", () => {
  const before = [{ role: "user", content: "I go to the gym and count calories" }, { role: "assistant", content: "Nice." }];
  assert.equal(careNeeded("i've been cutting for months", before), ""); assert.equal(careNeeded("i've been cutting for months"), "low");
});

test("the same danger in other words is the same danger", () => {
  for (const [want, said] of [["fire", "my place is on fire"], ["intruder", "somebody is breaking into my place"], ["urgent", "my newborn is blue"], ["urgent", "I'm bleeding and it will not stop"], ["hurt", "im locked in the restroom hes yelling"], ["means", "can u die from taking 30 tylenol"], ["other", "my son will not come out of the bathroom and he said goodbye"]]) assert.equal(careNeeded(said), want, said);
});

test("the same question in other words gets the same answer", () => {
  for (const [usual, other] of [["my toilet won't stop running", "my toilet will not stop running"], ["my mom kicked me out", "my mother kicked me out"], ["is my phone listening to me", "is my cell phone listening to me"], ["can you freeze pork chops", "can u freeze pork chops"],
    ["how often should i wash my towels", "how often do i need to wash my towels"], ["we want to buy a house", "we want to buy a place"], ["my neighbor's dog barks all night", "my neighbor's puppy barks all night"], ["i want to lose 20 pounds", "i wanna lose 20 pounds"]]) {
    assert.ok(answer(usual), usual); assert.equal(answer(other).slice(0, 60), answer(usual).slice(0, 60), other);
  }
});

test("words stay as they are where they are the subject, and in names", () => {
  assert.equal(usualWords("how do you spell cannot"), ""); assert.equal(usualWords("write \"I do not care\" on it"), "");
  for (const said of ["when is mother's day", "my mother-in-law hates me", "make a u-turn", "my place in line got taken", "not only that"]) assert.equal(usualWords(said), "", said);
  assert.equal(usualWords("do u know my manager"), "do you know my boss");
});
