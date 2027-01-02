// APP-CHAT-MD-1: answers are parsed to plain data and built with
// createElement/textContent only. These tests pin the parse and the
// "never HTML" property.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { demoteLatex, isAmount, isLabel, parseInline, parseMarkdown, parseRich } from "../ui/markdown.mjs";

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
  assert.match(app, /if\(m\.role==="user"\|\|m\.plain\) text\.textContent=m\.content;/);
  assert.match(app, /renderMarkdown\(document,herWords\(m\),/);
});

// ANSWER-LOOK-1: the rich reading, for the screen.
const words = pieces => pieces.map(p => p.text ?? words(p.inside)).join("");

test("points under points stay under them, with their own code and tables", () => {
  const [list, after] = parseMarkdown("- pot\n- dish\n  - 60 cm\n  - matte\n- time\n\nDone.");
  assert.deepEqual(list.items.map(words), ["pot", "dish", "time"]);
  assert.deepEqual(list.under.map(u => u.length), [0, 1, 0]);
  assert.deepEqual(list.under[1][0].items.map(words), ["60 cm", "matte"]);
  assert.equal(after.type, "para");
  const [steps] = parseMarkdown("1. Install it:\n   ```sh\n   npm i\n     --quiet\n   ```\n2. Run it\n\n   - once\n   - twice\n\n3. Rest");
  assert.deepEqual(steps.items.map(words), ["Install it:", "Run it", "Rest"]);
  assert.deepEqual(steps.under[0], [{ type: "code", lang: "sh", text: "npm i\n  --quiet" }]);
  assert.equal(steps.under[1][0].items.length, 2);
  assert.equal("under" in parseMarkdown("- a\n- b")[0], false, "a flat list is unchanged");
  // Numbers after bullets are a new list, and a half-written point is still a point.
  assert.deepEqual(parseMarkdown("1. a\n- b\n2. c").map(b => [b.ordered, b.start]), [[true, 1], [false, 1], [true, 2]]);
  assert.equal(parseMarkdown("- a\n  - ")[0].type, "list");
});

test("deep nesting and long unclosed marks end quickly", () => {
  const deep = Array.from({ length: 300 }, (_, k) => " ".repeat(k * 2) + "- x").join("\n");
  const started = performance.now();
  assert.equal(parseMarkdown(deep, { rich: true })[0].type, "list");
  for (const mark of ["*a ", "_a ", "[a", "$a ", "**a ", "`a ", "![", "\\["]) parseMarkdown(mark.repeat(3000), { rich: true });
  assert.ok(performance.now() - started < 3000, `took ${Math.round(performance.now() - started)} ms`);
});

test("rich: bold holds italic, code and formulas; names with underscores stay whole", () => {
  assert.deepEqual(parseRich("**a *b* `c*` $x^2$** snake_case_name 2 * 3 * 4"), [
    { type: "strong", inside: [{ type: "text", text: "a " }, { type: "em", inside: [{ type: "text", text: "b" }] }, { type: "text", text: " " },
      { type: "code", text: "c*" }, { type: "text", text: " " }, { type: "math", tex: "x^2", display: false, text: "x²" }] },
    { type: "text", text: " snake_case_name 2 * 3 * 4" }]);
  assert.deepEqual(parseRich("***both***")[0].inside[0].type, "em");
  // The same mark inside itself: the reader must come back out of it.
  assert.equal(words(parseRich("**a __b *c _d_ e* f__ g** [x [**y**](https://b.example)](https://a.example) tail")).endsWith(" tail"), true);
  assert.deepEqual(parseRich("**open"), [{ type: "text", text: "**open" }]);
  assert.deepEqual(parseRich("C:\\Users\\me and 5 \\* 3"), [{ type: "text", text: "C:\\Users\\me and 5 * 3" }]);
});

test("rich: formulas are found, money is not", () => {
  for (const money of ["it costs $5 and $10", "between $5-$10", "$5/month and 10$", "$HOME/bin and $PATH", "cost \\$5 exactly"])
    assert.ok(parseRich(money).every(p => p.type === "text"), money);
  assert.deepEqual(parseRich("so $x$ is \\(y_1\\)").map(p => p.type), ["text", "math", "text", "math"]);
  const blocks = parseMarkdown("The time is\n\\[\nt = \\frac{Q}{P}\n\\]\n\n$$\na\n- b\n$$\n\\begin{align}\na &= b\n\\end{align}", { rich: true });
  assert.deepEqual(blocks.map(b => [b.type, b.tex]), [["para", undefined], ["math", "t = \\frac{Q}{P}"], ["math", "a\n- b"], ["math", "\\begin{align}\na &= b\n\\end{align}"]]);
  assert.equal(blocks[1].text, "t = (Q)/(P)");
  // Half written: words for now. Never closed before a gap: not a formula.
  assert.deepEqual(parseMarkdown("$$\nx = \\frac{1}{2}", { rich: true }), [{ type: "math", tex: "x = \\frac{1}{2}", text: "x = (1)/(2)", open: true }]);
  assert.equal(parseMarkdown("$$ is a lot\n\nof money", { rich: true })[0].type, "para");
});

