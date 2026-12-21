import assert from "node:assert/strict";
import test from "node:test";
import { orbLinks } from "../ui/orb-links.mjs";
import { buildOrbScene } from "../ui/orb-scene.mjs";
import { buildOrbGraph } from "../ui/orb-graph.mjs";
import { ORB_STRAND_STYLES, orbOrreryStrandStyles, orbStrandStyle, orbStrandStyles } from "../ui/orb-strand-style.mjs";
import { orbOrreryLinks } from "../ui/orb-links.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

const strands = [
  { from: "obelisk", to: "docs", kind: "anchor", mode: "anchor" },
  { from: "docs", to: "a", kind: "membership", mode: "lit" },
  { from: "docs", to: "b", kind: "membership", mode: "dim" },
];

test("each mode maps to its pinned stroke, in caller order", () => {
  const styled = orbStrandStyles(strands);
  assert.deepEqual(styled.map(s => [s.from, s.to, s.opacity, s.width]), [
    ["obelisk", "docs", 0.6, 1.5],
    ["docs", "a", 1, 2.5],
    ["docs", "b", 0.28, 1],
  ]);
  assert.equal(styled[0].kind, "anchor");
  assert.equal(styled[1].mode, "lit");
});

test("brightness is monotonic: dim below anchor below lit in opacity and width", () => {
  assert.ok(ORB_STRAND_STYLES.dim.opacity < ORB_STRAND_STYLES.anchor.opacity);
  assert.ok(ORB_STRAND_STYLES.anchor.opacity < ORB_STRAND_STYLES.lit.opacity);
  assert.ok(ORB_STRAND_STYLES.dim.width < ORB_STRAND_STYLES.anchor.width);
  assert.ok(ORB_STRAND_STYLES.anchor.width < ORB_STRAND_STYLES.lit.width);
  assert.equal(ORB_STRAND_STYLES.lit.opacity, 1);
  assert.ok(ORB_STRAND_STYLES.dim.opacity > 0);
});

test("orbStrandStyle returns the frozen style for one mode", () => {
  assert.equal(orbStrandStyle("lit"), ORB_STRAND_STYLES.lit);
  assert.ok(Object.isFrozen(orbStrandStyle("dim")));
  assert.throws(() => orbStrandStyle("anchor2"), TypeError);
  assert.throws(() => orbStrandStyle("membership"), TypeError);
  assert.throws(() => orbStrandStyle(null), TypeError);
});

test("extra fields a caller carries pass through untouched", () => {
  const [styled] = orbStrandStyles([{ from: "a", to: "b", kind: "system", mode: "dim", x1: 1, y1: 2, x2: 3, y2: 4 }]);
  assert.deepEqual([styled.x1, styled.y1, styled.x2, styled.y2], [1, 2, 3, 4]);
});

test("the result is frozen and the input is never mutated", () => {
  const input = strands.map(s => ({ ...s }));
  const styled = orbStrandStyles(input);
  assert.ok(Object.isFrozen(styled));
  assert.ok(styled.every(Object.isFrozen));
  assert.deepEqual(input, strands);
  assert.equal(input[0].opacity, undefined);
});

test("unknown modes and kinds throw", () => {
  assert.throws(() => orbStrandStyles([{ from: "a", to: "b", mode: "bright" }]), TypeError);
  assert.throws(() => orbStrandStyles([{ from: "a", to: "b", mode: "dim", kind: "magic" }]), TypeError);
  assert.throws(() => orbStrandStyles([{ from: "a", to: "b" }]), TypeError);
});

test("self-links, duplicates and malformed strands throw", () => {
  assert.throws(() => orbStrandStyles([{ from: "a", to: "a", mode: "dim" }]), TypeError);
  assert.throws(() => orbStrandStyles([strands[1], strands[1]]), TypeError);
  assert.throws(() => orbStrandStyles([{ from: " ", to: "b", mode: "dim" }]), TypeError);
  assert.throws(() => orbStrandStyles([null]), TypeError);
  assert.throws(() => orbStrandStyles("nope"), TypeError);
});

