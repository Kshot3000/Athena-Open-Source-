/**
 * ANSWER-KEEP-1: the words of a document in the Studio, with their bold,
 * italic, code and links, their line breaks, lists inside lists and boxes to
 * tick. A block is { type, text } as before, and may also hold
 *
 *   marks  [[from, to, kind, address?]], kind one of b i s c a
 *   level  how far a list item, or a line under one, stands in (0 to 3)
 *   n      the number of an item in a numbered list
 *   box    true or false: a box to tick, and whether it is ticked
 *
 * so a document reads the same on the screen and in the Word file.
 */
import { parseMarkdown } from "./markdown.mjs";

const TYPES = ["p", "h", "ul", "ol", "code"], KIND = { strong: "b", em: "i", del: "s", code: "c" }, TAG = { b: "strong", i: "em", s: "s", c: "code", a: "u" };
export const WHOLE = Object.freeze({ blocks: 500, text: 20_000, marks: 400, level: 3 });

/** Inline pieces of parseMarkdown as { text, marks }. */
export function markedWords(pieces) {
  let text = ""; const marks = [];
  const add = list => { for (const piece of list) {
    const from = text.length; if (piece.inside) add(piece.inside); else text += piece.text;
    const kind = piece.type === "link" ? "a" : KIND[piece.type]; if (kind && text.length > from) marks.push([from, text.length, kind, ...(kind === "a" ? [piece.url] : [])]);
  } };
  add(pieces); return { text, ...(marks.length ? { marks } : {}) };
}
/** The same words cut where their look changes: [{ text, b, i, s, c, a }]. */
export function runsOf({ text, marks = [] }) {
  const cuts = [...new Set([0, text.length, ...marks.flatMap(([from, to]) => [from, to])])].filter(at => at >= 0 && at <= text.length).sort((a, b) => a - b);
  return cuts.slice(1).map((to, i) => Object.assign({ text: text.slice(cuts[i], to) }, ...marks.filter(mark => mark[0] <= cuts[i] && mark[1] >= to).map(([, , kind, url]) => ({ [kind]: url ?? true }))));
}

/** Blocks of parseMarkdown as blocks of a document. */
export function documentBlocks(blocks, level = 0) {
  return blocks.flatMap(block => {
    const deep = level ? { level } : {};
    if (block.type === "rule") return [];
    if (block.type === "table") return [{ type: "table", rows: [block.head, ...block.rows].map(row => row.map(cell => markedWords(cell).text)), ...(block.aligns.some(Boolean) ? { aligns: block.aligns } : {}) }];
    if (block.type === "code" || block.type === "math") return [{ type: block.type === "code" ? "code" : "p", text: block.text, ...deep }];
    if (block.type === "heading") return [{ type: "h", ...markedWords(block.inline) }];
    if (block.type === "quote") return [{ type: "p", ...markedWords(block.inline), level: Math.min(level + 1, WHOLE.level) }];
    if (block.type === "list") return block.items.flatMap((item, i) => {
      const box = block.tasks?.[i];
      return [{ type: block.ordered ? "ol" : "ul", ...markedWords(item), ...deep, ...(block.ordered ? { n: (block.start ?? 1) + i } : {}), ...(typeof box === "boolean" ? { box } : {}) }, ...documentBlocks(block.under?.[i] ?? [], Math.min(level + 1, WHOLE.level))];
    });
    const words = markedWords(block.inline);
    // A line that is all bold, such as **Ingredients:**, is a small heading.
    if (!level && words.marks?.length === 1 && words.marks[0][2] === "b" && words.marks[0][0] === 0 && words.marks[0][1] >= words.text.length - 1 && words.text.length <= 90 && !/[\n.!?]./.test(words.text)) return [{ type: "h", text: words.text.replace(/:$/, "") }];
    return [{ type: "p", ...words, ...deep }];
  }).filter(block => block.rows || block.text.trim());
}
export const answerBlocks = answer => parseMarkdown(answer, { rich: true });

