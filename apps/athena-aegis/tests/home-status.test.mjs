import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HOME_EVAL_CASES,
  HOME_EXCLUDED_DOMAINS,
  HOME_LIMITS,
  HOME_OPERATIONS,
  planHomeRead,
  scoreHomeEval,
  shapeHomeStates,
  shapeHomeStatus,
} from "../ui/home-status.mjs";

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = HOME_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreHomeEval(HOME_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreHomeEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged requests are the fixed GET templates and nothing else", () => {
  const status = planHomeRead({});
  assert.equal(status.ok, true);
  assert.equal(status.readOnly, true);
  assert.deepEqual({ ...status.request }, { method: "GET", url: "http://127.0.0.1:8123/api/" });
  const states = planHomeRead({ operation: "states" });
  assert.deepEqual({ ...states.request }, { method: "GET", url: "http://127.0.0.1:8123/api/states" });
  for (const op of Object.keys(HOME_OPERATIONS)) {
    assert.equal(HOME_OPERATIONS[op].method, "GET", `${op} must stay a GET`);
  }
});

test("every service call and control operation is refused, in any spelling", () => {
  for (const operation of ["call-service", "turn-on", "turn-off", "toggle", "unlock", "lock", "set-temperature", "open-cover", "Call-Service"]) {
    const plan = planHomeRead({ operation });
    assert.equal(plan.decision, "deny", operation);
    assert.equal(plan.request, null);
    assert.match(plan.reasons.join(" "), /never calls a service|not allowed/);
  }
});

test("every staged plan discloses: no change, loopback only, location scope, hand-offs, license owed, no efficacy claim", () => {
  const plan = planHomeRead({});
  assert.match(plan.disclosure.changes, /changes nothing in the home/);
  assert.match(plan.disclosure.dataFlow, /loopback/);
  assert.match(plan.disclosure.scope, /never says where the owner is/);
  assert.match(plan.disclosure.handoffs, /owner hand-off/);
  assert.match(plan.disclosure.license, /license\/redistribution review is still owed/);
  assert.match(plan.disclosure.efficacy, /not independently evaluated/);
});

test("a LAN or remote endpoint is refused in this slice; loopback spellings are allowed", () => {
  for (const endpoint of ["http://192.168.1.30:8123", "http://homeassistant.local:8123", "https://home.example.com"]) {
    assert.equal(planHomeRead({ endpoint }).decision, "deny", endpoint);
  }
  for (const endpoint of ["http://localhost:8123", "http://[::1]:8123", "http://127.0.0.1:8123"]) {
    assert.equal(planHomeRead({ endpoint }).decision, "allow", endpoint);
  }
});

test("a failed status probe is an error, never all clear", () => {
  for (const raw of [null, undefined, "not json", 42]) {
    const shaped = shapeHomeStatus(raw);
    assert.equal(shaped.status, "error");
    assert.equal(shaped.apiRunning, null);
    assert.equal(shaped.message, null);
  }
  const ok = shapeHomeStatus({ message: "API running." });
  assert.equal(ok.status, "ok");
  assert.equal(ok.apiRunning, true);
});

test("states surface id/domain/state/name only — attributes never leave the layer", () => {
  const shaped = shapeHomeStates([
    {
      entity_id: "light.kitchen",
      state: "on",
      attributes: { friendly_name: "Kitchen", brightness: 200, device_id: "abc123" },
    },
    {
      entity_id: "sensor.phone_battery",
      state: "87",
      attributes: { friendly_name: "Phone battery", latitude: 43.1, longitude: -88.2 },
    },
  ]);
  assert.equal(shaped.status, "ok");
  assert.equal(shaped.entities.length, 2);
  const light = shaped.entities[0];
  assert.deepEqual(Object.keys(light).sort(), ["domain", "id", "name", "scope", "state"]);
  assert.equal(light.name, "Kitchen");
  assert.equal(light.domain, "light");
  const json = JSON.stringify(shaped);
  assert.ok(!json.includes("abc123"), "device identifiers never surface");
  assert.ok(!json.includes("43.1"), "coordinates never surface, even on a non-location domain");
});

test("location-bearing domains are excluded and counted, never described", () => {
  const shaped = shapeHomeStates([
    { entity_id: "person.kyle", state: "home", attributes: { friendly_name: "Kyle", latitude: 43.1, longitude: -88.2 } },
    { entity_id: "device_tracker.phone", state: "not_home", attributes: { friendly_name: "Phone" } },
    { entity_id: "light.porch", state: "off", attributes: { friendly_name: "Porch" } },
  ]);
  assert.equal(shaped.excludedCount, 2);
  assert.equal(shaped.entities.length, 1);
  assert.equal(shaped.entities[0].id, "light.porch");
  const json = JSON.stringify(shaped);
  assert.ok(!json.includes("person.kyle") && !json.includes("device_tracker.phone"));
  for (const d of HOME_EXCLUDED_DOMAINS) assert.ok(["person", "device_tracker"].includes(d));
});

test("an unreadable states report is an error, never 'no entities'; an empty list is zero", () => {
  for (const raw of [null, "garbage", { states: [] }]) {
    const shaped = shapeHomeStates(raw);
    assert.equal(shaped.status, "error");
    assert.equal(shaped.excludedCount, null);
  }
  const empty = shapeHomeStates([]);
  assert.equal(empty.status, "ok");
  assert.equal(empty.entities.length, 0);
  assert.equal(empty.excludedCount, 0);
});

test("the entity cap truncates honestly", () => {
  const many = Array.from({ length: HOME_LIMITS.maxEntities + 5 }, (_, i) => ({
    entity_id: `light.l${i}`,
    state: "on",
    attributes: {},
  }));
  const shaped = shapeHomeStates(many);
  assert.equal(shaped.entities.length, HOME_LIMITS.maxEntities);
  assert.equal(shaped.truncated, true);
});
