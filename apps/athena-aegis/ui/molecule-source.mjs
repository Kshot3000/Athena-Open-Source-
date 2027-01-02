/**
 * MOLECULE-1, MOLECULES-2: what the Molecules view knows and says. No
 * drawing, no model.
 *
 * Shapes come from vendor/molecules (scripts/build-molecules.py, and
 * scripts/build-proteins.py for proteins and DNA). Counts,
 * weights and distances below are read off the shape on screen; the one
 * line about each molecule and the words for its parts are written here
 * and in the build script, so nothing is made up while she talks.
 */
import { MOLECULES } from "./vendor/molecules/molecule-data.mjs";
import { ELEMENT_ORDER, PROTEINS } from "./vendor/molecules/protein-data.mjs";
import { joined, readProtein } from "./protein-shape.mjs";
import { AMINO, BESIDE, LETTERS, PROTEIN_WORDS, TONE } from "./protein-words.mjs";

/** name, colour, drawn radius and full radius in angstroms: van der Waals (Bondi), ionic for salt. */
export const ELEMENTS = Object.freeze({
  H: ["hydrogen", "#cfd8de", 0.25, 1.2], C: ["carbon", "#36465a", 0.41, 1.7], N: ["nitrogen", "#2f66ee", 0.41, 1.55], O: ["oxygen", "#ee4030", 0.41, 1.52],
  S: ["sulfur", "#f5bd2c", 0.5, 1.8], P: ["phosphorus", "#f58a2e", 0.5, 1.8], F: ["fluorine", "#8ee0b4", 0.38, 1.47], Cl: ["chlorine", "#42cf6c", 0.52, 1.75], I: ["iodine", "#8c49d8", 0.62, 1.98], Na: ["sodium", "#a48bff", 0.62, 1.02],
});
// Ions in a crystal of salt: chlorine that has taken an electron is bigger.
const SALT = Object.freeze({ Na: [0.62, 1.02], Cl: [0.9, 1.81] });
const PARTS = Object.freeze({
  lactam: ["Strained square ring", "This square ring is bent out of its natural angles. It springs open and locks onto the machinery bacteria use to build their walls."],
  triphosphate: ["Three phosphates", "Three phosphate groups in a row. Cells get energy to do work by splitting them off."],
  steroid: ["Four joined rings", "Four rings joined together. Every steroid is built on this frame."],
  benzene: ["Aromatic ring", "A flat ring of six carbons that share electrons all the way round, which makes it very stable."],
  benzenes: ["Aromatic rings", "Flat rings of six carbons that share electrons all the way round, which makes them very stable."],
  hetero: ["Ring with nitrogen", "A flat ring with nitrogen built into it. Rings like this are common in the molecules of life."],
  acid: ["Acid group", "This is the acid part, a carbon with two oxygens. It can give away its hydrogen."],
  ester: ["Ester link", "An ester link, a carbon joined through an oxygen. Water can slowly split it."],
  sulfonyl: ["Sulfur and oxygens", "A sulfur atom holding two oxygens with double bonds."],
  amide: ["Amide link", "An amide link, the same kind of join that holds proteins together."],
  aldehyde: ["Aldehyde", "An aldehyde, a carbon double bonded to oxygen at the end of a chain. Many smells and flavours have one."],
  ketone: ["Ketone", "A ketone, a carbon double bonded to oxygen in the middle of a chain."],
  phenol: ["Hydroxyl on the ring", "An oxygen and hydrogen fixed straight to the aromatic ring."],
  alcohol: ["Alcohol group", "An oxygen and hydrogen, the group that makes an alcohol. Water clings to it."],
  alcohols: ["Many hydroxyl groups", "Several oxygen and hydrogen pairs. Water clings to them, so this end mixes easily with water."],
  charged: ["Charged nitrogen", "This nitrogen has four bonds, which leaves it with a permanent positive charge."],
  amine: ["Amine", "An amine, a nitrogen that can pick up an extra hydrogen."],
  ether: ["Ether link", "An oxygen that bridges two carbons."],
  double: ["Double bond", "A double bond. It cannot twist, so it fixes the shape here."],
  conjugated: ["Colour chain", "Double and single bonds take turns along this chain. A long run like this can absorb visible or near-visible light."],
  tail: ["Oily tail", "A long tail of carbon and hydrogen. It avoids water and mixes with oil."],
});
const KINDS = ["Machines of life", "Everyday", "Food", "Air", "Brain and body", "Building blocks of life", "Medicine", "Vitamins", "Crystals and carbon", "Rings"];

