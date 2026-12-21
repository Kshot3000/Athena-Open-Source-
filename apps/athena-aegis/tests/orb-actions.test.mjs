import { test } from "node:test";
import assert from "node:assert/strict";
import { planFileRequest } from "../ui/file-front-door.mjs";
import { createToolProposal, confirmToolProposal, cancelToolProposal } from "../ui/tool-proposal.mjs";
import {
  AEGIS_DENIED_LINE, AEGIS_DENIED_VERDICT, orbActionCard, orbCompletionRefresh,
  orbOrreryCompletionRefresh,
} from "../ui/orb-actions.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

const PERMS = {}; // gate defaults: ordinary paths allow, writes ask, protected deny

test("needs-target: a read with no file focuses Choose file and keeps the request", () => {
  const card = orbActionCard(planFileRequest({ text: "read it for me" }));
  assert.equal(card.state, "needs-target");
  assert.equal(card.focus, "choose-file");
  assert.equal(card.canRun, false);
});

test("needs-target: a move without a destination focuses Choose destination", () => {
  const card = orbActionCard(planFileRequest({ text: "move documents/plan.md" }));
  assert.equal(card.state, "needs-target");
  assert.equal(card.focus, "choose-destination");
});

test("protected path: exact Aegis verdict + Athena line, no protected details anywhere", () => {
  const card = orbActionCard(planFileRequest({ text: "read app/.env" }));
  assert.equal(card.state, "denied");
  assert.equal(card.aegisVerdict, AEGIS_DENIED_VERDICT);
  assert.equal(card.athenaLine, AEGIS_DENIED_LINE);
  assert.equal(card.showsProtectedDetails, false);
  assert.equal(JSON.stringify(card).includes(".env"), false);
  assert.equal(card.canRun, false);
});

test("read allowed: the card offers the run with no invented confirmation", () => {
  const card = orbActionCard(planFileRequest({ text: "read notes/todo.md" }));
  assert.equal(card.state, "read-allowed");
  assert.equal(card.canRun, true);
  assert.deepEqual(card.actions, ["run"]);
});

test("mutation review: Cancel precedes the plain action label; nothing runs unconfirmed", () => {
  const plan = planFileRequest({ text: "move documents/plan.md to archive/plan.md" });
  const proposal = createToolProposal("file-write", { path: "archive/plan.md" }, PERMS);
  const card = orbActionCard(plan, proposal);
  assert.equal(card.state, "review");
  assert.equal(card.confirmLabel, "Move file");
  assert.deepEqual(card.actions, ["cancel", "confirm"]);
  assert.equal(card.canRun, false);
  assert.equal(card.action, proposal.action);
});

test("mutation review: a confirmed proposal makes the card runnable", () => {
  const plan = planFileRequest({ text: "delete documents/old.md" });
  const args = { path: "documents/old.md" };
  const proposal = confirmToolProposal(createToolProposal("file-write", args, PERMS), "file-write", args);
  const card = orbActionCard(plan, proposal);
  assert.equal(card.state, "review");
  assert.equal(card.confirmed, true);
  assert.equal(card.canRun, true);
  assert.equal(card.confirmLabel, "Delete file");
});

test("changed target: a failed confirmation is an expired card that authorises nothing", () => {
  const plan = planFileRequest({ text: "delete documents/old.md" });
  const shown = createToolProposal("file-write", { path: "documents/old.md" }, PERMS);
  const stale = confirmToolProposal(shown, "file-write", { path: "documents/other.md" });
  const card = orbActionCard(plan, stale);
  assert.equal(card.state, "expired");
  assert.equal(card.label, "Change expired");
  assert.deepEqual(card.actions, ["review-again"]);
  assert.equal(card.canRun, false);
});

test("cancelled proposal: terminal card, nothing runs", () => {
  const plan = planFileRequest({ text: "delete documents/old.md" });
  const proposal = cancelToolProposal(createToolProposal("file-write", { path: "documents/old.md" }, PERMS));
  const card = orbActionCard(plan, proposal);
  assert.equal(card.state, "cancelled");
  assert.equal(card.canRun, false);
});

test("voice and text yield the same denied card for the same protected request", () => {
  const text = orbActionCard(planFileRequest({ text: "read app/.env", origin: "text" }));
  const voice = orbActionCard(planFileRequest({ text: "read app/.env", origin: "voice" }));
  assert.equal(voice.state, text.state);
  assert.equal(voice.aegisVerdict, text.aegisVerdict);
});

test("completion refresh: only the affected branch refreshes; selection survives", () => {
  const prev = [
    { id: "folder:docs", kind: "folder", name: "docs", parentId: null, status: null },
    { id: "file:docs/a", kind: "file", name: "a", parentId: "folder:docs", status: null },
    { id: "folder:other", kind: "folder", name: "other", parentId: null, status: null },
  ];
  const next = [
    prev[0],
    { id: "file:docs/b", kind: "file", name: "b", parentId: "folder:docs", status: null },
    prev[2],
  ];
  const out = orbCompletionRefresh(prev, next, "folder:other");
  assert.deepEqual(out.refreshIds, ["file:docs/b", "folder:docs"]);
  assert.equal(out.selectionKept, true);
  assert.equal(out.clearedSelection, null);
});

