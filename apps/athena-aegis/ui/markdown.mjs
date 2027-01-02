// APP-CHAT-MD-1: readable answers. Qwen answers in Markdown; the chat
// used to show the raw asterisks, hashes and fences. This module parses
// the common subset (paragraphs, headings, bullet and numbered lists,
// task lists, tables, block quotes, rules, fenced code, inline code,
// bold, italic, strikethrough) into
// plain data, and builds DOM from it with createElement/textContent
// ONLY. Model text is never interpreted as HTML, links are shown as
// text (the app never navigates on a model's say-so), and anything the
// parser does not recognise stays literal text.
//
// ANSWER-LOOK-1: there are two readings of the same blocks. The plain
// one (the default) has formulas as words and is what Athena speaks.
// The rich one ({ rich: true }) is what the screen shows: formulas,
// links with their site, bold and italic inside each other.

import { colourCode, setFormula } from "./answer-type.mjs";
import { isDiagram } from "./diagram-source.mjs";
import { french } from "./language.mjs";

const FENCE = /^\s{0,3}(```|~~~)\s*([\w+#.-]*)\s*$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const BULLET = /^\s{0,3}[-*+]\s+(.*)$/;
const NUMBERED = /^\s{0,3}(\d{1,9})[.)]\s+(.*)$/;
// A list line at any depth: its indent, its number if it has one, its text.
const ITEM = /^(\s*)(?:[-*+]|(\d{1,9})[.)])\s+(.*)$/;
const QUOTE = /^\s{0,3}>\s?(.*)$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
// APP-CHAT-MD-2: GitHub-style tables, strikethrough and task lists.
// Qwen reaches for a table whenever it compares things; without this
// the owner got a wall of pipes and dashes.
const TABLE_DELIM_CELL = /^\s*(:?)-+(:?)\s*$/;
// Her small model writes "Morning:" or "What you need:" on a line of its own where a larger one writes a heading.
export const isLabel = text => text.length <= 28 && /^\p{L}[^\n.,;:!?]*:$/u.test(text) && text.split(/\s+/).length <= 3;
// An amount in a table: "18 €", "$1,200.50", "45%", "12 kg". "2 hours" and "8:30" are words.
const NUMBER = /^[~≈+\-−]?\s?[$€£¥]?\s?\d[\d.,\u00a0\u202f ]*(?:\s?(?:%|°[CF]?|€|\$|£|¥|[a-zA-Zµ]{1,3}[²³]?))?$/;
export const isAmount = text => NUMBER.test(text.trim());
const TASK = /^\[([ xX])\](?:\s+([\s\S]*))?$/;
export const TABLE_LIMITS = Object.freeze({ maxColumns: 12, maxRows: 200 });

/**
 * Split one table row into raw cell strings. A backslash-escaped pipe
 * and a pipe inside a backtick code span stay in the cell. Leading and
 * trailing outer pipes are optional.
 */
export function splitTableRow(line, codeAware = true) {
  const cells = [];
  let cell = "";
  let tick = 0;
  const text = String(line).trim();
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\" && text[i + 1] === "|") { cell += "|"; i++; continue; }
    if (ch === "`" && codeAware) {
      let run = 1;
      while (text[i + run] === "`") run++;
      if (!tick) tick = run; else if (run === tick) tick = 0;
      cell += text.slice(i, i + run); i += run - 1; continue;
    }
    if (ch === "|" && !tick) { cells.push(cell); cell = ""; continue; }
    cell += ch;
  }
  // An unclosed code span would swallow every later pipe: split again
  // as if the backticks were plain text.
  if (tick) return splitTableRow(line, false);
  cells.push(cell);
  if (text.startsWith("|")) cells.shift();
  if (text.endsWith("|") && !text.endsWith("\\|") && cells.length) cells.pop();
  return cells.map(c => c.trim());
}

/** The column alignments of a delimiter row, or null if it is not one. */
export function tableAlignments(line) {
  if (!String(line).includes("-") || !String(line).includes("|") || !/^[\s|:-]+$/.test(line)) return null;
  const cells = splitTableRow(line);
  if (!cells.length || cells.length > TABLE_LIMITS.maxColumns) return null;
  const aligns = [];
  for (const cell of cells) {
    const m = TABLE_DELIM_CELL.exec(cell);
    if (!m) return null;
    aligns.push(m[1] && m[2] ? "center" : m[2] ? "right" : m[1] ? "left" : "");
  }
  return aligns;
}

