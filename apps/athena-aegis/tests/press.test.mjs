import test from "node:test";
import assert from "node:assert/strict";
import { feelPresses, pressedScale } from "../ui/press.mjs";

/** A page with just enough in it: one button, its animations and a clock that is turned by hand. */
function page({ motion = "running", look = {} } = {}) {
  const on = {}, moves = [], holds = [], timers = new Map(); let next = 0;
  const node = { disabled: false, isConnected: true, getAttribute: () => null, offsetParent: null, getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40 }), animate: (frames, how) => { const move = { frames, how, gone: false, cancel() { this.gone = true; } }; (frames[0].scale ? moves : holds).push(move); return move; } };
  const target = { closest: () => node }, win = { matchMedia: () => ({ matches: false }), getComputedStyle: () => ({ touchAction: "auto", scale: "none", display: "flex", ...look }), setTimeout: run => { timers.set(++next, run); return next; }, clearTimeout: id => timers.delete(id), addEventListener() {} };
  feelPresses({ defaultView: win, documentElement: { dataset: { motion } }, addEventListener: (name, run) => { on[name] = run; } });
  return { node, moves, holds, down: (pointerType, clientX = 50, clientY = 20) => on.pointerdown({ target, button: 0, pointerType, clientX, clientY }), up: () => on.pointerup(), cancel: () => on.pointercancel(), wait: () => { const due = [...timers.values()]; timers.clear(); for (const run of due) run(); } };
}
const to = move => Number(move.frames[1].scale);

test("PRESS-1: small and large things sink by the same few pixels", () => {
  assert.ok(Math.abs(300 * (1 - pressedScale(300, 50)) - 5) < .01); assert.ok(Math.abs(100 * (1 - pressedScale(40, 100)) - 5) < .01); assert.equal(pressedScale(20, 20), .9); assert.equal(pressedScale(0, 0), .9);
});
test("a mouse is felt at once and the thing comes back", () => {
  const at = page(); at.down("mouse"); assert.equal(at.moves.length, 1); assert.equal(to(at.moves[0]), .95);
  at.up(); assert.equal(at.moves.length, 2); assert.equal(to(at.moves[1]), 1); assert.ok(at.moves[0].gone, "nothing stays on it");
});
test("a finger that scrolls presses nothing, a short tap is still felt", () => {
  const scroll = page(); scroll.down("touch"); scroll.cancel(); scroll.wait(); assert.equal(scroll.moves.length, 0);
  const tap = page(); tap.down("touch"); tap.up(); assert.equal(tap.moves.length, 1); tap.wait(); assert.equal(to(tap.moves.at(-1)), 1); assert.ok(tap.moves[0].gone);
  const long = page(); long.down("touch"); long.wait(); assert.equal(long.moves.length, 1); long.cancel(); assert.equal(long.moves.length, 2);
});
test("keys, handles, disabled things and a page at rest are left alone", () => {
  for (const how of [{ look: { touchAction: "none" } }, { look: { scale: "1.2" } }, { look: { display: "inline" } }, { motion: "paused" }]) { const at = page(how); at.down("mouse"); at.up(); assert.equal(at.moves.length, 0, JSON.stringify(how)); }
  const off = page(); off.node.disabled = true; off.down("mouse"); assert.equal(off.moves.length, 0);
});
test("PRESS-KEPT-1: a thing sinks around the pressed point, and a whole line sinks where one button takes its presses", () => {
  const edge = page(); edge.down("mouse", 1, 20); assert.equal(edge.holds[0].frames[0].transformOrigin, "1.0px 20.0px");
  edge.up(); assert.ok(!edge.holds[0].gone, "it comes back around the same point"); edge.moves[1].onfinish(); assert.ok(edge.holds[0].gone);
  const turned = page({ look: { transform: "matrix(0, 1, -1, 0, 0, 0)" } }); turned.down("mouse", 1, 20); assert.equal(turned.holds.length, 0, "what is turned would jump"); assert.equal(turned.moves.length, 1);
  const line = page(), sunk = []; line.node.offsetParent = { tagName: "DIV", isConnected: true, getBoundingClientRect: () => ({ left: -300, top: -10, right: 110, bottom: 50, width: 410, height: 60 }), animate: frames => { sunk.push(frames); return { cancel() {} }; } };
  line.down("mouse", -200, 20); assert.equal(line.moves.length, 0); assert.equal(sunk[1][0].transformOrigin, "100.0px 30.0px");
});
