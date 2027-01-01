// APP-CHAT-MD-2 follow-up (merged PR #133 review, 2026-12-16):
// speech must read the SAME parsed blocks the screen shows. The old
// spoken-table pass re-parsed raw lines loosely: any line containing
// a pipe became a "table row", empty cells vanished (shifting later
// values under the wrong header), task boxes and strikethrough were
// dropped silently, and a row wider than the header lost cells with
// no note. These tests pin the shared-parser behaviour red-first.
import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown, renderMarkdown } from "../ui/markdown.mjs";
import { speechText } from "../ui/voice.mjs";

const text = spans => spans.map(s => s.text).join("");

test("prose pipes are not tables when spoken", () => {
  const { text: spoken } = speechText("Use a | b, or run `ls | wc` first.");
  assert.equal(spoken, "Use a | b, or run ls | wc first.");
});

test("a one-column table is spoken as a table, delimiter never read", () => {
  const { text: spoken } = speechText("| Model |\n|---|\n| Qwen |");
  assert.equal(spoken, "Model. Qwen.");
});

test("an empty table cell is spoken as blank, never shifted away", () => {
  const { text: spoken } = speechText("| A | B | C |\n|---|--|--|\n| 1 |  | 3 |");
  assert.equal(spoken, "1. B: blank. C: 3.");
  assert.equal(speechText("| Item | Price |\n|---|---|\n| Eggs | |").text, "Item, Price. Eggs: blank.");
});

// TABLE-ALOUD-1: a listener has no columns to look down, so each value comes with its column's name.
test("a table is read row by row, each value with the name of its column", () => {
  const plan = "| Day | Exercise | Sets |\n|---|---|---|\n| **Monday** | Squats, slow | 3 |\n| Wednesday | Push-ups | 4 |";
  assert.equal(speechText(plan).text, "Monday. Exercise: Squats, slow. Sets: 3. Wednesday. Exercise: Push-ups. Sets: 4.");
  // Two columns are a name and its value; the two headings are said once.
  assert.equal(speechText("| Item | Price |\n|---|---|\n| Milk | $2.50 |\n| Eggs: | $3 |").text, "Item, Price. Milk: $2.50. Eggs: $3.");
  // A column with no name has nothing to be called by.
  assert.equal(speechText("| | Mon | Tue |\n|---|---|---|\n| Rain | 20% | 60% |").text, "Rain. Mon: 20%. Tue: 60%.");
  assert.equal(speechText("| City | | High |\n|---|---|---|\n| Oslo | cold | 3 |").text, "Oslo. cold. High: 3.");
  // TABLE-ALOUD-2: the line that leads into a table ends there. With its colon kept, the name of the
  // first row was heard as the end of that sentence ("…in a three-column table: Size.").
  assert.equal(speechText("Here it is:\n\n| A | B | C |\n|---|---|---|\n| 1 | 2 | 3 |\n\nThat is all.").text, "Here it is. 1. B: 2. C: 3. That is all.");
  assert.equal(speechText("Here are the sizes in a three-column table:\n\n| Size | Car | Van |\n|---|---|---|\n| Small | 4 m | 5 m |").text, "Here are the sizes in a three-column table. Small. Car: 4 m. Van: 5 m.");
  assert.equal(speechText("Prices :\n| Item | Price |\n|---|---|\n| Tea | $3 |").text, "Prices. Item, Price. Tea: $3.");
  // A colon before a list or before more words stays: there it leads into what follows.
  assert.equal(speechText("You need:\n\n- eggs\n- milk").text, "You need: eggs. milk.");
  assert.equal(speechText("Note: see the table.\n\n| A | B |\n|---|---|\n| 1 | 2 |").text, "Note: see the table. A, B. 1: 2.");
});

test("task state and strikethrough survive into speech", () => {
  const { text: spoken } = speechText("- [x] sent\n- [ ] draft\n1. [ ] ordered\n\n~~old~~ new");
  assert.match(spoken, /done: sent/);
  assert.match(spoken, /not done: draft/);
  assert.match(spoken, /not done: ordered/);
  assert.doesNotMatch(spoken, /\[ \]|\[x\]|~~/);
  assert.match(spoken, /struck through: old/);
  assert.ok(spoken.indexOf("struck through: old") < spoken.indexOf("new"));
});

test("strikethrough inside inline code stays literal, not struck", () => {
  const { text: spoken } = speechText("Type `~~x~~` literally.");
  assert.equal(spoken, "Type ~~x~~ literally.");
});

