import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GODDESS_ORB_KINDS, goddessOrbDescriptor, goddessOrbPresenceActivity,
  goddessOrbPullPlan, goddessOrbReturnPlan, goddessOrbTransition,
} from "../ui/goddess-orbs.mjs";

const FILE_ORB = {
  id: "orb-file-1", kind: "file", label: "budget notes.txt",
  ring: 1, seat: 3, admitted: true,
};
const DENIED_ORB = {
  id: "orb-file-2", kind: "file", label: "protected-name",
  ring: 0, seat: 1, admitted: false,
};

test("an owner summon pulls a real admitted orb from its ring seat to the dock", () => {
  const plan = goddessOrbPullPlan({ orb: FILE_ORB });
  assert.equal(plan.pull, true);
  assert.equal(plan.state, "reaching");
  assert.deepEqual(plan.fromSeat, { ring: 1, seat: 3 });
  assert.equal(plan.dock, "below-hand");
  assert.equal(plan.label, "budget notes.txt");
});

test("the goddess presents an orb herself only when it is under discussion", () => {
  const refused = goddessOrbPullPlan({ orb: FILE_ORB, origin: "goddess" });
  assert.equal(refused.pull, false);
  assert.equal(refused.refused, "not-under-discussion");
  const plan = goddessOrbPullPlan({ orb: FILE_ORB, origin: "goddess", underDiscussion: true });
  assert.equal(plan.pull, true);
  assert.throws(() => goddessOrbPullPlan({ orb: FILE_ORB, origin: "ambient" }), TypeError);
});

test("a denied orb is named by kind only and is never pulled or labelled", () => {
  const plan = goddessOrbPullPlan({ orb: DENIED_ORB });
  assert.equal(plan.pull, false);
  assert.equal(plan.state, "blocked");
  assert.equal(plan.refused, "denied");
  assert.equal(plan.kind, "file");
  assert.equal(plan.label, null);
  assert.equal(goddessOrbDescriptor(DENIED_ORB).label, null);
});

test("a mutation request is a fingerprint-confirmed ask, never part of a pull", () => {
  for (const mutation of ["move", "write", "delete"]) {
    const plan = goddessOrbPullPlan({ orb: FILE_ORB, mutation });
    assert.equal(plan.pull, false);
    assert.equal(plan.requiresConfirmation, true);
    assert.equal(plan.refused, "mutation-is-an-ask");
  }
  assert.throws(() => goddessOrbPullPlan({ orb: FILE_ORB, mutation: "copy" }), TypeError);
});

test("malformed descriptors throw instead of becoming presented orbs", () => {
  assert.throws(() => goddessOrbDescriptor(null), TypeError);
  assert.throws(() => goddessOrbDescriptor({ ...FILE_ORB, kind: " hologram" }), TypeError);
  assert.throws(() => goddessOrbDescriptor({ ...FILE_ORB, label: "" }), TypeError);
  assert.throws(() => goddessOrbDescriptor({ ...FILE_ORB, ring: -1 }), TypeError);
  assert.ok(GODDESS_ORB_KINDS.includes("chat"));
});

test("the stage CSS makes the slice-3 stamps visible without leaking a denied label (slice 4)", () => {
  // Docked = held (static gold outline + glow, no animation);
  // blocked = kind only (red outline, desaturated, chip
  // suppressed even under the hover/focus chip rules, so the
  // visual layer cannot leak the label the plan withheld);
  // thinking presence lifts her presenting arm by the
  // storyboard's 5 degrees, transform only, gated on the
  // animated flag, and the arm layer's reduced-motion kill
  // (.ob-goddess-layer) covers the new keyframes.
  const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
  assert.match(css, /\.ob-node\[data-goddess-stage=docked\] \.ob-orb\{outline:2px solid var\(--gold\)/);
  assert.match(css, /\.ob-node\[data-goddess-stage=blocked\] \.ob-orb\{outline:2px solid var\(--red\)/);
  assert.match(css, /\.ob-node\[data-goddess-stage=blocked\] \.ob-chip\{display:none!important\}/,
    "a blocked orb's label chip never displays, even on hover");
  assert.match(css, /\[data-goddess-animated=true\] #ob-map\[data-goddess-presence=thinking\] \.ob-goddess \.ob-goddess-arm\{[^}]*animation:ob-goddess-reach/);
  assert.match(css, /@keyframes ob-goddess-reach\{from\{transform:rotate\(0deg\)\}to\{transform:rotate\(-5deg\)\}\}/,
    "the reach lift is the storyboard's 5 degrees");
  const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
  assert.match(html, /class="ob-goddess-layer ob-goddess-arm"/,
    "the arm carries ob-goddess-layer, so reduced-motion kills the reach");
});

test("the choreography returns a pulled orb to its exact seat; a vanished orb clears", () => {
  const plan = goddessOrbPullPlan({ orb: FILE_ORB });
  const back = goddessOrbReturnPlan({ plan, stillAdmitted: true });
  assert.deepEqual(back.returnTo, { ring: 1, seat: 3 });
  assert.equal(back.cleared, false);
  const gone = goddessOrbReturnPlan({ plan, stillAdmitted: false });
  assert.equal(gone.returnTo, null);
  assert.equal(gone.cleared, true);
  assert.throws(() => goddessOrbReturnPlan({ plan: { pull: false } }), TypeError);
});

test("the state machine walks seat -> dock -> seat and maps to goddess presence", () => {
  assert.equal(goddessOrbTransition("seated", "pull_start"), "reaching");
  assert.equal(goddessOrbTransition("reaching", "pull_arrived"), "docked");
  assert.equal(goddessOrbTransition("docked", "owner_dismiss"), "returning");
  assert.equal(goddessOrbTransition("returning", "return_done"), "seated");
  assert.equal(goddessOrbTransition("docked", "orb_vanished"), "seated");
  assert.throws(() => goddessOrbTransition("seated", "pull_arrived"), TypeError);
  assert.equal(goddessOrbPresenceActivity("reaching"), "thinking");
  assert.equal(goddessOrbPresenceActivity("blocked"), "blocked");
  assert.equal(goddessOrbPresenceActivity("docked"), "idle");
});
