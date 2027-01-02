/**
 * MAKE-1: the words behind the Studio. Pure: no DOM, no files, no model.
 *
 * Recognises "make slides about X", writes the prompts for one small piece
 * at a time (a local model writes a good slide, not a good deck in one go),
 * and reads what comes back. Reading only ever keeps or trims the model's
 * own words. A piece it cannot read is reported as failed, never filled in.
 */
import { RegExp } from "./kept-pattern.mjs";
import { sheetShape } from "./sheet-shapes.mjs";
import { WHOLE, blockText, keptBlock, sourceLine } from "./studio-text.mjs";
import { PICTURE_LIMITS, SHAPES, parsePictureRequest, parseVideoRequest } from "./picture-source.mjs";
import { SCENE_LIMITS, parseSceneRequest } from "./scene-source.mjs";

export const KINDS = Object.freeze({
  slides: Object.freeze({ name: "Slides", one: "slide", many: "slides", file: "PowerPoint", ext: "pptx", count: 6, max: 14 }),
  document: Object.freeze({ name: "Document", one: "section", many: "sections", file: "Word", ext: "docx", count: 5, max: 12 }),
  sheet: Object.freeze({ name: "Spreadsheet", one: "table", many: "tables", file: "Excel", ext: "xlsx", count: 1, max: 1 }),
  picture: Object.freeze({ name: "Picture", one: "picture", many: "pictures", file: "a picture", ext: "png", count: 1, max: PICTURE_LIMITS.versions }),
  video: Object.freeze({ name: "Video", one: "video", many: "videos", file: "a video", ext: "webm", count: 1, max: PICTURE_LIMITS.versions }),
  scene: Object.freeze({ name: "3D scene", one: "scene", many: "scenes", file: "a picture", ext: "png", count: 1, max: PICTURE_LIMITS.versions }),
});
/** Made by another program (the painter, or Blender), not written by her. */
export const painted = kind => kind === "picture" || kind === "video" || kind === "scene";
export const LAYOUTS = Object.freeze(["points", "steps", "compare", "table", "idea"]);
export const LIMITS = Object.freeze({ brief: 900, heading: 90, line: 260, paragraph: 8000, notes: 700, points: 6, columns: 12, rows: 200, cell: 120, works: 40 });

const squeeze = text => String(text ?? "").replace(/\s+/g, " ").trim();
/** Drop Markdown marks the model adds. The words stay. */
export const plain = text => squeeze(text).replace(/(\*\*|__)(.+?)\1/g, "$2").replace(/(^|[\s(])[*_]([^*_\s][^*_]*?)[*_](?=$|[\s).,;:!?])/g, "$1$2").replace(/`([^`]+)`/g, "$1").replace(/^#+\s*/, "").replace(/\s*\*\*$/, "").trim();
const clip = (text, limit) => { const words = plain(text); if (words.length <= limit) return words; const cut = words.slice(0, limit - 1); return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), limit - 30)).trimEnd()}…`; };

