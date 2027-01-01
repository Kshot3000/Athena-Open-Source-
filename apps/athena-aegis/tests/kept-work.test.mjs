// KEEP-WORK-1: unfinished work stays on the device.
import test from "node:test";
import assert from "node:assert/strict";
import { createKeptWork } from "../ui/kept-work.mjs";
import { asPoster, newId, newPoster } from "../ui/poster-logic.mjs";

const shelf = () => { const all = new Map(); return { all, getItem: key => all.get(key) ?? null, setItem: (key, value) => void all.set(key, String(value)), removeItem: key => void all.delete(key) }; };
function window() { const waiting = [], on = {}; return { setTimeout: act => waiting.push(act), clearTimeout: nr => { if (nr) waiting[nr - 1] = null; }, addEventListener: (name, act) => { on[name] = act; }, document: { visibilityState: "visible", addEventListener: (name, act) => { on[name] = act; } }, on, quiet() { for (const act of waiting.splice(0)) act?.(); } }; }
const box = () => { const calls = []; return { calls, put: async (...all) => { calls.push(["put", ...all]); }, get: async (tool, id) => id === "a" ? "file a" : undefined, clear: async (...all) => { calls.push(["clear", ...all]); } }; };
const made = (storage, view = window(), files = box()) => ({ view, files, work: createKeptWork({ storage, key: "k", files, tool: "poster", view }) });

test("what changed is written once things are quiet, and read by the next start", () => {
  const storage = shelf(), { view, work } = made(storage); let asked = 0;
  for (const words of ["Y", "Ya", "Yard sale"]) work.changed(() => { asked++; return { words }; });
  assert.equal(storage.all.size, 0); view.quiet(); assert.equal(asked, 1, "typing does not write at every letter");
  const next = made(storage); assert.deepEqual(next.work.read(() => ["a"]), { words: "Yard sale" }); assert.deepEqual(next.files.calls, [["clear", "poster", ["a"]]], "photos no work names any more go");
  next.work.changed(() => null); next.view.quiet(); assert.equal(storage.all.size, 0, "an empty page keeps nothing");
});

test("Android puts an app away and may close it at once", () => {
  const storage = shelf(), { view, work } = made(storage); work.changed(() => ({ words: "Yard sale" }));
  view.on.visibilitychange(); assert.equal(storage.all.size, 0); view.document.visibilityState = "hidden"; view.on.visibilitychange(); assert.match(storage.all.get("k"), /Yard sale/);
});

test("deleted is deleted, also when something was still to be written", () => {
  const storage = shelf(), { view, work, files } = made(storage); work.changed(() => ({ words: "secret" })); view.quiet(); work.changed(() => ({ words: "secret too" }));
  work.forget(); view.quiet(); assert.equal(storage.all.size, 0); assert.deepEqual(files.calls.at(-1), ["clear", "poster"]);
});

test("a damaged or full store stops nothing", async () => {
  for (const raw of ["{", "null", "[]", '{"v":2,"work":{}}', '{"v":1,"work":7}']) { const storage = shelf(); storage.setItem("k", raw); assert.equal(made(storage).work.read(), null, raw); }
  const storage = shelf(); storage.setItem("k", '{"v":1,"work":{}}'); assert.equal(made(storage).work.read(work => work.photos.map(one => one.id)), null, "work without its parts");
  const full = { getItem: () => null, setItem() { throw Error("full"); }, removeItem() {} }, { view, work } = made(full); work.changed(() => ({})); view.quiet();
  assert.equal(await work.file("a"), "file a"); assert.equal(await work.file("b"), null); assert.equal(await createKeptWork({ storage, key: "k", files: null, tool: "x", view: window() }).file("a"), null);
});

test("a poster from before is a poster, and new things on it get numbers of their own", () => {
  const poster = newPoster("empty", { paper: "letter" }), kept = JSON.parse(JSON.stringify(poster)); kept.things[0].id = "t900"; kept.things.push({ type: "photo", id: "t901", x: 1, y: 1, w: 10, h: 10, turn: 0, photo: "t950" });
  assert.deepEqual(asPoster(kept).things, kept.things); assert.equal(newId(), "t951");
  for (const wrong of [null, {}, { ...kept, design: "nope" }, { ...kept, palette: "nope" }, { ...kept, high: 0 }, { ...kept, things: [{}] }, { ...kept, things: "x" }]) assert.equal(asPoster(wrong), null);
});
