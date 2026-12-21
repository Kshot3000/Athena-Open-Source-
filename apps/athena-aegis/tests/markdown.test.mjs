// APP-CHAT-MD-1: answers are parsed to plain data and built with
// createElement/textContent only. These tests pin the parse and the
// "never HTML" property.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseInline, parseMarkdown } from "../ui/markdown.mjs";

test("inline bold, italic and code become spans; the rest stays text", () => {
  assert.deepEqual(parseInline("a **b** _c_ `d`"), [
    { type: "text", text: "a " }, { type: "strong", text: "b" }, { type: "text", text: " " },
    { type: "em", text: "c" }, { type: "text", text: " " }, { type: "code", text: "d" },
  ]);
  assert.deepEqual(parseInline("snake_case_name and 2 * 3 * 4"), [{ type: "text", text: "snake_case_name and 2 * 3 * 4" }]);
  assert.deepEqual(parseInline("**unclosed"), [{ type: "text", text: "**unclosed" }]);
});

test("blocks: headings, lists, quotes, rules, fences and paragraphs", () => {
  const blocks = parseMarkdown([
    "## Plan", "", "Intro line", "second line", "",
    "1. First", "2. Second", "   continued", "", "- a", "* b", "",
    "> quoted", "", "---", "", "```js", "const x = '<b>';", "```", "tail",
  ].join("\n"));
  assert.deepEqual(blocks.map(b => b.type), ["heading", "para", "list", "list", "quote", "rule", "code", "para"]);
  assert.equal(blocks[0].level, 2);
  assert.equal(blocks[1].inline[0].text, "Intro line\nsecond line");
  assert.equal(blocks[2].ordered, true);
  assert.equal(blocks[2].items[1][0].text, "Second\ncontinued");
  assert.equal(blocks[3].ordered, false);
  assert.equal(blocks[3].items.length, 2);
  assert.deepEqual(blocks[6], { type: "code", lang: "js", text: "const x = '<b>';" });
});

test("numbered lists keep their start; an unclosed fence runs to the end (streaming drafts)", () => {
  assert.equal(parseMarkdown("3. c\n4. d")[0].start, 3);
  assert.deepEqual(parseMarkdown("```py\nprint(1)"), [{ type: "code", lang: "py", text: "print(1)" }]);
});

test("model text can never become HTML", () => {
  const source = readFileSync(new URL("../ui/markdown.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|DOMParser|document\.write/);
  const blocks = parseMarkdown("<img src=x onerror=alert(1)> **<script>**");
  assert.equal(blocks[0].type, "para");
  assert.equal(blocks[0].inline[0].text, "<img src=x onerror=alert(1)> ");
  assert.deepEqual(blocks[0].inline[1], { type: "strong", text: "<script>" });
});

test("the chat renders answers through the markdown module and user text literally", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /if\(m\.role==="user"\) text\.textContent=m\.content;/);
  assert.match(app, /renderMarkdown\(document,m\.content,/);
});
