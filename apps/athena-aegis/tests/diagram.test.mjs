import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanDiagram, diagramHint, HINT_TOKENS, isDiagram, kindOf, parseDiagramRequest, repairDiagram, turnDiagram, withDiagramHint } from "../ui/diagram-source.mjs";
import { renderDiagram } from "../ui/diagram-view.mjs";
import { parseMarkdown } from "../ui/markdown.mjs";
import { speechText } from "../ui/voice.mjs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const kinds = ["flowchart", "mindmap", "sequence", "timeline", "state", "er", "class", "pie"];

test("a request for a diagram is recognised, talk about diagrams is not", () => {
  for (const [text, kind] of [
    ["draw me a diagram of how a bill becomes law", "flowchart"], ["Explain photosynthesis with a flowchart", "flowchart"], ["make a mind map about Rome", "mindmap"],
    ["show me a timeline of space flight", "timeline"], ["can you give me a pie chart of my budget", "pie"], ["turn that into a flowchart", "flowchart"],
    ["diagram the water cycle", "flowchart"], ["I need an org chart for a small bakery", "flowchart"], ["Timeline of the Apollo program", "timeline"], ["please draw a state machine for a door", "state"],
  ]) assert.equal(parseDiagramRequest(text), kind, text);
  for (const text of ["what is a sequence diagram?", "how do I read a class diagram", "draw a cat", "what does a Venn diagram show?", "write code that draws a diagram", "what timeline are we on", "", "make a list of fruit", "remind me to send the flowchart"]) assert.equal(parseDiagramRequest(text), "", text);
});

test("a change is understood only straight after a diagram, and keeps its kind", () => {
  const lastAnswer = "Here.\n\n```mermaid\nmindmap\n  root((A))\n```";
  assert.equal(parseDiagramRequest("add a branch for testing", { lastAnswer }), "mindmap");
  assert.equal(parseDiagramRequest("add a branch for testing", { lastAnswer: "Here is some text." }), "");
  assert.equal(parseDiagramRequest("write a function for that", { lastAnswer }), "");
});

test("the instruction goes on the model's copy of the newest message only", () => {
  const messages = [{ role: "user", content: "hi" }, { role: "assistant", content: "Hello." }, { role: "user", content: "draw a flowchart" }];
  const sent = withDiagramHint(messages, "flowchart");
  assert.equal(messages[2].content, "draw a flowchart");
  assert.deepEqual(sent.slice(0, 2), messages.slice(0, 2));
  assert.ok(sent[2].content.startsWith("draw a flowchart\n\n("));
  assert.equal(withDiagramHint(messages, ""), messages);
  const long = [{ role: "user", content: "x".repeat(11900) }];
  assert.equal(withDiagramHint(long, "flowchart"), long, "never pushes a message past the native limit");
  for (const kind of kinds) assert.ok(diagramHint(kind).length / 3.2 < HINT_TOKENS, `${kind} hint fits its reserve`);
});

test("every example the model is shown draws", async () => {
  for (const kind of kinds) {
    const source = /```mermaid\n([\s\S]*?)\n```\)$/.exec(diagramHint(kind))[1];
    assert.equal(kindOf(source), kind);
    const result = await renderDiagram(source);
    assert.ok(result.ok, `${kind}: ${result.reason}`);
  }
});

test("common small-model mistakes are repaired without changing the words", async () => {
  for (const [source, ...words] of [
    ["graph TD;\nA[Load model (Qwen)] --> B[Run: fast];\nB --> C[Say \"hi\"]", "Load model", "(Qwen)", "Say 'hi'"],
    ["flowchart LR\n start --> end", "start", "End"],
    ["flowchart TD\nA(Start (now)) --> B{Is it OK (y/n)?}\nB -->|yes (ok)|> C[Done]", "Start (now)", "yes (ok)"],
    ["A[One] --> B[Two]", "One", "Two"],
    ["pie title Share\n Cats : 40%\n Dogs : 60%", "Cats", "40%"],
    ["mindmap\n root((Ideas))\n  Voice (Kokoro)\n  Eyes", "Voice (Kokoro)", "Eyes"],
    ["timeline\n title Space\n - 1957 : Sputnik", ">1957<", "Sputnik"],
  ]) {
    const result = await renderDiagram(source);
    assert.ok(result.ok, `${source}\n${result.reason}`);
    const text = result.svg.replace(/<\/tspan>\s*<tspan[^>]*>/g, " ").replace(/&quot;|&#39;|&apos;/g, "'");
    for (const word of words) assert.ok(text.includes(word), `${word} missing from ${source}`);
  }
  assert.ok(repairDiagram("flowchart TD\n A --> B[ok]").includes("B[ok]"));
});

test("a diagram that cannot be read says why and is not guessed at", async () => {
  const result = await renderDiagram("flowchart TD\n A -> -> B[[[");
  assert.equal(result.ok, false);
  assert.match(result.reason, /line 2/);
});

test("an answer cannot style, script or link from a diagram", async () => {
  const hostile = "%%{init: {\"securityLevel\":\"loose\",\"themeCSS\":\"*{background:url(https://example.com/x)}\"}}%%\nflowchart TD\nA[\"<img src=x onerror=alert(1)>\"] --> B[b]\nstyle A fill:url(https://example.com/y)\nclick B href \"javascript:alert(1)\"";
  assert.doesNotMatch(cleanDiagram(hostile), /init|style A|click/);
  const { ok, svg } = await renderDiagram(hostile);
  assert.ok(ok);
  assert.doesNotMatch(svg, /<img|<script|<foreignObject|javascript:|example\.com/i);
});

test("only a finished diagram block is marked for drawing", () => {
  assert.equal(parseMarkdown("```mermaid\nflowchart TD\nA-->B\n```")[0].diagram, true);
  assert.equal(parseMarkdown("```mermaid\nflowchart TD\nA-->B")[0].diagram, undefined, "still streaming");
  assert.equal(parseMarkdown("```\nmindmap\n  root((A))\n```")[0].diagram, true);
  assert.equal(parseMarkdown("```js\nconst graph = 1;\n```")[0].diagram, undefined);
  assert.equal(isDiagram("python", "flowchart TD"), false);
});

test("a flowchart can be turned, other kinds cannot", () => {
  assert.equal(turnDiagram("graph TD\nA-->B", true), "graph LR\nA-->B");
  assert.equal(turnDiagram("flowchart LR\nA-->B", false), "flowchart TD\nA-->B");
  assert.equal(turnDiagram("mindmap\n a", true), "");
});

test("she says there is a diagram instead of reading its code", () => {
  const { text: said } = speechText("Here it is.\n\n```mermaid\nflowchart TD\nA-->B\n```");
  assert.match(said, /diagram/);
  assert.doesNotMatch(said, /flowchart|code block/);
});

test("the drawing library is local, licensed and free of eval", () => {
  const bundle = read("ui/vendor/mermaid/mermaid.min.js");
  assert.match(bundle.slice(0, 200), /MIT/);
  assert.doesNotMatch(bundle, /\beval\(|new Function\(/);
  assert.match(read("ui/vendor/mermaid/LICENSE"), /MIT License/);
  assert.match(readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"), /## Mermaid/);
  assert.match(read("ui/diagram-view.mjs"), /import\("\.\/vendor\/mermaid\/mermaid\.min\.js"\)/, "loaded only when a diagram appears");
  assert.doesNotMatch(read("ui/diagram-view.mjs"), /innerHTML|insertAdjacentHTML/);
});
