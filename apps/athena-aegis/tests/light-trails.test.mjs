// ATHENA-LIGHT-1: light travels only to what she is really using.
import { test } from "node:test";
import assert from "node:assert/strict";
import { orbsOf } from "../ui/light-trails.mjs";

test("a tool call names its own orb, folder, screen and task, and nothing else", () => {
  const folders = [{ name: "Work", path: "C:/Work" }, { name: "Home", path: "C:/Home" }];
  const apps = [{ name: "World", target: "nav-world" }, { name: "Night sky", target: "nav-sky" }], views = { night_sky: "Night sky" };
  assert.deepEqual(orbsOf(null), []);
  assert.deepEqual(orbsOf({ name: "get_weather", args: { place: "Work" } }, { folders }), ["tool:get_weather"]);
  assert.deepEqual(orbsOf({ name: "read_file", args: { path: "Work/a.txt" } }, { folders }), ["tool:read_file", "file:shared/C:/Work"]);
  assert.deepEqual(orbsOf({ name: "read_file", args: { path: "a.txt" } }, { folders }), ["tool:read_file"], "an unsure folder is not lit");
  assert.deepEqual(orbsOf({ name: "list_folder", args: { path: "." }, task: "x" }, { folders: folders.slice(0, 1), task: "morning" }), ["tool:list_folder", "tool:task:morning", "file:shared/C:/Work"]);
  assert.deepEqual(orbsOf({ name: "show_view", args: { view: "night_sky" } }, { apps, views }), ["tool:show_view", "app:nav-sky"]);
  assert.deepEqual(orbsOf({ name: "show_on_globe", args: {} }, { apps }), ["tool:show_on_globe", "app:nav-world"]);
});
