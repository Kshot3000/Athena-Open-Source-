// OLYMPUS-APP-1: the constellation shows only what the owner really has, and
// opening anything goes through the gate.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { OLYMPUS_CONTRACT, OLYMPUS_TYPE_IDS, filterOlympus, frontYaw, gateOlympusOpen, olympusCounts, olympusEntities,
  olympusLinks, olympusMark, olympusOrbits, projectOrbit } from "../ui/olympus-entities.mjs";
import { permissionIdFor } from "../ui/agent-tools.mjs";
import { availableTools } from "../ui/tool-library.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const file = (name, type = "text/plain", folder = "") => ({ name, type, size: 10, webkitRelativePath: folder ? `${folder}/${name}` : "" });
const gate = (entity, entities, permissions) => gateOlympusOpen(entity, { entities, permissions, toolIdFor: permissionIdFor });

test("no sources means no orbs, and every kind reports zero", () => {
  const { entities, withheld, disabled } = olympusEntities();
  assert.deepEqual([entities.length, withheld, disabled], [0, 0, 0]);
  assert.deepEqual(olympusCounts(entities), OLYMPUS_TYPE_IDS.map(type => ({ type, count: 0 })));
  assert.deepEqual(olympusOrbits(entities).orbits, []);
});

test("each real source becomes its own kind, and an empty chat is not a session", () => {
  const native = availableTools(true, "windows");
  const { entities } = olympusEntities({
    files: [file("plan.md"), file("sea.png", "image/png")],
    folders: [{ name: "Work", path: "/home/me/Work" }],
    threads: [{ id: "a", title: "Trip", messages: [{}, {}] }, { id: "b", title: "New conversation", messages: [] }],
    tools: native.filter(tool => tool.runner), apps: native.filter(tool => tool.target),
    notes: [{ text: "Prefers tea" }], reminders: [{ text: "Call", when: "today" }],
  });
  const counts = Object.fromEntries(olympusCounts(entities).map(({ type, count }) => [type, count]));
  assert.deepEqual([counts.file, counts.session, counts.memory, counts.photo], [2, 1, 2, 1]);
  assert.equal(counts.tool + counts.app, native.length);
  assert.ok(entities.every(entity => entity.v === OLYMPUS_CONTRACT && Object.isFrozen(entity)));
  assert.equal(new Set(entities.map(entity => entity.id)).size, entities.length);
  assert.equal(entities.find(entity => entity.type === "session").detail, "2 messages");
});

test("credential files are counted, never named; the owner's own switch is reported apart", () => {
  const picks = [file(".env"), file("id_rsa"), file("notes.txt")];
  const shown = olympusEntities({ files: picks });
  assert.equal(shown.withheld, 2);
  assert.deepEqual(shown.entities.map(entity => entity.name), ["notes.txt"]);
  assert.ok(!JSON.stringify(shown).includes("id_rsa"));
  const off = olympusEntities({ files: picks, permissions: { "file-read": "deny" } });
  assert.deepEqual([off.entities.length, off.withheld, off.disabled], [0, 2, 1]);
});

test("the gate decides again at the moment of opening", () => {
  const { entities } = olympusEntities({ files: [file("notes.txt")] });
  const [note] = entities;
  assert.equal(gate(note, entities).decision, "allow");
  assert.equal(gate(note, entities, { "file-read": "ask" }).decision, "ask");
  const off = gate(note, entities, { "file-read": "deny" });
  assert.deepEqual([off.decision, off.security], ["deny", false]);
  assert.equal(gate(note, []).decision, "deny", "an item that left the list cannot open");
  assert.equal(gate({ ...note }, entities).decision, "deny", "a look-alike cannot open");
  const secret = Object.freeze({ ...note, ref: { kind: "file", path: ".env" } });
  assert.deepEqual([gate(secret, [secret]).decision, gate(secret, [secret]).security], ["deny", true]);
  const odd = Object.freeze({ ...note, ref: { kind: "shell" } });
  assert.equal(gate(odd, [odd]).decision, "deny");
});

