import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ELEMENTS, GROUPS, LIBRARY, angle, atomWords, chainWords, colourOf, countAtoms, distance, findMolecule, giveShapes, isProtein, linkWords, molecularTour, moleculeAnswer, moleculeById, namesOf, parseMoleculeRequest, partColour, sizeWords, unfoldProtein } from "../ui/molecule-source.mjs";
import { SHAPES } from "../ui/vendor/molecules/molecule-shapes.mjs";
import { PICTURES } from "../ui/molecule-pictures.mjs";
import { bondSide, outline } from "../ui/molecule-scene.mjs";
import { createSprings } from "../ui/molecule-springs.mjs";
import { ribbons, skinOf } from "../ui/protein-shape.mjs";

giveShapes(SHAPES);
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const SMALL = LIBRARY.filter(m => !isProtein(m)), LARGE = LIBRARY.filter(isProtein);
const open = id => { const bytes = readFileSync(new URL(`../ui/vendor/molecules/proteins/${id}.bin`, import.meta.url)); return unfoldProtein(moleculeById(id), bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)); };
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);

test("every shape is whole: known elements, sane bonds, one connected piece", () => {
  assert.equal(SMALL.length, 130); assert.equal(LARGE.length, 17);
  assert.equal(new Set(LIBRARY.map(m => m.id)).size, 147);
  assert.equal(GROUPS.reduce((n, g) => n + g.items.length, 0), 147, "each one is in a group");
  assert.match(read("ui/tool-library.mjs"), /Turn 147 molecules, proteins and crystals/, "the number on the card is the number there is");
  for (const m of SMALL) {
    assert.ok(m.atoms.every(a => ELEMENTS[a.symbol] && a.at.length === 3 && a.at.every(Number.isFinite)), m.id);
    for (const b of m.bonds) assert.ok(b.length > 0.7 && b.length < 2.9, `${m.id} ${b.length}`);
    if (m.id === "graphite") continue; // loose sheets
    const seen = new Set([0]), queue = [0];
    while (queue.length) { const i = queue.pop(); for (const b of m.atoms[i].near) { const j = b.a === i ? b.b : b.a; if (!seen.has(j)) { seen.add(j); queue.push(j); } } }
    assert.equal(seen.size, m.atoms.length, m.id);
  }
});

test("the atoms on screen add up to the formula and the weight", () => {
  const weights = { H: 1.008, C: 12.011, N: 14.007, O: 15.999, S: 32.06, P: 30.974, F: 18.998, Cl: 35.45, I: 126.904 };
  for (const m of LIBRARY.filter(m => m.mass)) {
    const counts = Object.fromEntries(countAtoms(m)), written = {};
    for (const [, symbol, n] of m.formula.replace(/\+$/, "").matchAll(/([A-Z][a-z]?)(\d*)/g)) written[symbol] = (written[symbol] ?? 0) + Number(n || 1);
    assert.deepEqual(written, counts, m.id); assert.deepEqual(counts, Object.fromEntries(Object.keys(counts).map(s => [s, written[s]])), m.id);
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
    for (const { part, text } of stops) { assert.ok(text.length > 10 && !/undefined|NaN/.test(text), `${m.id}: ${text}`); if (part && !isProtein(m)) assert.ok(part.atoms.length && part.atoms.every(i => m.atoms[i]), m.id); }
    assert.match(moleculeAnswer({ id: m.id }), /computed|measure|Measured|small piece|ideal/i, m.id);
  }
  assert.equal(atomWords(moleculeById("water"), moleculeById("water").atoms[0]).angle, "104.5°"); assert.deepEqual(atomWords(moleculeById("water"), moleculeById("water").atoms[1]).near, [{ to: "Oxygen", bond: "single bond", far: "0.96 Å" }]);
  assert.match(molecularTour(moleculeById("water"))[1].text, /two hydrogen and one oxygen/); assert.equal(molecularTour(moleculeById("water"), { brief: true })[1].text, "It has 3 atoms.");
});

test("double bonds open at a right angle to the bond", () => {
  for (const id of ["ethanol", "sucralose", "oxygen", "carbon-dioxide", "benzene", "beta-carotene"]) for (const bond of moleculeById(id).bonds) {
    const m = moleculeById(id), side = bondSide(m, bond), along = m.atoms[bond.b].at.map((n, k) => n - m.atoms[bond.a].at[k]);
    near(Math.hypot(...side), 1, 1e-6, id); near(side.reduce((s, n, k) => s + n * along[k], 0), 0, 1e-6, id);
  }
});

