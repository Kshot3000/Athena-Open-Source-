import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GODDESS_FORMS, GODDESS_LAYERS, GODDESS_MOTION_LIMITS, GODDESS_PULL_PHASES,
  GODDESS_RINGS, goddessFormPlan, goddessMouthPose, goddessPresenceState,
  goddessPullPlan, goddessRingSeats,
} from "../ui/goddess-presence.mjs";

const liveStage = Object.freeze({
  visibility: "visible", focusSurface: "map", reducedMotion: false,
  backdropAnimated: true, mapAnimated: true, mapHeld: false,
  staticLayout: false, interactive: true,
});
const stage = (patch = {}) => ({ ...liveStage, ...patch });

test("idle is the default activity and the plan is frozen", () => {
  const plan = goddessPresenceState({ stage: stage() });
  assert.equal(plan.state, "idle");
  assert.equal(plan.label, "Idle");
  assert.equal(plan.animated, true);
  assert.equal(plan.figureHeld, false);
  assert.equal(plan.mouth, "closed");
  assert.equal(plan.blockArc, false);
  assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.layers));
});

test("hidden or non-interactive stage pauses everything", () => {
  for (const patch of [{ visibility: "hidden" }, { interactive: false }]) {
    const plan = goddessPresenceState({ activity: "speaking", stage: stage(patch) });
    assert.equal(plan.state, "paused");
    assert.equal(plan.animated, false);
    assert.equal(plan.mouth, "closed");
    assert.ok(plan.layers.every(layer => layer.motionActive === false));
    assert.equal(plan.extras.motes, false);
  }
});

test("reduced motion wins over the activity and stills the figure", () => {
  const plan = goddessPresenceState({ activity: "thinking", stage: stage({ staticLayout: true, backdropAnimated: false, mapAnimated: false }) });
  assert.equal(plan.state, "reduced");
  assert.equal(plan.animated, false);
  assert.equal(plan.figureHeld, true);
});

test("a reading/review hold stills the figure without lying about the state", () => {
  const plan = goddessPresenceState({ activity: "thinking", stage: stage({ mapHeld: true, mapAnimated: false }) });
  assert.equal(plan.state, "thinking");
  assert.equal(plan.figureHeld, true);
  assert.equal(plan.animated, false);
});

test("blocked carries the single Aegis-red arc signal and a closed mouth", () => {
  const plan = goddessPresenceState({ activity: "blocked", stage: stage() });
  assert.equal(plan.state, "blocked");
  assert.equal(plan.blockArc, true);
  assert.equal(plan.blockHex, "#b91c1c");
  assert.equal(plan.mouth, "closed");
});

test("speaking is the only state whose mouth is audio-driven", () => {
  assert.equal(goddessPresenceState({ activity: "speaking", stage: stage() }).mouth, "audio-driven");
  for (const activity of ["idle", "listening", "thinking", "blocked"])
    assert.equal(goddessPresenceState({ activity, stage: stage() }).mouth, "closed");
});

test("layers ship in design paint order with the packaged assets", () => {
  const orders = GODDESS_LAYERS.map(layer => layer.order);
  assert.deepEqual(orders, [...orders].sort((a, b) => a - b));
  const byId = Object.fromEntries(GODDESS_LAYERS.map(layer => [layer.id, layer]));
  assert.equal(byId.water.asset, "./assets/goddess/sanctuary-water.webp");
  assert.equal(byId.head.asset, "./assets/goddess/head.svg");
  assert.equal(byId.torso.asset, "./assets/goddess/torso.svg");
  assert.equal(byId.arm.asset, "./assets/goddess/presenting-arm.svg");
  assert.equal(byId.owl.asset, "./assets/goddess/owl.svg");
  assert.equal(byId.torso.opacity, 0.83);
  assert.deepEqual([...byId.head.frame], [206, 0, 294, 426]);
  assert.deepEqual([...byId.head.pivot], [356, 403]);
});

test("quality degradation removes decoration in the design's order", () => {
  const full = goddessPresenceState({ stage: stage(), quality: "full" });
  assert.deepEqual({ ...full.extras }, { motes: true, waterCurrent: true, owlIdle: true, haloRotation: true });
  const reduced = goddessPresenceState({ stage: stage(), quality: "reduced" });
  assert.deepEqual({ ...reduced.extras }, { motes: false, waterCurrent: false, owlIdle: true, haloRotation: true });
  const still = goddessPresenceState({ stage: stage(), quality: "still" });
  assert.deepEqual({ ...still.extras }, { motes: false, waterCurrent: false, owlIdle: false, haloRotation: false });
  const stillLayers = Object.fromEntries(still.layers.map(layer => [layer.id, layer.motionActive]));
  assert.equal(stillLayers.halo, false);
  assert.equal(stillLayers.owl, false);
  assert.equal(stillLayers.torso, true, "the figure's breath is not decoration");
});

