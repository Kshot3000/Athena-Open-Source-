import assert from "node:assert/strict";
import test from "node:test";
import {
  admittedOrbItems, diffOrbItems, normalizeOrbPath,
  orbPathId, orbScopeCounts,
} from "../ui/orb-results.mjs";


const ENTRIES = [
  { path: "docs", kind: "folder", decision: "allow" },
  { path: "docs/notes.md", kind: "file", decision: "allow" },
  { path: "docs/secrets", kind: "folder", decision: "deny" },
  { path: "docs/secrets/key.txt", kind: "file", decision: "allow" },
  { path: "photo.png", kind: "file", decision: "allow" },
  { path: "draft.txt", kind: "file", decision: "ask" },
];
const SURFACES = [
  { id: "sys:runtime", name: "Qwen runtime", status: "ready", serves: "sys:model" },
  { id: "sys:model", name: "Qwen3.8-27B", status: "serving" },
];

test("only allow-decided entries become items; ask and deny are excluded entirely", () => {
  const { items } = admittedOrbItems(ENTRIES, []);
  assert.deepEqual(items.map(i => i.id), ["folder:docs", "file:photo.png", "file:docs/notes.md"]); // depth-major, then path
  assert.equal(JSON.stringify(items).includes("draft"), false);
});

test("a denied folder takes its whole branch with it, even allow-decided children", () => {
  const { items } = admittedOrbItems(ENTRIES, []);
  assert.equal(JSON.stringify(items).includes("secrets"), false);
  assert.equal(JSON.stringify(items).includes("key.txt"), false);
  assert.deepEqual(orbScopeCounts(items), { file: 2, folder: 1, system: 0, total: 3 });
});

test("hierarchy comes from admitted folders; scope-root entries stay top level", () => {
  const { items } = admittedOrbItems(ENTRIES, []);
  const byId = new Map(items.map(i => [i.id, i]));
  assert.equal(byId.get("file:docs/notes.md").parentId, "folder:docs");
  assert.equal(byId.get("file:photo.png").parentId, null);
  assert.equal(byId.get("folder:docs").name, "docs"); // name defaults to the path base name
});

test("ids are deterministic from the normalized path", () => {
  assert.equal(normalizeOrbPath("docs\\\\sub//file.txt/"), "docs/sub/file.txt");
  assert.equal(orbPathId("file", "docs\\notes.md"), "file:docs/notes.md");
  const again = admittedOrbItems(ENTRIES, []).items;
  assert.deepEqual(again, admittedOrbItems(ENTRIES, []).items);
});

test("duplicate listing rows collapse to the first row", () => {
  const { items } = admittedOrbItems([
    { path: "a.txt", kind: "file", decision: "allow", name: "First" },
    { path: "a.txt", kind: "file", decision: "allow", name: "Second" },
  ], []);
  assert.equal(items.length, 1);
  assert.equal(items[0].name, "First");
});

test("system surfaces become system orbs with only explicit serves relations", () => {
  const { items, relations } = admittedOrbItems([], SURFACES);
  assert.deepEqual(items.map(i => [i.id, i.kind, i.status]), [
    ["sys:runtime", "system", "ready"],
    ["sys:model", "system", "serving"],
  ]);
  assert.deepEqual(relations, [["sys:runtime", "sys:model"]]);
  assert.throws(() => admittedOrbItems([], [{ id: "s", name: "S", serves: "ghost" }]), /unknown surface/);
  assert.throws(() => admittedOrbItems([], [...SURFACES, SURFACES[0]]), /duplicate orb surface/);
});

test("malformed rows fail loudly", () => {
  assert.throws(() => admittedOrbItems([{ path: "x", kind: "file", decision: "maybe" }], []), /unknown gate decision/);
  assert.throws(() => admittedOrbItems([{ path: "x", kind: "dir", decision: "allow" }], []), /unknown kind/);
  assert.throws(() => admittedOrbItems([{ path: " ", kind: "file", decision: "allow" }], []), /usable string/);
});

test("diffOrbItems reports added, removed, and changed orb ids", () => {
  const before = admittedOrbItems(ENTRIES, SURFACES).items;
  const after = admittedOrbItems([
    { path: "docs", kind: "folder", decision: "allow" },
    { path: "docs/notes.md", kind: "file", decision: "allow", name: "Renamed notes" },
    { path: "new.txt", kind: "file", decision: "allow" },
  ], SURFACES).items;
  const diff = diffOrbItems(before, after);
  assert.deepEqual(diff.added, ["file:new.txt"]);
  assert.deepEqual(diff.removed, ["file:photo.png"]);
  assert.deepEqual(diff.changed, ["file:docs/notes.md"]);
});

test("a revoked scope diffs as removals, never as edits", () => {
  const before = admittedOrbItems(ENTRIES, []).items;
  const revoked = admittedOrbItems(ENTRIES.map(e => e.path.startsWith("docs") ? { ...e, decision: "deny" } : e), []).items;
  const diff = diffOrbItems(before, revoked);
  assert.deepEqual(diff.removed, ["file:docs/notes.md", "folder:docs"]);
  assert.deepEqual(diff.changed, []);
});