test("rich: a link shows its words and keeps its address; anything but the web stays words", () => {
  assert.deepEqual(parseRich("See [the **docs**](https://en.wikipedia.org/wiki/Mercury_(planet)) now"), [
    { type: "text", text: "See " },
    { type: "link", url: "https://en.wikipedia.org/wiki/Mercury_(planet)", inside: [{ type: "text", text: "the " }, { type: "strong", inside: [{ type: "text", text: "docs" }] }] },
    { type: "text", text: " now" }]);
  for (const other of ["[x](javascript:alert(1))", "[x](file:///etc/passwd)", "[1] and (see)", "[a]"]) assert.ok(parseRich(other).every(p => p.type === "text"), other);
});

test("a table of many columns keeps its first one in sight, and sentences in it keep room", () => {
  const code = readFileSync(new URL("../ui/markdown.mjs", import.meta.url), "utf8"), look = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8"), home = readFileSync(new URL("../ui/olympus.css", import.meta.url), "utf8");
  assert.match(code, /block\.head\.length > 3 && !wordy\[0\]/);
  assert.match(look, /\.md-pinned :is\(th,td\):first-child\{position:sticky;left:0/);
  // Opaque in every row, or what slides under it shows through.
  assert.match(home, /\.md-pinned tr :is\(th,td\):first-child\{background:#[0-9a-f]{6}\}/);
  assert.match(look, /\.md-wordy\{min-width:min\(16em,58vw\)\}/);
});

test("rich: an address written out is a link too, without what ends the sentence", () => {
  const links = text => { const all = []; const walk = pieces => { for (const p of pieces) { if (p.type === "link") all.push(p.url); if (p.inside) walk(p.inside); } }; walk(parseRich(text)); return all; };
  assert.deepEqual(parseRich("Read https://example.com/a_b_c, please."), [{ type: "text", text: "Read " },
    { type: "link", url: "https://example.com/a_b_c", inside: [{ type: "text", text: "https://example.com/a_b_c" }] }, { type: "text", text: ", please." }]);
  for (const [text, want] of [["(see https://en.wikipedia.org/wiki/Mercury_(planet))", "https://en.wikipedia.org/wiki/Mercury_(planet)"], ["(https://example.com)", "https://example.com"],
    ["<https://example.com/x?a=1&b=2>", "https://example.com/x?a=1&b=2"], ["**https://example.com/x**", "https://example.com/x"], ["at http://example.com.", "http://example.com"], ["“https://example.com/x”", "https://example.com/x"]]) assert.deepEqual(links(text), [want], text);
  // Once inside a link, and never in code or in something that is no address.
  assert.deepEqual(links("[https://example.com/x](https://example.com/x)"), ["https://example.com/x"]);
  for (const none of ["`https://example.com`", "https://", "https://localhost", "xhttps://example.com", "http and https: both"]) assert.deepEqual(links(none), [], none);
});

test("formulas and code are drawn by engines that come with the app, without HTML from the model", () => {
  const look = readFileSync(new URL("../ui/answer-type.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(look, /innerHTML|outerHTML|insertAdjacentHTML|DOMParser|https?:/);
  assert.match(look, /trust: false/);
  for (const file of ["katex/katex.min.js", "katex/katex.min.css", "katex/LICENSE", "highlight/highlight.min.js", "highlight/LICENSE"])
    assert.ok(readFileSync(new URL("../ui/vendor/" + file, import.meta.url)).length > 500, file);
  const css = readFileSync(new URL("../ui/vendor/katex/katex.min.css", import.meta.url), "utf8");
  for (const [, font] of css.matchAll(/url\(([^)]+)\)/g)) assert.ok(readFileSync(new URL("../ui/vendor/katex/" + font, import.meta.url)).length > 1000, font);
});

test("ANSWER-STARS-1: an amount in a table is told from words and times", () => {
  for (const amount of ["18 €", "$1,200.50", "45%", "12 kg", "-3", "~20", "1.050 g", "7", "21 °C"]) assert.ok(isAmount(amount), amount);
  for (const words of ["2 hours", "8:30", "all day", "3 to 5", "2026-12-31", "", "free", "40 cm wide"]) assert.ok(!isAmount(words), words);
});

test("ANSWER-STARS-1: a short line that names what follows is a heading, a sentence is not", () => {
  for (const label of ["Morning:", "What you need:", "Red flags:", "Zutaten:", "Вечер:"]) assert.ok(isLabel(label), label);
  for (const words of ["Here are a few tips:", "Morning", "Note: wait:", "8:", "First, mix:", "Yes.\nMorning:", "It is:\n"]) assert.ok(!isLabel(words), words);
});

test("powers and small figures read as such where a formula is plain text", () => {
  for (const [tex, want] of [["r^2", "r²"], ["x^{n+1}", "xⁿ⁺¹"], ["10^{-3}", "10⁻³"], ["10^{12}", "10¹²"], ["H_2O", "H₂O"], ["x^{a+b}", "x^(a+b)"], ["a_{ij}", "a_ij"], ["a_i", "a_i"], ["e^x", "e^x"]]) assert.equal(demoteLatex(`$${tex}$`), want);
});