// The shapes are 130 KB of numbers that only the page needs, and the names are read at every start.
let shapes = null;
/** The page hands over the shapes it read (vendor/molecules/molecule-shapes.mjs). */
export const giveShapes = all => { shapes = all; };

/** The atoms and bonds of one shape. Worked out when it is looked at: all of them together held up the start. */
function build(raw) {
  const symbols = raw.atoms.split(" "), salt = raw.id === "salt";
  const atoms = symbols.map((symbol, i) => ({ i, symbol, at: raw.at.slice(i * 3, i * 3 + 3).map(n => n / 1000), near: [], colour: ELEMENTS[symbol][1], small: (salt ? SALT[symbol] : ELEMENTS[symbol].slice(2))[0], large: (salt ? SALT[symbol] : ELEMENTS[symbol].slice(2))[1], charge: (raw.q?.[i] ?? 0) / 1000 })), bonds = [];
  for (let k = 0; k < raw.bonds.length; k += 3) {
    const [a, b, order] = raw.bonds.slice(k, k + 3), bond = { a, b, order, length: distance(atoms[a], atoms[b]) };
    bonds.push(bond); atoms[a].near.push(bond); atoms[b].near.push(bond);
  }
  return { atoms, bonds, parts: raw.parts.map(([kind, list]) => ({ kind, title: PARTS[kind][0], text: PARTS[kind][1], atoms: list })) };
}
const SMALL = MOLECULES.map(raw => {
  let built = null; const shape = () => built ??= build({ ...raw, ...shapes[raw.id] });
  return Object.freeze({ ...raw, symbols: raw.atoms, get atoms() { return shape().atoms; }, get bonds() { return shape().bonds; }, get parts() { return shape().parts; },
    edge: 1.5, repeats: ["crystal", "model"].includes(raw.how), get q() { return shapes[raw.id].q; }, get charged() { return new Set(shapes[raw.id].q).size > 1; } });
});
const LARGE = Object.entries(PROTEIN_WORDS).map(([id, words]) => Object.freeze({ id, kind: "Machines of life", formula: "", ...words, how: "protein", meta: PROTEINS[id], parts: words.parts.map(([title, text, pick], i) => ({ kind: `part-${i}`, title, text, pick })) }));
export const LIBRARY = Object.freeze([...LARGE, ...SMALL]);
export const isProtein = molecule => Boolean(molecule?.meta);
const NOTHING_MOVED = Object.freeze([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
/** Van der Waals radii, and for the metals the size of the ion. */
const FULL = Object.freeze({ C: 1.7, N: 1.55, O: 1.52, S: 1.8, P: 1.8, Fe: 1.2, Se: 1.9, Mg: 0.9, Ca: 1.14, K: 1.52, Zn: 0.88, Mn: 0.9, Cl: 1.81, Na: 1.16 }), METAL = new Set(["Fe", "Mg", "Ca", "K", "Zn", "Mn", "Na"]);
/** Everything the drawing needs to know about one protein, once its file is here. */
export function unfoldProtein(molecule, buffer) {
  const { meta } = molecule, protein = readProtein(meta, buffer), n = protein.kinds.length, residue = new Float32Array(n), size = new Float32Array(n), tone = new Float32Array(n), trace = new Float32Array(n), atoms = [], each = protein.residues.length, shown = new Map(molecule.parts.filter(p => p.pick.show).flatMap(p => piecesOf({ meta, protein, letters: 0, copies: [0] }, p.pick).map(i => [i, p.pick.show])));
  protein.residues.forEach((r, i) => { for (let k = r.from; k < r.from + r.many; k++) { const symbol = ELEMENT_ORDER[protein.kinds[k]]; residue[k] = i; size[k] = FULL[symbol]; tone[k] = { C: 1, N: 0.92, O: 0.8, S: 1.15, P: 1.1 }[symbol] ?? 1; if (r.letter === "*") trace[k] = 1.2; if (r.letter === "*" || shown.has(i)) atoms.push(k); } if (r.letter !== "*") for (const k of r.trace) trace[k] = 2.1; });
  for (const [name,, i] of meta.extra) protein.residues[i].name = name;
  const beside = { atoms, size: atoms.map(k => METAL.has(ELEMENT_ORDER[protein.kinds[k]]) ? FULL[ELEMENT_ORDER[protein.kinds[k]]] * 0.72 : 0.42), tone: atoms.map(k => METAL.has(ELEMENT_ORDER[protein.kinds[k]]) ? 1.25 : tone[k]), bonds: joined(protein.at, protein.kinds, atoms) };
  const shape = { ...molecule, protein, shown, residue, size, tone, trace, beside, copies: meta.copies ?? [NOTHING_MOVED], edge: 2.2, letters: meta.chains.some(c => c.kind !== "protein") ? each : 0 };
  if (molecule.moving) shape.moving = turningPart(shape, molecule.moving);
  if (molecule.lamp) shape.lamps = new Set(piecesOf(shape, molecule.lamp));
  return Object.freeze({ ...shape, parts: molecule.parts.map(part => ({ ...part, atoms: piecesOf(shape, part.pick) })) });
}
/** Where the shaft of the motor runs: through the middle of its ring, away
 *  from the ring toward its foot, so that it turns the way that makes fuel. */
function turningPart(shape, names) {
  const { meta, protein } = shape, middle = chain => { const m = [0, 0, 0]; for (let i = chain.from; i < chain.from + chain.many; i++) for (let k = 0; k < 3; k++) m[k] += protein.at[protein.residues[i].trace[0] * 3 + k] / chain.many; return m; }, still = meta.chains.filter(c => !names.includes(c.chain)), turning = meta.chains.filter(c => names.includes(c.chain));
  const [a, b, c] = still.slice(0, 3).map(middle), on = [0, 1, 2].map(k => still.reduce((s, x) => s + middle(x)[k], 0) / still.length), u = b.map((n, k) => n - a[k]), v = c.map((n, k) => n - a[k]); let axis = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const long = Math.hypot(...axis); axis = axis.map(n => n / long);
  const foot = turning.slice(1).map(middle).reduce((s, m) => s + m.reduce((d, n, k) => d + (n - on[k]) * axis[k], 0), 0); if (foot < 0) axis = axis.map(n => -n);
  return { from: turning[0].from, to: turning.at(-1).from + turning.at(-1).many, on, axis };
}
/** Which links a part means. DNA has its letters as pieces of their own. */
export function piecesOf(shape, pick) {
  const { meta, protein, letters } = shape, each = protein.residues.length, chainOf = i => meta.chains[protein.residues[i].chain]?.chain, out = [], all = protein.residues.map((_, i) => i);
  const within = pick.chains ? all.filter(i => protein.residues[i].letter !== "*" && pick.chains.includes(chainOf(i))) : pick.beside ? meta.extra.filter(([name]) => pick.beside.includes(name)).map(([,, i]) => i) : pick.links ? all.filter(i => pick.links.some(([c, n]) => chainOf(i) === c && protein.residues[i].number === n))
    : pick.ranges ? all.filter(i => pick.ranges.some(([c, a, b]) => chainOf(i) === c && protein.residues[i].number >= a && protein.residues[i].number <= b)) : pick.letter ? all.filter(i => protein.residues[i].letter === pick.letter) : pick.form ? all.filter(i => protein.residues[i].form === pick.form) : pick.rungs ? [] : all;
  out.push(...within); if (letters && !pick.rail) out.push(...(pick.rungs ? all : within).filter(i => meta.chains[protein.residues[i].chain]?.kind !== "protein" && protein.residues[i].letter !== "*").map(i => each + i));
  const stride = each + letters; return (shape.copies.length > 1 ? pick.copies ?? shape.copies.map((_, c) => c) : [0]).flatMap(c => out.map(i => c * stride + i));
}
/** The colour of one link, or of one letter of DNA. */
export function colourOf(shape, i, copy, letter = false) {
  const r = shape.protein.residues[i], chain = shape.meta.chains[r.chain], { colours } = shape; if (r.letter === "*") return BESIDE[r.name]?.[1] ?? TONE.marble; if (letter) return TONE[LETTERS[r.letter]?.[1]] ?? TONE.marble; if (shape.shown.has(i)) return shape.shown.get(i);
  return TONE[colours.copies?.[copy % colours.copies.length] ?? colours.form?.[r.form] ?? colours[chain.chain]] ?? TONE.lapis;
}
/** The colour that stands for a part in the list beside the shape. */
export function partColour(shape, kind) {
  const each = shape.protein.residues.length, stride = each + shape.letters, tally = new Map(); for (const p of shape.parts.find(part => part.kind === kind).atoms) { const i = p % stride, colour = colourOf(shape, i % each, Math.floor(p / stride), i >= each); tally.set(colour, (tally.get(colour) ?? 0) + 1); }
  return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? TONE.marble;
}
/** Everything one shape can be called, for the box that finds it. */
export const namesOf = m => [m.name, m.id.replace(/-/g, " "), m.formula, ...m.other].filter(Boolean);
/** What was touched, in words. `piece` counts through all copies. */
export function linkWords(shape, piece) {
  const each = shape.protein.residues.length, i = piece % (each + shape.letters) % each, r = shape.protein.residues[i], chain = shape.meta.chains[r.chain]; if (r.letter === "*") return { title: BESIDE[r.name]?.[0] ?? r.name, note: "" };
  if (chain.kind !== "protein") return { title: LETTERS[r.letter]?.[0] ?? "Letter", note: "One letter of the message." };
  return { title: AMINO[r.letter] ?? "Link", number: r.letter === "X" ? "" : String(r.number), note: r.letter === "X" ? "" : "One link of the chain, an amino acid. The number is its place." };
}
/** How far across, in nanometres, and what that is beside a hair (0.08 mm). */
export function sizeWords(points, edge = 0) {
  let most = 0; for (const a of points) for (const b of points) most = Math.max(most, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); const nm = (most + edge) / 10, across = 80000 / nm, round = 10 ** (Math.floor(Math.log10(across)) - 1);
  return { nm: nm < 1 ? nm.toFixed(1) : nm.toFixed(nm < 10 ? 1 : 0), hair: Math.round(Math.round(across / round) * round) };
}
export const moleculeById = id => LIBRARY.find(m => m.id === id) ?? null;
export const GROUPS = KINDS.map(kind => ({ kind, items: LIBRARY.filter(m => m.kind === kind) })).filter(group => group.items.length);

export function distance(a, b) { return Math.hypot(...a.at.map((n, k) => n - b.at[k])); }
/** The angle at b, in degrees. */
export function angle(a, b, c) {
  const u = a.at.map((n, k) => n - b.at[k]), v = c.at.map((n, k) => n - b.at[k]);
  return Math.acos(Math.max(-1, Math.min(1, u.reduce((s, n, k) => s + n * v[k], 0) / Math.hypot(...u) / Math.hypot(...v)))) * 180 / Math.PI;
}
export const elementName = symbol => ELEMENTS[symbol][0];
export const elementTitle = symbol => elementName(symbol).replace(/^./, c => c.toUpperCase());
/** Element symbol to count, most common first. */
export function countAtoms(molecule) {
  if (isProtein(molecule)) return [];
  const counts = new Map(); for (const symbol of molecule.symbols.split(" ")) counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}
export const provenance = molecule => ({
  computed: "Shape computed with RDKit. A real molecule bends and turns, so this is one likely pose.",
  measured: "Distances and angles from laboratory measurements.",
  crystal: "A small piece. The real crystal repeats this pattern in every direction.",
  model: "An ideal tube worked out from the shape of graphite. Real ones are far longer.",
  protein: isProtein(molecule) && `This one is from ${molecule.from}. Measured with ${/ELECTRON/.test(molecule.meta.method) ? "an electron microscope" : "X-rays"}, Protein Data Bank entry ${molecule.meta.entry}. Hydrogens are left out.`,
})[molecule.how];

const list = words => words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const say = n => NUMBERS[n] ?? String(n);
/** What she says, one stop at a time: { text, part } with part null for the whole.
 *  `brief` is for the other languages: names as the packs know them, and no
 *  list of elements, which only reads well in English. */
export function molecularTour(molecule, { brief = false } = {}) {
  const named = brief ? molecule.name : molecule.name.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase());
  if (isProtein(molecule)) return [{ text: `This is ${named}. ${molecule.about}`, part: null }, { text: chainWords(molecule), part: null }, ...molecule.parts.map(part => ({ text: part.text, part }))];
  const counts = countAtoms(molecule), all = molecule.atoms.length;
  const made = molecule.repeats ? `It is ${counts.length > 1 ? `made of ${list(counts.map(([s]) => elementName(s)))}` : `pure ${elementName(counts[0][0])}`}.`
    : counts.length === 1 ? `It is ${say(all)} ${elementName(counts[0][0])} atoms.` : brief ? `It has ${all} atoms.` : `It has ${say(all)} atoms: ${list(counts.map(([s, n]) => `${say(n)} ${elementName(s)}`))}.`;
  return [{ text: `This is ${named}. ${molecule.about}`, part: null }, ...(made ? [{ text: made, part: null }] : []), ...molecule.parts.map(part => ({ text: part.text, part }))];
}
export function chainWords({ meta }) {
  const chains = meta.chains.filter(c => c.kind === "protein"), copies = meta.copies?.length ?? 1, many = chains.length * copies, links = chains.reduce((s, c) => s + c.many, 0) * copies; if (!many) return `It has ${meta.atoms} atoms, not counting hydrogen.`;
  return many === 1 ? `It is one chain of ${links} links, folded up. Each link is an amino acid.` : `It has ${many} chains with ${links} links in all. Each link is an amino acid.`;
}
export function atomWords(molecule, atom) {
  const near = atom.near.map(bond => ({ bond, other: molecule.atoms[bond.a === atom.i ? bond.b : bond.a] }));
  return { title: elementTitle(atom.symbol), near: near.map(({ bond, other }) => ({ to: elementTitle(other.symbol), bond: { 1: "single bond", 2: "double bond", 3: "triple bond", 4: "shared bond" }[bond.order], far: `${bond.length.toFixed(2)} Å` })),
    angle: near.length === 2 ? `${angle(near[0].other, atom, near[1].other).toFixed(1)}°` : "" };
}

const fold = text => String(text ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2080-\u2089]/g, c => String(c.charCodeAt(0) - 0x2080)).replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const NAMES = new Map(LIBRARY.flatMap(m => [m.name, m.id, m.id.replace(/-/g, " "), ...(m.formula.length > 1 ? [m.formula] : []), ...m.other].map(name => [fold(name), m.id])));
// Words that usually mean the everyday thing, not its molecule.
const PLAIN = new Set(["water", "salt", "table salt", "oxygen", "nitrogen", "alcohol", "drinking alcohol", "sugar", "table sugar", "coffee", "chocolate", "chili", "chilli", "chili pepper", "hot pepper", "vanilla", "cinnamon", "mint", "peppermint", "sweetener", "turmeric", "tomato", "carrot", "vinegar", "tobacco", "diamond", "diamonds", "pencil", "pencil lead", "natural gas", "bottled gas", "battery acid", "nail polish remover", "mothballs", "olive oil", "saturated fat", "rubbing alcohol", "antifreeze", "lavender", "rose", "roses", "fruit sugar", "milk sugar", "orange", "orange peel", "cloves", "clove", "banana", "bananas", "garlic", "pepper", "black pepper", "mustard", "wasabi", "horseradish", "umami", "msg", "cannabis", "fish oil", "omega 3", "omega-3", "hydrogen", "insect repellent", "mosquito repellent", "camphor", "ant sting", "blood", "red blood", "tears", "saliva", "genes", "genetic code", "covid", "covid 19 spike", "motor protein", "eye pigment", "blue jeans", "tonic water", "blood sugar", "genes", "co", "sleep hormone", "stress hormone", "no"]);
/** Whether a sentence names one of them, everyday words such as salt aside. */
export const namesMolecule = text => { const said = ` ${fold(text).replace(/[^a-z0-9]+/g, " ")} `; return [...NAMES.keys()].some(name => name.length > 3 && !PLAIN.has(name) && said.includes(` ${name.replace(/[^a-z0-9]+/g, " ")} `)); };
export const findMolecule = name => moleculeById(NAMES.get(fold(name).replace(/^(?:the |a |an )/, "").replace(/ (?:molecule|crystal|structure)$/, "")));