// ── What was asked for ────────────────────────────────────────
const NOUNS = [
  ["slides", "(?:power ?point|slide)s?(?: (?:deck|presentation|show|slides?))?|(?:slide|pitch) ?decks?|deck|presentation|slideshow"],
  ["sheet", "(?:excel )?(?:spreadsheet|worksheet|workbook)|excel (?:file|sheet|table)|budget (?:sheet|table)|budget"],
  ["document", "(?:word )?document|word (?:file|doc)|report|essay|article|(?:business |project |grant )?proposal|(?:user |study |how-?to |travel )?guide|handbook|white ?paper|one-?pager|(?:business|lesson|marketing|study) plan|flyer|leaflet|brochure|newsletter|invitation(?! e-?mail)|fact ?sheet"],
].map(([kind, words]) => [kind, new RegExp(`^(?:${words})(?![\\w-])`, "i")]);
/** "A packing list spreadsheet", "a volcano powerpoint", "a meal plan in Excel": what it is about stands first, in a few words and none of them small. */
const TOPIC = "(?!help\\b)(?:(?!(?:of|to|for|from|about|with|on|in|as|at|and|the|my|our|your|this|that|it|a|an|formulas?|macros?|functions?|jokes?|poems?|e-?mails?|letters?|notes?|reminders?|speech|script|better|shorter|longer|pivot|graph|changes?|copy|backup)\\b)[\\p{L}\\d][\\p{L}\\d'-]* ){1,4}";
const AFTER = [
  ["slides", new RegExp(`^${TOPIC}(?:power ?point(?: presentation)?|slide ?show|slide deck|presentation)(?![\\w-])`, "iu")],
  ["sheet", new RegExp(`^(?!charts? )${TOPIC}(?:(?:in |as |on )(?:an? )?)?(?:excel(?: (?:file|sheet|spreadsheet|table))?|spread ?sheet|google sheets?)(?![\\w-])`, "iu")],
];
const LEAD = /^(?:(?:hey |ok |okay )?athena[,:]? )?(?:(?:can|could|would|will) you (?:please )?|please |i (?:want|need) you to |i(?:'d| would) like you to |let's |help me )?(?:make|create|build|write|draft|prepare|generate|produce|put together|design|turn (?:this|that|it|my (?:notes|document|file|report)) into|i (?:need|want|would like)|i'd like|give me|\/studio)(?: me| us| up)? /i;
const COUNT = /^(?:(?:a|an|the|some|my|our)\b ?)?(?:(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|twelve)[- ]?(?:slides?|pages?|sections?)?[- ]?)?(?:(?:short|quick|simple|brief|detailed|long|full|nice|good|great|beautiful|professional|new|clean|fun|basic|monthly|weekly|yearly|household|family|personal|persuasive|formal|friendly|small|one-page|school) )*/i;
const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };

/** {kind, brief, count} for a request to make something, else null. */
export function parseStudioRequest(content) {
  const raw = String(content ?? "").replace(/[’]/g, "'").trim();
  if (/^\/studio$/i.test(raw) || /^(?:open|show(?: me)?) (?:the |your )?studio[.!]?$/i.test(raw)) return Object.freeze({ kind: null, brief: "", count: 0 });
  if (!raw || raw.length > LIMITS.brief) return null;
  const scene = parseSceneRequest(raw);
  if (scene) return Object.freeze({ kind: "scene", count: 0, ...scene });
  const video = parseVideoRequest(raw);
  if (video) return Object.freeze({ kind: "video", count: 0, ...video });
  const picture = parsePictureRequest(raw);
  if (picture) return Object.freeze({ kind: "picture", count: 0, ...picture });
  // "I make 4000 a month, make me a budget", "help me budget 4800 a month": the figures are enough.
  if (/^(?:(?:hey |ok |okay )?athena[,:]? )?(?:(?:can|could) you )?(?:please )?(?:(?:i|we) (?:make|earn|get|have|bring home|take home) .+\b(?:make|build|write|create|give|need|want|help)\b.+\bbudget\b|help (?:me|us) (?:to )?(?:budget|plan) .+|(?:make|build|create|give) (?:me|us) a budget .+|how should (?:i|we) budget .+)$/i.test(raw) && usualBudget(raw.replace(/\?$/, ""))) return Object.freeze({ kind: "sheet", brief: raw, count: 0 });
  const lead = LEAD.exec(raw);
  if (!lead) return null;
  const rest = raw.slice(lead[0].length), counted = COUNT.exec(rest), thing = rest.slice(counted[0].length);
  // "slides" straight after a number was eaten with it: "make 8 slides about".
  const named = /\bslides?[- ]?$/i.test(counted[0]) ? ["slides"] : NOUNS.find(([, words]) => words.test(thing)) ?? AFTER.find(([, words]) => words.test(thing));
  if (!named) return null;
  const tail = named.length === 1 ? thing : thing.replace(named[1], "");
  // A named file or folder is the file tool's job, and code is not an essay.
  if (/\b[\w-]+\.(?:txt|md|csv|json|html?|docx?|xlsx?|pptx?|pdf)\b/i.test(raw) || /^\s*(?:called|named)\b/i.test(tail) || /\b(?:in|into|to) (?:my|the|a) (?:\w+ )?folder\b/i.test(raw)) return null;
  if (/^\s*(?:template )?(?:in|with|using) (?:python|javascript|html|react|latex|java|c\+\+|code)\b/i.test(tail) || /^\s*(?:function|class|component|app|generator|parser|script|theme|viewer)\b/i.test(tail)) return null;
  const kind = named[0], asked = Number(counted[1]) || NUMBERS[counted[1]?.toLowerCase()] || 0;
  if (!/[\p{L}\p{N}]/u.test(tail) && kind !== "sheet" && !/\b(?:this|that|it|my notes)\b/i.test(lead[0])) return Object.freeze({ kind, brief: "", count: asked });
  return Object.freeze({ kind, brief: raw, count: asked ? Math.min(KINDS[kind].max, Math.max(kind === "sheet" ? 1 : 2, asked)) : 0 });
}

// ── Prompts ───────────────────────────────────────────────────
const quote = text => `"${squeeze(text).replace(/"/g, "'").slice(0, LIMITS.brief)}"`;
const HONEST = "Use only facts you are sure of. Do not make up figures, quotes, names or sources; leave out what you do not know.";
const from = source => source ? `\n\nUse this material, and nothing that contradicts it:\n${source}` : "";
const GROUNDED = "Take every fact from the material below. Do not add facts of your own.";
const honest = source => source ? GROUNDED : HONEST;

export function planPrompt({ kind, brief, count, source = "" }) {
  const n = count || KINDS[kind].count;
  if (kind === "slides") return `Plan a deck of ${n} slides for this request: ${quote(brief)}
Reply with only the plan, in exactly this layout:
Title: the deck's title, under 8 words
Subtitle: one line, under 12 words
1. slide heading | layout | what the slide covers, under 15 words
2. slide heading | layout | what the slide covers, under 15 words
Choose the layout that fits each slide: points (a few facts), steps (things in order), compare (two sides), table (rows and columns), idea (one strong sentence). Use at least three different layouts. The deck already has a title slide, so do not plan one. ${honest(source)}${from(source)}`;
  return `Plan a document of ${n} sections for this request: ${quote(brief)}
Reply with only the plan, in exactly this layout:
Title: the document's title, under 10 words
Subtitle: one line, under 14 words
1. section heading | what the section covers, under 15 words
2. section heading | what the section covers, under 15 words
The sections must not repeat each other. ${honest(source)}${from(source)}`;
}
const FORMS = {
  points: "- a point, under 14 words\n- a point, under 14 words\nWrite 3 to 5 points.",
  steps: "- Short name: what happens, under 12 words\n- Short name: what happens, under 12 words\nWrite 3 to 5 steps in order.",
  compare: "Left: name of the first side\n- a point, under 10 words\n- a point, under 10 words\nRight: name of the second side\n- a point, under 10 words\n- a point, under 10 words\nWrite 3 points for each side, about the same things.",
  table: "| What | One quality | Another quality |\n|---|---|---|\n| first thing | its value | its value |\n| second thing | its value | its value |\nThe first line names the columns. Each later line is one thing. Write 2 to 4 columns and 3 to 5 rows, with cells under 6 words.",
  idea: "Idea: one strong sentence, under 18 words",
};
export function piecePrompt(work, index, { change = "", source = "" } = {}) {
  const piece = work.pieces[index], others = work.pieces.map((p, i) => `${i + 1}. ${p.heading}`).join("\n");
  const again = change ? `\nIt was written before like this:\n${pieceText(piece)}\nChange it this way: ${quote(change)}` : "";
  if (work.kind === "slides") return `You are writing slide ${index + 1} of a deck called ${quote(work.title)}, made for this request: ${quote(work.brief)}
All the slides:
${others}
Write slide ${index + 1}, ${quote(piece.heading)}. It covers: ${piece.covers || piece.heading}.${again}
Reply in exactly this layout, with no heading and no other text:
${FORMS[piece.layout]}
Then end with one line that starts with "Notes:" and gives two or three sentences for the speaker to say aloud. ${honest(source)}${from(source)}`;
  return `You are writing section ${index + 1} of a document called ${quote(work.title)}, made for this request: ${quote(work.brief)}
All the sections:
${others}
Write section ${index + 1}, ${quote(piece.heading)}. It covers: ${piece.covers || piece.heading}.${again}
Write two to four short paragraphs, under 220 words in all. Use a short bulleted list only if it helps. Do not write the heading, and do not write the other sections. ${honest(source)}${from(source)}`;
}
export function sheetPrompt({ brief, change = "", before = "", source = "" }) {
  const shape = change || before || source ? null : sheetShape(brief);
  if (shape) return `Fill in a spreadsheet for this request: ${quote(brief)}
Reply with a title line and one table, in exactly this layout:
Title: under 6 words
| ${shape.columns.join(" | ")} |
|${"---|".repeat(shape.columns.length)}
Keep these ${shape.columns.length} columns. Write 8 to 14 rows, and every row is ${shape.about}.${shape.blank.length ? ` Leave ${new Intl.ListFormat("en").format(shape.blank)} empty, because the owner fills ${shape.blank.length > 1 ? "those" : "that"} in, unless the request gives it.` : ""}${shape.formula ? ` Leave ${shape.columns.at(-1)} empty too, because it is worked out.` : ""} Write numbers as plain digits. No total row and no remarks. Stop after the table.`;
  return `Design a spreadsheet for this request: ${quote(brief)}${change ? `\nThe table so far:\n${before}\nChange it this way: ${quote(change)}` : ""}
Reply with a title line, then one single table, and after it a Formula line only if a column is worked out from two others. This is how a sheet for a party looked:
Title: Party shopping
| Item | Quantity | Price each | Cost |
|---|---|---|---|
| Paper plates | 40 | 0.25 | |
| Lemonade | 6 | 2.10 | |
Formula: Cost = Quantity * Price each
Now write the one for the request above, with its own columns and rows. It has 2 to 7 columns and 5 to 14 rows, and the first column names what each row is about. Put every figure from the request in its row. Leave a cell empty when its figure was not given, so the owner can fill it in. Write numbers as plain digits, without currency signs. Do not write a total row or remarks, because totals are added for you. Stop after the table and its Formula line. ${source ? GROUNDED : ""}${from(source)}`;}

// ── Reading what came back ────────────────────────────────────
const lines = text => String(text ?? "").replace(/\r/g, "").split("\n").map(line => line.trim());
const labelled = (text, label) => plain(new RegExp(`^[*_#\\s]*${label}[*_]*\\s*:[*_]*\\s*(.+)$`, "im").exec(String(text ?? ""))?.[1] ?? "");
const bullet = line => /^(?:[-*•–]|\d{1,2}[.)])\s+(.+)$/.exec(line)?.[1];