test("a tool switched off in settings does not open, and every runner has a permission", () => {
  const tools = availableTools(true, "windows").filter(tool => tool.runner);
  const { entities } = olympusEntities({ tools });
  for (const entity of entities) {
    const id = permissionIdFor(entity.ref.tool.runner);
    assert.ok(id, entity.name);
    assert.equal(gate(entity, entities, { [id]: "deny" }).decision, "deny");
    assert.equal(gate(entity, entities, { [id]: "ask" }).decision, "allow", "the tool dialog asks with the exact request");
  }
  assert.equal(permissionIdFor("constructor"), undefined);
});

test("search and filters narrow the same list", () => {
  const { entities } = olympusEntities({ files: [file("plan.md"), file("sea.png", "image/png")], notes: [{ text: "Plan the garden" }] });
  assert.equal(filterOlympus(entities, { query: "plan" }).length, 2);
  assert.equal(filterOlympus(entities, { type: "memory", query: "PLAN garden" }).length, 1);
  assert.equal(filterOlympus(entities, { type: "tool" }).length, 0);
});

test("lines join only files that share a folder", () => {
  const { entities } = olympusEntities({ files: [file("a.txt", "", "Work"), file("b.txt", "", "Work"), file("c.txt"), file("d.txt")] });
  assert.deepEqual(olympusLinks(entities), [["file:Work/a.txt", "file:Work/b.txt"]]);
});

test("orbits hold one kind each, stay repeatable and stay inside the radius", () => {
  const { entities } = olympusEntities({ files: Array.from({ length: 23 }, (_, i) => file(`f${i}.txt`)), notes: [{ text: "x" }] });
  const first = olympusOrbits(entities), again = olympusOrbits(entities);
  assert.deepEqual([...first.seats], [...again.seats]);
  assert.deepEqual(first.orbits.map(orbit => orbit.type), ["file", "file", "file", "memory"]);
  for (const entity of entities) {
    const seat = first.seats.get(entity.id), orbit = first.orbits[seat.orbit];
    assert.equal(orbit.type, entity.type);
    const spot = projectOrbit(orbit, seat.phase, { yaw: 1, pitch: .5, radius: 100 });
    assert.ok(Math.hypot(spot.x, spot.y) < 160 && spot.depth >= 0 && spot.depth <= 1);
  }
});

test("the camera can turn any orb to the front, at any moment", () => {
  const orbit = { radius: .7, roll: .3, lean: .1, speed: 1.6 };
  for (const [phase, time] of [[0, 0], [2.4, 3], [5.9, 41]]) {
    const at = extra => projectOrbit(orbit, phase, { yaw: frontYaw(orbit, phase, time) + extra, pitch: .5, radius: 100, time }).depth;
    for (const extra of [-1, -.2, .2, 1, 3]) assert.ok(at(0) > at(extra));
  }
});

test("the view ships without samples, and its art is local and script-free", () => {
  const view = read("../ui/olympus.mjs") + read("../ui/olympus-entities.mjs") + read("../ui/olympus-sky.mjs");
  assert.doesNotMatch(view, /innerHTML|https?:\/\/|fetch\(|sample/i);
  const folder = new URL("../ui/assets/olympus/", import.meta.url);
  for (const name of readdirSync(folder).filter(name => name.endsWith(".svg")))
    assert.doesNotMatch(readFileSync(new URL(name, folder), "utf8"), /<script|on\w+=|href=|<image/i, name);
  for (const type of OLYMPUS_TYPE_IDS) assert.ok(readdirSync(folder).includes(`icon-${type}.svg`));
  // It is the page itself: nothing opens it, and nothing can close it.
  const page = read("../ui/index.html");
  assert.match(page, /<main id="olympus" class="olympus"/);
  assert.doesNotMatch(page, /id="(oly-close|nav-constellation|obelisk|open-obelisk)"/);
});

test("a team at work comes first, opens its job, and Themis has her own mark", () => {
  const helpers = [{ key: "j/0", name: "Clio", detail: "Reading a.example: How far?", job: "j" }, { key: "j/check", name: "Themis", detail: "Checks", job: "j", checks: true }];
  const { entities } = olympusEntities({ helpers, notes: [{ text: "Prefers tea" }] });
  assert.deepEqual(entities.map(entity => entity.id), ["helper:j/0", "helper:j/check", "memory:note/Prefers tea"]);
  assert.equal(gate(entities[0], entities).decision, "allow");
  assert.equal(gate(entities[0], []).decision, "deny");
  assert.deepEqual(entities.slice(0, 2).map(olympusMark), ["", "checker"]);
});