/** { id } to show one, { id: null } for the collection, { unknown } when a
 * molecule was clearly asked for and is not here, null for anything else. */
export function parseMoleculeRequest(content) {
  const raw = String(content ?? "").trim();
  if (!raw || raw.length > 120 || /[\n\r]/.test(raw)) return null;
  const text = fold(raw).replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?/, "").replace(/ please$/, "");
  if (/^\/molecules?$/.test(text) || /^(?:show(?: me)?|open|pull up|bring up) (?:the |some |your )?molecules?(?: view(?:er)?)?$/.test(text)) return { id: null };
  const ask = /^(?:show(?: me)?|open|pull up|bring up|see|let me see|let's see|\/molecule)(?: what)? (.+)$/.exec(text)?.[1] ?? /^what (?:does|do) (.+?) looks? like(?: (?:up close|as a molecule|in 3d))?$/.exec(text)?.[1];
  if (!ask) return null;
  const explicit = /\b(?:molecules?|molecular|chemical structure|crystal structure|atoms|in 3d|as a molecule|up close)\b/.test(text) || text.startsWith("/molecule");
  const name = ask.replace(/ (?:in 3d|as a molecule|up close|looks like)$/, "").replace(/^(?:the |a |an )/, "").replace(/^(?:3d )?(?:molecular |chemical |crystal )?(?:molecule|structure|model|shape|atoms)(?: of| in| for| called)? /, "").replace(/^(?:the |a |an )/, "").replace(/ (?:molecule|molecules|molecular structure|chemical structure|crystal structure|crystal|structure|atoms)$/, "").replace(/^molecular structure of /, "").trim();
  const found = NAMES.get(name);
  if (found) return explicit || !PLAIN.has(name) ? { id: found } : null;
  return explicit && /\bmolecule\b/.test(text) && /^[a-z0-9 ,'()-]{2,40}$/.test(name) && name.split(" ").length < 4 && !/^(?:this|that|it|how|why|my|your)\b/.test(name) ? { unknown: name } : null;
}
export function moleculeAnswer(request) {
  if (request.unknown) return `I don't have a shape for ${request.unknown}. I keep ${LIBRARY.length} here that work offline, so pick one from the list.`;
  const m = moleculeById(request.id);
  return m ? `${m.name}${m.formula ? ` (${m.formula})` : ""}. ${m.about} ${provenance(m)}` : `Here are ${LIBRARY.length} shapes you can turn and explore, from water to the motor that makes your fuel.`;
}