test("an empty strand list styles to an empty frozen list", () => {
  const styled = orbStrandStyles([]);
  assert.deepEqual(styled, []);
  assert.ok(Object.isFrozen(styled));
});

test("real orb-links output styles end to end, selection lit at full opacity", () => {
  const nodes = [
    { id: "obelisk", kind: "obelisk" },
    { id: "docs", kind: "folder" },
    { id: "a", kind: "file" },
  ];
  const links = [
    { from: "obelisk", to: "docs", kind: "anchor" },
    { from: "docs", to: "a", kind: "membership" },
  ];
  const styled = orbStrandStyles(orbLinks(nodes, links, { selectedId: "a" }));
  const byPair = new Map(styled.map(s => [`${s.from}->${s.to}`, s]));
  assert.equal(byPair.get("docs->a").opacity, 1);
  assert.equal(byPair.get("obelisk->docs").opacity, 0.6);
});

test("real scene strands style without losing their rotated coordinates", () => {
  const graph = buildOrbGraph([
    { id: "docs", kind: "folder", name: "Docs" },
    { id: "a", kind: "file", name: "a.txt", parentId: "docs" },
  ]);
  const scene = buildOrbScene(graph, { width: 800, height: 600, selectedId: "a" });
  const styled = orbStrandStyles(scene.strands);
  assert.equal(styled.length, scene.strands.length);
  for (const [i, s] of styled.entries()) {
    assert.equal(s.x1, scene.strands[i].x1);
    assert.equal(s.x2, scene.strands[i].x2);
    assert.ok(s.opacity > 0 && s.opacity <= 1);
    assert.ok(s.width >= 1);
  }
  assert.ok(styled.some(s => s.mode === "lit" && s.opacity === 1));
});

const ORRERY = orbOrreryState({
  nodes: [
    { id: "obelisk", kind: "obelisk", name: "Obelisk" },
    { id: "d1", kind: "folder", name: "Reports" },
    { id: "f1", kind: "file", name: "quarterly.txt" },
    { id: "f2", kind: "file", name: "notes.txt" },
    { id: "s1", kind: "system", name: "Qwen runtime" },
    { id: "x1", kind: "note", name: "secret-note", denied: true },
  ],
  stage: orbStageState({}),
  centre: { x: 200, y: 200 },
});

const ORRERY_LINKS = [
  { from: "obelisk", to: "d1", kind: "anchor" },
  { from: "obelisk", to: "s1", kind: "anchor" },
  { from: "d1", to: "f1", kind: "membership" },
  { from: "d1", to: "f2", kind: "membership" },
  { from: "s1", to: "f1", kind: "system" },
];

const orreryByPair = entries => new Map(entries.map(e => [`${e.from}->${e.to}`, e]));

test("orrery strands: modes become strokes — anchor 0.6/1.5, dim 0.28/1, none dropped", () => {
  const styled = orreryByPair(orbOrreryStrandStyles(ORRERY, ORRERY_LINKS));
  assert.equal(styled.size, 5);
  assert.deepEqual([styled.get("obelisk->d1").opacity, styled.get("obelisk->d1").width], [0.6, 1.5]);
  assert.deepEqual([styled.get("obelisk->s1").opacity, styled.get("obelisk->s1").width], [0.6, 1.5]);
  assert.deepEqual([styled.get("d1->f1").opacity, styled.get("d1->f1").width], [0.28, 1]);
  assert.deepEqual([styled.get("s1->f1").opacity, styled.get("s1->f1").width], [0.28, 1]);
});

test("orrery strands: a strand touching the selection is lit at full opacity and widest", () => {
  const styled = orreryByPair(orbOrreryStrandStyles(ORRERY, ORRERY_LINKS, { selectedId: "f1" }));
  assert.deepEqual([styled.get("d1->f1").opacity, styled.get("d1->f1").width], [1, 2.5]);
  assert.deepEqual([styled.get("s1->f1").opacity, styled.get("s1->f1").width], [1, 2.5]);
  assert.equal(styled.get("obelisk->d1").opacity, 0.6);
  const coreLit = orreryByPair(orbOrreryStrandStyles(ORRERY, ORRERY_LINKS, { selectedId: "obelisk" }));
  assert.equal(coreLit.get("obelisk->d1").opacity, 1);
});

