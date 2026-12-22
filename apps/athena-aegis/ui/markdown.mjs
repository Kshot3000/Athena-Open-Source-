// APP-CHAT-MD-1: readable answers. Qwen answers in Markdown; the chat
// used to show the raw asterisks, hashes and fences. This module parses
// the common subset (paragraphs, headings, bullet and numbered lists,
// task lists, tables, block quotes, rules, fenced code, inline code,
// bold, italic, strikethrough) into
// plain data, and builds DOM from it with createElement/textContent
// ONLY. Model text is never interpreted as HTML, links are shown as
// text (the app never navigates on a model's say-so), and anything the
// parser does not recognise stays literal text.

import { isDiagram } from "./diagram-source.mjs";

const FENCE = /^\s{0,3}(```|~~~)\s*([\w+#.-]*)\s*$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const BULLET = /^\s{0,3}[-*+]\s+(.*)$/;
const NUMBERED = /^\s{0,3}(\d{1,9})[.)]\s+(.*)$/;
const QUOTE = /^\s{0,3}>\s?(.*)$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
// APP-CHAT-MD-2: GitHub-style tables, strikethrough and task lists.
// Qwen reaches for a table whenever it compares things; without this
// the owner got a wall of pipes and dashes.
const TABLE_DELIM_CELL = /^\s*(:?)-+(:?)\s*$/;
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

function fitRow(cells, width) {
  const row = cells.slice(0, width);
  while (row.length < width) row.push("");
  return row.map(parseInline);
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
  s = s.replace(/([_^])\{([^{}]*)\}/g, "$1$2");
  return s;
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

/** Block structure of one answer. */
export function parseMarkdown(source) {
  const lines = String(source ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let para = [];
  const flush = () => {
    if (para.length) blocks.push({ type: "para", inline: parseInline(para.join("\n")) });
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
        if (rows.length < TABLE_LIMITS.maxRows) rows.push(fitRow(raw, width));
      }
      const omitted = Math.max(0, j - (i + 2) - rows.length);
      blocks.push({ type: "table", aligns: table.aligns, head: fitRow(table.head, width), rows, omitted, droppedCells });
      i = j - 1;
      continue;
    }
    if ((m = HEADING.exec(line))) { flush(); blocks.push({ type: "heading", level: m[1].length, inline: parseInline(m[2]) }); continue; }
    if (BULLET.test(line) || NUMBERED.test(line)) {
      flush();
      const ordered = !BULLET.test(line);
      const start = ordered ? Number(NUMBERED.exec(line)[1]) : 1;
      const items = [];
      let j = i;
      for (; j < lines.length; j++) {
        const item = ordered ? NUMBERED.exec(lines[j]) : BULLET.exec(lines[j]);
        if (item) { items.push(ordered ? item[2] : item[1]); continue; }
        // An indented line continues the previous item.
        if (items.length && /^\s{2,}\S/.test(lines[j]) && !BULLET.test(lines[j]) && !NUMBERED.test(lines[j])) {
          items[items.length - 1] += "\n" + lines[j].trim(); continue;
        }
        break;
      }
      // Task items ("- [ ] todo", "- [x] done") keep their box state
      // beside the item; tasks[k] is null for an ordinary item.
      const tasks = items.map(item => { const t = TASK.exec(item); return t ? t[1] !== " " : null; });
      const texts = items.map((item, k) => tasks[k] === null ? item : TASK.exec(item)[2] ?? "");
      const list = { type: "list", ordered, start, items: texts.map(parseInline) };
      if (tasks.some(t => t !== null)) list.tasks = tasks;
      blocks.push(list);
      i = j - 1;
      continue;
    }
    if (QUOTE.test(line)) {
      flush();
      const quoted = [];
      let j = i;
      for (; j < lines.length && QUOTE.test(lines[j]); j++) quoted.push(QUOTE.exec(lines[j])[1]);
      blocks.push({ type: "quote", inline: parseInline(quoted.join("\n")) });
      i = j - 1;
      continue;
    }
    para.push(line);
  }
  flush();
  return blocks;
}

function appendInline(doc, parent, spans) {
  for (const span of spans) {
    if (span.type === "text") { parent.append(doc.createTextNode(span.text)); continue; }
    const tag = span.type === "strong" ? "strong" : span.type === "em" ? "em" : span.type === "del" ? "del" : "code";
    const node = doc.createElement(tag);
    node.textContent = span.text;
    parent.append(node);
  }
}

/**
 * Build the answer's DOM. `options.onCopy(text)` adds a Copy button to
 * each code block.
 */
export function renderMarkdown(doc, source, options = {}) {
  const fragment = doc.createDocumentFragment();
  for (const block of parseMarkdown(source)) {
    let node;
    switch (block.type) {
      case "para": node = doc.createElement("p"); appendInline(doc, node, block.inline); break;
      case "heading": node = doc.createElement("h" + Math.min(6, block.level + 2)); node.className = "md-heading"; appendInline(doc, node, block.inline); break;
      case "rule": node = doc.createElement("hr"); break;
      case "quote": node = doc.createElement("blockquote"); appendInline(doc, node, block.inline); break;
      case "list": {
        node = doc.createElement(block.ordered ? "ol" : "ul");
        if (block.ordered && block.start !== 1) node.start = block.start;
        block.items.forEach((item, k) => {
          const li = doc.createElement("li");
          const task = block.tasks?.[k];
          if (task === true || task === false) {
            // A shown state, not a control: the box cannot be ticked,
            // so Athena's answer is never edited by a stray click.
            li.className = "md-task";
            const box = doc.createElement("input");
            box.type = "checkbox"; box.disabled = true; box.checked = task;
            box.setAttribute("aria-label", task ? "Done" : "Not done");
            li.append(box, doc.createTextNode(" "));
          }
          appendInline(doc, li, item);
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
        const headText = block.head.map(spans => spans.map(s => s.text).join("")).filter(Boolean).join(", ");
        node.setAttribute("role", "region");
        node.setAttribute("aria-label", headText ? `Table: ${headText}` : "Table");
        node.tabIndex = 0;
        const table = doc.createElement("table");
        const cell = (tag, spans, col) => {
          const c = doc.createElement(tag);
          if (block.aligns[col]) c.style.textAlign = block.aligns[col];
          if (tag === "th") c.scope = "col";
          appendInline(doc, c, spans);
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
        node.append(bar, pre);
        break;
      }
      default: continue;
    }
    fragment.append(node);
  }
  return fragment;
}