/** One block as it was kept on this device, checked again. */
export function keptBlock(block) {
  const text = typeof block?.text === "string" ? block.text.slice(0, WHOLE.text) : "", whole = n => Number.isInteger(n) && n >= 0;
  const marks = (Array.isArray(block?.marks) ? block.marks : []).slice(0, WHOLE.marks).filter(mark => Array.isArray(mark) && whole(mark[0]) && whole(mark[1]) && mark[0] < mark[1] && mark[1] <= text.length && Object.hasOwn(TAG, mark[2]) && (mark[2] !== "a" || /^https?:\/\/\S{1,2000}$/.test(mark[3]))).map(mark => mark.slice(0, mark[2] === "a" ? 4 : 3));
  return { type: TYPES.includes(block?.type) ? block.type : "p", text, ...(marks.length ? { marks } : {}), ...(whole(block?.level) && block.level ? { level: Math.min(block.level, WHOLE.level) } : {}), ...(whole(block?.n) ? { n: block.n } : {}), ...(typeof block?.box === "boolean" ? { box: block.box } : {}) };
}

/** Put the words of a block into its element. */
export function drawWords(node, block) {
  const doc = node.ownerDocument;
  node.replaceChildren(...runsOf(block).map(run => Object.keys(TAG).reduce((inside, kind) => {
    if (!run[kind]) return inside;
    const around = doc.createElement(TAG[kind]); if (kind === "a") { around.dataset.address = run.a; around.title = run.a; } around.append(inside); return around;
  }, doc.createTextNode(run.text))));
}
/** The marks that stand in an element after the owner changed its words. */
export function readMarks(node) {
  const marks = []; let at = 0;
  const walk = parent => { for (const child of parent.childNodes) {
    if (child.nodeType === 3) { at += child.data.length; continue; }
    const from = at; walk(child); const kind = Object.keys(TAG).find(key => TAG[key] === child.localName);
    if (!kind || at === from || kind === "a" && !child.dataset.address) continue;
    const last = marks.findLast(mark => mark[2] === kind && mark[1] === from && mark[3] === child.dataset.address);
    if (last) last[1] = at; else marks.push([from, at, kind, ...(kind === "a" ? [child.dataset.address] : [])]);
  } };
  walk(node); return marks;
}
const SIGNS = { b: "**", i: "*", s: "~~" };
/** The words with their Markdown signs. What is inside something else closes first. */
function marked(block) {
  const open = []; let out = "";
  const shut = until => { while (open.length > until) { const last = open.pop(); out += last.kind === "a" ? `](${last.url})` : SIGNS[last.kind]; } };
  for (const run of runsOf(block)) {
    const gone = open.findIndex(({ kind, url }) => url ? run.a !== url : !run[kind]); if (gone >= 0) shut(gone);
    for (const kind of ["a", "b", "i", "s"]) if (run[kind] && !open.some(one => one.kind === kind)) { open.push(kind === "a" ? { kind, url: run.a } : { kind }); out += kind === "a" ? "[" : SIGNS[kind]; }
    out += run.c ? `\`${run.text}\`` : run.text;
  }
  shut(0); return out;
}
/** A block as Markdown, for a .md file and for copying. */
export function blockText(block) {
  const deep = "   ".repeat(block.level ?? 0), sign = block.type === "ol" ? `${block.n ?? 1}. ` : block.type === "ul" ? `- ${typeof block.box === "boolean" ? `[${block.box ? "x" : " "}] ` : ""}` : "";
  if (block.type === "code") return `${deep}\`\`\`\n${block.text}\n\`\`\``.replace(/\n/g, `\n${deep}`);
  return (block.type === "h" ? "### " : deep + sign) + marked(block).replace(/\n/g, `\n${deep}${sign && "   "}`);
}

/** WHOLE-1: a text written from a Wikipedia article says so at its end, as Wikipedia asks and as a teacher does. */
export const sourceLine = work => { const title = /^Wikipedia: (.+)$/.exec(work?.source ?? "")?.[1]; return title && (work.kind === "slides" || work.kind === "document") ? `Source: Wikipedia, “${title}”, en.wikipedia.org/wiki/${title.replace(/ /g, "_")}` : ""; };
