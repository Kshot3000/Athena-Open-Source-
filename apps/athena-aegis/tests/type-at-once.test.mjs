// TYPE-AT-ONCE-1: letters typed while no field has the keyboard go to the Ask bar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { beginsText } from "../ui/type-at-once.mjs";

const key = (key, more = {}) => ({ key, getModifierState: name => name === "AltGraph" && !!more.altGraph, ...more });

test("a letter, a sign and a paste begin a text", () => {
  for (const one of ["h", "H", "7", "?", "ä", "ñ", "Ж", "Dead"]) assert.equal(beginsText(key(one)), true, one);
  assert.equal(beginsText(key("@", { ctrlKey: true, altKey: true, altGraph: true })), true, "AltGr writes a sign");
  assert.equal(beginsText(key("v", { ctrlKey: true })), true); assert.equal(beginsText(key("V", { metaKey: true })), true);
});

test("what presses, walks or is a shortcut stays what it is", () => {
  for (const one of [" ", "Enter", "Tab", "Escape", "ArrowDown", "F1", "Backspace", "Shift"]) assert.equal(beginsText(key(one)), false, one);
  for (const more of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { repeat: true }, { isComposing: true }, { defaultPrevented: true }]) assert.equal(beginsText(key("k", more)), false, JSON.stringify(more));
  assert.equal(beginsText(key("v", { ctrlKey: true, shiftKey: true })), false);
});