export function readPlan(kind, text, { count = 0 } = {}) {
  const pieces = [];
  for (const line of lines(text)) {
    const row = /^(?:\*\*)?(\d{1,2})[.)]\s*(.+)$/.exec(line);
    if (!row) continue;
    const parts = row[2].split("|").map(plain).filter(Boolean);
    const layout = parts.slice(1).map(p => p.toLowerCase().replace(/[^a-z]/g, "")).find(p => LAYOUTS.includes(p));
    const covers = parts.slice(1).filter(p => p.toLowerCase().replace(/[^a-z]/g, "") !== layout).join(". ");
    const heading = clip((parts[0] ?? "").replace(/^(?:slide|section) heading:\s*/i, ""), LIMITS.heading);
    if (heading) pieces.push(newPiece({ heading, covers: clip(covers, 200), ...(kind === "slides" ? { layout: layout ?? "points" } : {}) }));
  }
  const title = clip(labelled(text, "Title").replace(/(?:\s*[:–-])?\s*(?:\b(?:report|essay|presentation|document|deck|slides?) )?\boutline$/i, "") || labelled(text, "Title"), LIMITS.heading); // "The French Revolution Report Outline"
  if (!title || pieces.length < 2) return null;
  return { title, subtitle: clip(labelled(text, "Subtitle"), 140), pieces: pieces.slice(0, count || KINDS[kind].max) };
}
export const newPiece = ({ heading = "", covers = "", ...rest } = {}) => ({ heading, covers, state: "waiting", ...rest });