test("every protein unfolds from its file, and every part of it can be lit", () => {
  for (const m of LARGE) {
    const shape = open(m.id), each = shape.protein.residues.length, every = (each + shape.letters) * shape.copies.length;
    assert.equal(shape.meta.atoms, shape.protein.kinds.length, m.id); assert.equal(shape.meta.residues, each, m.id); assert.ok(shape.protein.at.every(Number.isFinite), m.id);
    for (const chain of m.meta.chains) for (let i = chain.from + 1; i < chain.from + chain.many; i++) { const [a, b] = [shape.protein.residues[i - 1], shape.protein.residues[i]]; if (chain.kind !== "protein" || b.number !== a.number + 1) continue; const far = Math.hypot(...[0, 1, 2].map(k => shape.protein.at[a.trace[0] * 3 + k] - shape.protein.at[b.trace[0] * 3 + k])); assert.ok(far > 2.5 && far < 4.7, `${m.id} ${chain.chain}${b.number}: ${far}`); }
    for (const part of shape.parts) { assert.ok(part.atoms.length && part.atoms.every(i => i >= 0 && i < every), `${m.id}: ${part.title}`); assert.match(partColour(shape, part.kind), /^#[0-9a-f]{6}$/); }
    for (let i = 0; i < every; i += 7) { const { title } = linkWords(shape, i); assert.ok(title && !/undefined/.test(title), m.id); assert.match(colourOf(shape, i % (each + shape.letters) % each, 0), /^#/); }
    assert.match(chainWords(m), /links|atoms/); assert.ok(shape.beside.bonds.every(([a, b]) => a !== b), m.id);
  }
  const blood = open("hemoglobin"); assert.equal(chainWords(blood), "It has 4 chains with 574 links in all. Each link is an amino acid.");
  assert.equal(blood.protein.residues.filter(r => r.name === "HEM").length, 4, "a heme in each chain"); assert.match(moleculeAnswer({ id: "hemoglobin" }), /X-rays, Protein Data Bank entry 1GZX/); assert.match(moleculeAnswer({ id: "spike" }), /electron microscope/);
  assert.equal(chainWords(moleculeById("insulin")), "It has 2 chains with 51 links in all. Each link is an amino acid.");
});

test("the ribbon is a whole surface, and coils and arrows are where they should be", () => {
  for (const id of ["hemoglobin", "gfp", "dna", "insulin"]) {
    const { meta, protein, letters } = open(id), made = ribbons(meta, protein, { steps: 3, sides: 6 }), many = made.position.length / 3;
    assert.ok(many > 500 && made.position.every(Number.isFinite) && made.normal.every(Number.isFinite), id); assert.ok(made.index.every(i => i < many) && made.index.length % 3 === 0, id);
    assert.ok(made.piece.length === many && made.piece.every(p => p < protein.residues.length + letters), id);
  }
  const forms = id => open(id).protein.residues.reduce((n, r) => { n[r.form ?? 0]++; return n; }, [0, 0, 0]);
  const [, coils, strands] = forms("hemoglobin"); assert.ok(coils > 380 && strands === 0, "hemoglobin is all coils"); const barrel = forms("gfp"); assert.ok(barrel[2] > 100 && barrel[2] > barrel[1] * 3, "the light sits in a barrel of strands");
});

test("the motor turns its shaft and leaves the ring where it is", () => {
  const { moving, meta } = open("atp-synthase"); near(Math.hypot(...moving.axis), 1, 1e-9, "axis"); const of = i => meta.chains.find(c => i >= c.from && i < c.from + c.many)?.chain;
  assert.equal(of(moving.from), "G"); assert.equal(of(moving.to - 1), "I"); assert.ok(LARGE.filter(m => m.moving).length === 1);
});

test("a pulled atom takes its neighbours along and springs back", () => {
  const m = moleculeById("caffeine"), s = createSprings(m, { chance: () => 0.5 }), far = i => Math.hypot(...[0, 1, 2].map(k => s.at[i * 3 + k] - s.rest[i * 3 + k])), end = m.atoms.findIndex(a => a.symbol === "O"), next = m.atoms[end].near[0], beside = next.a === end ? next.b : next.a;
  const to = [0, 1, 2].map(k => s.rest[end * 3 + k] + (k === 2 ? 1.5 : 0)); for (let i = 0; i < 90; i++) s.step(1 / 60, { grab: { i: end, to }, warm: 0 });
  assert.ok(far(end) > 0.9 && far(beside) > 0.05, `${far(end)} ${far(beside)}`); assert.ok(s.at.every(Number.isFinite)); for (let i = 0; i < 900; i++) s.step(1 / 60, { grab: null, warm: 0 });
  assert.ok(m.atoms.every((_, i) => far(i) < 0.05), "home again"); assert.ok(s.still, "and at rest, so that nothing is drawn for nothing");
});

test("a pulled atom bends the molecule and does not carry it off", () => {
  for (const id of ["caffeine", "glucose", "water"]) {
    const m = moleculeById(id), s = createSprings(m, { chance: () => 0.5 }), many = m.atoms.length, end = m.atoms.reduce((best, a, i) => Math.hypot(...a.at) > Math.hypot(...m.atoms[best].at) ? i : best, 0);
    for (const axis of [0, 1, 2]) {
      s.settle(); const to = [0, 1, 2].map(k => s.rest[end * 3 + k] + (k === axis ? 2.4 : 0)); for (let i = 0; i < 120; i++) s.step(1 / 60, { grab: { i: end, to } });
      const middle = Math.hypot(...[0, 1, 2].map(k => m.atoms.reduce((n, _, i) => n + s.at[i * 3 + k] - s.rest[i * 3 + k], 0) / many)), long = (list, a, b) => Math.hypot(...[0, 1, 2].map(k => list[a * 3 + k] - list[b * 3 + k]));
      assert.ok(middle < 0.5, `${id} stays where it stands: ${middle}`);
      for (const [a, b] of m.atoms.flatMap((atom, i) => atom.near.map(n => [n.a, n.b]))) assert.ok(long(s.at, a, b) / long(s.rest, a, b) < 1.2, `${id}: no bond is torn`);
    }
  }
});

test("the charge of water is where a chemist would put it", () => {
  const water = moleculeById("water"); assert.ok(water.charged && water.atoms[0].charge < -0.2 && water.atoms[1].charge > 0.1); near(water.atoms.reduce((n, a) => n + a.charge, 0), 0, 0.01, "nothing left over");
  const skin = skinOf(water.atoms), many = skin.position.length / 3; assert.ok(many > 200 && skin.position.every(Number.isFinite) && skin.charge.length === many); let top = 0, low = 0; const o = water.atoms[0].at;
  for (let i = 0; i < many; i++) { const d = Math.hypot(...[0, 1, 2].map(k => skin.position[i * 3 + k] - o[k])); if (d < 1.6 + 1.15 && skin.charge[i] < 0) top++; if (skin.charge[i] > 0) low++; } assert.ok(top > 20 && low > 20, "red by the oxygen, blue by the hydrogens");
  for (const m of SMALL.filter(m => m.charged && !m.repeats && !m.formula.endsWith("+"))) near(m.atoms.reduce((n, a) => n + a.charge, 0), 0, 0.05, m.id);
});

test("how big it is, said beside a hair", () => {
  assert.deepEqual(sizeWords([[0, 0, 0], [10, 0, 0]]), { nm: "1.0", hair: 80000 }); assert.deepEqual(sizeWords([[0, 0, 0], [70, 0, 0]], 3), { nm: "7.3", hair: 11000 });
  const blood = open("hemoglobin"), { nm } = sizeWords(outline(blood.protein.at), 3.4); near(Number(nm), 6.9, 0.8, "hemoglobin in nanometres");
});

test("each shape has its picture in the list and can be found by its other names", () => {
  assert.deepEqual([...PICTURES.ids].sort(), LIBRARY.map(m => m.id).sort(), "run release/molecule_pictures.mjs"); assert.equal(PICTURES.down, Math.ceil(LIBRARY.length / PICTURES.across));
  assert.match(read("ui/molecule.css"), new RegExp(`list\\.webp\\) 0 0/${PICTURES.across * 100}% ${PICTURES.down * 100}%`));
  assert.ok(namesOf(moleculeById("cas9")).includes("crispr")); for (const [text, id] of [["show me hemoglobin", "hemoglobin"], ["show me the insulin molecule", "insulin"], ["what does an antibody look like", "antibody"], ["show me CRISPR", "cas9"], ["show me the double helix", "dna"], ["show me the covid spike", "spike"]]) assert.deepEqual(parseMoleculeRequest(text), { id }, text);
  for (const text of ["show me blood", "show me covid", "show me my genes"]) assert.equal(parseMoleculeRequest(text), null, text);
  const names = LIBRARY.flatMap(m => [...new Set([m.name, ...m.other].map(n => n.toLowerCase()))]); assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], "no name means two shapes");
});

test("the view is local, credited and wired in", () => {
  const code = read("ui/molecule-source.mjs") + read("ui/molecule-view.mjs") + read("ui/molecule-scene.mjs");
  assert.doesNotMatch(code, /https?:|innerHTML/); assert.deepEqual(code.match(/fetch\([^`]*`[^`]*`/g), ["fetch(new URL(`./vendor/molecules/proteins/${m.id}.bin`"], "only its own files are read");
  assert.match(read("ui/index.html"), /id="nav-molecules"/); assert.match(read("ui/olympus-entities.mjs"), /"nav-molecules": "molecules"/);
  const notices = readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8");
  assert.match(notices, /RDKit/); for (const m of LARGE) assert.ok(notices.includes(m.meta.entry), m.id);
});
