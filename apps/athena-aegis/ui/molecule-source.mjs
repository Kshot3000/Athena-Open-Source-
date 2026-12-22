/**
 * MOLECULE-1: what the Molecules view knows and says. No drawing, no model.
 *
 * Shapes come from vendor/molecules (scripts/build-molecules.py). Counts,
 * weights and distances below are read off the shape on screen; the one
 * line about each molecule and the words for its parts are written here
 * and in the build script, so nothing is made up while she talks.
 */
import { MOLECULES } from "./vendor/molecules/molecule-data.mjs";

/** name, colour, drawn radius and full radius in angstroms: van der Waals (Bondi), ionic for salt. */
export const ELEMENTS = Object.freeze({
  H: ["hydrogen", "#eef5fa", 0.24, 1.2], C: ["carbon", "#4b5f72", 0.4, 1.7], N: ["nitrogen", "#3f7dff", 0.4, 1.55], O: ["oxygen", "#ff5a4a", 0.4, 1.52],
  S: ["sulfur", "#ffd23f", 0.5, 1.8], P: ["phosphorus", "#ff9a3c", 0.5, 1.8], Na: ["sodium", "#b7a4ff", 0.62, 1.02], Cl: ["chlorine", "#59e07c", 0.9, 1.81],
});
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
  backbone: ["Backbone", "The outside rails are sugar and phosphate, repeated all the way along."],
  bases: ["Letters", "The letters sit inside in pairs, A with T and G with C. Their order is the genetic message."],
});
const KINDS = ["Everyday", "Food", "Air", "Brain and body", "Building blocks of life", "Medicine", "Vitamins", "Crystals and carbon", "Rings"];

export const LIBRARY = MOLECULES.map(raw => {
  const symbols = raw.atoms.split(" ");
  const atoms = symbols.map((symbol, i) => ({ i, symbol, at: raw.at.slice(i * 3, i * 3 + 3).map(n => n / 1000), near: [] })), bonds = [];
  for (let k = 0; k < raw.bonds.length; k += 3) {
    const [a, b, order] = raw.bonds.slice(k, k + 3), bond = { a, b, order, length: distance(atoms[a], atoms[b]) };
    bonds.push(bond); atoms[a].near.push(bond); atoms[b].near.push(bond);
  }
  return Object.freeze({ ...raw, atoms, bonds, repeats: ["crystal", "model"].includes(raw.how), parts: raw.parts.map(([kind, list]) => ({ kind, title: PARTS[kind][0], text: PARTS[kind][1], atoms: list })) });
});
export const moleculeById = id => LIBRARY.find(m => m.id === id) ?? null;
export const GROUPS = KINDS.map(kind => ({ kind, items: LIBRARY.filter(m => m.kind === kind) })).filter(group => group.items.length);

export function distance(a, b) { return Math.hypot(...a.at.map((n, k) => n - b.at[k])); }
/** The angle at b, in degrees. */
export function angle(a, b, c) {
  const u = a.at.map((n, k) => n - b.at[k]), v = c.at.map((n, k) => n - b.at[k]);
  return Math.acos(Math.max(-1, Math.min(1, u.reduce((s, n, k) => s + n * v[k], 0) / Math.hypot(...u) / Math.hypot(...v)))) * 180 / Math.PI;
}
export const elementName = symbol => ELEMENTS[symbol][0];
/** Element symbol to count, most common first. */
export function countAtoms(molecule) {
  const counts = new Map(); for (const { symbol } of molecule.atoms) counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}
export const provenance = molecule => ({
  computed: "Shape computed with RDKit. A real molecule bends and turns, so this is one likely pose.",
  measured: "Distances and angles from laboratory measurements.",
  crystal: "A small piece. The real crystal repeats this pattern in every direction.",
  model: "An ideal tube worked out from the shape of graphite. Real ones are far longer.",
  dna: "Measured by NMR, Protein Data Bank entry 1LCD. Hydrogens are left out.",
})[molecule.how];

const list = words => words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const say = n => NUMBERS[n] ?? String(n);
/** What she says, one stop at a time: { text, part } with part null for the whole. */
export function molecularTour(molecule) {
  const counts = countAtoms(molecule), all = molecule.atoms.length;
  const made = molecule.repeats ? `It is ${counts.length > 1 ? `made of ${list(counts.map(([s]) => elementName(s)))}` : `pure ${elementName(counts[0][0])}`}.`
    : molecule.id === "dna" ? "" : counts.length === 1 ? `It is ${say(all)} ${elementName(counts[0][0])} atoms.` : `It has ${say(all)} atoms: ${list(counts.map(([s, n]) => `${say(n)} ${elementName(s)}`))}.`;
  return [{ text: `This is ${molecule.name.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}. ${molecule.about}`, part: null }, ...(made ? [{ text: made, part: null }] : []), ...molecule.parts.map(part => ({ text: part.text, part }))];
}
export function atomWords(molecule, atom) {
  const near = atom.near.map(bond => ({ bond, other: molecule.atoms[bond.a === atom.i ? bond.b : bond.a] }));
  return { title: `${elementName(atom.symbol)[0].toUpperCase()}${elementName(atom.symbol).slice(1)}`, near: near.map(({ bond, other }) => [`${{ 1: "to", 2: "double, to", 3: "triple, to", 4: "shared, to" }[bond.order]} ${elementName(other.symbol)}`, `${bond.length.toFixed(2)} Å`]),
    angle: near.length === 2 ? `${angle(near[0].other, atom, near[1].other).toFixed(1)}°` : "" };
}

const fold = text => String(text ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2080-\u2089]/g, c => String(c.charCodeAt(0) - 0x2080)).replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const NAMES = new Map(LIBRARY.flatMap(m => [m.name, m.id, m.id.replace(/-/g, " "), ...(m.formula.length > 1 ? [m.formula] : []), ...m.other].map(name => [fold(name), m.id])));
// Words that usually mean the everyday thing, not its molecule.
const PLAIN = new Set(["water", "salt", "table salt", "oxygen", "nitrogen", "alcohol", "drinking alcohol", "sugar", "table sugar", "coffee", "chocolate", "chili", "chilli", "chili pepper", "hot pepper", "vanilla", "cinnamon", "mint", "peppermint", "sweetener", "turmeric", "tomato", "carrot", "vinegar", "tobacco", "diamond", "diamonds", "pencil", "pencil lead", "natural gas", "bottled gas", "battery acid", "nail polish remover", "mothballs", "olive oil", "saturated fat", "blue jeans", "tonic water", "blood sugar", "genes", "co", "sleep hormone", "stress hormone", "no"]);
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
  return m ? `${m.name}${m.formula ? ` (${m.formula})` : ""}. ${m.about} ${provenance(m)}` : `Here are ${LIBRARY.length} shapes you can turn and explore, from water to DNA.`;
}
