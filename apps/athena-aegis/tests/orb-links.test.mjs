import assert from "node:assert/strict";
import test from "node:test";
import { buildOrbGraph, selectOrb, visibleOrbIds } from "../ui/orb-graph.mjs";
import { orbLinks, orbOrreryLinks } from "../ui/orb-links.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

const NODES = [
  { id: "obelisk", kind: "obelisk", name: "Obelisk" },
  { id: "d1", kind: "folder", name: "Reports" },
  { id: "f1", kind: "file", name: "quarterly.txt" },
  { id: "f2", kind: "file", name: "notes.txt" },
  { id: "s1", kind: "system", name: "Qwen runtime" },
];

const LINKS = [
  { from: "obelisk", to: "d1", kind: "anchor" },
  { from: "obelisk", to: "s1", kind: "anchor" },
  { from: "d1", to: "f1", kind: "membership" },
  { from: "d1", to: "f2", kind: "membership" },
  { from: "s1", to: "f1", kind: "system" },
];

const byPair = entries => new Map(entries.map(e => [`${e.from}->${e.to}`, e]));

test("with no selection, obelisk strands are anchor and the rest dim, none dropped", () => {
  const links = byPair(orbLinks(NODES, LINKS));
  assert.equal(links.size, 5);
  assert.equal(links.get("obelisk->d1").mode, "anchor");
  assert.equal(links.get("obelisk->s1").mode, "anchor");
  assert.equal(links.get("d1->f1").mode, "dim");
  assert.equal(links.get("s1->f1").mode, "dim");
});

test("strands touching the selection are lit, including its anchor strand", () => {
  const links = byPair(orbLinks(NODES, LINKS, { selectedId: "f1" }));
  assert.equal(links.get("d1->f1").mode, "lit");
  assert.equal(links.get("s1->f1").mode, "lit");
  assert.equal(links.get("d1->f2").mode, "dim");
  const folder = byPair(orbLinks(NODES, LINKS, { selectedId: "d1" }));
  assert.equal(folder.get("obelisk->d1").mode, "lit");
  assert.equal(folder.get("obelisk->s1").mode, "anchor");
});

test("selecting the obelisk lights its anchor strands", () => {
  const links = byPair(orbLinks(NODES, LINKS, { selectedId: "obelisk" }));
  assert.equal(links.get("obelisk->d1").mode, "lit");
  assert.equal(links.get("obelisk->s1").mode, "lit");
  assert.equal(links.get("d1->f1").mode, "dim");
});

test("a strand is drawn only when both endpoints are visible", () => {
  const links = orbLinks(NODES, LINKS, { visibleIds: ["obelisk", "d1", "f1"] });
  assert.deepEqual(links.map(e => `${e.from}->${e.to}`), ["obelisk->d1", "d1->f1"]);
});

test("a denied endpoint's strands are omitted entirely, even when selected", () => {
  const nodes = NODES.map(n => (n.id === "f1" ? { ...n, denied: true } : n));
  const links = orbLinks(nodes, LINKS, { selectedId: "f1" });
  assert.deepEqual(links.map(e => `${e.from}->${e.to}`), ["obelisk->d1", "obelisk->s1", "d1->f2"]);
  assert.ok(links.every(e => e.mode !== "lit"));
  assert.ok(!JSON.stringify(links).includes("f1"));
});

test("caller link order is preserved and entries are frozen", () => {
  const links = orbLinks(NODES, LINKS);
  assert.deepEqual(links.map(e => e.to), ["d1", "s1", "f1", "f2", "f1"]);
  assert.ok(Object.isFrozen(links) && links.every(e => Object.isFrozen(e)));
});

test("unknown endpoints, kinds, self-links and duplicates throw", () => {
  assert.throws(() => orbLinks(NODES, [{ from: "ghost", to: "f1", kind: "system" }]), /unknown from/);
  assert.throws(() => orbLinks(NODES, [{ from: "d1", to: "f1", kind: "magic" }]), /unknown kind/);
  assert.throws(() => orbLinks(NODES, [{ from: "d1", to: "d1", kind: "membership" }]), /self-link/);
  assert.throws(() => orbLinks(NODES, [...LINKS, LINKS[0]]), /repeats strand/);
  assert.throws(() => orbLinks(NODES, LINKS, { selectedId: "ghost" }), /selectedId/);
  assert.throws(() => orbLinks(NODES, LINKS, { visibleIds: ["ghost"] }), /visibleIds/);
  assert.throws(() => orbLinks([{ id: "x", kind: "magic" }], []), /unknown kind/);
});