// A line that starts another block is itself, never a table header
// or a table row, however many pipes it happens to contain.
function startsAnotherBlock(line) {
  return FENCE.test(line) || HEADING.test(line) || BULLET.test(line) ||
    NUMBERED.test(line) || QUOTE.test(line) || RULE.test(line);
}

function isTableStart(lines, i) {
  const header = lines[i];
  if (!header.includes("|") || i + 1 >= lines.length) return null;
  if (startsAnotherBlock(header)) return null;
  const aligns = tableAlignments(lines[i + 1]);
  if (!aligns) return null;
  const head = splitTableRow(header);
  return head.length === aligns.length ? { head, aligns } : null;
}

function fitRow(cells, width, inline) {
  const row = cells.slice(0, width);
  while (row.length < width) row.push("");
  return row.map(inline);
}

/** Inline spans: text / strong / em / code / del. */
// APP-CHAT-MD-3: Qwen answers math in LaTeX ($$...$$, $...$, \times,
// \frac{}{}); this safe-subset renderer has no math engine, so the raw
// markup reached the owner's screen as noise. Demote recognised math to
// readable plain text. Fenced code never reaches parseInline and inline
// code spans parse as code before text, so code stays literal. The
// inline guard follows Pandoc's tex_math_dollars: no space after the
// opening $, none before the closing $, and no digit right after it,
// so "costs $5 and $10" never turns into math. An unknown command
// keeps its name (\sin reads as sin); markup outside math delimiters
// stays literal, like everything else in this module.
const MATH_SYMBOLS = {
  times: "\u00d7", div: "\u00f7", cdot: "\u00b7", pm: "\u00b1",
  neq: "\u2260", leq: "\u2264", geq: "\u2265", approx: "\u2248",
  alpha: "\u03b1", beta: "\u03b2", gamma: "\u03b3", delta: "\u03b4",
  theta: "\u03b8", lambda: "\u03bb", mu: "\u03bc", pi: "\u03c0",
  sigma: "\u03c3", phi: "\u03c6", omega: "\u03c9", sum: "\u03a3",
  Gamma: "\u0393", Delta: "\u0394", Theta: "\u0398", Lambda: "\u039b",
  Xi: "\u039e", Pi: "\u03a0", Sigma: "\u03a3", Upsilon: "\u03a5",
  Phi: "\u03a6", Psi: "\u03a8", Omega: "\u03a9",
  prod: "\u03a0", int: "\u222b", infty: "\u221e", sqrt: "\u221a",
  to: "\u2192", rightarrow: "\u2192", leftarrow: "\u2190",
  leftrightarrow: "\u2194", in: "\u2208", forall: "\u2200",
  exists: "\u2203",
};

const signsFrom = (from, to) => Object.freeze(Object.fromEntries([...from].map((sign, at) => [sign, [...to][at]])));
const RAISED = signsFrom("0123456789+-n", "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079\u207a\u207b\u207f"), LOWERED = signsFrom("0123456789+-", "\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089\u208a\u208b");

function demoteMathCommands(body) {
  let s = String(body).trim();
  let prev;
  do { // Braced commands unwind inside-out in one loop: \frac{a}{b} ->
    // (a)/(b), \binom{a}{b} -> (a choose b), \sqrt{x} -> √(x), and the
    // \text-family wrappers unwrap — all in the same pass loop, so a
    // command nested inside another's braces (\frac{\sqrt{2}}{2},
    // \frac{\text{m}}{2}) demotes before the outer braces are consumed.
    // \dfrac/\tfrac are the display/text fraction spellings Qwen also
    // emits; an nth root keeps its index (\sqrt[3]{8} -> √[3](8)).
    prev = s;
    s = s.replace(/\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1)/($2)");
    s = s.replace(/\\binom\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1 choose $2)");
    s = s.replace(/\\sqrt\s*(?:\[([^\]]*)\])?\s*\{([^{}]*)\}/g,
      (m, root, inner) => (root ? `\u221a[${root}](${inner})` : `\u221a(${inner})`));
    s = s.replace(/\\(?:text|mathrm|mathbf|mathit|mathsf|mathtt)\s*\{([^{}]*)\}/g, "$1");
  } while (s !== prev);
  s = s.replace(/\\(?:begin|end)\s*\{[^{}]*\}/g, "");
  // Only the sizing commands: a bare \left/\right strip would also eat
  // the head of \leftarrow/\rightarrow/\leftrightarrow.
  s = s.replace(/\\(?:left|right)(?![a-zA-Z])/g, "");
  // Own keys only: `in` would resolve \toString/\constructor through
  // Object.prototype and print a native function to the owner.
  s = s.replace(/\\([a-zA-Z]+)/g, (m, name) =>
    (Object.prototype.hasOwnProperty.call(MATH_SYMBOLS, name) ? MATH_SYMBOLS[name] : name));
  s = s.replace(/\\(.)/g, "$1");
  // "r^2" reads r² in a Word file, on paper and where formulas are not drawn.
  // What has no raised sign keeps its brackets: x^{a+b} is not x^a+b.
  return s.replace(/([_^])(?:\{([^{}]*)\}|([0-9n]))/g, (m, way, inside, one) => {
    const signs = [...(inside ?? one).replace(/\s+/g, "").replaceAll("\u2212", "-")], to = way === "^" ? RAISED : LOWERED;
    return signs.length && signs.every(sign => to[sign]) ? signs.map(sign => to[sign]).join("") : way === "^" && inside?.length > 1 ? `${way}(${inside})` : way + (inside ?? one);
  });
}

