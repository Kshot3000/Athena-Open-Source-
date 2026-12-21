import { test } from "node:test";
import assert from "node:assert/strict";
import { orbAnnouncement, createOrbAnnouncer, ORB_OUTCOMES, orbOrreryAnnouncement } from "../ui/orb-announce.mjs";
import { orbActionCard, AEGIS_DENIED_VERDICT, AEGIS_DENIED_LINE } from "../ui/orb-actions.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

test("the outcome vocabulary is exactly the card states plus inspection and completion", () => {
  assert.deepEqual([...ORB_OUTCOMES], [
    "inspected", "needs-target", "read-allowed", "review",
    "expired", "cancelled", "denied", "completed",
  ]);
});

test("inspection announces the admitted name and kind", () => {
  const a = orbAnnouncement({ type: "inspected", name: "notes.md", kind: "file" });
  assert.equal(a.text, "notes.md, file, selected.");
});

test("needs-target names the exact Choose control the card focuses", () => {
  assert.equal(orbAnnouncement({ type: "needs-target", focus: "choose-file" }).text,
    "Choose a file to continue.");
  assert.equal(orbAnnouncement({ type: "needs-target", focus: "choose-folder" }).text,
    "Choose a folder to continue.");
  assert.equal(orbAnnouncement({ type: "needs-target", focus: "choose-destination" }).text,
    "Choose a destination to continue.");
  assert.throws(() => orbAnnouncement({ type: "needs-target", focus: "choose-user" }), TypeError);
});

test("read-allowed and completed announce the admitted item name", () => {
  assert.equal(orbAnnouncement({ type: "read-allowed", name: "report.pdf" }).text,
    "Read allowed: report.pdf.");
  assert.equal(orbAnnouncement({ type: "completed", name: "report.pdf" }).text,
    "Change completed: report.pdf.");
  assert.equal(orbAnnouncement({ type: "completed" }).text, "Change completed.");
});

test("review announces Cancel before the confirm label, like the card", () => {
  assert.equal(orbAnnouncement({ type: "review", confirmLabel: "Move file" }).text,
    "Review required. Cancel, or choose Move file.");
  assert.equal(orbAnnouncement({ type: "review" }).text,
    "Review required. Cancel, or choose Confirm.");
});

test("expired and cancelled announce their card states", () => {
  assert.equal(orbAnnouncement({ type: "expired" }).text, "Change expired. Review again.");
  assert.equal(orbAnnouncement({ type: "cancelled" }).text, "Cancelled. Nothing was changed.");
});

test("a denial announces only the Aegis constants — a protected name passed in never appears", () => {
  const a = orbAnnouncement({
    type: "denied", name: "id_rsa", path: "/home/user/.ssh/id_rsa",
  });
  assert.equal(a.text, `${AEGIS_DENIED_VERDICT} ${AEGIS_DENIED_LINE}`);
  assert.ok(!a.text.includes("id_rsa"));
  assert.ok(!a.text.includes(".ssh"));
});

test("an announcement can be built straight from a real action card", () => {
  const denied = orbActionCard({ intent: "read", status: "denied", decision: "deny" });
  assert.equal(denied.state, "denied");
  assert.equal(orbAnnouncement({ type: denied.state }).text,
    `${AEGIS_DENIED_VERDICT} ${AEGIS_DENIED_LINE}`);
  const needs = orbActionCard({ intent: "organize-move", status: "needs-target" });
  assert.equal(orbAnnouncement({ type: needs.state, focus: needs.focus }).text,
    "Choose a destination to continue.");
});

test("one announcement per outcome: a re-rendered outcome is suppressed", () => {
  const announcer = createOrbAnnouncer();
  const outcome = { type: "read-allowed", name: "report.pdf" };
  assert.equal(announcer.announce(outcome), "Read allowed: report.pdf.");
  assert.equal(announcer.announce(outcome), null);
  assert.equal(announcer.announce({ ...outcome }), null); // equal outcome, new object
});

test("a different outcome announces, and a recurring outcome announces again after it", () => {
  const announcer = createOrbAnnouncer();
  assert.equal(announcer.announce({ type: "expired" }), "Change expired. Review again.");
  assert.equal(announcer.announce({ type: "cancelled" }), "Cancelled. Nothing was changed.");
  assert.equal(announcer.announce({ type: "expired" }), "Change expired. Review again.");
});