test("orrery strands: travelling endpoint positions pass through the styling untouched", () => {
  const styled = orbOrreryStrandStyles(ORRERY, ORRERY_LINKS);
  const plain = orbOrreryLinks(ORRERY, ORRERY_LINKS);
  assert.equal(styled.length, plain.length);
  for (const [i, s] of styled.entries()) {
    assert.deepEqual([s.x1, s.y1, s.x2, s.y2], [plain[i].x1, plain[i].y1, plain[i].x2, plain[i].y2]);
    assert.equal(s.mode, plain[i].mode);
  }
  assert.ok(Object.isFrozen(styled) && styled.every(Object.isFrozen));
});

test("orrery strands: parity with styling orbOrreryLinks output directly", () => {
  const opts = { selectedId: "d1" };
  assert.deepEqual(
    orbOrreryStrandStyles(ORRERY, ORRERY_LINKS, opts),
    orbStrandStyles(orbOrreryLinks(ORRERY, ORRERY_LINKS, opts)),
  );
});

test("orrery strands: strands to filtered-out orbiters are omitted via visibleIds", () => {
  const styled = orbOrreryStrandStyles(ORRERY, ORRERY_LINKS, { visibleIds: ["obelisk", "d1", "f1"] });
  assert.deepEqual(styled.map(s => `${s.from}->${s.to}`), ["obelisk->d1", "d1->f1"]);
});

test("orrery strands: a denied orb is nowhere — its id is an unknown endpoint and throws", () => {
  assert.throws(() => orbOrreryStrandStyles(ORRERY, [{ from: "d1", to: "x1", kind: "membership" }]), TypeError);
  assert.ok(!JSON.stringify(orbOrreryStrandStyles(ORRERY, ORRERY_LINKS)).includes("secret-note"));
  assert.ok(orbOrreryStrandStyles(ORRERY, ORRERY_LINKS).every(s => s.from !== "x1" && s.to !== "x1"));
});

test("orrery strands: a coreless plan styles its orbiters alone; an empty plan has no strands", () => {
  const coreless = { core: null, orbs: ORRERY.orbs };
  const styled = orbOrreryStrandStyles(coreless, [{ from: "d1", to: "f1", kind: "membership" }]);
  assert.equal(styled.length, 1);
  assert.deepEqual([styled[0].opacity, styled[0].width], [0.28, 1]);
  assert.deepEqual(orbOrreryStrandStyles({ core: null, orbs: [] }, []), []);
});

test("orrery strands: duplicate ids, collisions, bad links and malformed plans throw", () => {
  const [orb] = ORRERY.orbs;
  assert.throws(() => orbOrreryStrandStyles({ core: ORRERY.core, orbs: [ORRERY.core] }, []), TypeError);
  assert.throws(() => orbOrreryStrandStyles({ core: null, orbs: [orb, orb] }, []), TypeError);
  assert.throws(() => orbOrreryStrandStyles({ core: null, orbs: [{ ...orb, x: NaN }] }, []), TypeError);
  assert.throws(() => orbOrreryStrandStyles(null, []), TypeError);
  assert.throws(() => orbOrreryStrandStyles(ORRERY, [{ from: "d1", to: "d1", kind: "membership" }]), TypeError);
  assert.throws(() => orbOrreryStrandStyles(ORRERY, [{ from: "d1", to: "f1", kind: "warp" }]), TypeError);
  assert.throws(() => orbOrreryStrandStyles(ORRERY, [...ORRERY_LINKS, ORRERY_LINKS[0]]), TypeError);
  assert.throws(() => orbOrreryStrandStyles(ORRERY, ORRERY_LINKS, { selectedId: "ghost" }), TypeError);
});