test("malformed presence input throws instead of guessing", () => {
  assert.throws(() => goddessPresenceState({ stage: null }), TypeError);
  assert.throws(() => goddessPresenceState({ stage: stage({ mapAnimated: "yes" }) }), TypeError);
  assert.throws(() => goddessPresenceState({ activity: "dancing", stage: stage() }), TypeError);
  assert.throws(() => goddessPresenceState({ stage: stage(), quality: "loud" }), TypeError);
  assert.throws(() => goddessPresenceState({ stage: stage({ visibility: "dim" }) }), TypeError);
});

test("mouth poses follow the speech clock contract", () => {
  assert.equal(goddessMouthPose({ state: "idle", envelope: 0.9 }), "closed");
  assert.equal(goddessMouthPose({ state: "blocked", viseme: "rounded" }), "closed");
  assert.equal(goddessMouthPose({ state: "speaking", envelope: 0 }), "closed");
  assert.equal(goddessMouthPose({ state: "speaking", envelope: 0.02 }), "closed");
  assert.equal(goddessMouthPose({ state: "speaking", envelope: 0.3 }), "narrow");
  assert.equal(goddessMouthPose({ state: "speaking", envelope: 0.8 }), "rounded");
  assert.equal(goddessMouthPose({ state: "speaking", viseme: "narrow", envelope: 0.9 }), "narrow");
  assert.equal(GODDESS_MOTION_LIMITS.mouthEnvelopeHz, 12.5);
  assert.throws(() => goddessMouthPose({ state: "speaking", envelope: 2 }), TypeError);
  assert.throws(() => goddessMouthPose({ state: "speaking", viseme: "wide" }), TypeError);
});

test("ring seats are deterministic, evenly spaced, and caller-ordered", () => {
  const ids = ["a", "b", "c", "d", "e", "f", "g"];
  const seats = goddessRingSeats({ ids });
  assert.deepEqual(seats.map(seat => seat.id), ids);
  assert.deepEqual(goddessRingSeats({ ids }), seats, "same list, same seats");
  const ring0 = seats.filter(seat => seat.ring === 0);
  assert.deepEqual(ring0.map(seat => seat.id), ["a", "d", "g"]);
  assert.deepEqual(ring0.map(seat => seat.seatAngleDegrees), [0, 120, 240]);
  assert.ok(seats.every(seat => seat.placement === "ring"));
  assert.ok(GODDESS_RINGS.every(ring => ring.radius >= 0.78), "rings are enlarged to carry orbs");
});

test("the selected orb leaves its seat for the dock and keeps its seat for cancel", () => {
  const seats = goddessRingSeats({ ids: ["a", "b", "c"], selectedId: "b" });
  const docked = seats.find(seat => seat.id === "b");
  assert.equal(docked.placement, "dock");
  assert.equal(docked.ring, 1);
  assert.equal(docked.seatAngleDegrees, 0);
  assert.equal(seats.find(seat => seat.id === "a").placement, "ring");
});

test("ring seats refuse ghosts: duplicates, blanks, unseated selection", () => {
  assert.throws(() => goddessRingSeats({ ids: ["a", "a"] }), TypeError);
  assert.throws(() => goddessRingSeats({ ids: [" "] }), TypeError);
  assert.throws(() => goddessRingSeats({ ids: ["a"], selectedId: "zzz" }), TypeError);
  assert.throws(() => goddessRingSeats({ ids: "a" }), TypeError);
  assert.deepEqual(goddessRingSeats({ ids: [] }), []);
});

test("before entry the form plan is the launch form, hero texture held", () => {
  const plan = goddessFormPlan();
  assert.equal(plan.form, "launch");
  assert.equal(plan.crown, "sun-ray");
  assert.equal(plan.figure, "full");
  assert.equal(plan.heroTexture, "held");
  assert.deepEqual(plan.releaseTextures, []);
  assert.ok(GODDESS_FORMS.includes(plan.form));
  assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.releaseTextures));
});

test("after entry the form plan is the conversation form and releases the hero texture", () => {
  const plan = goddessFormPlan({ entered: true });
  assert.equal(plan.form, "conversation");
  assert.equal(plan.crown, "helmet");
  assert.equal(plan.figure, "upper");
  assert.equal(plan.heroTexture, "released");
  assert.deepEqual(plan.releaseTextures, ["hero-fullbody"],
    "the full-figure hero stays out of the conversation texture set");
});

