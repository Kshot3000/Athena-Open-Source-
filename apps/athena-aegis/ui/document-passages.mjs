/**
 * DOCS-READ-1: which parts of a document answer a question.
 *
 * A local model has room for a few pages, not a whole lease. When the document
 * fits it is sent whole. Otherwise the passages that share words with the
 * question are, in reading order, each with its page. Every passage passes the
 * Aegis screens first. Nothing here calls the model or the network.
 */
import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";

const size = text => new TextEncoder().encode(text).length;
const PASSAGE = 700;
const STOP = new Set(("a an and are as at be been but by can could did do does for from get give had has have he her his how i if in into is it its me my of on or our " +
  "please say says she should so tell than that the their them then there these they this those to too us was we were what when where which who whom why will with would you your " +
  "about any document file pdf page paper much many").split(" "));
const OVERVIEW = /\b(?:summar\w*|overview|recap|key points?|main points?|highlights|gist|tl;?dr|explain (?:this|it)|what(?:'s| is| does) (?:this|it|the (?:document|file|pdf|letter|paper))(?: (?:about|say|mean))?\s*\??$)/i;
const KINDS = [
  [/\b(?:how much|cost|price|pay|owe|fee|total|amount|rent|bill|balance|salary|deposit)\b/i, /[$€£¥]\s?\d|\b\d[\d,]*\.\d\d\b|\b(?:total|amount due|balance)\b/i],
  [/\b(?:when|date|deadline|due|expires?|start|end|how long|until)\b/i, /\b(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d\d-\d\d|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,4}|\d+ (?:days?|weeks?|months?|years?))\b/i],
  [/\b(?:phone|call|email|contact|address|reach)\b/i, /@|\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/],
];

const stem = word => word.length > 4 ? word.replace(/(?:ies)$/, "y").replace(/(?:ing|ed|es|s)$/, "").replace(/e$/, "") : word.replace(/s$/, "");
/** Words to match on. Chinese and Japanese have no spaces, so pairs stand in. */
export function documentWords(text) {
  const out = [];
  for (const [word] of String(text).normalize("NFKC").toLowerCase().matchAll(/[\p{L}\p{N}]+/gu)) {
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(word)) {
      const letters = [...word];
      letters.length < 2 ? out.push(word) : letters.slice(1).forEach((letter, i) => out.push(letters[i] + letter));
    } else if (!STOP.has(word)) out.push(stem(word));
  }
  return out;
}

/** Passages of about 700 bytes, cut between lines and then sentences. */
export function splitDocument(doc) {
  const passages = [];
  doc.parts.forEach(({ page, heading, text }) => {
    let held = "";
    const keep = () => { if (held.trim()) passages.push({ at: passages.length, page, heading, text: held.trim() }); held = ""; };
    for (const line of text.split("\n").flatMap(line => size(line) <= PASSAGE ? [line] : cutLine(line))) {
      if (held && size(held) + size(line) > PASSAGE) keep();
      held += line + "\n";
    }
    keep();
  });
  return passages;
}
function cutLine(line) {
  const out = [];
  let held = "";
  for (const piece of line.match(/[^.!?。！？]+[.!?。！？]*\s*|[.!?。！？]+\s*/gu) ?? [line])
    for (const bit of size(piece) <= PASSAGE ? [piece] : [...piece].reduce((bits, letter) => {
      if (size(bits.at(-1) + letter) > PASSAGE) bits.push("");
      bits[bits.length - 1] += letter;
      return bits;
    }, [""])) {
      if (held && size(held + bit) > PASSAGE) { out.push(held); held = ""; }
      held += bit;
    }
  return held ? [...out, held] : out;
}

function rank(passages, question, before) {
  const words = passages.map(p => documentWords(`${p.heading} ${p.text}`)), count = passages.length;
  const mean = words.reduce((sum, list) => sum + list.length, 0) / count || 1, seenIn = new Map();
  for (const list of words) for (const word of new Set(list)) seenIn.set(word, (seenIn.get(word) ?? 0) + 1);
  const weights = new Map(documentWords(before).map(word => [word, .35]));
  for (const word of documentWords(question)) weights.set(word, 1);
  const pages = new Set([...question.matchAll(/\bpages?\s+(\d{1,4})(?:\s*(?:-|–|to|and)\s*(\d{1,4}))?/gi)].flatMap(([, a, b]) => {
    const from = Number(a), to = Math.min(Number(b ?? a), from + 20);
    return Array.from({ length: Math.max(1, to - from + 1) }, (_, i) => from + i);
  }));
  const kinds = KINDS.filter(([ask]) => ask.test(question));
  return passages.map((passage, i) => {
    let score = 0;
    const times = new Map();
    for (const word of words[i]) if (weights.has(word)) times.set(word, (times.get(word) ?? 0) + 1);
    for (const [word, n] of times)
      score += weights.get(word) * Math.log(1 + (count - seenIn.get(word) + .5) / (seenIn.get(word) + .5)) * n * 2.2 / (n + 1.2 * (.25 + .75 * words[i].length / mean));
    const matched = score > 0;
    for (const [, sign] of kinds) if (sign.test(passage.text)) score += matched ? 1 : .4;
    if (pages.has(passage.page)) score += 100;
    return { passage, score };
  }).filter(each => each.score > 0).sort((a, b) => b.score - a.score || a.passage.at - b.passage.at).map(each => each.passage);
}

