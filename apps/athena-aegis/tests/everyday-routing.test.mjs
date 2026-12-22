import test from "node:test";
import assert from "node:assert/strict";
import { requests, routeOf, routes } from "./everyday/route.mjs";

const now = new Date(2026, 11, 22, 13, 5);
const sent = requests.map(item => ({ ...item, route: routeOf(item.ask, now) }));

test("the route list is read from the app and covers its phrase shortcuts", () => {
  for (const name of ["reminder", "memory", "quick", "world", "sky", "now", "chess"]) assert.ok(routes.includes(name), name);
  assert.ok(requests.length >= 240);
});

test("no everyday request is sent to the wrong place", () => {
  assert.deepEqual(sent.filter(({ want, route }) => route && !want.includes(route)).map(({ ask, route }) => `${ask} -> ${route}`), []);
});

// The model has no tool for these, so she could only pretend.
test("reminders, notes and exact answers never depend on the model", () => {
  assert.deepEqual(sent.filter(({ want, route }) => !route && ["reminder", "memory", "quick"].includes(want[0]) && !want.includes("chat")).map(({ ask }) => ask), []);
});