test("the pull plan follows the design storyboard phases and dock", () => {
  const plan = goddessPullPlan({ ids: ["a", "b", "c"], selectedId: "b" });
  assert.equal(plan.action, "pull");
  assert.equal(plan.placement, "dock");
  assert.equal(plan.totalMs, 620);
  assert.equal(plan.seat.ring, 1, "the docked orb keeps its seat for cancel");
  assert.deepEqual(plan.phases.map(p => [p.id, p.startsMs, p.endsMs]),
    [["identify", 0, 80], ["invite", 80, 260], ["pull", 260, 620], ["dock", 620, 620]]);
  assert.ok(plan.phases.every(p => p.handLiftDegrees <= GODDESS_MOTION_LIMITS.armRotationDegrees));
  assert.equal(plan.phases.at(-1).orbScale, 1.18);
  assert.equal(plan.takesFocus, true);
  assert.equal(plan.announce, "once");
  assert.equal(GODDESS_PULL_PHASES.length, 4);
});

test("no selection is a none plan; a suggestion never takes focus or voice", () => {
  assert.equal(goddessPullPlan({ ids: ["a"] }).action, "none");
  const suggested = goddessPullPlan({ ids: ["a", "b"], selectedId: "a", origin: "suggestion" });
  assert.equal(suggested.action, "pull");
  assert.equal(suggested.takesFocus, false);
  assert.equal(suggested.interruptsVoice, false);
});

test("revoked selection clears everything and shows kind only", () => {
  const plan = goddessPullPlan({ ids: ["a", "b"], selectedId: "b", revoked: true });
  assert.equal(plan.action, "clear");
  assert.equal(plan.travelCancelled, true);
  assert.equal(plan.selectionCleared, true);
  assert.equal(plan.handTarget, null);
  assert.equal(plan.seat, null);
  assert.equal(plan.denial, "kind-only");
});

test("motion not allowed collapses the pull to an immediate dock", () => {
  const plan = goddessPullPlan({ ids: ["a"], selectedId: "a", motionAllowed: false });
  assert.equal(plan.action, "pull");
  assert.equal(plan.totalMs, 0);
  assert.ok(plan.phases.every(p => p.endsMs === 0 && p.handLiftDegrees === 0));
  assert.throws(() => goddessPullPlan({ ids: ["a"], selectedId: "a", origin: "timer" }), TypeError);
  assert.throws(() => goddessPullPlan({ ids: ["a"], revoked: true }), TypeError);
});

test("the pull CSS keyframes stay in parity with the plan's phase timeline", () => {
  // Slice 5: obelisk.css animates the docked orb with hand-written
  // keyframe stops; they must remain the GODDESS_PULL_PHASES
  // fractions of the plan total, gated on the animated flag and
  // driven by the renderer's --orb-pull-ms / --orb-pull-scale
  // stamps, or the visual silently drifts from the storyboard.
  const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
  const total = goddessPullPlan({ ids: ["a"], selectedId: "a" }).totalMs;
  const block = css.match(/@keyframes ob-goddess-pull\{([\s\S]*?)\}\}/);
  assert.ok(block, "obelisk.css carries the ob-goddess-pull keyframes");
  const stops = [...block[1].matchAll(/([\d.]+)%\{transform:scale\(1\)\}/g)]
    .map(m => Number(m[1]));
  const expected = GODDESS_PULL_PHASES
    .filter(p => p.orbScale === 1 && p.endsMs > 0 && p.endsMs < total)
    .map(p => Math.round((p.endsMs / total) * 1000) / 10);
  assert.deepEqual(stops.slice(1), expected);
  assert.match(css, /\[data-goddess-animated=true\] \.ob-node\[data-goddess-pull=pull\] \.ob-orb\{animation:ob-goddess-pull var\(--orb-pull-ms/);
  assert.match(css, /\.ob-node\[data-goddess-pull=pull\] \.ob-orb\{transform:scale\(var\(--orb-pull-scale/);
});

test("the return CSS animates the settle the plan promises (slice 6)", () => {
  // The Return is the plan's 180 ms settle: obelisk.css must run
  // ob-goddess-return over the renderer's --orb-return-ms stamp,
  // from the dock scale back to the seated scale(1), gated on the
  // animated flag like the Pull — or the two silently drift.
  const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
  const plan = goddessPullPlan({ ids: ["a"], selectedId: null });
  assert.equal(plan.returnSettleMs, 180);
  assert.match(css, /\[data-goddess-animated=true\] \.ob-node\[data-goddess-pull=return\] \.ob-orb\{animation:ob-goddess-return var\(--orb-return-ms,180ms\)/);
  assert.match(css, /@keyframes ob-goddess-return\{0%\{transform:scale\(var\(--orb-pull-scale,1\.18\)\)\}100%\{transform:scale\(1\)\}\}/,
    "obelisk.css carries the ob-goddess-return keyframes, dock scale -> seated scale");
});

test("the form plan refuses a non-boolean entry flag instead of guessing", () => {
  assert.throws(() => goddessFormPlan({ entered: "yes" }), TypeError);
  assert.throws(() => goddessFormPlan({ entered: 1 }), TypeError);
});
