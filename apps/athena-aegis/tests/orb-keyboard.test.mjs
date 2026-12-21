import assert from "node:assert/strict";
import test from "node:test";
import { ORRERY_FRAME_ID, orbKeyboardLayout, orbOrreryKeyboardLayout } from "../ui/orb-keyboard.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

// Search sits at the top of the Obelisk sheet; submit below it.
const CONTROLS = [
  { id: "search", top: 8, bottom: 56 },
  { id: "submit", top: 600, bottom: 648 },
];

test("a closed keyboard is a no-op: shift 0, controls visible in the full viewport", () => {
  const plan = orbKeyboardLayout({ viewportHeight: 800, controls: CONTROLS });
  assert.equal(plan.keyboardOpen, false);
  assert.equal(plan.visibleHeight, 800);
  assert.equal(plan.shift, 0);
  assert.deepEqual(plan.controls, [
    { id: "search", top: 8, bottom: 56, visible: true },
    { id: "submit", top: 600, bottom: 648, visible: true },
  ]);
});

test("the keyboard shifts the layout by exactly the occluded amount", () => {
  // Keyboard 300 tall on an 800 viewport: visible bottom is 500,
  // submit's bottom is 648, so the shift is 148 — no more.
  const plan = orbKeyboardLayout({
    viewportHeight: 800, keyboardHeight: 300,
    controls: [
      { id: "search", top: 200, bottom: 248 },
      { id: "submit", top: 600, bottom: 648 },
    ],
  });
  assert.equal(plan.keyboardOpen, true);
  assert.equal(plan.visibleHeight, 500);
  assert.equal(plan.shift, 148);
  assert.deepEqual(plan.controls.map(c => [c.id, c.top, c.bottom, c.visible]), [
    ["search", 52, 100, true],
    ["submit", 452, 500, true],
  ]);
});

test("a control already above the keyboard drives no shift", () => {
  const plan = orbKeyboardLayout({
    viewportHeight: 800, keyboardHeight: 300,
    controls: [{ id: "search", top: 8, bottom: 56 }],
  });
  assert.equal(plan.shift, 0);
  assert.equal(plan.controls[0].visible, true);
});

test("a control ending exactly at the keyboard's top edge needs no shift", () => {
  const plan = orbKeyboardLayout({
    viewportHeight: 800, keyboardHeight: 300,
    controls: [{ id: "submit", top: 452, bottom: 500 }],
  });
  assert.equal(plan.shift, 0);
  assert.equal(plan.controls[0].visible, true);
});

test("the shift clamps at the topmost control: it never leaves the screen top", () => {
  // Controls span 8..648 (640 tall) but only 500 is visible: the
  // shift clamps at search's top (8) and submit is honestly flagged.
  const plan = orbKeyboardLayout({ viewportHeight: 800, keyboardHeight: 300, controls: CONTROLS });
  assert.equal(plan.shift, 8);
  assert.equal(plan.controls[0].top, 0);
  assert.equal(plan.controls[0].visible, true);
  assert.equal(plan.controls[1].visible, false);
});

test("when everything fits after shifting, every control is visible", () => {
  const plan = orbKeyboardLayout({
    viewportHeight: 800, keyboardHeight: 300,
    controls: [
      { id: "search", top: 200, bottom: 248 },
      { id: "submit", top: 560, bottom: 608 },
    ],
  });
  assert.equal(plan.shift, 108);
  assert.ok(plan.controls.every(c => c.visible));
  assert.equal(plan.controls[1].bottom, 500);
});

test("a keyboard covering the whole viewport leaves nothing visible, shift still clamped", () => {
  const plan = orbKeyboardLayout({ viewportHeight: 400, keyboardHeight: 400, controls: CONTROLS });
  assert.equal(plan.visibleHeight, 0);
  assert.equal(plan.shift, 8);
  assert.ok(plan.controls.every(c => !c.visible));
});

test("control order is preserved and the plan is frozen", () => {
  const plan = orbKeyboardLayout({
    viewportHeight: 800, keyboardHeight: 100,
    controls: [{ id: "submit", top: 600, bottom: 648 }, { id: "search", top: 8, bottom: 56 }],
  });
  assert.deepEqual(plan.controls.map(c => c.id), ["submit", "search"]);
  assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.controls) && Object.isFrozen(plan.controls[0]));
});

// --- APP-ORB-4 step 11: the orrery fold --------------------------------

// Core at y=300, orbiters at y=260/340: the frame is the parts'
// span expanded by half the 48 dp hit floor — 236..364.
const ORRERY = {
  core: { id: "obelisk", x: 100, y: 300 },
  orbs: [
    { id: "f1", x: 40, y: 260 },
    { id: "d1", x: 160, y: 340 },
  ],
};
const ASK = [{ id: "ask", top: 380, bottom: 420 }];

test("orrery keyboard: a closed keyboard is a no-op and the frame rides first", () => {
  const plan = orbOrreryKeyboardLayout(ORRERY, { viewportHeight: 800, controls: ASK });
  assert.equal(plan.keyboardOpen, false);
  assert.equal(plan.shift, 0);
  assert.deepEqual(plan.controls.map(c => [c.id, c.top, c.bottom, c.visible]), [
    [ORRERY_FRAME_ID, 236, 364, true],
    ["ask", 380, 420, true],
  ]);
});

