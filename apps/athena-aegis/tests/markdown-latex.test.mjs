// APP-CHAT-MD-3: Qwen answers math in LaTeX ($$...$$, $...$, \times,
// \frac{}{}); the safe-subset renderer has no math engine, so the raw
// markup reached the owner's screen as noise. These tests pin the
// demotion to readable plain text and the guards that keep currency,
// code spans, fences and streaming drafts untouched.
import test from "node:test";
import assert from "node:assert/strict";
import { parseInline, parseMarkdown } from "../ui/markdown.mjs";

const text = s => [{ type: "text", text: s }];

test("display math $$...$$ demotes to readable text", () => {
  assert.deepEqual(parseInline("$$17 \\times 23 = 391$$"), text("17 × 23 = 391"));
});

test("multi-line display math demotes across the paragraph", () => {
  const blocks = parseMarkdown("$$\n17 \\times 23 = 391\n$$");
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, "para");
  assert.equal(blocks[0].inline[0].text, "17 × 23 = 391");
});

test("inline $...$ demotes; currency stays literal", () => {
  assert.deepEqual(parseInline("the sum $17 \\times 23$ is 391"), text("the sum 17 × 23 is 391"));
  assert.deepEqual(parseInline("it costs $5 and $10"), text("it costs $5 and $10"));
  assert.deepEqual(parseInline("a $20 bill and $30 more"), text("a $20 bill and $30 more"));
});

test("common LaTeX commands become readable symbols", () => {
  assert.deepEqual(parseInline("$\\frac{1}{2} + \\sqrt{4}$"), text("(1)/(2) + √(4)"));
  assert.deepEqual(parseInline("$x \\neq y$"), text("x ≠ y"));
  assert.deepEqual(parseInline("$\\left(x+1\\right)$"), text("(x+1)"));
  assert.deepEqual(parseInline("$\\alpha + \\beta$"), text("α + β"));
});

test("code spans and fences keep math literal", () => {
  assert.deepEqual(parseInline("write `$x$` literally"), [
    { type: "text", text: "write " }, { type: "code", text: "$x$" }, { type: "text", text: " literally" },
  ]);
  const blocks = parseMarkdown("```tex\n$$x \\times y$$\n```");
  assert.deepEqual(blocks[0], { type: "code", lang: "tex", text: "$$x \\times y$$" });
});

test("an escaped \\$ stays a literal dollar", () => {
  assert.deepEqual(parseInline("cost \\$5 exactly"), text("cost $5 exactly"));
});

test("an unclosed $$ (streaming draft) stays literal", () => {
  assert.deepEqual(parseInline("draft $$17 \\times"), text("draft $$17 \\times"));
});

test("math inside headings and list items demotes too", () => {
  const blocks = parseMarkdown("## Total: $17 \\times 23$\n\n- cost $\\alpha$");
  assert.equal(blocks[0].inline[0].text, "Total: 17 × 23");
  assert.equal(blocks[1].items[0][0].text, "cost α");
});

test("text without math is untouched", () => {
  assert.deepEqual(parseInline("a **b** _c_ `d`"), [
    { type: "text", text: "a " }, { type: "strong", text: "b" }, { type: "text", text: " " },
    { type: "em", text: "c" }, { type: "text", text: " " }, { type: "code", text: "d" },
  ]);
  assert.deepEqual(parseInline("C:\\Users\\path and 2 * 3"), text("C:\\Users\\path and 2 * 3"));
});
test("arrow commands survive the \\left/\\right sizing strip", () => {
  assert.deepEqual(parseInline("$a \\rightarrow b$"), text("a \u2192 b"));
  assert.deepEqual(parseInline("$a \\leftarrow b$"), text("a \u2190 b"));
  assert.deepEqual(parseInline("$a \\leftrightarrow b$"), text("a \u2194 b"));
  assert.deepEqual(parseInline("$\\left(x+1\\right)$"), text("(x+1)"));
});

test("symbol lookup never resolves through Object.prototype", () => {
  assert.deepEqual(parseInline("$\\toString$ and $\\constructor$"), text("toString and constructor"));
});

test("math inside bold demotes; code still stays literal", () => {
  assert.deepEqual(parseInline("**$17 \\times 23$**"), [{ type: "strong", text: "17 \u00d7 23" }]);
  assert.deepEqual(parseInline("`$17 \\times 23$`"), [{ type: "code", text: "$17 \\times 23$" }]);
});

test("the escaped-dollar sentinel cannot rewrite real characters", () => {
  assert.deepEqual(parseInline("a\u0000b \\$5 and $x$"), text("a\u0000b $5 and x"));
});

test("braced commands nested inside \\frac braces demote fully (CHAT-MD-3b)", () => {
  assert.deepEqual(parseInline("$\\frac{\\sqrt{2}}{2}$"), text("(√(2))/(2)"));
  assert.deepEqual(parseInline("$\\frac{\\text{m}}{\\sqrt{4}}$"), text("(m)/(√(4))"));
});

test("\\dfrac and \\tfrac demote like \\frac (CHAT-MD-3b)", () => {
  assert.deepEqual(parseInline("$\\dfrac{3}{4}$"), text("(3)/(4)"));
  assert.deepEqual(parseInline("$\\tfrac{1}{2}$"), text("(1)/(2)"));
});

test("\\binom and nth-root \\sqrt demote instead of leaving braces (CHAT-MD-3b)", () => {
  assert.deepEqual(parseInline("$\\binom{n}{k}$"), text("(n choose k)"));
  assert.deepEqual(parseInline("$\\sqrt[3]{8}$"), text("√[3](8)"));
});

test("capital Greek commands demote to their letters (CHAT-MD-3b)", () => {
  assert.deepEqual(parseInline("$\\Omega + \\Gamma$"), text("Ω + Γ"));
});

test("code nested inside bold stays literal while math beside it demotes", () => {
  assert.deepEqual(parseInline("**`$x$` and $y \\times z$**"),
    [{ type: "strong", text: "`$x$` and y \u00d7 z" }]);
});