test("cells past the header width are counted, in parse and in speech", () => {
  const [table] = parseMarkdown("a | b\n--|--\n1 | 2 | 3 | 4");
  assert.equal(table.type, "table");
  assert.equal(table.droppedCells, 2);
  const { text: spoken } = speechText("a | b\n--|--\n1 | 2 | 3 | 4");
  assert.match(spoken, /2 extra cells not shown/);
});

test("a block line directly under a table is itself, not a row", () => {
  const blocks = parseMarkdown("| a | b |\n|--|--|\n| 1 | 2 |\n# Next | section");
  assert.deepEqual(blocks.map(b => b.type), ["table", "heading"]);
  const blocks2 = parseMarkdown("| a | b |\n|--|--|\n| 1 | 2 |\n- item | x");
  assert.deepEqual(blocks2.map(b => b.type), ["table", "list"]);
});

test("a heading or bullet whose next line is a delimiter is not a table", () => {
  assert.deepEqual(parseMarkdown("# a | b\n--|--").map(b => b.type), ["heading", "para"]);
  assert.deepEqual(parseMarkdown("- a | b\n--|--").map(b => b.type), ["list", "para"]);
});

test("strikethrough nested in bold is still marked when spoken", () => {
  assert.equal(speechText("**~~old~~** new").text, "struck through: old new");
  assert.equal(speechText("~~`code`~~ new").text, "struck through: code new");
});

test("a quote line under a table is a quote, and the render states dropped cells", () => {
  const blocks = parseMarkdown("| a | b |\n|--|--|\n| 1 | 2 |\n> note | x");
  assert.deepEqual(blocks.map(b => b.type), ["table", "quote"]);
  const make = tag => ({
    tag, children: [], attrs: {}, style: {}, className: "", textContent: "",
    append(...nodes) { this.children.push(...nodes); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener() {},
  });
  const doc = {
    createElement: make,
    createTextNode: t => ({ tag: "#text", textContent: t, children: [] }),
    createDocumentFragment: () => make("#fragment"),
  };
  const frag = renderMarkdown(doc, "a | b\n--|--\n1 | 2 | 3");
  const wrap = frag.children[0];
  const note = wrap.children.find(c => c.className === "md-table-note");
  assert.equal(note.textContent, "1 extra cell not shown.");
});

test("a link with formatted text is spoken as its text, never the raw url", () => {
  // Review finding on this slice: parseInline splits a formatted
  // link across spans, so per-span reduction leaked [text](url).
  assert.equal(speechText("See [**bold link**](https://example.com) now.").text,
    "See bold link now.");
  assert.equal(speechText("See [the docs](https://example.com) now.").text,
    "See the docs now.");
});

test("underscores and hashes inside ordinary words survive into speech", () => {
  assert.equal(speechText("use snake_case_name and C# here").text,
    "use snake_case_name and C# here");
  assert.equal(speechText("~~file_name~~ stays").text,
    "struck through: file_name stays");
});

test("dropped cells are counted in rows past the row cap too", () => {
  const rows = Array.from({ length: 205 }, () => "1 | 2 | 3");
  const [table] = parseMarkdown("a | b\n--|--\n" + rows.join("\n"));
  assert.equal(table.rows.length, 200);
  assert.equal(table.omitted, 5);
  assert.equal(table.droppedCells, 205);
});

test("a heading ends its sentence before the next block is spoken", () => {
  assert.equal(speechText("# Title\n\nBody text").text, "Title. Body text");
});

test("an empty task is still a task", () => {
  const [list] = parseMarkdown("- [ ]");
  assert.deepEqual(list.tasks, [false]);
  assert.deepEqual(list.items.map(text), [""]);
});

test("table regions are labelled by their headers, not all 'Table'", () => {
  const make = tag => ({
    tag, children: [], attrs: {}, style: {}, className: "", textContent: "",
    append(...nodes) { this.children.push(...nodes); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener() {},
  });
  const doc = {
    createElement: make,
    createTextNode: t => ({ tag: "#text", textContent: t, children: [] }),
    createDocumentFragment: () => make("#fragment"),
  };
  const frag = renderMarkdown(doc, "| Model | Size |\n|--|--|\n| Qwen | 4B |");
  assert.equal(frag.children[0].attrs["aria-label"], "Table: Model, Size");
});

test("a star on the telephone and number one are no markup", () => {
  for (const [written, said] of [["Dial *67 first.", "Dial star 6 7 first."], ["Press *69 or #2.", "Press star 6 9 or #2."], ["#1 dad", "#1 dad"], ["# 1 thing", "1 thing"], ["### Steps", "Steps"], ["*12* and *34*", "12 and 34"], ["* 20 eggs", "20 eggs"]]) assert.equal(speechText(written).text.replace(/\.$/, ""), said.replace(/\.$/, ""), written);
});