test("orrery keyboard: the shift is exactly the occluded amount, frame and ask both land visible", () => {
  // Visible height 400; ask's bottom is 420, so the shift is 20.
  const plan = orbOrreryKeyboardLayout(ORRERY, {
    viewportHeight: 800, keyboardHeight: 400, controls: ASK,
  });
  assert.equal(plan.shift, 20);
  assert.deepEqual(plan.controls.map(c => [c.id, c.top, c.bottom, c.visible]), [
    [ORRERY_FRAME_ID, 216, 344, true],
    ["ask", 360, 400, true],
  ]);
});

test("orrery keyboard: the frame itself can drive the shift", () => {
  // The ask bar is already clear; the frame's bottom (364) is what
  // the keyboard (visible height 300) occludes — shift 64.
  const plan = orbOrreryKeyboardLayout(ORRERY, {
    viewportHeight: 800, keyboardHeight: 500,
    controls: [{ id: "ask", top: 100, bottom: 140 }],
  });
  assert.equal(plan.shift, 64);
  assert.equal(plan.controls[0].bottom, 300);
  assert.ok(plan.controls.every(c => c.visible));
});

test("orrery keyboard: the shift clamps at the frame top and the ask bar is honestly flagged", () => {
  const plan = orbOrreryKeyboardLayout({
    core: { id: "obelisk", x: 100, y: 100 },
    orbs: [{ id: "f1", x: 100, y: 40 }, { id: "d1", x: 100, y: 160 }],
  }, {
    viewportHeight: 400, keyboardHeight: 200,
    controls: [{ id: "ask", top: 300, bottom: 340 }],
  });
  assert.equal(plan.shift, 16); // the frame's top, never past it
  assert.equal(plan.controls[0].top, 0);
  assert.equal(plan.controls[0].visible, true);
  assert.equal(plan.controls[1].visible, false);
});

test("orrery keyboard: a coreless plan frames its orbiters alone", () => {
  const plan = orbOrreryKeyboardLayout({ core: null, orbs: ORRERY.orbs }, {
    viewportHeight: 800, controls: ASK,
  });
  assert.deepEqual(plan.controls[0], { id: ORRERY_FRAME_ID, top: 236, bottom: 364, visible: true });
});

test("orrery keyboard: a real plan — frame matches the plan's span and a denied orb is nowhere in it", () => {
  const orrery = orbOrreryState({
    nodes: [
      { id: "obelisk", kind: "obelisk", name: "Obelisk" },
      { id: "f1", kind: "file", name: "quarterly.txt" },
      { id: "x1", kind: "file", name: "secret-plans.txt", denied: true },
    ],
    stage: orbStageState({}),
    centre: { x: 200, y: 200 },
  });
  const plan = orbOrreryKeyboardLayout(orrery, { viewportHeight: 800, controls: ASK });
  const parts = [orrery.core, ...orrery.orbs];
  assert.equal(plan.controls[0].top, Math.min(...parts.map(p => p.y)) - 24);
  assert.equal(plan.controls[0].bottom, Math.max(...parts.map(p => p.y)) + 24);
  assert.ok(!JSON.stringify(plan).includes("x1"));
  assert.ok(!JSON.stringify(plan).includes("secret-plans"));
});

test("orrery keyboard: empty plans, duplicates, collisions, malformed positions and a forged frame id throw", () => {
  assert.throws(() => orbOrreryKeyboardLayout(null, { viewportHeight: 800, controls: ASK }), TypeError);
  assert.throws(() => orbOrreryKeyboardLayout({ core: null, orbs: [] }, { viewportHeight: 800, controls: ASK }), TypeError);
  assert.throws(() => orbOrreryKeyboardLayout({ core: null, orbs: [{ id: "a", x: 0, y: 30 }, { id: "a", x: 0, y: 60 }] }, { viewportHeight: 800, controls: ASK }), TypeError);
  assert.throws(() => orbOrreryKeyboardLayout({ core: { id: "a", x: 0, y: 30 }, orbs: [{ id: "a", x: 0, y: 60 }] }, { viewportHeight: 800, controls: ASK }), TypeError);
  assert.throws(() => orbOrreryKeyboardLayout({ core: null, orbs: [{ id: "a", x: 0 }] }, { viewportHeight: 800, controls: ASK }), TypeError);
  assert.throws(() => orbOrreryKeyboardLayout(ORRERY, { viewportHeight: 800, controls: [{ id: "orrery", top: 0, bottom: 10 }] }), TypeError);
  assert.throws(() => orbOrreryKeyboardLayout(ORRERY, { viewportHeight: 800, controls: [] }), TypeError);
});

test("malformed inputs throw", () => {
  assert.throws(() => orbKeyboardLayout({ viewportHeight: 0, controls: CONTROLS }), TypeError);
  assert.throws(() => orbKeyboardLayout({ viewportHeight: 800, keyboardHeight: 801, controls: CONTROLS }), TypeError);
  assert.throws(() => orbKeyboardLayout({ viewportHeight: 800, keyboardHeight: -1, controls: CONTROLS }), TypeError);
  assert.throws(() => orbKeyboardLayout({ viewportHeight: 800, controls: [] }), TypeError);
  assert.throws(() => orbKeyboardLayout({ viewportHeight: 800, controls: [{ id: "x", top: 50, bottom: 40 }] }), TypeError);
  assert.throws(() => orbKeyboardLayout({
    viewportHeight: 800,
    controls: [{ id: "x", top: 0, bottom: 10 }, { id: "x", top: 20, bottom: 30 }],
  }), TypeError);
  assert.throws(() => orbKeyboardLayout({ viewportHeight: 800, controls: [{ top: 0, bottom: 10 }] }), TypeError);
});