test("revoked scope: the removed branch clears a selection inside it", () => {
  const prev = [
    { id: "folder:secret", kind: "folder", name: "secret", parentId: null, status: null },
    { id: "file:secret/x", kind: "file", name: "x", parentId: "folder:secret", status: null },
  ];
  const out = orbCompletionRefresh(prev, [], "file:secret/x");
  assert.equal(out.selectionKept, false);
  assert.equal(out.clearedSelection, "file:secret/x");
  assert.deepEqual(out.diff.removed, ["file:secret/x", "folder:secret"]);
});

// --- APP-ORB-4 step 18: completion refresh over the orrery plan ---

const orreryPlan = nodes => orbOrreryState({ nodes, stage: orbStageState({}) });

const baseNodes = [
  { id: "obelisk", kind: "obelisk" },
  { id: "f1", kind: "file" },
  { id: "d1", kind: "folder" },
];

test("orrery refresh: an added orbiter refreshes, a surviving selection is kept", () => {
  const prev = orreryPlan(baseNodes);
  const next = orreryPlan([...baseNodes, { id: "n1", kind: "note" }]);
  const out = orbOrreryCompletionRefresh(prev, next, "f1");
  assert.deepEqual(out.added, ["n1"]);
  assert.deepEqual(out.refreshIds, ["n1"]);
  assert.deepEqual(out.removed, []);
  assert.equal(out.selectionKept, true);
  assert.equal(out.clearedSelection, null);
  assert.ok(Object.isFrozen(out));
});

test("orrery refresh: a part removed by a revoked scope clears its selection", () => {
  const prev = orreryPlan(baseNodes);
  const next = orreryPlan(baseNodes.map(n => n.id === "f1" ? { ...n, denied: true } : n));
  const out = orbOrreryCompletionRefresh(prev, next, "f1");
  assert.deepEqual(out.removed, ["f1"]);
  assert.deepEqual(out.refreshIds, []);
  assert.equal(out.selectionKept, false);
  assert.equal(out.clearedSelection, "f1");
  // The denied orbiter is nowhere in the next plan or the decision.
  assert.ok(!JSON.stringify(next).includes("f1"));
  assert.ok(!JSON.stringify(out).includes("denied"));
});

test("orrery refresh: a removed core clears a core selection; no selection stays null", () => {
  const prev = orreryPlan(baseNodes);
  const next = orreryPlan(baseNodes.filter(n => n.kind !== "obelisk"));
  const cleared = orbOrreryCompletionRefresh(prev, next, "obelisk");
  assert.deepEqual(cleared.removed, ["obelisk"]);
  assert.equal(cleared.selectionKept, false);
  assert.equal(cleared.clearedSelection, "obelisk");
  const idle = orbOrreryCompletionRefresh(prev, prev);
  assert.deepEqual(idle.added, []);
  assert.deepEqual(idle.removed, []);
  assert.equal(idle.selectionKept, null);
  assert.equal(idle.clearedSelection, null);
});

test("orrery refresh: a selection naming the newly added part is kept", () => {
  const prev = orreryPlan(baseNodes);
  const next = orreryPlan([...baseNodes, { id: "t1", kind: "tool" }]);
  const out = orbOrreryCompletionRefresh(prev, next, "t1");
  assert.equal(out.selectionKept, true);
  assert.deepEqual(out.refreshIds, ["t1"]);
});

test("orrery refresh: malformed plans and selections throw", () => {
  const prev = orreryPlan(baseNodes);
  assert.throws(() => orbOrreryCompletionRefresh(prev, null), TypeError);
  assert.throws(() => orbOrreryCompletionRefresh(prev, { core: null, orbs: "nope" }), TypeError);
  assert.throws(() => orbOrreryCompletionRefresh(prev, prev, "ghost"), TypeError);
  assert.throws(() => orbOrreryCompletionRefresh(prev, prev, ""), TypeError);
  const dup = { core: null, orbs: Object.freeze([
    Object.freeze({ id: "x", kind: "file", label: "File" }),
    Object.freeze({ id: "x", kind: "file", label: "File" }),
  ]) };
  assert.throws(() => orbOrreryCompletionRefresh(dup, prev), TypeError);
  const collision = { core: Object.freeze({ id: "x", kind: "obelisk", label: "Obelisk" }),
    orbs: Object.freeze([Object.freeze({ id: "x", kind: "file", label: "File" })]) };
  assert.throws(() => orbOrreryCompletionRefresh(prev, collision), TypeError);
  const forged = { core: null, orbs: Object.freeze([
    Object.freeze({ id: "x", kind: "file", label: "Secret plans" }),
  ]) };
  assert.throws(() => orbOrreryCompletionRefresh(prev, forged), TypeError);
  const unknown = { core: null, orbs: Object.freeze([
    Object.freeze({ id: "x", kind: "portal", label: "Portal" }),
  ]) };
  assert.throws(() => orbOrreryCompletionRefresh(prev, unknown), TypeError);
});

test("orrery refresh: inputs are never mutated", () => {
  const prev = orreryPlan(baseNodes);
  const next = orreryPlan([...baseNodes, { id: "s1", kind: "skill" }]);
  const beforePrev = JSON.stringify(prev);
  const beforeNext = JSON.stringify(next);
  orbOrreryCompletionRefresh(prev, next, "s1");
  assert.equal(JSON.stringify(prev), beforePrev);
  assert.equal(JSON.stringify(next), beforeNext);
});
