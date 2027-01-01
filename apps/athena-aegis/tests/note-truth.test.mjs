// NOTE-TRUTH-1: a note says who, a promise to remember is an offer, and an old note gives way (ui/note-truth.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { namedNote, outdatedNote, promisedNote } from "../ui/note-truth.mjs";
import { planTold } from "../ui/told.mjs";

const VISIT = ["my sister Maria is coming to visit next week", "she's vegetarian"];

test("she and he become the one person who fits", () => {
  for (const [note, lines, want] of [
    ["she's allergic to cats", VISIT, "My sister Maria is allergic to cats"],
    ["her birthday is May 3", VISIT, "My sister Maria's birthday is May 3"],
    ["he hates onions", ["my wife Ana and my brother are here"], "My brother hates onions"],
    ["he is 14", ["my dog Biscuit is asleep"], "My dog Biscuit is 14"],
    ["she's been to Rome", ["my boss is great"], "My boss has been to Rome"],
    ["she is 9", ["my daughter Lily rides", "my daughter is tall"], "My daughter Lily is 9"],
  ]) assert.equal(namedNote(note, lines), want);
});

test("a guess is never written down", () => {
  for (const [note, lines] of [["she likes tulips", ["my mom called", "my sister too"]], ["he is late", ["my sister is here"]], ["she is nice", ["I met someone"]],
    ["she likes tea", []], ["I like tea", VISIT], ["they moved", VISIT], ["she plays chess", ["my friend Jo and my neighbor came"]]]) assert.equal(namedNote(note, lines), note);
});

test("what her model says she will remember is found, with the words", () => {
  assert.deepEqual(promisedNote("I will remember that: “Tom is allergic to cats”."), { note: "Tom is allergic to cats", rest: "" });
  assert.deepEqual(promisedNote("That sounds lovely. I’ll remember that."), { note: "", rest: "That sounds lovely." });
  assert.deepEqual(promisedNote("I've noted that for next time! What else?"), { note: "", rest: "What else?" });
  assert.deepEqual(promisedNote("Good. I will remember that you work days now instead of nights. Sleep well."), { note: "", rest: "Good. Sleep well." });
  assert.deepEqual(promisedNote("I will remember that: “You moved to days” instead of nights."), { note: "You moved to days", rest: "" });
  for (const no of ["If you tell me, I'll remember it.", "I will remember you.", "I will always remember this trip.", "Remember that he is allergic.", "Shall I remember that?", ""]) assert.equal(promisedNote(no), null, no);
});

const NOTES = [{ id: "a", text: "I work nights as a nurse." }, { id: "b", text: "My daughter Lily is 6 and loves horses." }, { id: "c", text: "My wife Ana hates fish." }, { id: "d", text: "I'm vegetarian." }];
test("what is no longer so names the old note and keeps its words behind the new", () => {
  assert.deepEqual(outdatedNote("I don't work nights anymore, I moved to days", NOTES), { kind: "changed", note: "I don't work nights anymore, I moved to days. Before that: I work nights as a nurse.", old: "a" });
  assert.equal(outdatedNote("Actually, I'm not vegetarian anymore", NOTES).old, "d");
  assert.equal(outdatedNote("Lily doesn't like horses any more", NOTES).old, "b");
  for (const no of ["I can't do this anymore", "I don't love my wife anymore", "I quit my job", "should I not work nights anymore?", "I wish I didn't work nights anymore", "I work nights", "I don't work nights anymore?"]) assert.equal(outdatedNote(no, NOTES), null, no);
  // Changed twice: only the newest of the old words stays behind it.
  const once = planTold(NOTES, outdatedNote("I don't work nights anymore", NOTES).note, { old: "a" });
  assert.equal(once.notes.length, 4); assert.ok(!once.notes.some(n => n.id === "a")); assert.match(once.reply, /It takes the place of “I work nights as a nurse”/);
  assert.doesNotMatch(outdatedNote("I don't work as a nurse anymore", once.notes).note, /Before that:.*Before that:/);
});

test("the app offers, and keeps nothing by itself", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /const promise=!task&&!about&&!shown&&mode==="athena"[^\n]+promisedNote\(answer\.content\)/);
  assert.match(app, /planTold\(state\.memory,p\.note,\{findings:screenInput\(p\.note\),old:p\.old\}\)/);
});

test("what stands before her promise is a sentence of its own", () => {
  assert.equal(promisedNote("I didn't know that. March 14th sounds lovely, and I will remember it.").rest, "I didn't know that. March 14th sounds lovely.");
  assert.equal(promisedNote("That is great and I will remember that for you. Have fun!").rest, "That is great. Have fun!"); assert.equal(promisedNote("Lovely. I will remember that.").rest, "Lovely.");
});
