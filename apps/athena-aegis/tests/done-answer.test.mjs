// DONE-CARD-1: what was put on a list, kept or added is found in her own line; a question or a refusal never gets a tick.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { planRemember } from "../ui/athena-memory.mjs";
import { readDone } from "../ui/done-answer.mjs";
import { answerList, createLists, parseListRequest } from "../ui/lists.mjs";

const book = createLists(); let last = null;
const said = words => { const got = answerList(parseListRequest(words, book, last, new Date(2027, 0, 2, 12)), book, {}); last = got.list ?? null; return got.reply; };

test("lists", () => {
  for (const [ask, things, done, shopping] of [
    ["add milk and eggs to my shopping list", ["milk", "eggs"], true, true], ["add bread, butter and jam to my shopping list", ["bread", "butter", "jam"], true, true],
    ["add call the dentist to my to-do list", ["“call the dentist”"], true, false], ["take milk off my shopping list", ["milk"], false, true],
  ]) { const line = said(ask), read = readDone(line, "list"); assert.ok(read, line); assert.deepEqual(read.things.map(each => each.toLowerCase()), things, line); assert.equal(read.done, done, line); assert.equal(read.shopping, shopping, line); }
  const fresh = said("start a list called Camping with tent and lamp"); assert.deepEqual(readDone(fresh, "list")?.things.map(each => each.toLowerCase()), ["tent", "lamp"], fresh);
});
test("notes and the family", () => {
  const kept = planRemember([], "my car is a blue Honda").reply, read = readDone(kept, "memory"); assert.ok(read, kept); assert.match(read.things[0], /blue Honda/); assert.equal(read.done, true);
  assert.equal(readDone("The note says: “My car is a blue Honda.”", "memory").done, false);
  assert.deepEqual(readDone("Sam is in your family tree now, as your brother. And what is your own name?", "family"), { things: ["Sam"], done: true, shopping: false });
});
test("everything else stays a sentence", () => {
  for (const [line, source] of [["Your shopping list has 2 things:", "list"], ["I put nothing on your shopping list.", "exact"], ["You have no list called Rome. You have Shopping.", "list"], ["Shall I put it on your shopping list?", "list"], ["Aegis refused to keep that.", "memory"], ["Sam is in your family tree already.", "family"], ["I put milk on your shopping list.", undefined]]) assert.equal(readDone(line, source), null, line);
  for (const file of ["lists", "family"]) assert.ok(existsSync(new URL(`../ui/assets/signs/${file}.webp`, import.meta.url)));
});
