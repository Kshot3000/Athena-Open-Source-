import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  VISION_LOOK_LIMITS, visionCommentPlan, visionFrameCheck,
  visionLookPlan, visionLookPresenceActivity, visionLookTransition,
  visionStorageDecision,
} from "../ui/vision-look.mjs";

const READY = { ownerInvoked: true, visionAvailable: true };
const FRAME = { width: 1280, height: 960, bytes: 420_000, format: "image/jpeg" };

test("the camera stays off until the owner invokes a look", () => {
  const plan = visionLookPlan({});
  assert.equal(plan.look, false);
  assert.equal(plan.state, "off");
  assert.equal(plan.refused, null);
  assert.throws(() => visionLookPlan({ ownerInvoked: "yes" }), TypeError);
});

test("continuous watching is refused in the plan, not merely unimplemented", () => {
  const plan = visionLookPlan({ ...READY, continuous: true });
  assert.equal(plan.look, false);
  assert.equal(plan.refused, "continuous-video");
});

test("an upload or cloud look is refused; processing is on-device only", () => {
  const plan = visionLookPlan({ ...READY, uploadRequested: true });
  assert.equal(plan.look, false);
  assert.equal(plan.refused, "upload");
  assert.equal(visionLookPlan(READY).processing, "on-device");
});

test("a flagged look prompt blocks before any frame is captured", () => {
  const plan = visionLookPlan({ ...READY, promptFindings: [{ rule: "fish-secrets" }] });
  assert.equal(plan.look, false);
  assert.equal(plan.state, "blocked");
  assert.equal(plan.refused, "prompt-screened");
  assert.throws(() => visionLookPlan({ ...READY, promptFindings: "none" }), TypeError);
});

test("no vision path on the device refuses honestly instead of capturing in vain", () => {
  const plan = visionLookPlan({ ownerInvoked: true, visionAvailable: false });
  assert.equal(plan.look, false);
  assert.equal(plan.refused, "vision-unavailable");
});

test("a ready owner look plans exactly one snapshot, not stored, not uploaded", () => {
  const plan = visionLookPlan(READY);
  assert.equal(plan.look, true);
  assert.equal(plan.state, "capturing");
  assert.equal(plan.storeFrame, false);
  assert.ok(Object.isFrozen(plan));
});

test("frame validation: supported snapshot passes, bad format and oversize refuse", () => {
  assert.equal(visionFrameCheck(FRAME).ok, true);
  const bad = visionFrameCheck({ ...FRAME, format: "image/tiff" });
  assert.equal(bad.ok, false);
  assert.equal(bad.refused, "unsupported-format");
  const big = visionFrameCheck({ ...FRAME, bytes: VISION_LOOK_LIMITS.maxFrameBytes + 1 });
  assert.equal(big.ok, false);
  assert.equal(big.refused, "frame-too-large");
  assert.throws(() => visionFrameCheck({ ...FRAME, width: 0 }), TypeError);
  assert.throws(() => visionFrameCheck(null), TypeError);
});

test("only a gate-passed comment is shown; unjudged or withheld yields no text", () => {
  const unjudged = visionCommentPlan({ text: "A desk with two monitors." });
  assert.equal(unjudged.show, false);
  assert.equal(unjudged.text, "");
  assert.equal(unjudged.refused, "not-gate-passed");
  const shown = visionCommentPlan({ text: "A desk with two monitors.", gatePassed: true });
  assert.equal(shown.show, true);
  assert.equal(shown.text, "A desk with two monitors.");
  const empty = visionCommentPlan({ text: "  ", gatePassed: true });
  assert.equal(empty.refused, "empty");
  assert.throws(() => visionCommentPlan({ text: 7, gatePassed: true }), TypeError);
});

test("frames are discarded unless the owner explicitly saves, and a save is local only", () => {
  const drop = visionStorageDecision({});
  assert.equal(drop.store, false);
  assert.equal(drop.destination, null);
  const save = visionStorageDecision({ ownerSave: true });
  assert.equal(save.store, true);
  assert.equal(save.destination, "on-device");
  assert.throws(() => visionStorageDecision({ ownerSave: "yes" }), TypeError);
});

