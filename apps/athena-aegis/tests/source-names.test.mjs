import test from "node:test";
import assert from "node:assert/strict";
import { sourceNames } from "../ui/source-names.mjs";
import { readFileSync } from "node:fs";

test("an answer of the app itself says so, and her own answer says nothing", () => {
  const words = message => sourceNames(message).map(name => name.words);
  assert.deepEqual(words({ source: "reminder" }), ["Reminder · on this device"]); assert.deepEqual(words({ source: "memory" }), ["Memory · on this device"]); assert.deepEqual(words({ source: "pc", skill: "Short answers" }), ["On this PC", "Short answers"]);
  assert.deepEqual(words({ source: "connection", connection: "Notion" }), ["Connection · Notion"]); assert.deepEqual(words({ source: "connection" }), ["Connections"]);
  for (const none of [{}, undefined, { source: "chess" }, { source: "toString" }, { skill: 7 }]) assert.deepEqual(words(none), []);
});

test("a name opens a screen that exists", () => {
  const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), own = readFileSync(new URL("../ui/source-names.mjs", import.meta.url), "utf8");
  const targets = new Set(own.match(/nav-[a-z]+/g)); assert.ok(targets.size > 18);
  for (const target of targets) assert.ok(page.includes(`id="${target}"`), target);
  assert.equal(sourceNames({ source: "exact" })[0].target, "", "a sum has no screen of its own");
});
