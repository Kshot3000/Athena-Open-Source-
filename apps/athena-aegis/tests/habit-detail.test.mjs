import assert from "node:assert/strict";
import test from "node:test";
import { runUnit, runWords } from "../ui/habits-source.mjs";
import { habitNotice } from "../ui/habits-view.mjs";

for (const [habit, unit] of [
  [{ days: [0, 1, 2, 3, 4, 5, 6] }, "day"],
  [{ days: [1, 3, 5] }, "time"],
  [{ days: [0, 1, 2, 3, 4, 5, 6], times: 3 }, "week"],
]) {
  test(`the habit detail and chat agree on a single ${unit} and longer runs`, () => {
    assert.equal(runUnit(habit, 0), `${unit}s in a row`);
    assert.equal(runWords(habit, 0), "");
    for (const count of [1, 2, 11]) {
      const label = `${unit}${count === 1 ? "" : "s"} in a row`;
      assert.equal(runUnit(habit, count), label);
      assert.equal(runWords(habit, count), `${count} ${label}`);
    }
  });
}

test("notification limits take precedence over a previous closed-app schedule", () => {
  const ok = { native: true, enabled: true, permission: "granted", whenClosed: true };
  assert.equal(habitNotice(ok), "");
  assert.match(habitNotice({ ...ok, native: false }), /preview/);
  assert.match(habitNotice({ ...ok, enabled: false }), /off.*Reminders/);
  assert.match(habitNotice({ ...ok, permission: "off" }), /off/);
  assert.match(habitNotice({ ...ok, permission: "denied" }), /blocking.*settings/);
  for (const permission of ["unknown", null]) {
    assert.match(habitNotice({ ...ok, permission }), /confirm.*chat/);
  }
  assert.match(habitNotice({ ...ok, whenClosed: false }), /running/);
});
