import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STAYS_HERE, admitBackup, collect, describeBackup, parseBackupRequest, passwordHint, passwordProblem, putBack } from "../ui/locked-backup.mjs";
import { FORGOTTEN_STORAGE_KEY, loadForgotten, mergeShared } from "../ui/memory-share.mjs";
import { KEPT, SETTINGS } from "../ui/privacy.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const box = (start = {}, room = Infinity) => { const all = new Map(Object.entries(start)); return { all, getItem: k => all.get(k) ?? null, removeItem: k => all.delete(k), setItem(k, v) { if ([...all].reduce((n, [a, b]) => n + (a === k ? 0 : b.length), v.length) > room) throw Error("full"); all.set(k, v); } }; };

test("a backup holds everything she keeps, and not what belongs to this device", () => {
  const every = [...KEPT.flatMap(k => k.keys), ...SETTINGS], storage = box({ ...Object.fromEntries(every.map(k => [k, "x"])), "someone.else": "y" });
  assert.deepEqual(Object.keys(collect(storage)).sort(), every.filter(k => !STAYS_HERE.includes(k)).sort());
  for (const key of STAYS_HERE) assert.ok(SETTINGS.includes(key), `${key} is still a real key`);
  assert.deepEqual(collect(null), {});
});

test("only known text is taken from a file", () => {
  const good = { made_at: 5, items: { "athena.memory.v1": "[]", "athena.tool.permissions.v1": "all", "athena.future.v9": "x", "athena.sounds.v1": 7 } };
  assert.deepEqual(admitBackup(good), { madeAt: 5, items: { "athena.memory.v1": "[]" } });
  for (const bad of [null, {}, { made_at: 5, items: null }, { made_at: "x", items: { "athena.memory.v1": "" } }, { made_at: 5, items: { other: "x" } }]) assert.equal(admitBackup(bad), null);
});

test("the owner sees what is inside and what it replaces", () => {
  const lines = describeBackup({ "athena.memory.v1": '{"notes":[{},{}]}', "athena.sounds.v1": "on" }, box({ "athena.memory.v1": '{"notes":[{}]}', "athena.jobs.v1": "[{}]" }));
  assert.deepEqual(lines.map(l => [l.id, l.inside, l.replaces]), [["notes", "2 notes", "replaces 1 here"], ["settings", "", ""]]);
});

test("it is put back whole or not at all", () => {
  const here = { "athena.memory.v1": "old", "athena.jobs.v1": "stays" }, items = { "athena.memory.v1": "new", "athena.chess.v1": "a long game" };
  const roomy = box(here); assert.equal(putBack(roomy, items), "");
  assert.deepEqual(Object.fromEntries(roomy.all), { ...here, ...items });
  const full = box(here, 12); assert.match(putBack(full, items), /Nothing was changed/);
  assert.deepEqual(Object.fromEntries(full.all), here);
});

test("a note deleted after the backup comes back to stay, also on a connected device", () => {
  const at = "2026-12-22T10:00:00.000Z", note = (id, text) => ({ id, text, ts: at }), memory = notes => JSON.stringify({ v: 1, notes });
  const items = { "athena.memory.v1": memory([note("m1-aaaa", "Ana loves tulips."), note("m2-bbbb", "The gate code is on the fridge.")]) };
  const gone = JSON.stringify({ v: 1, forgotten: [{ id: "m1-aaaa", at }] }), here = box({ [FORGOTTEN_STORAGE_KEY]: gone });
  assert.equal(putBack(here, items), "");
  const back = JSON.parse(here.getItem("athena.memory.v1")).notes;
  assert.deepEqual(back.map(n => n.text), ["Ana loves tulips.", "The gate code is on the fridge."]);
  assert.notEqual(back[0].id, "m1-aaaa"); assert.equal(back[1].id, "m2-bbbb", "a note that was never deleted keeps its id");
  const phone = JSON.stringify({ v: 1, notes: [], forgotten: [{ id: "m1-aaaa", at }] });
  assert.equal(mergeShared({ notes: back, forgotten: loadForgotten(here) }, phone).notes.length, 2);
});

test("passwords and requests", () => {
  assert.match(passwordProblem("short", "short"), /8 characters/); assert.match(passwordProblem("long enough", "long enougH"), /not the same/); assert.equal(passwordProblem("猫猫猫猫猫猫猫猫", "猫猫猫猫猫猫猫猫"), "");
  for (const text of ["Make a backup", "Athena, back up my chats", "can you back up everything please", "/backup"]) assert.deepEqual(parseBackupRequest(text), { action: "make" }, text);
  for (const text of ["restore my backup", "Restore my chats from a backup"]) assert.deepEqual(parseBackupRequest(text), { action: "restore" }, text);
  for (const text of ["how do I back up my iPhone?", "restore my backup of Windows", "write a backup plan", "back up my car"]) assert.equal(parseBackupRequest(text), null, text);
});

test("the words under the two passwords follow the typing", () => {
  assert.match(passwordHint("", "").text, /8 characters/); assert.match(passwordHint("short", "short").text, /8 characters/);
  assert.equal(passwordHint("owl and olive", "").tone, ""); assert.equal(passwordHint("owl and olive", "owl an").tone, "", "half typed is not wrong yet");
  assert.deepEqual([passwordHint("owl and olive", "owl or").tone, passwordHint("owl and olive", "owl and olive").tone], ["error", "good"]);
});

test("the page is wired to the native lock", () => {
  const html = read("../ui/index.html"), code = read("../ui/locked-backup.mjs"), rust = read("../src-tauri/src/lib.rs");
  for (const [, name] of code.matchAll(/\bui\.([a-z]+)/g)) assert.ok(html.includes(`data-backup="${name}"`), name);
  assert.match(rust, /backup::backup_save, backup::backup_open/);
  assert.match(read("../ui/app.js"), /const keep=\{setItem:Storage\.prototype\.setItem/);
});
