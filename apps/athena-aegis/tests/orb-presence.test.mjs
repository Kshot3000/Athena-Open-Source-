import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { orbStageState } from "../ui/orb-stage.mjs";
import { ORB_ROTATION_PERIOD_MS } from "../ui/orb-rotate.mjs";
import { ORB_ATHENA_GOLD } from "../ui/orb-palette.mjs";
import {
  ORB_PRESENCE_EMBLEM,
  ORB_PRESENCE_RING_HEX,
  ORB_PRESENCE_TOGGLES,
  orbPresenceState,
} from "../ui/orb-presence.mjs";
import { ORRERY_PEDESTAL, orbOrreryState } from "../ui/orb-orrery.mjs";

const ORRERY_NODES = [
  { id: "obelisk", kind: "obelisk" },
  { id: "notes", kind: "note" },
  { id: "src", kind: "folder" },
];

const REGISTRY = {
  version: 1,
  default: "qwen3.8-27b",
  models: [
    { id: "qwen3.8-27b", name: "Qwen 3.8 27B (Q4_K_M)", tier: "local", status: "bundled", licence: "Apache-2.0", size: "27.3B", quant: "Q4_K_M", scores: { "main/train": 1 } },
    { id: "glimmer-30b", name: "Muse Glimmer 30B (KQuant Q4_K_M)", tier: "local", status: "compatible", licence: "Apache-2.0", size: "27.9B", quant: "Q4_K_M", scores: null },
    { id: "qwen3.5-4b", name: "Qwen 3.5 4B (Q4_K_M)", tier: "phone", status: "bundled", licence: "Apache-2.0", size: "4.0B", quant: "Q4_K_M", scores: { "main/train": 1 } },
  ],
};
const ANIMATED = orbStageState({});
const HELD = orbStageState({ focusSurface: "inspector" });
const STATIC = orbStageState({ reducedMotion: true });

test("the medallion is Athena's own, in a gold ring — never Aegis red", () => {
  const state = orbPresenceState({ stage: ANIMATED, registry: REGISTRY });
  assert.equal(state.emblem, ORB_PRESENCE_EMBLEM);
  assert.equal(state.ring.hex, ORB_PRESENCE_RING_HEX);
  assert.equal(state.ring.hex, ORB_ATHENA_GOLD);
  assert.notEqual(state.ring.hex, "#B91C1C");
});

test("the ring advances with the constellation while the stage animates", () => {
  const state = orbPresenceState({
    stage: ANIMATED, registry: REGISTRY, ringAngle: 0, elapsedMs: ORB_ROTATION_PERIOD_MS / 4,
  });
  assert.equal(state.ring.rotating, true);
  assert.ok(Math.abs(state.ring.angle - Math.PI / 2) < 1e-9);
});

test("the ring freezes — never snaps back — when the stage holds the map", () => {
  const state = orbPresenceState({
    stage: HELD, registry: REGISTRY, ringAngle: 1.25, elapsedMs: 60_000,
  });
  assert.equal(state.ring.rotating, false);
  assert.equal(state.ring.angle, 1.25);
});

test("reduced motion pins the ring to the static angle 0", () => {
  const state = orbPresenceState({
    stage: STATIC, registry: REGISTRY, ringAngle: 1.25, elapsedMs: 60_000,
  });
  assert.equal(state.ring.rotating, false);
  assert.equal(state.ring.angle, 0);
});

test("the owner's motion or rotation toggle stills the ring without snapping it back", () => {
  for (const toggles of [{ motion: false }, { rotation: false }]) {
    const state = orbPresenceState({
      stage: ANIMATED, registry: REGISTRY, toggles, ringAngle: 2.5, elapsedMs: 60_000,
    });
    assert.equal(state.ring.rotating, false);
    assert.equal(state.ring.angle, 2.5);
  }
  // The voice toggle never touches the ring.
  const voiced = orbPresenceState({
    stage: ANIMATED, registry: REGISTRY, toggles: { voice: false },
    ringAngle: 0, elapsedMs: ORB_ROTATION_PERIOD_MS / 2,
  });
  assert.equal(voiced.ring.rotating, true);
  assert.ok(Math.abs(voiced.ring.angle - Math.PI) < 1e-9);
});

test("the chip names the registry default honestly when nothing is loaded", () => {
  const state = orbPresenceState({ stage: ANIMATED, registry: REGISTRY });
  assert.equal(state.chip.modelId, "qwen3.8-27b");
  assert.equal(state.chip.state, "default");
  assert.equal(state.chip.stateLabel, "Default model — not loaded");
});

test("the chip names the active model when one is loaded", () => {
  const state = orbPresenceState({
    stage: ANIMATED, registry: REGISTRY, activeModelId: "qwen3.5-4b", platform: "android",
  });
  assert.equal(state.chip.modelId, "qwen3.5-4b");
  assert.equal(state.chip.state, "active");
  assert.equal(state.chip.stateLabel, "Active model");
});