test("the look state machine: invoke, capture, comment, dismiss; no silent states", () => {
  let s = visionLookTransition("off", "owner_look");
  assert.equal(s, "capturing");
  s = visionLookTransition(s, "frame_captured");
  assert.equal(s, "analysing");
  s = visionLookTransition(s, "comment_ready");
  assert.equal(s, "done");
  assert.equal(visionLookTransition("done", "owner_dismiss"), "off");
  assert.equal(visionLookTransition("capturing", "frame_blocked"), "blocked");
  assert.equal(visionLookTransition("analysing", "owner_cancel"), "off");
  // No frame can arrive without an owner look, and no comment
  // can complete from off:
  assert.throws(() => visionLookTransition("off", "frame_captured"), TypeError);
  assert.throws(() => visionLookTransition("off", "comment_ready"), TypeError);
  assert.throws(() => visionLookTransition("bogus", "owner_look"), TypeError);
  assert.throws(() => visionLookTransition("off", "bogus"), TypeError);
});

test("presence: looking presents as thinking, blocked as blocked, never otherwise", () => {
  assert.equal(visionLookPresenceActivity("capturing"), "thinking");
  assert.equal(visionLookPresenceActivity("analysing"), "thinking");
  assert.equal(visionLookPresenceActivity("blocked"), "blocked");
  for (const s of ["off", "done", "error"])
    assert.equal(visionLookPresenceActivity(s), "idle");
  assert.throws(() => visionLookPresenceActivity("bogus"), TypeError);
});

test("slice 2 wiring: the composer has a Look control stamped from the look state", () => {
  const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
  assert.ok(html.includes('id="vision-look"'), "index.html has no Look button");
  assert.ok(html.includes('id="vision-look-state"'), "the Look button has no state label");
  const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.ok(appJs.includes('from "./vision-look.mjs"'), "app.js does not import the vision-look layer");
  assert.ok(appJs.includes("dataset.goddessPresence=visionLookPresenceActivity(state.visionLook)"),
    "renderVisionLook does not stamp the goddess presence from the look state");
  assert.ok(appJs.includes('$("vision-look").addEventListener("click",invokeVisionLook)'),
    "the Look button is not wired to invokeVisionLook");
});

test("slice 2 wiring: a look is owner-invoked, prompt-screened, and never faked without a runtime", () => {
  const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  const invoke = appJs.slice(appJs.indexOf("function invokeVisionLook"),
    appJs.indexOf("function receiveVisionComment"));
  assert.ok(invoke.includes("visionLookPlan({ownerInvoked:true"),
    "invokeVisionLook does not plan an owner-invoked look");
  assert.ok(invoke.includes("promptFindings:draft?screenInput(draft):[]"),
    "the owner's draft prompt is not Aegis input-screened before the look");
  assert.ok(invoke.includes("visionAvailable:visionRuntimeAvailable()"),
    "availability does not come from the honest runtime probe");
  assert.ok(appJs.includes("function visionRuntimeAvailable(){return false;}"),
    "the unbound runtime must honestly report unavailable — a look is never faked");
  assert.ok(invoke.includes('visionLookTransition(state.visionLook,"owner_cancel")'),
    "an in-flight look cannot be cancelled by the owner");
});

test("slice 2 wiring: comments enter only through the frame check and the output gate", () => {
  const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  const receive = appJs.slice(appJs.indexOf("function receiveVisionComment"),
    appJs.indexOf("Athena's answer speech, wired to the"));
  assert.ok(receive.includes("visionFrameCheck(frame)"),
    "receiveVisionComment does not validate frame metadata");
  assert.ok(receive.includes("visionCommentPlan({text:commentText,gatePassed})"),
    "the comment is not decided by the output-gate plan");
  assert.ok(receive.indexOf("visionFrameCheck(frame)") < receive.indexOf("visionCommentPlan("),
    "the frame must be checked before any comment is considered");
});