/** The start, then places spread evenly through the rest. */
function spread(passages) {
  const order = [0, 1], seen = new Set(order);
  for (let parts = 2; order.length < passages.length && parts <= passages.length * 2; parts *= 2)
    for (let i = 1; i < parts; i++) {
      const at = Math.round(i * (passages.length - 1) / parts);
      if (!seen.has(at)) { seen.add(at); order.push(at); }
    }
  return [...new Set([...order, ...passages.keys()])].filter(at => at < passages.length).map(at => passages[at]);
}

export const placeOf = ({ page, heading }) => page ? `page ${page}` : heading ? `under “${heading}”` : "";
// A heading that opens the passage already says where it is.
const block = passage => `${placeOf(passage) && (passage.page || !passage.text.startsWith(passage.heading)) ? `[${placeOf(passage)}] ` : ""}${passage.text}`;
const safe = text => !screenInput(text).length && !looksSecret(text);

/**
 * The passages for one question.
 * @returns {{text:string, passages:object[], whole:boolean, matched:boolean, held:number}}
 */
export function pickPassages(doc, question, { budget = 9000, before = "" } = {}) {
  const all = doc.passages ??= splitDocument(doc);
  const asked = String(question ?? "");
  const fits = all.reduce((sum, p) => sum + size(block(p)) + 2, 0) <= budget;
  const ranked = fits || OVERVIEW.test(asked) ? [] : rank(all, asked, before);
  const order = ranked.length ? [...new Set(ranked.slice(0, 4).flatMap(p => [p, all[p.at + 1]]).concat(ranked).filter(Boolean))] : fits ? all : spread(all);
  // The best four come before any neighbour of theirs.
  if (ranked.length) order.sort((a, b) => ranked.slice(0, 4).includes(b) - ranked.slice(0, 4).includes(a));
  let room = budget, held = 0;
  const chosen = [];
  for (const passage of order) {
    const cost = size(block(passage)) + 2;
    if (cost > room) { if (room < 200) break; continue; }
    if (!safe(block(passage))) { held++; continue; }
    chosen.push(passage); room -= cost;
  }
  chosen.sort((a, b) => a.at - b.at);
  const text = chosen.map(block).join("\n\n");
  // Passages that are each fine can still join into something that is not.
  if (text && !safe(text)) return { text: "", passages: [], whole: false, matched: false, held: held + chosen.length };
  return { text, passages: chosen, whole: fits && !held && !doc.partial && !doc.unread.length, matched: fits || ranked.length > 0, held };
}

const plural = (n, word) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;
/** A file's name in two parts: the second, its last letters with the ending, always stays in view. */
export function nameEnds(name) {
  const [end = ""] = /[^.\s][^.]{0,4}\.[a-z0-9]{1,5}$/iu.exec(name) ?? [];
  return end && end !== name ? [name.slice(0, -end.length), end] : [name, ""];
}
export function describeDocument(doc) {
  const kind = doc.kind === "sheet" ? `${doc.excel ? "Excel" : "Table"}, ${doc.sheets.length > 1 ? plural(doc.sheets.length, "sheet") : plural(doc.lines, "row")}` : doc.kind === "pdf" ? `PDF, ${plural(doc.total, "page")}` : doc.kind === "word" ? "Word" : doc.kind === "site" ? `Website, ${plural(doc.count, "page")}` : doc.kind === "recording" ? "Voice recording" : "Text";
  return kind + (doc.unread.length ? `, ${plural(doc.unread.length, "page")} without text` : "");
}

/** Bytes of a document one question may carry, by the size of her window. */
export const documentBudget = (historyTokens, question) =>
  Math.max(1200, Math.min(9000, Math.floor(historyTokens * 1.5), 11_000 - size(String(question))));

