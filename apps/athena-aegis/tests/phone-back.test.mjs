import assert from "node:assert/strict";
import { test } from "node:test";
import { goBack, topDialog } from "../ui/phone-back.mjs";

class Dialog extends EventTarget {
  constructor(...names) { super(); this.open = true; this.classList = { contains: name => names.includes(name) }; }
  close() { this.open = false; }
  closest() { return this; }
  ways = [];
  querySelectorAll() { return this.ways; }
}
const page = (dialogs, more = {}) => ({
  querySelectorAll: () => dialogs.filter(d => d.open),
  defaultView: { Event, innerWidth: 400, innerHeight: 900 }, activeElement: null, elementFromPoint: () => null, ...more,
});
const nothing = { menu: () => false, home: () => false };

test("back closes the window on top, one at a time, then leaves", () => {
  const under = new Dialog(), over = new Dialog(), doc = page([over, under], { activeElement: over });
  assert.equal(topDialog(doc), over);
  assert.equal(goBack(doc, nothing), true);
  assert.deepEqual([over.open, under.open], [false, true]);
  assert.equal(goBack(doc, nothing), true);
  assert.equal(under.open, false);
  assert.equal(goBack(doc, nothing), false);
});

test("the window in the middle is on top when nothing holds the focus", () => {
  const over = new Dialog(), under = new Dialog();
  assert.equal(topDialog(page([over, under], { elementFromPoint: () => over })), over);
});

test("a view may put away a part of itself first", () => {
  const view = new Dialog();
  let part = true;
  view.addEventListener("cancel", event => { if (part) { event.preventDefault(); part = false; } });
  const doc = page([view]);
  assert.equal(goBack(doc, nothing), true);
  assert.equal(view.open, true);
  goBack(doc, nothing);
  assert.equal(view.open, false);
});

test("the door to a locked profile stays, and back leaves the app", () => {
  const door = new Dialog("who-door");
  assert.equal(goBack(page([door]), { menu: assert.fail, home: assert.fail }), false);
  assert.equal(door.open, true);
});

test("the menu closes before anything on the home screen", () => {
  assert.equal(goBack(page([]), { menu: () => true, home: assert.fail }), true);
  assert.equal(goBack(page([]), { menu: () => false, home: () => true }), true);
});

test("inside something, back goes one step up, and from the first page out of the window", () => {
  const view = new Dialog(), doc = page([view]), pressed = [];
  const way = (name, shown, more = {}) => ({ dataset: {}, ...more, disabled: false, getClientRects: () => shown.on ? [1] : [], click() { pressed.push(name); shown.on = false; } }), form = { on: true }, set = { on: true };
  view.ways = [way("cancel the form", form), way("all sets", set)];
  goBack(doc, nothing); goBack(doc, nothing); assert.deepEqual(pressed, ["cancel the form", "all sets"]); assert.equal(view.open, true);
  goBack(doc, nothing); assert.equal(view.open, false);
});

test("an open list goes first, and its button counts only while the list is there", () => {
  const view = new Dialog(), doc = page([view]), pressed = [], list = { dataset: { up: "on" }, ariaPressed: "true", disabled: false, getClientRects: () => [1], click() { pressed.push("list"); this.ariaPressed = "false"; } };
  view.ways = [{ dataset: {}, disabled: false, getClientRects: () => pressed.length < 2 ? [1] : [], click: () => pressed.push("up") }, list];
  goBack(doc, nothing); goBack(doc, nothing); assert.deepEqual(pressed, ["list", "up"]);
  goBack(doc, nothing); assert.equal(view.open, false); assert.equal(pressed.length, 2);
});
