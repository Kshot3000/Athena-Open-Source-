// ATHENA-LIGHT-1: light travels only to what she is really using.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createTrails, orbsOf } from "../ui/light-trails.mjs";

test("light goes out, flows while the work runs, and returns with the answer once", () => {
  const trails = createTrails();
  assert.deepEqual(trails.look(0), { trails: [], arrived: 0 }, "no work, no light");
  trails.work(["tool:a"], 100);
  const out = trails.look(200).trails[0];
  assert.ok(out.to > 0 && out.to < 1 && out.head === out.to && !out.flow);
  trails.work(["tool:a"], 900);
  assert.deepEqual(trails.look(5000).trails, [{ id: "tool:a", from: 0, to: 1, head: null, light: 1, flow: true }], "asking again does not restart it");
  trails.work([], 6000, true);
  const early = trails.look(6100), late = trails.look(6400);
  assert.ok(early.trails[0].to > late.trails[0].to, "it comes back to her");
  assert.equal(early.arrived + late.arrived, 0);
  assert.deepEqual(trails.look(6700), { trails: [], arrived: 1 });
  assert.deepEqual(trails.look(6800), { trails: [], arrived: 0 });
});

test("a step that failed or was stopped brings nothing back", () => {
  const trails = createTrails();
  trails.work(["tool:a"], 0);
  trails.work([], 1000, false);
  const fading = trails.look(1200);
  assert.ok(fading.trails[0].light < 1 && fading.trails[0].head === null);
  assert.deepEqual(trails.look(2000), { trails: [], arrived: 0 });
});

test("several at once end on their own, and a tool can be used twice", () => {
  const trails = createTrails();
  trails.work(["tool:a", "file:b"], 0);
  trails.work(["file:b"], 1000, true);
  assert.deepEqual(trails.look(1100).trails.map(({ id, flow }) => [id, flow]), [["tool:a", false], ["file:b", true]]);
  trails.work(["file:b", "tool:a"], 1200, true);
  assert.equal(trails.look(1200).arrived, 0);
  assert.equal(trails.look(3000).trails.length, 2);
});

test("a new memory gets one gift of light, and stillness shows only real work", () => {
  const trails = createTrails();
  trails.give("memory:x", 0);
  assert.equal(trails.look(500).trails.length, 1);
  assert.deepEqual(trails.look(1200), { trails: [], arrived: 0 });
  trails.give("memory:y", 2000);
  trails.work(["tool:a"], 2000);
  assert.deepEqual(trails.still(), [{ id: "tool:a", from: 0, to: 1, head: null, light: 1, flow: false }]);
});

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
