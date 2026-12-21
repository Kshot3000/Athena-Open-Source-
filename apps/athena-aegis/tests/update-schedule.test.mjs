import test from "node:test";
import assert from "node:assert/strict";
import {
  DAILY_CHECK_INTERVAL_MS,
  UPDATE_CHECK_STATE_KEY,
  badgeLabel,
  defaultCheckState,
  hasAvailableUpdate,
  loadCheckState,
  recordCheckResult,
  recordInstalled,
  runAutoCheck,
  saveCheckState,
  shouldAutoCheck,
} from "../ui/update-schedule.mjs";

const ENABLED = { current_version: "0.1.0", platform: "windows", enabled: true, automatic_install: false, message: "ready" };
const DISABLED = { ...ENABLED, enabled: false };
const DAY = DAILY_CHECK_INTERVAL_MS;
const T0 = 1_700_000_000_000;

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    map,
  };
}

test("schedule: due on first launch only when the capability is enabled", () => {
  assert.equal(shouldAutoCheck(ENABLED, defaultCheckState(), T0), true);
  assert.equal(shouldAutoCheck(DISABLED, defaultCheckState(), T0), false);
  assert.equal(shouldAutoCheck(null, defaultCheckState(), T0), false);
  assert.equal(shouldAutoCheck(undefined, defaultCheckState(), T0), false);
  // automatic_install on the capability never substitutes for enabled,
  // and this module has no install path at all.
  assert.equal(shouldAutoCheck({ ...ENABLED, enabled: false, automatic_install: true }, defaultCheckState(), T0), false);
});

test("schedule: once daily — not due inside 24h, due at 24h, clock skew waits", () => {
  const state = { lastCheckAt: T0, availableVersion: null };
  assert.equal(shouldAutoCheck(ENABLED, state, T0 + DAY - 1), false);
  assert.equal(shouldAutoCheck(ENABLED, state, T0 + DAY), true);
  assert.equal(shouldAutoCheck(ENABLED, state, T0 - 1000), false);
});

test("state: malformed stored state falls back to defaults", () => {
  const storage = fakeStorage({ [UPDATE_CHECK_STATE_KEY]: "{not json" });
  assert.deepEqual(loadCheckState(storage), defaultCheckState());
  const junk = fakeStorage({
    [UPDATE_CHECK_STATE_KEY]: JSON.stringify({ lastCheckAt: "soon", availableVersion: "not semver" }),
  });
  assert.deepEqual(loadCheckState(junk), defaultCheckState());
  assert.deepEqual(loadCheckState(fakeStorage()), defaultCheckState());
  assert.deepEqual(loadCheckState(undefined), defaultCheckState());
});

test("state: save/load round-trips only the two sanctioned fields", () => {
  const storage = fakeStorage();
  const saved = saveCheckState(
    { lastCheckAt: T0, availableVersion: "0.2.0", telemetry: "nope", extra: 1 },
    storage,
  );
  assert.deepEqual(saved, { lastCheckAt: T0, availableVersion: "0.2.0" });
  assert.deepEqual(loadCheckState(storage), saved);
  assert.deepEqual(Object.keys(JSON.parse(storage.map.get(UPDATE_CHECK_STATE_KEY))).sort(),
    ["availableVersion", "lastCheckAt"]);
});

test("record: only a well-formed available result marks an update", () => {
  const before = defaultCheckState();
  assert.deepEqual(
    recordCheckResult(before, { available: true, version: "0.2.0" }, T0),
    { lastCheckAt: T0, availableVersion: "0.2.0" });
  assert.deepEqual(
    recordCheckResult(before, { available: false, version: null }, T0),
    { lastCheckAt: T0, availableVersion: null });
  assert.deepEqual(
    recordCheckResult(before, { available: true, version: "bogus" }, T0),
    { lastCheckAt: T0, availableVersion: null });
  assert.deepEqual(
    recordCheckResult(before, null, T0),
    { lastCheckAt: T0, availableVersion: null });
  // A later no-update check clears a previously surfaced mark.
  assert.equal(
    recordCheckResult({ lastCheckAt: T0, availableVersion: "0.2.0" },
      { available: false, version: null }, T0 + DAY).availableVersion,
    null);
});

test("badge: label names the version, install clears the mark", () => {
  assert.equal(badgeLabel(defaultCheckState()), null);
  assert.equal(hasAvailableUpdate(defaultCheckState()), false);
  const marked = { lastCheckAt: T0, availableVersion: "1.2.3" };
  assert.equal(badgeLabel(marked), "Update 1.2.3 available");
  assert.equal(hasAvailableUpdate(marked), true);
  assert.deepEqual(recordInstalled(marked), { lastCheckAt: T0, availableVersion: null });
});

test("auto-check: disabled capability never calls the bridge check", async () => {
  let checks = 0;
  const outcome = await runAutoCheck({
    getCapability: async () => DISABLED,
    checkUpdate: async () => { checks += 1; return { available: true, version: "9.9.9" }; },
    storage: fakeStorage(),
    now: T0,
  });
  assert.equal(checks, 0);
  assert.deepEqual({ checked: outcome.checked, reason: outcome.reason },
    { checked: false, reason: "disabled" });
});

test("auto-check: not due inside the daily window, bridge untouched", async () => {
  let checks = 0;
  const storage = fakeStorage({
    [UPDATE_CHECK_STATE_KEY]: JSON.stringify({ lastCheckAt: T0, availableVersion: null }),
  });
  const outcome = await runAutoCheck({
    getCapability: async () => ENABLED,
    checkUpdate: async () => { checks += 1; return { available: true, version: "9.9.9" }; },
    storage,
    now: T0 + DAY - 1,
  });
  assert.equal(checks, 0);
  assert.equal(outcome.reason, "not-due");
});

test("auto-check: a due check runs once, persists state, surfaces availability", async () => {
  let checks = 0;
  const storage = fakeStorage();
  const outcome = await runAutoCheck({
    getCapability: async () => ENABLED,
    checkUpdate: async () => { checks += 1; return { available: true, version: "0.2.0", current_version: "0.1.0", message: "ok" }; },
    storage,
    now: T0,
  });
  assert.equal(checks, 1);
  assert.deepEqual(
    { checked: outcome.checked, available: outcome.available, version: outcome.version },
    { checked: true, available: true, version: "0.2.0" });
  assert.deepEqual(loadCheckState(storage), { lastCheckAt: T0, availableVersion: "0.2.0" });
  // The very next launch inside the window does not check again.
  const second = await runAutoCheck({
    getCapability: async () => ENABLED,
    checkUpdate: async () => { checks += 1; return { available: true, version: "0.2.0" }; },
    storage,
    now: T0 + 1000,
  });
  assert.equal(checks, 1);
  assert.equal(second.checked, false);
  // ...but the persisted mark still surfaces the badge.
  assert.equal(badgeLabel(loadCheckState(storage)), "Update 0.2.0 available");
});

test("auto-check: a failed check does not advance the schedule", async () => {
  const storage = fakeStorage();
  await assert.rejects(runAutoCheck({
    getCapability: async () => ENABLED,
    checkUpdate: async () => { throw new Error("feed unreachable"); },
    storage,
    now: T0,
  }), /feed unreachable/);
  assert.deepEqual(loadCheckState(storage), defaultCheckState());
});

test("auto-check module exposes no install path", async () => {
  const mod = await import("../ui/update-schedule.mjs");
  assert.equal(Object.keys(mod).some((k) => /install/i.test(k) && k !== "recordInstalled"), false);
});
