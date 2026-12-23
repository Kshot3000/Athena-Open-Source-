// APP-CHAT-MD-2: tables, strikethrough and task lists in Athena's
// answers. Parse rules are pinned here, and the render is checked on a
// tiny stand-in DOM so the "createElement/textContent only" rule holds
// for the new blocks too.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseInline, parseMarkdown, renderMarkdown, splitTableRow, tableAlignments, TABLE_LIMITS } from "../ui/markdown.mjs";

const text = spans => spans.map(s => s.text).join("");

test("a GitHub-style table becomes a table block with alignments", () => {
  const blocks = parseMarkdown([
    "Compare:", "", "| Model | Size | Speed |", "|:--|--:|:-:|", "| Qwen3.5 | **4B** | fast |", "| Qwen3.8 | 27B |", "", "After.",
  ].join("\n"));
  assert.deepEqual(blocks.map(b => b.type), ["para", "table", "para"]);
  const table = blocks[1];
  assert.deepEqual(table.aligns, ["left", "right", "center"]);
  assert.deepEqual(table.head.map(text), ["Model", "Size", "Speed"]);
  assert.deepEqual(table.rows[0][1], [{ type: "strong", text: "4B" }]);
  // A short row is padded to the header width; a long one is cut.
  assert.deepEqual(table.rows[1].map(text), ["Qwen3.8", "27B", ""]);
  assert.equal(table.omitted, 0);
});

test("outer pipes are optional and a table can follow a paragraph line directly", () => {
  const blocks = parseMarkdown("Here it is\na | b\n--- | ---\n1 | 2\n3 | 4 | 5");
  assert.deepEqual(blocks.map(b => b.type), ["para", "table"]);
  assert.deepEqual(blocks[1].rows.map(r => r.map(text)), [["1", "2"], ["3", "4"]]);
});

test("escaped pipes and pipes inside code stay in their cell", () => {
  assert.deepEqual(splitTableRow("| `a|b` | x \\| y |"), ["`a|b`", "x | y"]);
  assert.deepEqual(splitTableRow("| `open | x |"), ["`open", "x"]);
  assert.deepEqual(splitTableRow("a|b"), ["a", "b"]);
});

test("things that only look like tables stay what they were", () => {
  assert.equal(tableAlignments("---"), null, "a bare rule is not a delimiter row");
  assert.equal(tableAlignments("| a | b |"), null);
  assert.deepEqual(tableAlignments("| --- | :---: |"), ["", "center"]);
  // Header and delimiter widths must agree.
  assert.deepEqual(parseMarkdown("a | b | c\n--- | ---\n1 | 2").map(b => b.type), ["para"]);
  // A rule under a sentence is still a rule.
  assert.deepEqual(parseMarkdown("one\n\n---").map(b => b.type), ["para", "rule"]);
  // While streaming, a header without its delimiter row is just text.
  assert.deepEqual(parseMarkdown("| a | b |\n| -").map(b => b.type), ["para"]);
});

test("tables are bounded: extra columns are refused, extra rows counted", () => {
  const wide = Array.from({ length: TABLE_LIMITS.maxColumns + 1 }, () => "---").join("|");
  assert.equal(tableAlignments(wide), null);
  const rows = Array.from({ length: TABLE_LIMITS.maxRows + 3 }, (_, i) => `${i} | x`);
  const [table] = parseMarkdown(["n | v", "--|--", ...rows].join("\n"));
  assert.equal(table.rows.length, TABLE_LIMITS.maxRows);
  assert.equal(table.omitted, 3);
});

test("strikethrough becomes a del span; single tildes stay text", () => {
  assert.deepEqual(parseInline("~~old~~ new"), [{ type: "del", text: "old" }, { type: "text", text: " new" }]);
  assert.deepEqual(parseInline("about ~5 or ~6"), [{ type: "text", text: "about ~5 or ~6" }]);
});

test("task items keep their box state beside ordinary items", () => {
  const [list] = parseMarkdown("- [ ] draft\n- [x] sent\n- note");
  assert.deepEqual(list.tasks, [false, true, null]);
  assert.deepEqual(list.items.map(text), ["draft", "sent", "note"]);
  const [plain] = parseMarkdown("- a\n- b");
  assert.equal("tasks" in plain, false, "ordinary lists are unchanged");
});

// A stand-in DOM: just enough of createElement/textContent to render.
function fakeDoc() {
  const make = tag => ({
    tag, children: [], attrs: {}, style: {}, className: "", textContent: "",
    append(...nodes) { this.children.push(...nodes); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener() {},
  });
  return {
    createElement: make,
    createTextNode: t => ({ tag: "#text", textContent: t, children: [] }),
    createDocumentFragment: () => make("#fragment"),
  };
}
const find = (node, tag, out = []) => { if (node.tag === tag) out.push(node); for (const c of node.children || []) find(c, tag, out); return out; };
const flat = node => node.tag === "#text" ? node.textContent : (node.children.length ? node.children.map(flat).join("") : node.textContent);

test("tables render as a scrollable, labelled region with header cells", () => {
  const frag = renderMarkdown(fakeDoc(), "| a | b |\n|:-|-:|\n| <b>x</b> | ~~y~~ |");
  const [wrap] = frag.children;
  assert.equal(wrap.className, "md-table");
  assert.equal(wrap.attrs.role, "region");
  const ths = find(wrap, "th");
  assert.deepEqual(ths.map(flat), ["a", "b"]);
  assert.equal(ths[0].scope, "col");
  assert.equal(ths[1].style.textAlign, "right");
  const tds = find(wrap, "td");
  assert.equal(flat(tds[0]), "<b>x</b>", "cell text stays literal");
  assert.equal(find(tds[1], "del").length, 1);
});

test("task boxes render disabled where nobody keeps the tick", () => {
  const frag = renderMarkdown(fakeDoc(), "- [x] done\n- [ ] open");
  const [list] = frag.children;
  assert.equal(list.className, "md-tasks");
  const boxes = find(list, "input");
  assert.deepEqual(boxes.map(b => [b.type, b.disabled, b.checked]), [["checkbox", true, true], ["checkbox", true, false]]);
});

test("the new blocks keep Athena's theme: no purple, no fire, no Aegis red", () => {
  const css = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8");
  const start = css.indexOf("APP-CHAT-MD-2");
  const block = css.slice(start, css.indexOf(".md-table-note", start) + 200);
  assert.ok(start > 0);
  assert.doesNotMatch(block, /#b91c1c|purple|violet|#a855f7|#ff6a4d|orange/i);
});

test("spoken answers read a table row by row, never the |---| line", async () => {
  const { speechText } = await import("../ui/voice.mjs");
  const { text } = speechText("Here:\n\n| Model | Size |\n|:--|--:|\n| Qwen3.5 | 4B |\n\n- [x] ~~old~~ new");
  // Speech comes from the parsed blocks: the task state and the
  // strikethrough are spoken, not silently dropped.
  // TABLE-ALOUD-1: with two columns a row is its name and its value.
  assert.equal(text, "Here: Model, Size. Qwen3.5: 4B. done: struck through: old new.");
  assert.doesNotMatch(text, /\||---|~~|\[x\]/);
});
