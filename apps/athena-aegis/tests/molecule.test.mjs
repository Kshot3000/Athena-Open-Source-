import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ELEMENTS, GROUPS, LIBRARY, angle, atomWords, countAtoms, distance, findMolecule, molecularTour, moleculeAnswer, moleculeById, parseMoleculeRequest } from "../ui/molecule-source.mjs";
import { bondSide } from "../ui/molecule-scene.mjs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);

test("every shape is whole: known elements, sane bonds, one connected piece", () => {
  assert.equal(LIBRARY.length, 82);
  assert.equal(new Set(LIBRARY.map(m => m.id)).size, 82);
  assert.equal(GROUPS.reduce((n, g) => n + g.items.length, 0), 82, "each one is in a group");
  for (const m of LIBRARY) {
    assert.ok(m.atoms.every(a => ELEMENTS[a.symbol] && a.at.length === 3 && a.at.every(Number.isFinite)), m.id);
    for (const b of m.bonds) assert.ok(b.length > 0.9 && b.length < 2.9, `${m.id} ${b.length}`);
    if (["graphite", "dna"].includes(m.id)) continue; // loose sheets, two strands
    const seen = new Set([0]), queue = [0];
    while (queue.length) { const i = queue.pop(); for (const b of m.atoms[i].near) { const j = b.a === i ? b.b : b.a; if (!seen.has(j)) { seen.add(j); queue.push(j); } } }
    assert.equal(seen.size, m.atoms.length, m.id);
  }
});

test("the atoms on screen add up to the formula and the weight", () => {
  const weights = { H: 1.008, C: 12.011, N: 14.007, O: 15.999, S: 32.06, P: 30.974 };
  for (const m of LIBRARY.filter(m => m.mass)) {
    const counts = Object.fromEntries(countAtoms(m)), written = {};
    for (const [, symbol, n] of m.formula.replace(/\+$/, "").matchAll(/([A-Z][a-z]?)(\d*)/g)) written[symbol] = (written[symbol] ?? 0) + Number(n || 1);
    assert.deepEqual(counts, Object.fromEntries(Object.keys(counts).map(s => [s, written[s]])), m.id);
    near(m.mass, Object.entries(counts).reduce((s, [e, n]) => s + weights[e] * n, 0), 0.1, m.id);
  }
});

test("shapes agree with measured geometry", () => {
  const water = moleculeById("water").atoms;
  near(distance(water[0], water[1]), 0.957, 0.002, "O-H"); near(angle(water[1], water[0], water[2]), 104.5, 0.2, "water angle");
  const methane = moleculeById("methane").atoms; near(angle(methane[1], methane[0], methane[2]), 109.5, 0.5, "tetrahedron");
  for (const b of moleculeById("benzene").bonds.filter(b => b.order === 4)) near(b.length, 1.395, 0.02, "benzene ring");
  for (const b of moleculeById("salt").bonds) near(b.length, 2.82, 0.01, "salt");
  for (const b of moleculeById("diamond").bonds) near(b.length, 1.545, 0.01, "diamond");
  const ball = moleculeById("fullerene"); assert.equal(ball.bonds.length, 90); assert.ok(ball.atoms.every(a => a.near.length === 3));
  near(2 * Math.hypot(...ball.atoms[0].at), 7.1, 0.1, "buckyball width");
});

test("handedness survives: tryptophan is the natural left-handed form", () => {
  // L-tryptophan: seen from the hydrogen, acid, side chain and amine run clockwise.
  const m = moleculeById("tryptophan"), centre = m.atoms.find(a => a.symbol === "C" && a.near.length === 4 && other(a).some(b => b.symbol === "N"));
  function other(a) { return a.near.map(b => m.atoms[b.a === a.i ? b.b : b.a]); }
  const [h, n] = ["H", "N"].map(s => other(centre).find(a => a.symbol === s)), acid = other(centre).find(a => a.symbol === "C" && other(a).filter(b => b.symbol === "O").length === 2), side = other(centre).find(a => a.symbol === "C" && a !== acid);
  const from = a => a.at.map((v, k) => v - centre.at[k]), [x, y, z] = [acid, side, n].map(from);
  const turn = x[0] * (y[1] * z[2] - y[2] * z[1]) - x[1] * (y[0] * z[2] - y[2] * z[0]) + x[2] * (y[0] * z[1] - y[1] * z[0]);
  assert.ok(h && turn > 0, "CO, R, N reads clockwise with hydrogen toward the viewer");
});

test("requests open the right molecule and leave ordinary talk alone", () => {
  for (const [text, id] of [["show me caffeine", "caffeine"], ["Show me the water molecule", "water"], ["show me a molecule of salt", "salt"], ["What does aspirin look like?", "aspirin"], ["show me DNA", "dna"], ["show me the structure of vitamin C", "ascorbic-acid"],
    ["show me the crystal structure of diamond", "diamond"], ["Athena, can you show me the ibuprofen molecule in 3D please", "ibuprofen"], ["show me H2O", "water"], ["/molecule THEOBROMINE", "theobromine"], ["open molecules", null]]) assert.deepEqual(parseMoleculeRequest(text), { id }, text);
  for (const text of ["show me water", "show me my files", "what does coffee look like", "show me orion", "show me how a molecule works", "what is caffeine", "open a file", "show me gold", ""]) assert.equal(parseMoleculeRequest(text), null, text);
  assert.deepEqual(parseMoleculeRequest("show me the kevlar molecule"), { unknown: "kevlar" });
  assert.match(moleculeAnswer({ unknown: "kevlar" }), /don't have a shape for kevlar/);
  assert.equal(findMolecule("Vitamin C").id, "ascorbic-acid");
});

test("the tour points at real atoms and says where the shape came from", () => {
  for (const m of LIBRARY) {
    const stops = molecularTour(m); assert.ok(stops.length >= 2 && stops.length <= 7, m.id);
    for (const { part, text } of stops) { assert.ok(text.length > 10 && !/undefined|NaN/.test(text), `${m.id}: ${text}`); if (part) assert.ok(part.atoms.length && part.atoms.every(i => m.atoms[i]), m.id); }
    assert.match(moleculeAnswer({ id: m.id }), /computed|measure|Measured|small piece|ideal/i, m.id);
  }
  assert.equal(atomWords(moleculeById("water"), moleculeById("water").atoms[0]).angle, "104.5°");
});

test("double bonds open at a right angle to the bond", () => {
  for (const id of ["ethanol", "oxygen", "carbon-dioxide", "benzene", "beta-carotene"]) for (const bond of moleculeById(id).bonds) {
    const m = moleculeById(id), side = bondSide(m, bond), along = m.atoms[bond.b].at.map((n, k) => n - m.atoms[bond.a].at[k]);
    near(Math.hypot(...side), 1, 1e-6, id); near(side.reduce((s, n, k) => s + n * along[k], 0), 0, 1e-6, id);
  }
});

test("the view is local, credited and wired in", () => {
  const code = read("ui/molecule-source.mjs") + read("ui/molecule-view.mjs") + read("ui/molecule-scene.mjs");
  assert.doesNotMatch(code, /fetch\(|https?:|innerHTML/);
  assert.match(read("ui/index.html"), /id="nav-molecules"/); assert.match(read("ui/olympus-entities.mjs"), /"nav-molecules": "molecules"/);
  const notices = readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8");
  assert.match(notices, /RDKit/); assert.match(notices, /1LCD/);
});