test("graph integration: lit strands agree with selectOrb, visibility with visibleOrbIds", () => {
  const graph = buildOrbGraph(
    [
      { id: "d1", kind: "folder", name: "Reports" },
      { id: "f1", kind: "file", name: "quarterly.txt", parentId: "d1" },
      { id: "s1", kind: "system", name: "Qwen runtime" },
    ],
    [["s1", "f1"]],
  );
  const selection = selectOrb(graph, "f1");
  const litKeys = new Set(selection.litLinks.map(l => `${l.from}->${l.to}`));
  const entries = orbLinks(graph.nodes, graph.links, { selectedId: "f1" });
  for (const entry of entries)
    assert.equal(entry.mode === "lit", litKeys.has(`${entry.from}->${entry.to}`), `${entry.from}->${entry.to}`);
  assert.equal(entries.length, graph.links.length);
  const visible = visibleOrbIds(graph, { kinds: ["file"] });
  const filtered = orbLinks(graph.nodes, graph.links, { visibleIds: visible });
  assert.ok(filtered.every(e => visible.has(e.from) && visible.has(e.to)));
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

test("orrery links: modes delegate — core strands anchor, the rest dim, none dropped", () => {
  const strands = byPair(orbOrreryLinks(ORRERY, LINKS));
  assert.equal(strands.size, 5);
  assert.equal(strands.get("obelisk->d1").mode, "anchor");
  assert.equal(strands.get("obelisk->s1").mode, "anchor");
  assert.equal(strands.get("d1->f1").mode, "dim");
  assert.equal(strands.get("s1->f1").mode, "dim");
});

test("orrery links: a strand touching the selection is lit, outranking anchor", () => {
  const strands = byPair(orbOrreryLinks(ORRERY, LINKS, { selectedId: "f1" }));
  assert.equal(strands.get("d1->f1").mode, "lit");
  assert.equal(strands.get("s1->f1").mode, "lit");
  assert.equal(strands.get("obelisk->d1").mode, "anchor");
  const coreLit = byPair(orbOrreryLinks(ORRERY, LINKS, { selectedId: "obelisk" }));
  assert.equal(coreLit.get("obelisk->d1").mode, "lit");
});

test("orrery links: strands carry both endpoints' travelling positions from the plan", () => {
  const strands = byPair(orbOrreryLinks(ORRERY, LINKS));
  const parts = new Map([ORRERY.core, ...ORRERY.orbs].map(part => [part.id, part]));
  for (const strand of strands.values()) {
    assert.equal(strand.x1, parts.get(strand.from).x);
    assert.equal(strand.y1, parts.get(strand.from).y);
    assert.equal(strand.x2, parts.get(strand.to).x);
    assert.equal(strand.y2, parts.get(strand.to).y);
  }
  assert.deepEqual(
    [strands.get("obelisk->d1").x1, strands.get("obelisk->d1").y1],
    [ORRERY.core.x, ORRERY.core.y],
  );
});

test("orrery links: parity with orbLinks over the plan's parts, positions aside", () => {
  const nodes = [ORRERY.core, ...ORRERY.orbs].map(part => ({ id: part.id, kind: part.kind }));
  const plain = orbLinks(nodes, LINKS, { selectedId: "d1" });
  const orrery = orbOrreryLinks(ORRERY, LINKS, { selectedId: "d1" });
  assert.deepEqual(
    orrery.map(({ x1, y1, x2, y2, ...rest }) => rest),
    plain.map(entry => ({ ...entry })),
  );
});

test("orrery links: strands to filtered-out orbiters are omitted via visibleIds", () => {
  const visible = ["obelisk", "d1", "f1"];
  const strands = orbOrreryLinks(ORRERY, LINKS, { visibleIds: visible });
  assert.deepEqual(strands.map(s => `${s.from}->${s.to}`), ["obelisk->d1", "d1->f1"]);
});

test("orrery links: a denied orb is nowhere — its id is an unknown endpoint and throws", () => {
  assert.ok(!ORRERY.orbs.some(o => o.id === "x1"));
  assert.throws(() => orbOrreryLinks(ORRERY, [{ from: "d1", to: "x1", kind: "membership" }]), TypeError);
  assert.ok(!JSON.stringify(orbOrreryLinks(ORRERY, LINKS)).includes("secret-note"));
});

test("orrery links: a coreless plan strands its orbiters alone; an empty plan has no strands", () => {
  const coreless = { core: null, orbs: ORRERY.orbs };
  const strands = orbOrreryLinks(coreless, [{ from: "d1", to: "f1", kind: "membership" }]);
  assert.equal(strands.length, 1);
  assert.equal(strands[0].mode, "dim");
  assert.deepEqual(orbOrreryLinks({ core: null, orbs: [] }, []), []);
});

test("orrery links: duplicate ids, collisions, bad links and malformed plans throw", () => {
  const [orb] = ORRERY.orbs;
  assert.throws(() => orbOrreryLinks({ core: ORRERY.core, orbs: [ORRERY.core] }, []), TypeError);
  assert.throws(() => orbOrreryLinks({ core: null, orbs: [orb, orb] }, []), TypeError);
  assert.throws(() => orbOrreryLinks({ core: null, orbs: [{ ...orb, kind: "widget" }] }, []), TypeError);
  assert.throws(() => orbOrreryLinks({ core: null, orbs: [{ ...orb, label: "Wrong" }] }, []), TypeError);
  assert.throws(() => orbOrreryLinks({ core: null, orbs: [{ ...orb, x: NaN }] }, []), TypeError);
  assert.throws(() => orbOrreryLinks(null, []), TypeError);
  assert.throws(() => orbOrreryLinks({ core: null }, []), TypeError);
  assert.throws(() => orbOrreryLinks(ORRERY, [{ from: "d1", to: "d1", kind: "membership" }]), TypeError);
  assert.throws(() => orbOrreryLinks(ORRERY, [{ from: "d1", to: "f1", kind: "warp" }]), TypeError);
  assert.throws(() => orbOrreryLinks(ORRERY, [...LINKS, LINKS[0]]), TypeError);
  assert.throws(() => orbOrreryLinks(ORRERY, LINKS, { selectedId: "ghost" }), TypeError);
  assert.throws(() => orbOrreryLinks(ORRERY, LINKS, { visibleIds: ["ghost"] }), TypeError);
});
