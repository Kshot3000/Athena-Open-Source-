// ASK-AGAIN-1: the up arrow in an empty Ask box brings back what was asked before.
import assert from "node:assert/strict";
import test from "node:test";
import { createRecall, recallInto } from "../ui/ask-again.mjs";

const said = ["what is the capital of France", "remind me at 5 to call Sam", "remind me at 5 to call Sam", "  ", "how tall is it"];

test("up goes back through what was asked, down comes forward to the empty box", () => {
  const recall = createRecall(() => said);
  let box = "";
  const press = key => { const got = recall.key(key, { value: box }); if (got !== null) box = got; return got; };
  assert.equal(press("ArrowUp"), "how tall is it");
  // The same words asked twice in a row stand there once, and an empty one not at all.
  assert.equal(press("ArrowUp"), "remind me at 5 to call Sam");
  assert.equal(press("ArrowUp"), "what is the capital of France");
  // At the oldest it stays, and the key is taken so the cursor does not jump.
  assert.equal(press("ArrowUp"), "what is the capital of France");
  assert.equal(press("ArrowDown"), "remind me at 5 to call Sam");
  assert.equal(press("ArrowDown"), "how tall is it");
  assert.equal(press("ArrowDown"), "");
  // The empty box is the owner's again: down does nothing there.
  assert.equal(press("ArrowDown"), null);
});

test("words of their own are never replaced", () => {
  const recall = createRecall(() => said);
  assert.equal(recall.key("ArrowUp", { value: "a thought I am typing" }), null);
  assert.equal(recall.key("ArrowDown", { value: "" }), null);
  // Brought back and then changed: the arrows are the box's again.
  const back = recall.key("ArrowUp", { value: "" });
  assert.equal(recall.key("ArrowUp", { value: `${back} in metres` }), null);
  assert.equal(recall.key("ArrowDown", { value: `${back} in metres` }), null);
  // Changed and changed back by hand is not hers either.
  assert.equal(recall.key("ArrowDown", { value: back }), null);
  // Nothing asked yet.
  assert.equal(createRecall(() => []).key("ArrowUp", { value: "" }), null);
});

test("in several lines the arrows move the cursor first", () => {
  const lines = "first line\nsecond line", recall = createRecall(() => ["an older one", lines]);
  assert.equal(recall.key("ArrowUp", { value: "" }), lines);
  // On the second line, up belongs to the box; on the first it leads further back.
  assert.equal(recall.key("ArrowUp", { value: lines, start: lines.length }), null);
  assert.equal(recall.key("ArrowUp", { value: "" }), lines);
  assert.equal(recall.key("ArrowDown", { value: lines, start: 3 }), null);
  assert.equal(recall.key("ArrowUp", { value: "" }), lines);
  assert.equal(recall.key("ArrowUp", { value: lines, start: 3 }), "an older one");
  // With words selected the key is the box's.
  assert.equal(recall.key("ArrowUp", { value: "an older one", start: 0, end: 4 }), null);
});

test("what was asked meanwhile is found", () => {
  const list = ["one"], recall = createRecall(() => list);
  assert.equal(recall.key("ArrowUp", { value: "" }), "one");
  list.push("two");
  // "One" is still in the box: down leads to the newer one, then to the empty box.
  assert.equal(recall.key("ArrowDown", { value: "one" }), "two");
  assert.equal(recall.key("ArrowDown", { value: "two" }), "");
});

test("the box gets the words, the cursor at their end, and is told it changed", () => {
  const events = [], box = { value: "", selectionStart: 0, selectionEnd: 0, dispatchEvent: event => events.push(event.type), setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; } };
  const recall = createRecall(() => said), key = (name, more = {}) => ({ key: name, prevented: false, preventDefault() { this.prevented = true; }, ...more });
  const up = key("ArrowUp");
  assert.equal(recallInto(recall, up, box), true);
  assert.deepEqual([box.value, box.selectionStart, up.prevented, events], ["how tall is it", 14, true, ["input"]]);
  // With Shift (selecting) or while a word is being composed, the key is left alone.
  for (const more of [{ shiftKey: true }, { isComposing: true }, { ctrlKey: true }]) { const held = key("ArrowUp", more); assert.equal(recallInto(recall, held, box), false); assert.equal(held.prevented, false); }
  assert.equal(recallInto(recall, key("Enter"), box), false);
});