test("chip switch options are the catalog's decision, reasons included", () => {
  const state = orbPresenceState({ stage: ANIMATED, registry: REGISTRY });
  const byId = Object.fromEntries(state.chip.options.map(o => [o.id, o]));
  assert.equal(byId["qwen3.8-27b"].switchable, true);
  assert.equal(byId["qwen3.8-27b"].isDefault, true);
  // Compatible-only: listed honestly, never switchable.
  assert.equal(byId["glimmer-30b"].switchable, false);
  assert.match(byId["glimmer-30b"].reason, /compatible only/);
  // Product 4B is switchable on PC even though its registry tier is phone.
  assert.equal(byId["qwen3.5-4b"].switchable, true);
  const withPhoneOnly = {
    ...REGISTRY,
    models: [...REGISTRY.models, {
      id: "phone-only-3b", name: "Phone Only 3B", tier: "phone", status: "bundled",
      licence: "Apache-2.0", size: "3.0B", quant: "Q4_K_M", scores: { "main/train": 1 },
    }],
  };
  const blocked = orbPresenceState({ stage: ANIMATED, registry: withPhoneOnly });
  const blockedById = Object.fromEntries(blocked.chip.options.map(o => [o.id, o]));
  assert.equal(blockedById["phone-only-3b"].switchable, false);
  assert.match(blockedById["phone-only-3b"].reason, /phone tier/);
  // The bundled snapshot registry parses through the same path.
  const snapshot = JSON.parse(readFileSync(new URL("../ui/model-registry.json", import.meta.url), "utf8"));
  const snap = orbPresenceState({ stage: ANIMATED, registry: snapshot });
  assert.equal(snap.chip.modelId, snapshot.default);
});

test("toggles render in their fixed order, defaulting on, honouring choices", () => {
  assert.deepEqual(ORB_PRESENCE_TOGGLES.map(t => t.id), ["voice", "motion", "rotation"]);
  const state = orbPresenceState({ stage: ANIMATED, registry: REGISTRY, toggles: { voice: false } });
  assert.deepEqual(state.toggles.map(t => [t.id, t.on]), [["voice", false], ["motion", true], ["rotation", true]]);
});

test("APP-ORB-4 step 3: without nodes the presence claims no orrery", () => {
  const state = orbPresenceState({ stage: ANIMATED, registry: REGISTRY });
  assert.equal(state.orrery, null);
});

test("APP-ORB-4 step 3: the orrery rides the ring's already-advanced angle — no double advance", () => {
  const state = orbPresenceState({
    stage: ANIMATED, registry: REGISTRY, nodes: ORRERY_NODES,
    ringAngle: 0, elapsedMs: ORB_ROTATION_PERIOD_MS / 4,
  });
  // Exact parity with a direct orrery call fed the ring's angle.
  const direct = orbOrreryState({
    nodes: ORRERY_NODES, stage: ANIMATED, angle: state.ring.angle, elapsedMs: 0,
  });
  assert.deepEqual(state.orrery, direct);
  assert.equal(state.orrery.angle, state.ring.angle);
  assert.ok(Math.abs(state.orrery.angle - Math.PI / 2) < 1e-9);
  assert.equal(state.orrery.core.id, "obelisk");
  assert.deepEqual(state.orrery.orbs.map(o => o.id), ["notes", "src"]);
  assert.deepEqual(state.orrery.pedestal, ORRERY_PEDESTAL);
});

test("APP-ORB-4 step 3: the owner's toggles still the orrery exactly as they still the ring", () => {
  for (const toggles of [{ motion: false }, { rotation: false }]) {
    const state = orbPresenceState({
      stage: ANIMATED, registry: REGISTRY, nodes: ORRERY_NODES, toggles,
      ringAngle: 2.5, elapsedMs: 60_000,
    });
    assert.equal(state.orrery.rotating, false);
    assert.equal(state.orrery.angle, state.ring.angle);
    assert.equal(state.orrery.angle, 2.5);
  }
  // A held stage holds the orrery too, on the same frozen angle.
  const held = orbPresenceState({
    stage: HELD, registry: REGISTRY, nodes: ORRERY_NODES, ringAngle: 1.25, elapsedMs: 60_000,
  });
  assert.equal(held.orrery.rotating, false);
  assert.equal(held.orrery.angle, held.ring.angle);
});

test("APP-ORB-4 step 3: a denied orb is nowhere in the presence plan", () => {
  const nodes = [...ORRERY_NODES, { id: "vault-export", kind: "file", denied: true }];
  const state = orbPresenceState({ stage: ANIMATED, registry: REGISTRY, nodes });
  assert.deepEqual(state.orrery.orbs.map(o => o.id), ["notes", "src"]);
  assert.ok(!JSON.stringify(state).includes("vault-export"));
});

test("APP-ORB-4 step 3: malformed orrery nodes throw instead of guessing", () => {
  assert.throws(
    () => orbPresenceState({ stage: ANIMATED, registry: REGISTRY, nodes: "nope" }),
    TypeError,
  );
  assert.throws(
    () => orbPresenceState({ stage: ANIMATED, registry: REGISTRY, nodes: [{ id: "x", kind: "bogus" }] }),
    TypeError,
  );
});

test("malformed presence inputs throw instead of guessing", () => {
  assert.throws(() => orbPresenceState({ registry: REGISTRY }), TypeError);
  assert.throws(() => orbPresenceState({ stage: { mapAnimated: "yes" }, registry: REGISTRY }), TypeError);
  assert.throws(() => orbPresenceState({ stage: ANIMATED, registry: REGISTRY, toggles: { aegis: false } }), TypeError);
  assert.throws(() => orbPresenceState({ stage: ANIMATED, registry: REGISTRY, toggles: { voice: "off" } }), TypeError);
  assert.throws(
    () => orbPresenceState({ stage: ANIMATED, registry: { version: 1, default: "ghost", models: REGISTRY.models } }),
    TypeError,
  );
  assert.throws(() => orbPresenceState({ stage: ANIMATED, registry: { models: "nope" } }), Error);
});