export function demoteLatex(text) {
  const s = String(text);
  if (!/[$\\]/.test(s)) return s;
  // Park escaped dollars behind a private-use character this text does
  // not already contain, so no real character can turn into a $.
  let code = 0xe000;
  while (s.includes(String.fromCodePoint(code))) code += 1;
  const esc = String.fromCodePoint(code);
  let out = s.replace(/\\\$/g, esc);
  out = out.replace(/\$\$([\s\S]+?)\$\$/g, (m, body) => demoteMathCommands(body));
  out = out.replace(/\\\[([\s\S]+?)\\\]/g, (m, body) => demoteMathCommands(body));
  out = out.replace(/\\\(([\s\S]+?)\\\)/g, (m, body) => demoteMathCommands(body));
  out = out.replace(/\$(?=\S)([^$]+?)(?<=\S)\$(?!\d)/g, (m, body) => demoteMathCommands(body));
  return out.split(esc).join("$");
}
// parseInline has no nested spans, so a bold/italic span can still hold
// a backtick code span; demote only the parts outside those backticks.
function demoteOutsideCode(text) {
  const code = /(`+)([\s\S]+?)\1(?!`)/g;
  let out = "", last = 0, m;
  while ((m = code.exec(text))) {
    out += demoteLatex(text.slice(last, m.index)) + m[0];
    last = m.index + m[0].length;
  }
  return out + demoteLatex(text.slice(last));
}
export function parseInline(text) {
  const spans = [];
  const push = (type, value) => {
    if (!value) return;
    const last = spans.at(-1);
    if (type === "text" && last?.type === "text") last.text += value;
    else spans.push({ type, text: value });
  };
  let i = 0;
  while (i < text.length) {
    const rest = text.slice(i);
    let m;
    if ((m = /^(`+)([\s\S]+?)\1(?!`)/.exec(rest))) { push("code", m[2].trim() || m[2]); i += m[0].length; continue; }
    if ((m = /^~~(?=\S)([\s\S]+?)(?<=\S)~~/.exec(rest))) { push("del", m[1]); i += m[0].length; continue; }
    if ((m = /^(\*\*|__)(?=\S)([\s\S]+?)(?<=\S)\1/.exec(rest))) { push("strong", m[2]); i += m[0].length; continue; }
    if ((m = /^(\*|_)(?=\S)([^*_]+?)(?<=\S)\1(?![*_\w])/.exec(rest)) && !(m[1] === "_" && /\w/.test(text[i - 1] || ""))) {
      push("em", m[2]); i += m[0].length; continue;
    }
    push("text", text[i]); i += 1;
  }
  // Code stays literal; math inside bold/italic/strikethrough demotes too.
  return spans.map(s => s.type === "code" ? s : { type: s.type, text: demoteOutsideCode(s.text) });
}

