import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ALONE, erasePerson, findOut, readPeople, storageOf } from "../ui/who.mjs";
import { BRAIN_ASKED, CHILD_SCREENS, parseProfileRequest } from "../ui/profiles-view.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const MIA = "0123456789ab", family = { active: MIA, locked: false, people: [{ id: "owner", name: "Kim", kind: "adult", has_pin: true, asks: "Kim" }, { id: MIA, name: "Mia", kind: "child", has_pin: false, asks: null }] };
const box = (start = {}) => Object.assign(Object.create({ getItem(k) { return this[k] ?? null; }, setItem(k, v) { this[k] = v; }, removeItem(k) { delete this[k]; } }), start);

test("each person sees only their own part, and the owner's names never change", () => {
  const raw = box({ "athena.memory.v1": "Kim's" }), mia = storageOf(raw, MIA);
  assert.equal(storageOf(raw, "owner"), raw);
  assert.equal(mia.getItem("athena.memory.v1"), null);
  mia.setItem("athena.memory.v1", "Mia's");
  assert.deepEqual([raw.getItem("athena.memory.v1"), mia.getItem("athena.memory.v1")], ["Kim's", "Mia's"]);
  erasePerson(raw, "owner"); erasePerson(raw, ""); assert.equal(Object.keys(raw).length, 2);
  erasePerson(raw, MIA); assert.deepEqual(Object.keys(raw), ["athena.memory.v1"]);
  assert.equal(storageOf(null, MIA), null);
});

test("who is there is read strictly", async () => {
  const state = readPeople(family);
  assert.deepEqual([state.active.name, state.active.child, state.people[0].asks], ["Mia", true, "Kim"]);
  for (const bad of [null, {}, { ...family, active: "nobody" }, { active: "../x", people: [{ id: "../x", name: "a" }] }, { active: MIA, people: [family.people[1]] }]) assert.equal(readPeople(bad), null);
  assert.equal(await findOut(undefined), ALONE);
  assert.equal(await findOut({ invoke: async () => { throw "old app"; } }), ALONE);
  assert.equal((await findOut({ invoke: async () => family })).active.id, MIA);
});

test("requests", () => {
  for (const text of ["Switch profile", "Athena, open the profiles please", "add a profile for my daughter", "turn on kids mode"]) assert.ok(parseProfileRequest(text), text);
  assert.deepEqual(["Switch profile", "add a profile for my daughter", "add a child profile for Mia", "turn on kids mode", "/profiles"].map(parseProfileRequest), ["open", "add", "child", "child", "open"], "each opens its own step");
  for (const text of ["write a company profile", "change my profile picture on Facebook", "what is a kids mode"]) assert.ok(!parseProfileRequest(text), text);
});

test("nothing personal is stored outside a person's part", () => {
  // The device's own: update times, the license, the launcher's place, and the module that divides the storage.
  const device = ["app.js", "device-storage.mjs", "license-dialog.js", "obelisk-window.mjs", "opening-place.mjs", "opening.js", "update-schedule.mjs", "who.mjs"];
  const direct = readdirSync(new URL("../ui/", import.meta.url)).filter(f => /\.m?js$/.test(f) && /(?:globalThis|window)\.localStorage|\blocalStorage[.),]/.test(read(`../ui/${f}`).replace(/^\s*(?:\/\/|\*).*$/gm, "")));
  assert.deepEqual(direct.filter(f => !device.includes(f)), [], "use deviceStorage()");
  assert.equal(read("../ui/app.js").match(/\blocalStorage\b/g).length, 1, "only the page that removes a person");
});

test("another brain is for grown-ups, a story about brains is not", () => {
  for (const text of ["Use Glimmer", "athena, switch to the bigger model", "download qwen", "can you use a different brain"]) assert.ok(BRAIN_ASKED.test(text), text);
  for (const text of ["use your imagination", "how does the brain work?", "tell me a story about a clever brain", "start a story", "show me the brain"]) assert.ok(!BRAIN_ASKED.test(text), text);
});
test("the child's screens exist, and native code holds the same line", () => {
  const html = read("../ui/index.html"), rust = read("../src-tauri/src/profiles.rs"), lib = read("../src-tauri/src/lib.rs");
  for (const id of CHILD_SCREENS) assert.ok(html.includes(`id="${id}"`), id);
  for (const id of ["nav-now", "nav-world", "nav-pulse", "nav-sites", "nav-files", "nav-privacy", "nav-model", "nav-photos"]) assert.ok(!CHILD_SCREENS.includes(id), id);
  const closed = read("../ui/app.js").split("function closedToChild(")[1].slice(0, 2500);
  for (const ask of ["parseMailRequest", "parseWikiRequest", "parseMapRequest"]) assert.ok(closed.includes(ask), ask);
  assert.match(lib, /invoke_handler\(profiles::guarded\(tauri::generate_handler!\[/);
  assert.match(lib, /photos == 0 && !profiles::child\(\)/);
  assert.match(read("../src-tauri/src/pc_models.rs"), /brain_for\(ACTIVE\.load\(Ordering::SeqCst\), super::profiles::child\(\)\)/);
  assert.match(lib, /async fn own_connection[\s\S]{0,700}may_answer\(inner\.brain, profiles::child\(\)\)/);
  assert.match(read("../src-tauri/src/pc_brain.rs"), /pub fn in_use\(\)[^}]*profiles::child\(\) \|\|[^}]*return None/, "a child never thinks with the PC's larger brain");
  assert.equal(read("../src-tauri/src/went_online.rs").match(/if crate::profiles::child\(\) \{ return Err/g).length, 2);
  assert.match(rust, /emergency number/);
  for (const [, name] of read("../ui/profiles-view.mjs").matchAll(/\bui\.([a-z]+)/g)) assert.ok(html.includes(`data-profiles="${name}"`), name);
});
