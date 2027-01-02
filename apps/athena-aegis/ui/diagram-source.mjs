/**
 * DIAGRAM-1: the words around a diagram. Pure: no DOM, no drawing.
 *
 * Recognises a request for a diagram, tells the model how to write one,
 * and cleans up what a small local model gets wrong before Mermaid reads
 * it. Repair only ever quotes or respells what is there. It never adds a
 * box, a line or a word the model did not write.
 */
import { RegExp } from "./kept-pattern.mjs";
const KINDS = Object.freeze({
  mindmap: { name: "mind map", example: "mindmap\n  root((Main idea))\n    First branch\n      A detail\n    Second branch" },
  sequence: { name: "sequence diagram", example: "sequenceDiagram\n  participant A as Browser\n  participant B as Server\n  A->>B: Asks for the page\n  B-->>A: Sends it back" },
  timeline: { name: "timeline", example: "timeline\n  title Name of the story\n  1957 : First event\n  1969 : Second event" },
  state: { name: "state diagram", example: "stateDiagram-v2\n  [*] --> Idle\n  Idle --> Working: job arrives\n  Working --> Idle: job done" },
  er: { name: "entity diagram", example: "erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||--|{ ITEM : contains" },
  class: { name: "class diagram", example: "classDiagram\n  Animal <|-- Dog\n  class Animal {\n    +name\n    +speak()\n  }" },
  pie: { name: "pie chart", example: "pie title What it shows\n  \"First part\" : 60\n  \"Second part\" : 40" },
  flowchart: { name: "flowchart", example: "flowchart TD\n  A[\"First step\"] --> B{\"A question?\"}\n  B -->|yes| C[\"One way\"]\n  B -->|no| D[\"Other way\"]" },
});
const NAMED = [["mindmap", /mind[ -]?map/], ["sequence", /sequence diagram/], ["timeline", /time ?line/], ["state", /state (?:diagram|machine|chart)/], ["er", /\ber diagram|entity(?:[ -]relationship)? diagram|database schema diagram/],
  ["class", /class diagram/], ["pie", /pie (?:chart|graph|diagram)/], ["flowchart", /flow ?(?:chart|diagram)|decision tree|org(?:anization)?(?:al)? chart|family tree/]];
const THING = "(?:mind[ -]?map|time ?line|flow ?chart|decision tree|org(?:anization)?(?:al)? chart|family tree|state (?:machine|chart)|pie (?:chart|graph)|(?:[a-z-]+ ){0,3}diagram)";
const VERB = "(?:draw|make|create|sketch|show|give|build|generate|produce|do|write|i (?:want|need|would like|'d like)|turn (?:this|that|it) into|put (?:this|that|it) (?:in|into))";
const ASK = new RegExp(`(?:^|[.!?,]\\s*|\\b(?:and|then|please|you|to) )${VERB}(?: me| us)? (?:a|an|the|one|another)? ?(?:[a-z]+ ){0,2}?${THING}\\b`);
const AS = new RegExp(`\\b(?:as|with|in|using) (?:a|an) (?:[a-z]+ ){0,2}?${THING}\\b`);
const SHORT = /^(?:please )?(?:diagram|mind ?map|flow ?chart|timeline of) (?!is\b|are\b|was\b|means\b)\S/;
const CHANGE = /^(?:please )?(?:(?:can|could|would) you )?(?:please )?(?:add|remove|change|rename|move|make|redraw|simplify|fix|extend|split|merge|swap|turn)\b/;

