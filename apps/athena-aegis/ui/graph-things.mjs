/**
 * GRAPH-2: everything the Graphs view can show, in the order of its list, and
 * what the owner can say to see it. No drawing.
 */
import { RegExp } from "./kept-pattern.mjs";
import { LIFE } from "./graph-life.mjs";
import { FLOWS, SHAPES } from "./graph-space.mjs";
import { EXAMPLES, graphAnswer, parseFormulaRequest, readFormulas } from "./graph-source.mjs";
import { parseNumbersRequest } from "./graph-numbers.mjs";
import { language } from "./language.mjs";

export const TABS = Object.freeze([["wonders", "Wonders"], ["life", "Everyday"], ["formulas", "Formulas"]]);
const written = text => readFormulas(text).map(g => g.label.replace(/^y = /, "")).join(" and ");
const DEEP = [{ id: "mandelbrot", name: "The Mandelbrot set", line: "Fly in as deep as you like" }, { id: "julia", name: "Julia sets", line: "A new pattern for every point" }];
/** { id, name, line, tab, group, kind } and for a formula its text. */
export const THINGS = Object.freeze([
  ...DEEP.map(t => ({ ...t, tab: "wonders", group: "Patterns without an end", kind: t.id })),
  ...FLOWS.map(({ id, name, line }) => ({ id, name, line, tab: "wonders", group: "Order in chaos", kind: "flow" })),
  ...SHAPES.map(({ id, name, line }) => ({ id, name, line, tab: "wonders", group: "Famous shapes", kind: "shape" })),
  ...LIFE.map(({ id, name, line }) => ({ id, name, line, tab: "life", group: "Everyday questions", kind: "life" })), { id: "numbers", name: "Your own numbers", line: "Type them or paste a table", tab: "life", group: "Everyday questions", kind: "numbers" },
  ...EXAMPLES.flatMap(([group, items]) => items.map(([name, formula]) => ({ id: formula, name, formula, get line() { return written(formula); }, tab: "formulas", group, kind: "formula" }))),
].map(Object.freeze));
export const thingById = id => THINGS.find(t => t.id === id) ?? null;

const ASKED = [
  ["mandelbrot", "(?:the )?mandelbrot(?: set)?|(?:a |some )?fractals?|(?:an? )?(?:endless|infinite) (?:pattern|zoom)s?"], ["julia", "(?:the |a )?julia sets?"], ["butterfly", "(?:the )?(?:butterfly effect|lorenz (?:attractor|butterfly))|chaos theory|(?:a |the )?strange attractors?"],
  ["strip", "(?:a |the )?m(?:ö|oe|o)bius (?:strip|band|loop)"], ["bottle", "(?:a |the )?klein bottle"], ["knot", "(?:a |the )?trefoil(?: knot)?"], ["ring", "(?:a |the )?torus"],
  ["savings", "(?:my |the )?(?:savings|compound interest)(?: (?:graph|chart|curve|calculator))?"], ["loan", "(?:my |the |a )?loan (?:graph|chart|curve|calculator)"],
];
const LEAD = /^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?(?:show(?: me)?|open|draw(?: me)?|graph|plot|fly(?: me)? into|dive into|zoom into|take me into|let me see|i want to see) /i;
/** What parseFormulaRequest finds, or { thing } or { numbers }, or null. */
export function parseGraphRequest(content) {
  const own = parseFormulaRequest(content); if (own) return own; const raw = String(content ?? "").trim(); if (raw.length <= 120 && LEAD.test(raw)) { const text = raw.replace(LEAD, "").replace(/[’]/g, "'").replace(/ (?:please|for me|in 3d)$/i, "").replace(/[?.!\s]+$/, ""), hit = ASKED.find(([, words]) => new RegExp(`^(?:${words})$`, "i").test(text)); if (hit) return { thing: hit[0], fly: /\b(?:fly|dive|zoom|take me)\b/i.test(raw) }; }
  return parseNumbersRequest(raw);
}
export function graphsAnswer(request) {
  if (request.thing) { const thing = thingById(request.thing); return `Here you are: ${language === "en" ? thing.name.replace(/^The /, "the ") : thing.name}. ${thing.line}.`; }
  if (request.numbers) return "Here are your numbers as a chart. You can change them on the right."; return graphAnswer(request);
}