/** Rows of a Markdown table, all the same width, or null. */
export function readTable(text) {
  const rows = lines(text).filter(line => /^\|.*\|?$/.test(line) && line.length > 2)
    .map(line => line.replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(cell => clip(cell.replace(/\\\|/g, "|"), LIMITS.cell)));
  const body = rows.filter(row => !row.every(cell => /^:?-{2,}:?$|^$/.test(cell)));
  if (body.length < 2 || body[0].length < 2) return null;
  const width = Math.min(body[0].length, LIMITS.columns);
  return body.slice(0, LIMITS.rows + 1).map(row => Array.from({ length: width }, (_, i) => row[i] ?? ""));
}

/** Content for one slide, or null when nothing usable came back. */
export function readSlide(layout, text) {
  const all = String(text ?? "").replace(/\r/g, ""), mark = /^[*_\s-]*(?:speaker )?notes?[*_]*\s*:[*_]*/im.exec(all);
  const before = mark ? all.slice(0, mark.index) : all, after = mark ? all.slice(mark.index + mark[0].length) : "";
  const notes = clip(after, LIMITS.notes), shown = lines(before).filter(Boolean);
  const points = shown.map(bullet).filter(Boolean).map(line => clip(line, LIMITS.line)).slice(0, LIMITS.points);
  if (layout === "table") { const rows = readTable(before); if (rows) return { layout, rows: rows.slice(0, 7).map(row => row.slice(0, 5)), notes }; }
  if (layout === "idea") { const line = clip(labelled(before, "Idea") || (points.length ? "" : shown[0]), LIMITS.line); if (line) return { layout, line, notes }; }
  if (layout === "compare") {
    const sides = [], label = /^[*_#\s]*(left|right)[*_]*\s*:[*_]*\s*(.+)$/i;
    for (const line of shown) {
      const name = label.exec(line), point = bullet(line);
      if (name) sides.push({ name: clip(name[2], 60), points: [] });
      else if (point && sides.length && sides.at(-1).points.length < 5) sides.at(-1).points.push(clip(point, LIMITS.line));
    }
    if (sides.length >= 2 && sides[0].points.length && sides[1].points.length) return { layout, left: sides[0], right: sides[1], notes };
  }
  // The words are fine but not in the layout asked for: show them as points.
  return points.length ? { layout: layout === "steps" ? "steps" : "points", points, notes } : null;
}

/** Paragraphs, list items and tables of one document section. */
export function readSection(heading, text) {
  const blocks = [];
  let paragraph = [], table = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ type: "p", text: clip(paragraph.join(" "), LIMITS.paragraph) });
    if (table.length) { const rows = readTable(table.join("\n")); if (rows) blocks.push({ type: "table", rows }); }
    paragraph = []; table = [];
  };
  const same = plain(heading).toLowerCase();
  for (const line of lines(text)) {
    if (line.startsWith("|")) { if (paragraph.length) flush(); table.push(line); continue; }
    if (table.length) flush();
    const item = bullet(line);
    if (!line || /^[-*_]{3,}$/.test(line)) flush();
    else if (item) { flush(); blocks.push({ type: /^\d/.test(line) ? "ol" : "ul", text: clip(item, LIMITS.paragraph) }); }
    else if (/^#{1,6}\s/.test(line) || /^\*\*[^*]+\*\*:?$/.test(line)) { flush(); const words = clip(line.replace(/:$/, ""), LIMITS.heading).replace(/^(?:section )?\d+[.:)]\s*/i, ""); if (words.toLowerCase() !== same) blocks.push({ type: "h", text: words }); }
    else paragraph.push(line);
  }
  flush();
  return blocks.some(block => block.text || block.rows) ? { blocks: blocks.filter(block => block.text || block.rows).slice(0, 40) } : null;
}