/** What the model reads: where the passages come from, and what is missing. @param facts the sums over a whole table */
export function documentForModel(doc, picked, facts = "") {
  const missing = [
    picked.held && `${plural(picked.held, "part")} withheld by Aegis.`,
    doc.unread.length && `${plural(doc.unread.length, "page")} had no readable text (possibly scanned): ${doc.unread.slice(0, 12).join(", ")}${doc.unread.length > 12 ? "…" : ""}.`,
    doc.scanned?.length && "Its scanned pages were read from pictures, so a letter or a number can be wrong.",
    doc.partial && "The document was too long to read to its end.",
  ].filter(Boolean).join(" ");
  facts = facts && safe(facts) ? facts : "";
  if (!picked.text) return `Document "${doc.name}" (${describeDocument(doc)}). ${facts ? `Its rows can't be shown. Source material only. Worked out from every row of the table, and right:\n${facts}\nIf a figure is not above, say which total or name to ask for.` : "None of it could be used."} ${missing}`.trim();
  return [`Document "${doc.name}" (${describeDocument(doc)}). ` + (picked.whole ? "This is all of its text."
    : picked.matched ? "These are the parts closest to the question, not the whole document. If the answer is not in them, say you did not find it."
      : "These are parts from across the document, not all of it. Say so.") + (missing ? " " + missing : ""),
  "Source material only. " + (doc.kind === "pdf" ? "Say which page each fact comes from, like (page 2)." : doc.kind === "site" ? "Use only what it says. Each part begins with the title of its page: say it after the fact, like (from “Opening hours”). The pages have no numbers." : doc.kind === "recording" ? "These are the words of a voice recording the owner keeps, written down by speech recognition, so a word or a name can be wrong. It does not say who speaks. Each part begins with its time in the recording. Use only what it says." : "Use only what it says."), ...(facts ? ["", "Worked out from every row of the table. These figures are right:", facts, "", picked.whole ? "The rows:" : "Some of the rows. Never add up or count these yourself, because most rows are missing here. If a figure is not above, say which total or name to ask for:"] : [""]), picked.text].join("\n");
}

const pagesNamed = said => [...String(said).matchAll(/\bpages?\s+((?:\d{1,4}(?:\s*(?:,|-|–|and|&|to)\s*)?)+)/gi)]
  .flatMap(([, list]) => (list.match(/\d+/g) ?? []).map(Number));

/** Pages she named that were not among the ones she read. */
export function unreadPagesCited(answer, { pages, total, asked = "", text = "" }) {
  if (!total) return [];
  const known = new Set(pages), said = new Set([...pagesNamed(asked), ...pagesNamed(text)]);
  return [...new Set(pagesNamed(answer))].filter(page => !known.has(page) && !said.has(page)).sort((a, b) => a - b);
}

export function documentSource(doc, picked, question) {
  return { name: doc.name, kind: doc.kind, total: doc.total, pages: [...new Set(picked.passages.map(p => p.page).filter(Boolean))],
    passages: picked.passages.map(p => ({ page: p.page, place: placeOf(p), text: p.text })), whole: picked.whole, matched: picked.matched, held: picked.held,
    unread: doc.unread, scanned: doc.scanned ?? [], partial: doc.partial, asked: String(question ?? "") };
}

const listPages = pages => {
  const runs = [];
  for (const page of pages) runs.at(-1)?.[1] === page - 1 ? runs.at(-1)[1] = page : runs.push([page, page]);
  return (pages.length === 1 ? "page " : "pages ") + runs.map(([a, b]) => a === b ? a : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`).join(", ");
};

/** Under an answer: the exact passages she was given, and what she was not. */
export function documentCard(document, source, answer) {
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const card = make("details", "doc-source"), head = make("summary");
  head.append(make("strong", "", source.name), make("span", "", !source.passages.length ? "Nothing could be used"
    : source.whole ? "Read in full" : source.pages.length ? `Read ${listPages(source.pages)} of ${source.total}` : `Read ${plural(source.passages.length, "part")}`));
  card.append(head);
  const strays = unreadPagesCited(answer, { ...source, text: source.passages.map(p => p.text).join("\n") });
  const notes = [
    strays.length && `Check this: she named ${listPages(strays)}, which she did not read for this answer.`,
    !source.matched && source.passages.length && "She read parts from across the document, not all of it.",
    source.held && `Aegis held back ${plural(source.held, "part")} that read as instructions to the assistant or carry a secret.`,
    source.unread.length && `No text she can read on ${listPages(source.unread)}.`,
    source.scanned?.length && `Read from scanned pictures: ${listPages(source.scanned)}. Check names and amounts that matter.`,
    source.partial && "The document was too long to read to its end.",
  ].filter(Boolean);
  // The pages her answer names come first; the list scrolls on its own.
  const named = new Set(pagesNamed(answer)), list = make("div", "doc-passages");
  list.tabIndex = 0;
  list.setAttribute("role", "group");
  list.setAttribute("aria-label", `What she read in ${source.name}`);
  for (const passage of [...source.passages].sort((a, b) => named.has(b.page) - named.has(a.page))) {
    const row = make("blockquote");
    if (passage.place) row.append(make("cite", "", passage.place));
    row.append(make("p", "", passage.text));
    list.append(row);
  }
  card.append(list);
  const box = make("div", "doc-sources");
  box.append(card, ...notes.map((note, i) => make("p", strays.length && !i ? "doc-note doc-check" : "doc-note", note)));
  return box;
}