/** The kind of diagram asked for, or "" when none was. */
export function parseDiagramRequest(content, { lastAnswer = "" } = {}) {
  const text = String(content ?? "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
  if (!text || text.length > 4000) return "";
  if (/\b(?:code|script|program|function|app)\b.{0,30}\b(?:draws?|makes?|renders?|generates?)\b/.test(text)) return "";
  if (ASK.test(text) || AS.test(text) || SHORT.test(text)) return NAMED.find(([, pattern]) => pattern.test(text))?.[0] ?? "flowchart";
  // "Add a step for testing", right after she drew one.
  if (text.length < 300 && CHANGE.test(text) && !/\b(?:code|function|script|reminder|file)\b/.test(text)) {
    const drawn = /```mermaid\s*\n([\s\S]*?)```/i.exec(lastAnswer);
    if (drawn) return kindOf(drawn[1]) || "flowchart";
  }
  return "";
}
/** Added to the model's copy of the message, never to the owner's. */
export function diagramHint(kind) {
  const { name, example } = KINDS[kind] ?? KINDS.flowchart;
  return `\n\n(Answer with one short sentence, then one ${name} in a \`\`\`mermaid code block, then stop. At most 12 items. Keep labels under six words and put labels that contain punctuation in double quotes. No styling lines. Do not invent figures: if you were given none, draw structure, not numbers. Follow this layout exactly:\n\`\`\`mermaid\n${example}\n\`\`\`)`;
}
/** The request's messages with the hint on the newest one. */
export function withDiagramHint(messages, kind, limit = 12000) {
  const last = messages.at(-1), hint = kind && diagramHint(kind);
  if (!hint || last?.role !== "user" || new TextEncoder().encode(last.content + hint).length > limit) return messages;
  return [...messages.slice(0, -1), { ...last, content: last.content + hint }];
}
export const HINT_TOKENS = 260;

const HEADS = [["flowchart", /^(?:flowchart|graph)\b/i], ["sequence", /^sequenceDiagram\b/i], ["mindmap", /^mindmap\b/i], ["timeline", /^timeline\b/i], ["state", /^stateDiagram(?:-v2)?\b/i], ["er", /^erDiagram\b/i], ["class", /^classDiagram(?:-v2)?\b/i], ["pie", /^pie\b/i]];
const firstLine = source => String(source).split("\n").map(line => line.trim()).find(line => line && !line.startsWith("%%")) ?? "";
export const kindOf = source => HEADS.find(([, head]) => head.test(firstLine(source)))?.[0] ?? "";
/** Is a fenced block a diagram? An unlabelled one must start like one. */
export function isDiagram(lang, text) {
  const name = String(lang).toLowerCase();
  return name === "mermaid" || (!name || name === "text" || name === "diagram") && /^(?:flowchart|graph) (?:TD|TB|BT|LR|RL)\b|^(?:sequenceDiagram|mindmap|stateDiagram-v2|erDiagram|classDiagram)$/.test(firstLine(text));
}

/** Text settings and colours belong to the app, not to the answer. */
export function cleanDiagram(source) {
  let text = String(source ?? "").replace(/\r\n?/g, "\n").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\u00a0/g, " ").replace(/\t/g, "  ");
  text = text.replace(/^\s*---\n[\s\S]*?\n---\n/, "").replace(/%%\{[\s\S]*?\}%%/g, "");
  const kind = kindOf(text);
  return text.split("\n").filter(line => !/^\s*(?:style|classDef|linkStyle|click|cssClass)\s/.test(line) || kind === "sequence" || kind === "mindmap" || kind === "timeline")
    .map(line => kind === "flowchart" || kind === "state" ? line.replace(/:::[\w-]+/g, "") : line)
    // "Voice (Kokoro)" in a mind map would lose the word Voice: Mermaid
    // reads it as a shape. Keep every word by quoting it.
    .map((line, i) => kind === "mindmap" ? line.replace(/^(\s*)([^\s([{"][^([{"]*\s[([{].*)$/, (_, pad, label) => `${pad}n${i}["${label.trim().replace(/"/g, "'")}"]`) : line)
    .map(line => kind === "timeline" ? line.replace(/^(\s*)[-*]\s+/, "$1") : line).join("\n").trim();
}

const CLOSE = { "[": "]", "{": "}", "(": ")" };
const quoted = label => `"${label.trim().replace(/"/g, "'")}"`;
/** Put quotes round labels that hold brackets or quotes. */
function quoteLabels(line) {
  let out = "", i = 0;
  while (i < line.length) {
    const ch = line[i], opener = CLOSE[ch] && /[\w-]$/.test(out);
    if (ch === '"' || ch === "|") { const end = line.indexOf(ch, i + 1); if (end < 0) return out + line.slice(i); out += line.slice(i, end + 1); i = end + 1; continue; }
    if (!opener) { out += ch; i++; continue; }
    // Doubled shapes such as ((x)), [[x]] and [(x)] keep both brackets.
    let deep = 1;
    if (CLOSE[line[i + 1]] && !/[\w]/.test(line[i + 1])) deep = 2;
    const open = line.slice(i, i + deep), shut = [...open].reverse().map(c => CLOSE[c]).join("");
    const rest = line.slice(i + deep), stop = /\s*(?:-->|---|-\.|==|<--|--|~~~|&|;|$)/;
    // The label ends at the last closing bracket before the next link.
    let end = -1, from = 0;
    for (;;) { const at = rest.indexOf(shut, from); if (at < 0) break; end = at; if (stop.exec(rest.slice(at + shut.length))?.index === 0) break; from = at + 1; }
    if (end < 0) return out + line.slice(i);
    const label = rest.slice(0, end);
    out += open + (/^\s*".*"\s*$/s.test(label) && !label.trim().slice(1, -1).includes('"') ? label : /[()[\]{}"<>|;]/.test(label) ? quoted(label) : label) + shut;
    i += deep + end + shut.length;
  }
  return out;
}
/** The same flowchart running across or down, or "" if it has no direction. */
export function turnDiagram(text, across) {
  return kindOf(text) === "flowchart" ? text.replace(/^(\s*(?:flowchart|graph))(?:[ \t]+(?:TD|TB|BT|LR|RL))?\b/i, `$1 ${across ? "LR" : "TD"}`) : "";
}
/** A second try for source Mermaid refused. */
export function repairDiagram(source) {
  let text = cleanDiagram(source);
  if (!kindOf(text) && /--[->]|==>|-\.->/.test(text)) text = `flowchart TD\n${text}`;
  const kind = kindOf(text);
  if (kind === "flowchart") {
    const [head, ...lines] = text.split("\n");
    text = [head.replace(/;\s*$/, ""), ...lines.map(line => {
      if (/^\s*(?:%%|subgraph\b|end\s*;?$|direction\b)/.test(line)) return line;
      let fixed = line.replace(/\s*(?:→|⟶|—+>|–+>)\s*/g, " --> ").replace(/(--+>|==+>|-\.+->)\s*\|([^|]*)\|\s*>/g, "$1|$2|").replace(/(^|[\s&>|])end(?=\s*(?:[[({&;]|--|==|-\.|$))/g, "$1End");
      fixed = quoteLabels(fixed);
      return fixed.replace(/\|([^|"]*[()[\]{}<>][^|"]*)\|/g, (_, label) => `|${quoted(label)}|`);
    })].join("\n");
  }
  if (kind === "mindmap") text = text.split("\n").map((line, i) => i && /[()[\]{}]/.test(line) && !/^\s*[\w-]*(?:\(\(.*\)\)|\(.*\)|\[.*\]|\{\{.*\}\}|\)\).*\(\()\s*$/.test(line) ? line.replace(/^(\s*)(.*)$/, (_, pad, label) => `${pad}n${i}[${quoted(label)}]`) : line).join("\n");
  if (kind === "pie") text = text.split("\n").map(line => line.replace(/^(\s*)([^":]+?)\s*:\s*([\d.]+)\s*%?\s*$/, (_, pad, label, n) => `${pad}"${label}" : ${n}`).replace(/(:\s*[\d.]+)\s*%\s*$/, "$1")).join("\n");
  return text;
}

/** "Save it", "save the chart as a picture": said right under a drawing. */
export const keepsDrawing = content => /^(?:(?:ok(?:ay)?|now|please|great|and|can you|could you),? )*(?:save|download|export|keep)(?: (?:it|this|that|the (?:\w+ )?(?:chart|diagram|drawing|pie|picture|flow ?chart|mind ?map|timeline)))?(?: (?:as|to) (?:an? )?(?:picture|image|photo|png)(?: file)?)?(?: for me)?(?:,? please)?[.! ]*$/i.test(String(content ?? "").trim());