// A zip code "02134", or a number too long to count with, is not an amount.
const numeric = cell => /^-?0\d|\d{16}/.test(cell) ? null : /^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$|^-?\d+(?:\.\d+)?$/.test(cell) ? Number(cell.replace(/,/g, "")) : null;
export const cellNumber = cell => numeric(String(cell ?? "").trim().replace(/^[$€£]\s*/, ""));
/** {title, rows, formulas:[{column, left, op, right}]} or null. */
export function readSheet(text) {
  const rows = readTable(text);
  if (!rows) return null;
  const names = rows[0].map(name => name.toLowerCase()), find = name => names.indexOf(plain(name).toLowerCase()), formulas = [];
  for (const line of lines(text)) {
    const got = /^[*_\s]*(?:formula|fórmula|formule|formel)[*_]*\s*:[*_]*\s*(?:(.+?)\s*=\s*)?(?:sum(?: of)? ?)?\(?(.+?)\s*([-+*/×÷])\s*(.+?)\)?[*_\s]*$/i.exec(line);
    if (!got) continue;
    const left = find(got[2]), right = find(got[4]);
    let column = got[1] ? find(got[1]) : -1;
    if (left < 0 || right < 0 || left === right || column === left || column === right) continue;
    if (column < 0) {
      // The sum is asked for but its column was left out of the table.
      if (rows[0].length >= LIMITS.columns) continue;
      column = rows[0].length;
      rows.forEach((row, r) => row.push(r ? "" : clip(got[1] || "Total", 40))); names.push(rows[0][column].toLowerCase());
    }
    if (column > 0 && !formulas.some(f => f.column === column || f.column === left || f.column === right))
      formulas.push({ column, left, op: { "×": "*", "÷": "/" }[got[3]] ?? got[3], right });
  }
  // A total the model wrote anyway would be counted twice by ours.
  const body = rows.slice(1).filter(row => !/^(?:grand |sub-? ?|net )?totals?\b(?! (?:of|for)\b)|^net (?:balance|total|income)$/i.test(row[0]) && row.some(Boolean))
    // "Food Notes", with no figure in it, is a remark on the row "Food".
    .filter((row, _, all) => !(/.\bnotes?$/i.test(row[0]) && row.slice(1).every(cell => cellNumber(cell) === null) && all.some(other => other !== row && row[0].toLowerCase().startsWith(other[0].toLowerCase()) && other[0])));
  if (!body.length) return null;
  // A title line without the word "Title" in front of it.
  const first = lines(text).find(Boolean) ?? "", bare = first.includes("|") || first.length > 60 || /[.:!?]$/.test(plain(first)) ? "" : first;
  return { title: clip(labelled(text, "Title") || bare, LIMITS.heading), rows: [rows[0], ...body], formulas };
}
// ── Sheets that need no model ─────────────────────────────────
const MONEY = /\b(?:price|cost|amount|planned|actual|budget|income|expenses?|spent|spending|paid|pay|salary|savings?|rent|fee|revenue)\b/i;
const HOME_BUDGET = ["Income", "Rent or mortgage", "Groceries", "Eating out", "Electricity, water and gas", "Phone and internet", "Transport", "Insurance", "Health", "Clothes", "Fun", "Savings", "Other"];
const BARE_BUDGET = /^(?:(?:please|can you|could you|help me|i (?:want|need)|i'd like|make|create|build|start|set up|do|write|put together|plan|with|to|me|us|my|our|an?|the|simple|basic|new|home|house|household|family|personal|monthly|month|budget|budgets|sheet|spreadsheet|table|for|this|next|please)[ ,.!?]*)+$/i;
const GIVEN = /^(?:(?:my|our|the|and|plus) )*([\p{L}][\p{L}' &/-]{1,40}?)(?: is| are| costs?| comes to|:| =| -| of| for)? *[$€£]? *(\d[\d,]*(?:\.\d+)?) *[$€£]?(?: *(?:dollars?|bucks|euros?|pounds?|usd|eur|gbp))?(?: *(?:a|per|each|every|\/) *(?:month|mo))?$/iu;
const GIVEN_FIRST = /^(?:(?:and|plus) )*[$€£]? *(\d[\d,]*(?:\.\d+)?) *[$€£]?(?: *(?:dollars?|bucks|euros?|pounds?))?(?: *(?:a|per) *month)? (?:for|on|goes to|to) (?:my |our |the )?([\p{L}][\p{L}' &/-]{1,40})$/iu;
const EARNS = /^(?:i|we) (?:make|earn|get|bring (?:home|in)|have|take home) *[$€£]? *(\d[\d,]*(?:\.\d+)?)(?: *(?:dollars?|bucks|euros?|pounds?))?(?: *(?:a|per|each|every) *month)?$/i;
/**
 * USUAL-SHARES-1: what US households spent in 2025, in hundredths of the whole
 * (Bureau of Labor Statistics, Consumer Expenditure Survey, released 29 October
 * 2026: $81,905 a year). Her model left a budget "with 4800 a month" empty.
 * Utilities and phones are one figure there, parted here. Look again once a year.
 */
const USUAL = [["Rent or mortgage", 27.9, "rent|mortgage|housing|house payment"], ["Electricity, water and gas", 4.3, "electric(?:ity)?|utilities|water|gas bill|power"], ["Phone and internet", 1.7, "phones?|internet|cell"], ["Groceries", 7.9, "grocer(?:y|ies)|food"], ["Eating out", 5.1, "eating out|restaurants?|dining(?: out)?"], ["Car and transport", 16.5, "cars?|car payment|transport(?:ation)?|bus|gas"], ["Health and insurance", 7.9, "health(?:care)?|insurance|medical"], ["Clothes", 2.5, "cloth(?:es|ing)"], ["Fun", 5, "fun|entertainment|going out"], ["School and learning", 1.9, "school|tuition|education"], ["Gifts and giving", 2.7, "gifts?|giving|church|charity|donations?"], ["Other", 4.2, "other|misc(?:ellaneous)?"], ["Savings and retirement", 12.4, "savings?|retirement"]];
const SUM = "([$€£]?) ?(\\d[\\d,]*(?:\\.\\d+)?) ?(k)?(?: ?(?:dollars?|bucks|euros?|pounds?))?", PER = "(?: ?(?:a|an|per|each|every|\\/) ?(month|mo|week|year)| (monthly|weekly|yearly|annually))";
const COMING = [new RegExp(`\\b(?:income|salary|pay|wages?|make|earn|bring(?:ing)? (?:home|in)|take ?-?home|live on|living on)(?: (?:is|of|about|around|pay|a month|per month|monthly))* ?:? ?${SUM}(?:${PER})?`, "i"), new RegExp(`${SUM}${PER}(?: (?:income|salary|pay|take ?-?home))?`, "i"), new RegExp(`${SUM}(?: (?:income|salary|take ?-?home))`, "i"), new RegExp(`\\b(?:with|on|of|from|using) ${SUM}`, "i")];
const AT_HOME = /\b(?:trip|travel\w*|vacation|holidays?|honeymoon|wedding|party|birthday|christmas|event|project|business|company|startup|marketing|advertising|campaign|renovat\w*|remodel\w*|kitchen|bathroom|construction|film|movie|club|team|church budget|department|conference|baby shower|grocery budget|food budget|clothing budget|gift budget|years?\b(?! ?(?:income|salary))\d)\b/i;
/** A month of a home with the usual shares, when only what comes in was told, and perhaps a few bills. Null when a figure is left that it can not place. */
function usualBudget(said) {
  if (AT_HOME.test(said)) return null;
  let left = said.replace(/\b(?:family|household|group|home|house) of (?:\d+|\w+)\b|\b(?:\d+|one|two|three|four|five|six) (?:people|persons|adults|kids|children|of us)\b/gi, " "), sign = "";
  const fixed = new Map();
  for (const [name, , words] of USUAL) {
    const got = new RegExp(`\\b(?:${words})\\b(?: (?:is|are|costs?|bills?|payment|comes to|of|at))* ?:? ?[$€£]?(\\d[\\d,]*(?:\\.\\d+)?)|[$€£]?(\\d[\\d,]*(?:\\.\\d+)?) (?:goes to|for|on|in|of) (?:my |our |the )?(?:${words})\\b`, "i").exec(left);
    if (got) { fixed.set(name, Number((got[1] ?? got[2]).replace(/,/g, ""))); left = left.replace(got[0], " "); }
  }
  for (const form of COMING) {
    const got = form.exec(left); if (!got) continue;
    const often = (got[4] ?? got[5] ?? "month").toLowerCase(), plenty = Number(got[2].replace(/,/g, "")) * (got[3] ? 1000 : 1), income = Math.round(plenty * (/^year|^annual/.test(often) ? 1 / 12 : /^week/.test(often) ? 52 / 12 : 1));
    if (/\d/.test(left.replace(got[0], " ")) || income < 300 || income > 200000) return null;
    sign = got[1]; const spent = [...fixed.values()].reduce((a, b) => a + b, 0), open = USUAL.filter(([name]) => !fixed.has(name)), whole = open.reduce((sum, [, share]) => sum + share, 0), rest = income - spent, step = income < 3000 ? 5 : 10;
    if (rest < 0 || !open.length) return null;
    const planned = new Map([...fixed, ...open.map(([name, share]) => [name, Math.round(rest * share / whole / step) * step])]), last = open.at(-1)[0]; planned.set(last, planned.get(last) + income - [...planned.values()].reduce((a, b) => a + b, 0));
    if (planned.get(last) < 0) return null;
    return { title: "Monthly budget", usual: true, rows: [["Category", "Planned", "Actual"], ["Income", `${sign}${income}`, ""], ...USUAL.map(([name]) => [name, `${sign}${planned.get(name)}`, ""])], formulas: [] };
  }
  return null;
}
/**
 * A sheet whose figures the owner gave in one breath, "income 4200, rent
 * 1500, food 600", or a home budget with nothing given. The small model put
 * such figures in the wrong cells and made up the ones it was not told.
 * Null for everything else.
 */
export function givenSheet(brief) {
  const said = String(brief ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim(), budget = /\bbudget\b/i.test(said);
  const title = /\bmonthly\b/i.test(said) ? "Monthly budget" : /\bfamily\b/i.test(said) ? "Family budget" : "Budget";
  if (budget && !/\d/.test(said) && BARE_BUDGET.test(said)) return { title, rows: [["Category", "Planned", "Actual"], ...HOME_BUDGET.map(name => [name, "", ""])], formulas: [] };
  const list = /^[^:\d]{0,120}: *(.+)$/.exec(said)?.[1] ?? /^[^\d]{0,120}?\b(?:with|from|of|using|budget|sheet|spreadsheet)\b,? (?=(?:(?:my|our|the) )?[\p{L}' ]{2,30} [$€£]?\d)(.+)$/iu.exec(said)?.[1] ?? "";
  const shared = () => budget ? usualBudget(said) : null, rows = [];
  for (const part of list.replace(/^(?:with|from|of|using|for) /i, "").replace(/[.!]+$/, "").split(/\s*(?:;|,(?!\d{3}\b)|\band\b(?= [^,;]*\d))\s*/i).filter(Boolean)) {
    const earns = EARNS.exec(part), named = !earns && GIVEN.exec(part), first = !earns && !named && GIVEN_FIRST.exec(part);
    if (!earns && !named && !first) return shared();
    const name = earns ? "Income" : (named ? named[1] : first[2]).trim(), amount = (earns ? earns[1] : named ? named[2] : first[1]).replace(/,/g, "");
    rows.push([name.charAt(0).toUpperCase() + name.slice(1), amount]);
  }
  if (rows.length < 3 || rows.length > LIMITS.rows) return shared();
  if (budget) return { title, rows: [["Category", "Planned", "Actual"], ...rows.map(row => [...row, ""])], formulas: [] };
  const topic = /\b(?:of|for|with) (?:my |our |the )?([\p{L} ]{3,40})[:,]/iu.exec(said)?.[1] ?? "";
  return { title: topic ? topic.charAt(0).toUpperCase() + topic.slice(1) : "List", rows: [["Item", "Amount"], ...rows], formulas: [] };
}
/** Money the owner never named is left for them to fill in. */
export function onlyGiven(sheet, said) {
  if (/\b(?:estimate[ds]?|rough(?:ly)?|typical|average|example|sample|guess|made.?up|realistic|dummy)\b/i.test(said)) return sheet;
  const given = new Set((String(said).match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map(n => Number(n.replace(/,/g, "")))), money = sheet.rows[0].map((name, c) => c > 0 && MONEY.test(name));
  return { ...sheet, rows: sheet.rows.map((row, r) => row.map((cell, c) => r && money[c] && cellNumber(cell) !== null && !given.has(cellNumber(cell)) ? "" : cell)) };
}
const letter = i => String.fromCharCode(65 + i);
/** The $, € or £ each column is counted in, "" for none: a sheet keeps the sign its figures came with. */
export function moneySigns({ rows, formulas = [] }) {
  const signs = rows[0].map((_, c) => { const own = new Set(rows.slice(1).flatMap(row => cellNumber(row[c]) === null ? [] : [/^\s*([$€£])/.exec(row[c])?.[1] ?? ""]).filter(Boolean)); return own.size === 1 ? [...own][0] : ""; });
  for (const { column, left, op, right } of formulas) signs[column] = op === "/" ? signs[right] ? "" : signs[left] : signs[left] || signs[right];
  return signs;
}
// What comes in is not added to what goes out.
export const COMES_IN = /^(?:(?:my|our|your|total|gross|net|take-?home|monthly|annual|yearly|household|other|extra|side) )*(?:income|salary|salaries|wages?|pay(?:check|cheque)?|earnings|revenue)\b(?!\s+tax)/i;
/** Rows 2 and on as few ranges as they fit in: B2:B4,B7. */
function ranges(column, rows) {
  const runs = [];
  for (const r of rows) { const last = runs.at(-1); if (last && last[1] === r - 1) last[1] = r; else runs.push([r, r]); }
  return runs.map(([from, to]) => from === to ? `${column}${from + 2}` : `${column}${from + 2}:${column}${to + 2}`).join(",");
}
/**
 * Every cell of a sheet as shown and as saved: {value} or {formula, value}.
 * Row 1 is the header. The last row adds up the number columns;
 * where money comes in and goes out, it says what is left over.
 */
export function sheetCells({ rows, formulas = [] }) {
  const [head, ...body] = rows, worked = new Map(formulas.map(f => [f.column, f]));
  const apply = (a, op, b) => a === null || b === null || op === "/" && b === 0 ? null : op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b;
  // One zip code "02134" makes its whole column codes.
  const codes = head.map((_, c) => body.some(row => /^\s*0\d+\s*$/.test(row[c])));
  const cells = body.map((row, r) => head.map((_, c) => {
    const f = worked.get(c);
    if (!f) { const n = codes[c] ? null : cellNumber(row[c]); return { value: n ?? row[c] ?? "" }; }
    const a = `${letter(f.left)}${r + 2}`, b = `${letter(f.right)}${r + 2}`;
    return { formula: `IF(COUNT(${a},${b})=2,${a}${f.op}${b},"")`, value: apply(cellNumber(row[f.left]), f.op, cellNumber(row[f.right])) ?? "" };
  }));
  // Prices per piece, years and rates do not add up to anything.
  const adds = head.map((name, c) => c > 0 && !/\b(?:year|date|day|month|price|quantity|qty|rate|percent|unit cost|each|sets?|reps?|weight|how many|how often|age|score|rank|no\.?|number|id|phone|zip|temperature|average)\b|%/i.test(name)
    && (worked.has(c) ? worked.get(c).op !== "/" : /\b(?:cost|amount|total|spent|budget|actual|planned|paid|income|expenses?|savings?|hours)\b/i.test(name) || cells.some(row => typeof row[c].value === "number"))
    && cells.every(row => row[c].formula || row[c].value === "" || typeof row[c].value === "number"));
  if (!adds.some(Boolean)) return { head, cells, total: null };
  const all = [...body.keys()], into = all.filter(r => COMES_IN.test(body[r][0])), out = all.filter(r => !into.includes(r)), both = into.length > 0 && out.length > 0;
  const sum = (rows, c) => rows.reduce((so, r) => so + (Number(cells[r][c].value) || 0), 0);
  const total = head.map((_, c) => !c ? { value: both ? "Left over" : "Total" } : !adds[c] ? { value: "" }
    : both ? { formula: `SUM(${ranges(letter(c), into)})-SUM(${ranges(letter(c), out)})`, value: sum(into, c) - sum(out, c) }
      : { formula: `SUM(${ranges(letter(c), all)})`, value: sum(all, c) });
  return { head, cells, total };
}

// ── Words out ─────────────────────────────────────────────────
const tableText = rows => rows.map((row, i) => `| ${row.map(cell => String(cell).replace(/\|/g, "\\|")).join(" | ")} |${i ? "" : `\n|${row.map(() => "---").join("|")}|`}`).join("\n");
export function pieceText(piece) {
  if (piece.blocks) return piece.blocks.map((b, i) => (b.type === "table" ? tableText(b.rows) : blockText(b)) + (["ul", "ol"].includes(b.type) && ["ul", "ol"].includes(piece.blocks[i + 1]?.type) && (piece.blocks[i + 1].type === b.type || (piece.blocks[i + 1].level ?? 0) !== (b.level ?? 0)) ? "" : "\n")).join("\n").trim();
  if (piece.id) return piece.words;
  if (piece.sheet) return tableText(piece.sheet.rows);
  const side = s => `${s.name}\n${s.points.map(p => `- ${p}`).join("\n")}`;
  const main = piece.rows ? tableText(piece.rows) : piece.line ? piece.line : piece.left ? `${side(piece.left)}\n\n${side(piece.right)}` : (piece.points ?? []).map(p => `- ${p}`).join("\n");
  return piece.notes ? `${main}\n\nNotes: ${piece.notes}` : main;
}
export function workMarkdown(work) {
  return [`# ${work.title}`, ...(work.subtitle ? [work.subtitle] : []), ...work.pieces.filter(p => p.state === "done").flatMap(p => [...(work.kind === "sheet" || !p.heading ? [] : [`## ${p.heading}`]), pieceText(p)]), ...(sourceLine(work) ? [sourceLine(work)] : [])].join("\n\n") + "\n";
}
export const fileName = (work, ext = KINDS[work.kind].ext) => `${(work.title || KINDS[work.kind].name).replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 80) || "Athena"}.${ext}`;

// ── Kept on this device ───────────────────────────────────────
const KEY = "athena.studio.works.v1";
const text = (value, limit) => typeof value === "string" ? value.slice(0, limit) : "";
const grid = rows => Array.isArray(rows) && rows.length > 1 && rows.every(Array.isArray) ? rows.slice(0, LIMITS.rows + 1).map(row => row.slice(0, LIMITS.columns).map(cell => text(cell, 2000))) : null;
const list = points => Array.isArray(points) ? points.slice(0, 8).map(p => text(p, LIMITS.line)) : [];
const pictureId = value => typeof value === "string" && /^[0-9a-f-]{36}$/.test(value) ? value : "";
function keptPiece(kind, p) {
  if (!p || typeof p !== "object") return null;
  if (painted(kind)) return p.state === "done" && pictureId(p.id) ? { heading: text(p.heading, LIMITS.heading), covers: "", state: "done", id: p.id, words: text(p.words, kind === "scene" ? SCENE_LIMITS.words : PICTURE_LIMITS.words), ...(kind === "scene" ? { film: p.film === true } : {}), change: text(p.change, 300), seed: Number(p.seed) >>> 0, shape: Object.hasOwn(SHAPES, p.shape) ? p.shape : "wide", large: p.large === true, seconds: Number(p.seconds) || 0 } : null;
  const base = { heading: text(p.heading, LIMITS.heading), covers: text(p.covers, 200), state: p.state === "done" ? "done" : "waiting", ...(kind === "slides" ? { layout: LAYOUTS.includes(p.layout) ? p.layout : "points", notes: text(p.notes, LIMITS.notes), ...(pictureId(p.picture) ? { picture: p.picture } : {}) } : {}) };
  if (base.state !== "done") return base;
  if (kind === "document") return Array.isArray(p.blocks) ? { ...base, blocks: p.blocks.slice(0, WHOLE.blocks).map(b => b?.type === "table" ? { type: "table", rows: grid(b.rows), ...(Array.isArray(b.aligns) ? { aligns: b.aligns.slice(0, LIMITS.columns).map(side => ["left", "center", "right"].includes(side) ? side : "") } : {}) } : keptBlock(b)).filter(b => b.text || b.rows) } : null;
  if (kind === "sheet") { const rows = grid(p.sheet?.rows); return rows && { ...base, sheet: { rows, formulas: (Array.isArray(p.sheet.formulas) ? p.sheet.formulas : []).filter(f => [f?.column, f?.left, f?.right].every(n => Number.isInteger(n) && n >= 0 && n < rows[0].length) && ["+", "-", "*", "/"].includes(f.op)).map(({ column, left, op, right }) => ({ column, left, op, right })) } }; }
  if (base.layout === "table") { const rows = grid(p.rows); return rows && { ...base, rows }; }
  if (base.layout === "idea") return { ...base, line: text(p.line, LIMITS.line) };
  if (base.layout === "compare") return { ...base, left: { name: text(p.left?.name, 60), points: list(p.left?.points) }, right: { name: text(p.right?.name, 60), points: list(p.right?.points) } };
  return { ...base, points: list(p.points) };
}
export function loadWorks(storage) {
  let kept;
  try { kept = JSON.parse(storage?.getItem(KEY) ?? "[]"); } catch { return []; }
  return (Array.isArray(kept) ? kept : []).slice(0, LIMITS.works).flatMap(w => {
    if (!w || !Object.hasOwn(KINDS, w.kind) || !Array.isArray(w.pieces)) return [];
    const pieces = w.pieces.slice(0, 120).map(p => keptPiece(w.kind, p)).filter(Boolean);
    return pieces.length ? [{ id: text(w.id, 40) || String(w.at), kind: w.kind, brief: text(w.brief, LIMITS.brief), title: text(w.title, LIMITS.heading), subtitle: text(w.subtitle, 140), theme: text(w.theme, 20), source: text(w.source, 120), at: Number(w.at) || 0, pieces }] : [];
  });
}
/** Newest first. False when this device would not keep them. */
export function saveWorks(works, storage) {
  try { storage.setItem(KEY, JSON.stringify(works.filter(w => w.pieces.some(p => p.state === "done")).slice(0, LIMITS.works))); return true; } catch { return false; }
}

/** HERSELF-1: a page says "She is not awake"; in the chat it is she who speaks, so there it is "I am not awake". */
export const herself = words => String(words ?? "").replace(/\b(she) (is|stays|needs|has|wants|writes|makes|reads)\b/gi, (_, she, does) => `I ${{ is: "am", has: "have" }[does.toLowerCase()] ?? does.slice(0, -1)}`).replace(/\bshe\b/gi, "I")
  .replace(/\b(wake|let|ask|tell|give|help) her\b(?= (?:up|finish|a|to|the)\b)/gi, "$1 me").replace(/\b(h)er\b/gi, (_, h) => h === "H" ? "My" : "my");
