import assert from "node:assert/strict";
import test from "node:test";
import { buildOrbGraph } from "../ui/orb-graph.mjs";
import {
  ORB_AEGIS_RED,
  ORB_ATHENA_GOLD,
  ORB_KIND_STYLES,
  ORB_PALETTE_KINDS,
  ORB_SELECTED_OUTLINE,
  orbKindStyle,
  orbNodeStyles,
} from "../ui/orb-palette.mjs";

test("files are sapphire, folders gold, systems pearl — the APP-ORB-3 assignment", () => {
  assert.deepEqual(
    [orbKindStyle("file").colorName, orbKindStyle("file").hex],
    ["sapphire", "#0F52BA"],
  );
  assert.deepEqual(
    [orbKindStyle("folder").colorName, orbKindStyle("folder").hex],
    ["gold", ORB_ATHENA_GOLD],
  );
  assert.deepEqual(
    [orbKindStyle("system").colorName, orbKindStyle("system").hex],
    ["pearl", "#EDEAE0"],
  );
});

test("Athena gold is exactly #EEC96F and the obelisk carries it", () => {
  assert.equal(ORB_ATHENA_GOLD, "#EEC96F");
  assert.equal(orbKindStyle("obelisk").hex, ORB_ATHENA_GOLD);
  assert.equal(orbKindStyle("folder").hex, "#EEC96F");
});

test("Aegis red is reserved for denials — no kind colour uses it", () => {
  assert.equal(ORB_AEGIS_RED, "#B91C1C");
  for (const kind of ORB_PALETTE_KINDS) assert.notEqual(orbKindStyle(kind).hex, ORB_AEGIS_RED);
  assert.throws(() => orbKindStyle("denied"), TypeError);
});

test("the reserved skill, tool, and note categories each have a distinct colour", () => {
  const reserved = ["skill", "tool", "note"].map(k => orbKindStyle(k));
  assert.deepEqual(reserved.map(s => s.colorName), ["amethyst", "copper", "teal"]);
  const allHexes = ORB_PALETTE_KINDS.map(k => orbKindStyle(k).hex);
  // Folder and obelisk deliberately share Athena gold; every other
  // kind colour is unique.
  assert.equal(new Set(allHexes).size, allHexes.length - 1);
});

test("colour never travels alone — every style carries an icon and a text label", () => {
  assert.equal(orbKindStyle("file").icon, "document");
  assert.equal(orbKindStyle("folder").icon, "folder");
  assert.equal(orbKindStyle("system").icon, "diamond");
  for (const kind of ORB_PALETTE_KINDS) {
    const style = orbKindStyle(kind);
    assert.ok(style.icon.length > 0 && style.label.length > 0);
  }
});

test("selection is the twin gold and pale-blue outline, identical for every kind", () => {
  assert.deepEqual(ORB_SELECTED_OUTLINE, [ORB_ATHENA_GOLD, "#A9C6E8"]);
  const [file, folder] = orbNodeStyles([
    { id: "a", kind: "file", selected: true },
    { id: "b", kind: "folder", selected: true },
  ]);
  assert.deepEqual(file.outline, ORB_SELECTED_OUTLINE);
  assert.deepEqual(folder.outline, ORB_SELECTED_OUTLINE);
  // Selection never recolours the orb itself.
  assert.equal(file.hex, "#0F52BA");
  assert.equal(folder.hex, ORB_ATHENA_GOLD);
});

test("denial edges a node in Aegis red without changing its kind colour", () => {
  const [denied, clean] = orbNodeStyles([
    { id: "secret", kind: "file", denied: true },
    { id: "open", kind: "file" },
  ]);
  assert.equal(denied.edge, ORB_AEGIS_RED);
  assert.equal(denied.hex, "#0F52BA");
  assert.equal(clean.edge, null);
  assert.equal(clean.outline, null);
});

test("node styles preserve caller order and node identity over a real graph", () => {
  const graph = buildOrbGraph([
    { id: "docs", kind: "folder", name: "Docs" },
    { id: "a.txt", kind: "file", name: "a.txt", parentId: "docs" },
    { id: "qwen", kind: "system", name: "Qwen" },
  ]);
  const styles = orbNodeStyles(graph.nodes);
  assert.deepEqual(styles.map(s => s.id), graph.nodes.map(n => n.id));
  assert.deepEqual(styles.map(s => s.colorName), ["gold", "gold", "sapphire", "pearl"]);
  assert.ok(Object.isFrozen(styles) && styles.every(s => Object.isFrozen(s)));
  assert.ok(Object.isFrozen(ORB_KIND_STYLES) && Object.isFrozen(ORB_SELECTED_OUTLINE));
});

test("the GROK-ORB-1 Tier 2 kinds carry their proposed colours, icons and labels", () => {
  assert.deepEqual(
    [orbKindStyle("model").colorName, orbKindStyle("model").hex, orbKindStyle("model").icon, orbKindStyle("model").label],
    ["jade", "#3FA46A", "chip", "Model"],
  );
  assert.deepEqual(
    [orbKindStyle("memory").colorName, orbKindStyle("memory").hex, orbKindStyle("memory").icon, orbKindStyle("memory").label],
    ["rose", "#C45B7C", "spiral", "Memory"],
  );
  assert.deepEqual(
    [orbKindStyle("world").colorName, orbKindStyle("world").hex, orbKindStyle("world").icon, orbKindStyle("world").label],
    ["steel", "#8A97A5", "orbit", "Project"],
  );
  // Memory rose is a kind colour, never the denial red it sits near.
  assert.notEqual(orbKindStyle("memory").hex, ORB_AEGIS_RED);
});

test("palette order appends the wired kinds — no existing kind ever moves", () => {
  assert.deepEqual(ORB_PALETTE_KINDS, [
    "obelisk", "file", "folder", "system", "skill", "tool", "note", "model", "memory", "world",
  ]);
});

test("unknown kinds and malformed nodes throw", () => {
  assert.throws(() => orbKindStyle("widget"), TypeError);
  assert.throws(() => orbKindStyle(""), TypeError);
  assert.throws(() => orbKindStyle(null), TypeError);
  assert.throws(() => orbNodeStyles("file"), TypeError);
  assert.throws(() => orbNodeStyles([{ kind: "file" }]), TypeError);
  assert.throws(() => orbNodeStyles([{ id: "x", kind: "widget" }]), TypeError);
  assert.throws(() => orbNodeStyles([{ id: "x", kind: "file", denied: "yes" }]), TypeError);
  assert.throws(() => orbNodeStyles([{ id: "x", kind: "file", selected: 1 }]), TypeError);
});