// "$5/month and 10$" sits between two dollars but is no formula: words
// without a single sign of mathematics stay words.
const looksLikeMath = body => /[\\^_=<>{}]/.test(body) || !/[A-Za-z]{3,}|\s[A-Za-z]{2,}\s/.test(body);
// Everything whose inside is not Markdown, taken out before bold and italic are looked for.
const ATOM = new RegExp([
  /(`+)([\s\S]+?)\1(?!`)/, /\\([*_`$~#<>|])/,
  /\$\$([\s\S]+?)\$\$/, /\\\[([\s\S]+?)\\\]/, /\\\(([\s\S]+?)\\\)/, /\$(?=\S)([^$]+?)(?<=\S)\$(?!\d)/,
].map(r => r.source).join("|"), "g");
const LINK = /!?\[((?:[^\[\]]|\[[^\[\]]*\])*)\]\((https?:\/\/[^\s()]*(?:\([^\s()]*\)[^\s()]*)*)(?:\s+"[^"]*")?\)/y;
// An address written out as it is, or between < and >. What ends a sentence or closes a bracket is not part of it.
const ADDRESS = /(?<![\w\/@.-])(<?)(https?:\/\/[a-z\d][^\s<>"`|]*)(>?)/iy;
function addressAt(part, i, mark) {
  ADDRESS.lastIndex = i; const m = ADDRESS.exec(part);
  if (!m || m[1] && !m[3]) return null;
  let url = m[2].split(mark)[0];
  if (!m[1]) for (let was = ""; was !== url;) {
    was = url; url = url.replace(/[.,;:!?'*_~\u2019\u201d\u2026]+$/, "");
    for (const [open, close] of ["()", "[]"]) if (url.endsWith(close) && url.split(close).length > url.split(open).length) url = url.slice(0, -1);
  }
  return /^https?:\/\/[^\/?#]+\.[a-z\d-]{2,}/i.test(url) ? { url, length: m[1] ? m[0].length : url.length } : null;
}
const PAIRS = [["del", /~~(?=\S)([\s\S]+?)(?<=\S)~~/y], ["strong", /\*\*(?=\S)([\s\S]+?)(?<=\S)\*\*(?!\*)/y], ["strong", /(?<!\w)__(?=\S)([\s\S]+?)(?<=\S)__(?!\w)/y],
  ["em", /\*(?=[^\s*])((?:[^*]|\*\*[^*]+\*\*)+?)(?<=\S)\*(?![*\w])/y], ["em", /(?<!\w)_(?=[^\s_])([^_]+?)(?<=\S)_(?!\w)/y]];

/** Inline pieces for the screen: text, code, math, link, strong, em, del; the last four hold pieces themselves. */
export function parseRich(text) {
  const source = String(text), atoms = [];
  let code = 0xe000;
  while (source.includes(String.fromCodePoint(code))) code += 1;
  const mark = String.fromCodePoint(code);
  const masked = source.replace(ATOM, (all, ticks, inCode, escaped, dollars, square, round, single) => {
    if (inCode !== undefined) atoms.push({ type: "code", text: inCode.trim() || inCode });
    else if (escaped) atoms.push({ type: "text", text: escaped });
    else {
      const tex = (dollars ?? square ?? round ?? single).trim();
      if (!tex || single !== undefined && !looksLikeMath(single)) return all;
      atoms.push({ type: "math", tex, display: dollars !== undefined || square !== undefined, text: demoteMathCommands(tex) });
    }
    return mark;
  });
  // Each mark is met once, from left to right, so the atoms come back in order.
  let next = 0;
  const read = (part, linked = false) => {
    const out = [], push = piece => {
      if (piece.type === "text" && out.at(-1)?.type === "text") out.at(-1).text += piece.text;
      else if (piece.type !== "text" || piece.text) out.push({ ...piece });
    };
    for (let i = 0; i < part.length;) {
      if (part[i] === mark) { push(atoms[next++]); i += 1; continue; }
      if (part[i] === "[" || part[i] === "!") {
        LINK.lastIndex = i; const m = LINK.exec(part);
        if (m && !m[2].includes(mark)) { push({ type: "link", url: m[2], inside: read(m[1] || m[2], true) }); i += m[0].length; continue; }
      }
      if (!linked && (part[i] === "h" || part[i] === "H" || part[i] === "<")) {
        const address = addressAt(part, i, mark);
        if (address) { push({ type: "link", url: address.url, inside: [{ type: "text", text: address.url }] }); i += address.length; continue; }
      }
      let found = false;
      if (part[i] === "*" || part[i] === "_" || part[i] === "~") for (const [type, pattern] of PAIRS) {
        pattern.lastIndex = i; const m = pattern.exec(part);
        if (m) { push({ type, inside: read(m[1], linked) }); i += m[0].length; found = true; break; }
      }
      if (!found) { push({ type: "text", text: part[i] }); i += 1; }
    }
    return out;
  };
  return read(masked);
}
const plainWords = pieces => pieces.map(p => p.text ?? plainWords(p.inside)).join("");

// A formula on lines of its own: $$ … $$, \[ … \] or \begin{align} … \end{align}.
function readFormula(lines, i) {
  const open = /^\s*(?:(\$\$)(?!\$)|(\\\[)|\\begin\{(align\*?|aligned|equation\*?|gather\*?|cases|[bpv]?matrix)\})/.exec(lines[i]);
  if (!open) return null;
  const close = open[1] ?? (open[2] ? "\\]" : `\\end{${open[3]}}`), body = [];
  for (let j = i; j < lines.length && (j === i || lines[j].trim()); j++) {
    const line = j === i && !open[3] ? lines[j].slice(open[0].length) : lines[j], at = line.indexOf(close);
    if (at < 0) { body.push(line); if (j + 1 === lines.length) return { tex: body.join("\n").trim(), open: true, next: j + 1 }; continue; }
    if (line.slice(at + close.length).replace(/[\s.,;:]/g, "")) return null; // words follow: it stands in a sentence
    body.push(line.slice(0, open[3] ? at + close.length : at));
    return { tex: body.join("\n").trim(), open: false, next: j + 1 };
  }
  return null;
}

// One list, with what stands indented under each point: more points, code, a table.
function readList(lines, i, options, inline) {
  const depth = line => /^\s*/.exec(line)[0].replace(/\t/g, "    ").length;
  const base = depth(lines[i]), ordered = !BULLET.test(lines[i]);
  const list = { type: "list", ordered, start: ordered ? Number(NUMBERED.exec(lines[i])[1]) : 1, items: [] };
  const points = [], sameList = line => { const m = ITEM.exec(line); return m && depth(line) < base + 2 && depth(line) <= 3 && (m[2] !== undefined) === ordered; };
  let j = i;
  while (j < lines.length) {
    const line = lines[j], point = points.at(-1);
    if (sameList(line)) { points.push({ words: ITEM.exec(line)[3], under: [] }); j += 1; continue; }
    if (!line.trim()) {
      // A gap ends the list, unless the next line is another point or stands under this one.
      let k = j + 1;
      while (k < lines.length && !lines[k].trim()) k += 1;
      if (k === lines.length || !(sameList(lines[k]) || depth(lines[k]) >= base + 2 && (point.under.length || ITEM.test(lines[k]) || FENCE.test(lines[k].trim())))) break;
      if (!sameList(lines[k])) point.under.push("");
      j = k; continue;
    }
    if (depth(line) < base + 2) break;
    const fence = FENCE.exec(line.trim());
    if (!point.under.length && !fence && !ITEM.test(line) && !(options.rich && readFormula(lines, j))) { point.words += "\n" + line.trim(); j += 1; continue; }
    point.under.push(line); j += 1;
    if (!fence) continue;
    for (let shut = false; j < lines.length && !shut; j++) { point.under.push(lines[j]); shut = lines[j].trim() === fence[1]; }
  }
  // Task items ("- [ ] todo", "- [x] done") keep their box state
  // beside the item; tasks[k] is null for an ordinary item.
  const tasks = points.map(({ words }) => { const t = TASK.exec(words); return t ? t[1] !== " " : null; });
  list.items = points.map(({ words }, k) => inline(tasks[k] === null ? words : TASK.exec(words)[2] ?? ""));
  if (tasks.some(t => t !== null)) list.tasks = tasks;
  if (points.some(p => p.under.length)) list.under = points.map(({ under }) => {
    if (!under.length) return [];
    const edge = Math.min(...under.filter(l => l.trim()).map(depth));
    return parseMarkdown(under.map(l => l.replace(/^[\s]*/, space => " ".repeat(Math.max(0, space.replace(/\t/g, "    ").length - edge)))).join("\n"), options);
  });
  return { list, next: j };
}

/** Block structure of one answer. `options.rich` reads it for the screen, else for the ear. */
export function parseMarkdown(source, options = {}) {
  const lines = String(source ?? "").replace(/\r\n?/g, "\n").split("\n");
  const inline = options.rich ? parseRich : parseInline;
  const blocks = [];
  let para = [];
  const flush = () => {
    if (para.length) blocks.push({ type: "para", inline: inline(para.join("\n")) });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m;
    if ((m = FENCE.exec(line))) {
      flush();
      const body = [];
      let j = i + 1;
      while (j < lines.length && !new RegExp("^\\s{0,3}" + m[1] + "\\s*$").test(lines[j])) body.push(lines[j++]);
      const block = { type: "code", lang: m[2] || "", text: body.join("\n") };
      // DIAGRAM-1: only a finished block is drawn, never a half-streamed one.
      if (j < lines.length && isDiagram(block.lang, block.text)) block.diagram = true;
      blocks.push(block);
      i = j; // the closing fence (or end of text: an unclosed fence runs to the end)
      continue;
    }
    if (!line.trim()) { flush(); continue; }
    const formula = options.rich ? readFormula(lines, i) : null;
    if (formula?.tex) {
      flush();
      blocks.push({ type: "math", tex: formula.tex, text: demoteMathCommands(formula.tex), ...(formula.open ? { open: true } : {}) });
      i = formula.next - 1;
      continue;
    }
    if (RULE.test(line)) { flush(); blocks.push({ type: "rule" }); continue; }
    const table = isTableStart(lines, i);
    if (table) {
      flush();
      const width = table.aligns.length;
      const rows = [];
      let droppedCells = 0;
      let j = i + 2;
      for (; j < lines.length && lines[j].trim() && lines[j].includes("|") && !startsAnotherBlock(lines[j]); j++) {
        const raw = splitTableRow(lines[j]);
        // Cells past the header width are cut by fitRow; count them
        // so the loss is stated, never silent — including in rows
        // past the row cap, whose cells are lost with the row.
        if (raw.length > width) droppedCells += raw.length - width;
        if (rows.length < TABLE_LIMITS.maxRows) rows.push(fitRow(raw, width, inline));
      }
      const omitted = Math.max(0, j - (i + 2) - rows.length);
      blocks.push({ type: "table", aligns: table.aligns, head: fitRow(table.head, width, inline), rows, omitted, droppedCells });
      i = j - 1;
      continue;
    }
    if ((m = HEADING.exec(line))) { flush(); blocks.push({ type: "heading", level: m[1].length, inline: inline(m[2]) }); continue; }
    if (BULLET.test(line) || NUMBERED.test(line)) {
      flush();
      const { list, next } = readList(lines, i, options, inline);
      blocks.push(list);
      i = next - 1;
      continue;
    }
    if (QUOTE.test(line)) {
      flush();
      const quoted = [];
      let j = i;
      for (; j < lines.length && QUOTE.test(lines[j]); j++) quoted.push(QUOTE.exec(lines[j])[1]);
      blocks.push({ type: "quote", inline: inline(quoted.join("\n")) });
      i = j - 1;
      continue;
    }
    para.push(line);
  }
  flush();
  return blocks;
}

function formulaNode(doc, piece) {
  const node = doc.createElement("span");
  node.className = piece.display ? "md-math md-math-wide" : "md-math";
  node.textContent = piece.text;
  setFormula(node, piece.tex, piece.display);
  return node;
}

/**
 * Whether the words of a link already say where it leads: the address itself,
 * with or without "https://" and "www.", or just its site. Then the site is
 * not written a second time beside them. Any other words get the site, so a
 * link can never name one site and lead to another.
 */
export function wordsNameSite(words, url) {
  const bare = text => text.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
  const said = bare(words), address = bare(url);
  return said === address || said === address.split(/[/?#]/)[0];
}

function appendInline(doc, parent, pieces, options) {
  for (const piece of pieces) {
    if (piece.type === "text") { parent.append(doc.createTextNode(doc.documentElement?.lang === "fr" ? french(piece.text) : piece.text)); continue; }
    if (piece.type === "math") { parent.append(formulaNode(doc, piece)); continue; }
    if (piece.type === "link") {
      // The words of the link and the site it names. It opens nothing by
      // itself: `options.onLink(url)` asks the owner first (open-page.mjs).
      const node = doc.createElement("span"), site = piece.url.replace(/^https?:\/\/(?:www\.)?/i, "").split(/[/?#]/)[0];
      node.className = "md-link"; node.title = piece.url;
      if (options.onLink) {
        node.setAttribute("role", "link"); node.tabIndex = 0;
        node.addEventListener("click", () => options.onLink(piece.url));
        node.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); options.onLink(piece.url); } });
      }
      appendInline(doc, node, piece.inside, options);
      if (!wordsNameSite(plainWords(piece.inside), piece.url)) { const small = doc.createElement("small"); small.textContent = site; node.append(doc.createTextNode(" "), small); }
      parent.append(node); continue;
    }
    const node = doc.createElement(piece.type);
    if (piece.type === "code") node.textContent = piece.text; else appendInline(doc, node, piece.inside, options);
    parent.append(node);
  }
}

/**
 * Build the answer's DOM. `options.onCopy(text)` adds a Copy button to
 * each code block, `options.onLink(url)` makes links something to press,
 * `options.onTick(n, done)` makes the boxes of a checklist something to tick:
 * it is told which box of the answer, and says whether the tick was kept.
 */
export function renderMarkdown(doc, source, options = {}) {
  return renderBlocks(doc, parseMarkdown(source, { rich: true }), { ...options, boxes: { count: 0 } });
}

const boxesIn = blocks => blocks.flatMap(block => block.type !== "list" ? [] : block.items.flatMap((item, k) => [
  ...(typeof block.tasks?.[k] === "boolean" ? [{ done: block.tasks[k], text: plainWords(item).trim() }] : []), ...boxesIn(block.under?.[k] ?? [])]));
/** The boxes of the checklists in an answer, in the order they are drawn: { done, text } each. */
export const boxesOf = source => boxesIn(parseMarkdown(source, { rich: true }));
const BOX = /^([ \t]*(?:[-*+•]|\d{1,9}[.)])[ \t]+\[)[ xX](\](?:\s|$))/;
/**
 * TICK-1: the same answer with its nth box ticked or open, or null. Only a mark
 * between two brackets changes, and only when it reads as exactly that change.
 */
export function tickTask(source, n, done) {
  const lines = String(source ?? "").split("\n"), want = boxesOf(source).map(box => box.done);
  if (n in want) want[n] = done; else return null;
  // The nth line with a box is nearly always the one. Not when one stands in a code block.
  const boxes = lines.flatMap((line, at) => BOX.test(line) ? [at] : []);
  for (const at of [boxes[n], ...boxes.slice(n + 1)]) {
    if (at === undefined) break;
    const next = lines.map((line, i) => i === at ? line.replace(BOX, `$1${done ? "x" : " "}$2`) : line).join("\n"), got = boxesOf(next);
    if (got.length === want.length && got.every((box, i) => box.done === want[i])) return next;
  }
  return null;
}

/** The same for blocks of parseMarkdown: one element each. */
export function renderBlocks(doc, blocks, options = {}) {
  const fragment = doc.createDocumentFragment();
  for (const block of blocks) {
    let node;
    switch (block.type) {
      case "para": node = doc.createElement("p"); if (isLabel(plainWords(block.inline))) node.className = "md-heading md-label"; appendInline(doc, node, block.inline, options); break;
      case "heading": node = doc.createElement("h" + Math.min(6, block.level + 2)); node.className = plainWords(block.inline).length > 34 ? "md-heading md-long" : "md-heading"; appendInline(doc, node, block.inline, options); break;
      case "rule": node = doc.createElement("hr"); break;
      case "quote": node = doc.createElement("blockquote"); appendInline(doc, node, block.inline, options); break;
      case "list": {
        node = doc.createElement(block.ordered ? "ol" : "ul");
        if (block.ordered && block.start !== 1) node.start = block.start;
        block.items.forEach((item, k) => {
          const li = doc.createElement("li");
          const task = block.tasks?.[k];
          if (task === true || task === false) {
            li.className = "md-task";
            const box = doc.createElement("input"), n = options.boxes ? options.boxes.count++ : -1;
            box.type = "checkbox"; box.checked = task;
            // Where nobody keeps the tick it is a shown state, not a control.
            if (options.onTick && n >= 0) {
              box.setAttribute("aria-label", plainWords(item)); box.setAttribute("translate", "no");
              box.addEventListener("change", () => { if (options.onTick(n, box.checked) === false) box.checked = !box.checked; });
            } else { box.disabled = true; box.setAttribute("aria-label", task ? "Done" : "Not done"); }
            li.append(box);
          }
          appendInline(doc, li, item, options);
          if (block.under?.[k].length) li.append(renderBlocks(doc, block.under[k], options));
          node.append(li);
        });
        if (block.tasks) node.className = "md-tasks";
        break;
      }
      case "table": {
        // The wrapper scrolls sideways on a phone instead of squeezing
        // every column into the message width.
        node = doc.createElement("div"); node.className = "md-table";
        // Labelled by its own headers so a screen reader (and the tab
        // order) can tell one table from the next in a long answer.
        const headText = block.head.map(plainWords).filter(Boolean).join(", ");
        node.setAttribute("role", "region");
        node.setAttribute("aria-label", headText ? `Table: ${headText}` : "Table");
        node.tabIndex = 0;
        const table = doc.createElement("table");
        // A column with sentences in it keeps room for some words on a line. The table scrolls
        // sideways anyway, and squeezed to a word a line it would make every row tall and empty.
        const wordy = block.head.map((_, col) => block.rows.some(row => plainWords(row[col] ?? []).length > 24));
        // What a row is about stays in sight while a table of many columns is pushed sideways.
        if (block.head.length > 3 && !wordy[0]) table.className = "md-pinned";
        // Prices and amounts stand under each other, the last digits in one line. The first column names the row.
        const numbers = block.head.map((_, col) => col > 0 && !block.aligns[col] && block.rows.some(row => row[col]?.length) && block.rows.every(row => !row[col]?.length || isAmount(plainWords(row[col]))));
        const cell = (tag, spans, col) => {
          const c = doc.createElement(tag);
          if (block.aligns[col]) c.style.textAlign = block.aligns[col];
          if (numbers[col]) c.className = "md-number"; else if (wordy[col]) c.className = "md-wordy";
          if (tag === "th") c.scope = "col";
          appendInline(doc, c, spans, options);
          return c;
        };
        const thead = doc.createElement("thead"); const hr = doc.createElement("tr");
        block.head.forEach((spans, col) => hr.append(cell("th", spans, col)));
        thead.append(hr); table.append(thead);
        const tbody = doc.createElement("tbody");
        for (const row of block.rows) {
          const tr = doc.createElement("tr");
          row.forEach((spans, col) => tr.append(cell("td", spans, col)));
          tbody.append(tr);
        }
        table.append(tbody); node.append(table);
        if (block.omitted || block.droppedCells) {
          const note = doc.createElement("p"); note.className = "md-table-note";
          const parts = [];
          if (block.omitted) parts.push(`${block.omitted} more ${block.omitted === 1 ? "row" : "rows"} not shown.`);
          if (block.droppedCells) parts.push(`${block.droppedCells} extra ${block.droppedCells === 1 ? "cell" : "cells"} not shown.`);
          note.textContent = parts.join(" ");
          node.append(note);
        }
        break;
      }
      case "code": {
        node = doc.createElement("div"); node.className = block.diagram ? "md-code md-diagram" : "md-code";
        const bar = doc.createElement("div"); bar.className = "md-code-bar";
        const lang = doc.createElement("span"); lang.textContent = block.lang || "text";
        bar.append(lang);
        if (options.onCopy) {
          const copy = doc.createElement("button");
          copy.type = "button"; copy.className = "md-code-copy"; copy.textContent = "Copy";
          copy.setAttribute("aria-label", `Copy ${block.lang || "code"} block`);
          copy.addEventListener("click", () => options.onCopy(block.text, copy));
          bar.append(copy);
          // WORKSHOP-1: `options.onRun(text, lang)` returns a runner or null.
          const start = options.onRun?.(block.text, block.lang);
          if (start) { const run = doc.createElement("button"); run.type = "button"; run.className = "md-code-copy"; run.textContent = "Run"; run.setAttribute("aria-label", "Run this in the Workshop"); run.addEventListener("click", start); bar.append(run); }
        }
        const pre = doc.createElement("pre"); const code = doc.createElement("code");
        code.textContent = block.text; pre.append(code);
        if (!block.diagram) colourCode(code, block.text, block.lang.toLowerCase(), lang);
        node.append(bar, pre);
        break;
      }
      case "math": {
        // While she still writes it, a formula is shown as words.
        node = doc.createElement("div"); node.className = "md-formula"; node.tabIndex = 0;
        node.setAttribute("role", "group"); node.setAttribute("aria-label", "Formula");
        if (block.open) node.textContent = block.text; else node.append(formulaNode(doc, { ...block, display: true }));
        break;
      }
      default: continue;
    }
    fragment.append(node);
  }
  return fragment;
}
