import test from "node:test";
import assert from "node:assert/strict";
import { createObeliskMap } from "../ui/obelisk-map.mjs";
import { obeliskLayout } from "../ui/obelisk-layout.mjs";
import { admittedPickedFiles } from "../ui/obelisk-scope.mjs";
import { buildOrbGraph } from "../ui/orb-graph.mjs";
import { createOrbSession } from "../ui/orb-session.mjs";

// Minimal DOM surface for the actual map event handlers. Test coordinates
// come from painted transforms, independently of the hit-test functions.
class Element {
  style = { setProperty(key, value) { this[key] = value; } };
  dataset = {};
  children = [];
  handlers = {};
  attrs = {};
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener(k, fn) { this.handlers[k] = fn; }
  setPointerCapture() {}
  getBoundingClientRect() { return { left: 18, top: 36 }; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  appendChild(el) {
    if (el.parent) el.parent.children = el.parent.children.filter(item => item !== el);
    el.parent = this;
    this.children.push(el);
  }
  contains(el) { return !!el && el === document.activeElement; }
  focus() { document.activeElement = this; }
  matches() { return this === document.activeElement; }
}

function fixture(t, universe = false) {
  const original = globalThis.document;
  globalThis.document = { activeElement: null, createElement: () => new Element(), createElementNS: () => new Element() };
  t.after(() => { if (original) globalThis.document = original; else delete globalThis.document; });
  const root = new Element(), field = new Element(), front = new Element(), rear = new Element();
  root.querySelector = key => key === "#ob-map" ? field : new Element();
  field.querySelector = key => ({ ".ob-nodes": front, ".ob-nodes-back": rear })[key] ?? new Element();
  const session = createOrbSession({ viewport: { tx: 13, ty: -8, scale: 1 } });
  const selected = [], pans = [], zooms = [];
  const map = createObeliskMap(root, {
    select: id => selected.push(id), state: () => session,
    pan: (...args) => pans.push(args), zoom: scale => zooms.push(scale),
  });
  const files = Array.from({ length: 7 }, (_, i) => ({ name: "Letter" + i + ".txt" }));
  const plan = obeliskLayout(buildOrbGraph(admittedPickedFiles(files, {}).items), session,
    { width: 390, height: 600, compact: true, universe });
  map.render(plan, "map");
  map.transform(session.viewport, 0);
  const orb = rear.children[0];
  const [x, y] = orb.style.transform.slice(12).split(",").map(parseFloat);
  const pointer = (type, options = {}) => field.handlers[type]({
    type, pointerId: 1, button: 0, pointerType: "touch",
    clientX: x + 24 + 18 + session.viewport.tx,
    clientY: y + 24 + 36 + session.viewport.ty, ...options,
  });
  return { map, orb, pointer, selected, pans, zooms };
}

test("mouse aims at a rear orb, raises it, holds the track and returns it on leave", t => {
  const { map, orb, pointer } = fixture(t);
  assert.equal(orb.dataset.depth, "back");
  pointer("pointermove", { pointerType: "mouse" });
  assert.equal(map.interacting, true);
  assert.equal(orb.dataset.depth, "front");
  assert.equal(orb.dataset.aim, "true");
  assert.ok(Math.abs(Number(map.field.dataset.orbSide)) > .1);
  pointer("pointerleave");
  assert.equal(orb.dataset.depth, "back");
  assert.equal(map.interacting, false);
  assert.equal(map.field.dataset.orbSide, "0");
});

test("keyboard focus exposes a rear target and returns it on blur", async t => {
  const { map, orb } = fixture(t);
  orb.focus();
  map.field.handlers.focusin({ target: orb });
  assert.equal(orb.dataset.aim, "true");
  assert.equal(orb.dataset.depth, "front");
  assert.equal(map.interacting, true);
  document.activeElement = null;
  map.field.handlers.focusout();
  await Promise.resolve();
  assert.equal(map.interacting, false);
  assert.equal(orb.dataset.depth, "back");
});

test("touch previews the exact painted orb and opens it only once", t => {
  const { map, orb, pointer, selected } = fixture(t);
  pointer("pointerdown");
  assert.equal(orb.dataset.aim, "true");
  pointer("pointerup");
  pointer("lostpointercapture");
  assert.deepEqual(selected, [orb.dataset.node]);
  assert.equal(map.interacting, false);
});

test("cancellation, lost capture, release elsewhere, pan and pinch do not open anything", t => {
  const { map, pointer, selected, pans, zooms } = fixture(t);
  for (const end of ["pointercancel", "lostpointercapture"]) {
    pointer("pointerdown");
    pointer(end);
    pointer("pointerup");
  }
  pointer("pointerdown");
  pointer("pointerup", { clientX: 5 });
  pointer("pointerdown");
  pointer("pointermove", { clientX: 5 });
  pointer("pointerup");
  pointer("pointerdown");
  pointer("pointerdown", { pointerId: 2, clientX: 5 });
  pointer("pointermove", { pointerId: 2, clientX: 30 });
  pointer("pointerup", { pointerId: 2 });
  pointer("pointerup");
  assert.equal(pans.length, 1);
  assert.equal(zooms.length, 1);
  assert.deepEqual(selected, []);
  assert.equal(map.interacting, false);
});

test("a tap selects the painted back-layer object in the spherical map", t => {
  const { map, orb, pointer, selected } = fixture(t, true);
  pointer("pointerdown");
  assert.equal(map.interacting, true);
  assert.equal(orb.dataset.depth, "front");
  pointer("pointerup");
  assert.deepEqual(selected, [orb.dataset.node]);
});
