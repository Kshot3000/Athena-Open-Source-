import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CAL_WRITE_EVAL_CASES,
  CAL_WRITE_OPERATIONS,
  planCalendarWrite,
  scoreCalWriteEval,
} from "../ui/cal-write-plan.mjs";

const EVENT = { summary: "Dentist", start: "2026-12-10T09:00", end: "2026-12-10T10:00" };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = CAL_WRITE_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreCalWriteEval(CAL_WRITE_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "allow", note: "deliberately wrong", operation: "delete-event", collection: "Personal", uid: "evt-1" }];
  const { passed, total, failures } = scoreCalWriteEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "ask");
});

test("an unconfirmed write stages nothing: decision ask, no server config, no call, exact payload shown", () => {
  const plan = planCalendarWrite({ operation: "create-event", collection: "Personal", item: EVENT });
  assert.equal(plan.ok, false);
  assert.equal(plan.decision, "ask");
  assert.equal(plan.serverArgv, null);
  assert.equal(plan.call, null);
  assert.deepEqual({ ...plan.payload }, { collection: "Personal", ...EVENT });
  assert.match(plan.disclosure.confirmation, /per-plan and per-payload/);
  // a truthy non-true confirmation asks again
  assert.equal(planCalendarWrite({ operation: "delete-task", collection: "Tasks", uid: "task-1" }, { confirmed: "yes" }).decision, "ask");
});

test("a confirmed write stages the fixed non-read-only config, one tool group, one call, exact payload", () => {
  const create = planCalendarWrite({ operation: "create-event", collection: "Personal", item: EVENT }, { confirmed: true });
  assert.equal(create.ok, true);
  assert.equal(create.readOnly, false);
  assert.deepEqual([...create.serverArgv], ["dav-mcp", "stdio", "--toolsets", "caldav"]);
  assert.equal(create.call.tool, "create_event");
  assert.deepEqual({ ...create.call.args }, { collection: "Personal", ...EVENT });
  const task = planCalendarWrite({ operation: "create-task", collection: "Tasks", item: { summary: "File the report", due: "2026-12-12" } }, { confirmed: true });
  assert.deepEqual([...task.serverArgv], ["dav-mcp", "stdio", "--toolsets", "vtodo"]);
  assert.equal(task.call.tool, "create_task");
  const update = planCalendarWrite({ operation: "update-contact", collection: "Address Book", uid: "ct-9", item: { name: "Sam" } }, { confirmed: true });
  assert.deepEqual([...update.serverArgv], ["dav-mcp", "stdio", "--toolsets", "carddav"]);
  assert.deepEqual({ ...update.call.args }, { collection: "Address Book", uid: "ct-9", name: "Sam" });
  const del = planCalendarWrite({ operation: "delete-event", collection: "Personal", uid: "evt-1" }, { confirmed: true });
  assert.equal(del.call.tool, "delete_event");
  assert.deepEqual({ ...del.call.args }, { collection: "Personal", uid: "evt-1" });
  for (const op of CAL_WRITE_OPERATIONS) {
    assert.ok(["create-event", "update-event", "delete-event", "create-contact", "update-contact", "delete-contact", "create-task", "update-task", "delete-task"].includes(op));
  }
});

test("invite and reads are refused in any spelling, confirmed or not", () => {
  for (const operation of ["invite", "Invite", "INVITE", "event-list", "contact-read", "calendar-list", "task-list"]) {
    const plan = planCalendarWrite({ operation, collection: "Personal", uid: "evt-1", item: EVENT }, { confirmed: true });
    assert.equal(plan.decision, "deny", operation);
    assert.equal(plan.serverArgv, null);
    assert.equal(plan.call, null);
  }
  // attendees on an event payload are an invite spelling
  const withAttendees = planCalendarWrite(
    { operation: "create-event", collection: "Personal", item: { ...EVENT, attendees: ["a@example.com"] } },
    { confirmed: true },
  );
  assert.equal(withAttendees.decision, "deny");
  assert.match(withAttendees.reasons[0], /invit/i);
});

test("slice-1 refusals are inherited: credentials, server parts, smuggled readOnly, URL collections, path UIDs", () => {
  const base = { operation: "create-event", collection: "Personal", item: EVENT };
  for (const extra of [{ password: "x" }, { username: "owner@example.com" }, { serverUrl: "https://dav.example.com" }, { toolsets: "caldav,carddav" }, { readOnly: true }, { tool: "create_event" }]) {
    const plan = planCalendarWrite({ ...base, ...extra }, { confirmed: true });
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.serverArgv, null);
  }
  assert.equal(planCalendarWrite({ ...base, collection: "https://dav.example.com/cal" }, { confirmed: true }).decision, "deny");
  assert.equal(planCalendarWrite({ ...base, collection: "../Personal" }, { confirmed: true }).decision, "deny");
  assert.equal(
    planCalendarWrite({ operation: "delete-event", collection: "Personal", uid: "../../etc/passwd" }, { confirmed: true }).decision,
    "deny",
  );
});

test("payload validation: end after start, one plain contact email, bounded phone, real due date", () => {
  assert.equal(
    planCalendarWrite({ operation: "create-event", collection: "Personal", item: { ...EVENT, end: "2026-12-10T08:00" } }, { confirmed: true }).decision,
    "deny",
  );
  assert.equal(
    planCalendarWrite({ operation: "create-event", collection: "Personal", item: { ...EVENT, start: "next Tuesday" } }, { confirmed: true }).decision,
    "deny",
  );
  assert.equal(
    planCalendarWrite({ operation: "create-contact", collection: "Address Book", item: { name: "Sam", email: "a@example.com, b@example.com" } }, { confirmed: true }).decision,
    "deny",
  );
  assert.equal(
    planCalendarWrite({ operation: "create-contact", collection: "Address Book", item: { name: "Sam", phone: "call me maybe" } }, { confirmed: true }).decision,
    "deny",
  );
  assert.equal(
    planCalendarWrite({ operation: "create-task", collection: "Tasks", item: { summary: "X", due: "2026-13-40" } }, { confirmed: true }).decision,
    "deny",
  );
  assert.equal(
    planCalendarWrite({ operation: "create-event", collection: "Personal", item: { ...EVENT, summary: "Hi\r\nX-Inject: 1" } }, { confirmed: true }).decision,
    "deny",
  );
});