test("same type with different detail is a different outcome and announces", () => {
  const announcer = createOrbAnnouncer();
  assert.equal(announcer.announce({ type: "inspected", name: "a.txt", kind: "file" }),
    "a.txt, file, selected.");
  assert.equal(announcer.announce({ type: "inspected", name: "b.txt", kind: "file" }),
    "b.txt, file, selected.");
});

test("reset clears the memory for a new session", () => {
  const announcer = createOrbAnnouncer();
  const outcome = { type: "completed" };
  assert.equal(announcer.announce(outcome), "Change completed.");
  assert.equal(announcer.announce(outcome), null);
  announcer.reset();
  assert.equal(announcer.announce(outcome), "Change completed.");
});

const ORRERY = {
  core: { id: "obelisk", kind: "obelisk", label: "Obelisk" },
  orbs: [
    { id: "f1", kind: "file", label: "File" },
    { id: "d1", kind: "folder", label: "Folder" },
    { id: "s1", kind: "system", label: "System" },
  ],
};

test("orrery announcement: a resting presence announces nothing", () => {
  assert.equal(orbOrreryAnnouncement(ORRERY), null);
  assert.equal(orbOrreryAnnouncement({ core: null, orbs: [] }), null);
});

test("orrery announcement: selection and focus speak the kind label only", () => {
  assert.deepEqual(orbOrreryAnnouncement(ORRERY, { selectedId: "f1" }),
    { key: "orrery:f1:selected", text: "File selected." });
  assert.deepEqual(orbOrreryAnnouncement(ORRERY, { focusedId: "d1" }),
    { key: "orrery:d1:focused", text: "Folder focused." });
  assert.deepEqual(orbOrreryAnnouncement(ORRERY, { selectedId: "obelisk" }),
    { key: "orrery:obelisk:selected", text: "Obelisk selected." });
  const a = orbOrreryAnnouncement(ORRERY, { selectedId: "s1" });
  assert.ok(Object.isFrozen(a));
});

test("orrery announcement: selection wins over focus, like the labels fold", () => {
  assert.equal(orbOrreryAnnouncement(ORRERY, { selectedId: "f1", focusedId: "d1" }).text,
    "File selected.");
  assert.equal(orbOrreryAnnouncement(ORRERY, { selectedId: "s1", focusedId: "s1" }).text,
    "System selected.");
});

test("orrery announcement: a real plan announces kind labels only — no node name or denied id anywhere", () => {
  const plan = orbOrreryState({ nodes: [
    { id: "obelisk", kind: "obelisk", name: "Obelisk" },
    { id: "f1", kind: "file", name: "quarterly.txt" },
    { id: "x1", kind: "file", name: "secret-plans.txt", denied: true },
  ], stage: orbStageState({}) });
  const a = orbOrreryAnnouncement(plan, { selectedId: "f1" });
  assert.equal(a.text, "File selected.");
  const rendered = JSON.stringify(a);
  assert.ok(!rendered.includes("quarterly") && !rendered.includes("secret-plans") && !rendered.includes("x1"));
  assert.throws(() => orbOrreryAnnouncement(plan, { selectedId: "x1" }), TypeError);
});

test("orrery announcement: unknown refs, duplicates, collisions and forged labels throw", () => {
  assert.throws(() => orbOrreryAnnouncement(null), TypeError);
  assert.throws(() => orbOrreryAnnouncement({ core: null }), TypeError);
  assert.throws(() => orbOrreryAnnouncement(ORRERY, { selectedId: "ghost" }), TypeError);
  assert.throws(() => orbOrreryAnnouncement(ORRERY, { focusedId: "ghost" }), TypeError);
  assert.throws(() => orbOrreryAnnouncement({ ...ORRERY, orbs: [ORRERY.orbs[0], ORRERY.orbs[0]] }), TypeError);
  assert.throws(() => orbOrreryAnnouncement({ ...ORRERY, core: { id: "f1", kind: "file", label: "File" } }), TypeError);
  assert.throws(() => orbOrreryAnnouncement({ core: null, orbs: [{ id: "f1", kind: "file", label: "quarterly.txt" }] }), TypeError);
  assert.throws(() => orbOrreryAnnouncement({ core: null, orbs: [{ id: "f1", kind: "widget", label: "Widget" }] }), TypeError);
});

test("unknown outcomes and nameless named-outcomes throw, never announce silently", () => {
  assert.throws(() => orbAnnouncement({ type: "teleported" }), TypeError);
  assert.throws(() => orbAnnouncement({ type: "read-allowed" }), TypeError);
  assert.throws(() => orbAnnouncement(null), TypeError);
  assert.throws(() => createOrbAnnouncer().announce({ type: "nope" }), TypeError);
});
