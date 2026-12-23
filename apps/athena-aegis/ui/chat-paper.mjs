/**
 * CHAT-ROW-1: a whole chat on paper, and which chat stands first in the list.
 * Every question is a heading with her answer under it, so a long chat can be
 * found through. Pure logic; the page gives the nodes.
 */
import { answerBlocks, documentBlocks } from "./studio-text.mjs";
import { onlyTheText } from "./answer-document.mjs";
import { withSources } from "./web-sources.mjs";

const HEADING = 90;
const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
/** The words of a question that fit a heading, cut between two words. */
function headingOf(question) {
  const said = flat(question), words = said.charAt(0).toUpperCase() + said.slice(1);
  return words.length <= HEADING ? words : `${words.slice(0, HEADING - 1).replace(/\s+\S*$/, "")}…`;
}
/** [{ heading, asked, answer }]: `asked` is the whole question when the heading could not hold it. */
export function exchangesOf(messages, sources = "Sources") {
  const list = [];
  for (const m of messages) {
    if (!m?.content?.trim()) continue;
    if (m.role === "user") { const heading = headingOf(m.content), whole = m.content.trim(); list.push({ heading, asked: heading.toLowerCase() === whole.toLowerCase() ? "" : whole, answer: "" }); continue; }
    if (!list.length) list.push({ heading: "", asked: "", answer: "" });
    const said = m.web?.length ? withSources(onlyTheText(m.content), m.web, sources) : m.content;
    list.at(-1).answer = [list.at(-1).answer, said].filter(Boolean).join("\n\n");
  }
  return list;
}
/** The chat as a document for the Studio, or null when nothing was said. */
export function chatDocument(messages, title, sources) {
  const pieces = exchangesOf(messages, sources).map(({ heading, asked, answer }) => ({ heading, covers: "", state: "done",
    blocks: [...(asked ? [{ type: "p", text: asked, marks: [[0, asked.length, "i"]] }] : []), ...documentBlocks(answerBlocks(answer))] }));
  return pieces.length ? { title: flat(title).slice(0, HEADING) || "Chat", pieces } : null;
}
/** The chat as one node for the print window. `drawn` turns an answer into its node. */
export function chatNode(page, messages, drawn, sources) {
  const body = page.createElement("div");
  for (const { heading, asked, answer } of exchangesOf(messages, sources)) {
    if (heading) { const head = page.createElement("h2"); head.textContent = heading; body.append(head); }
    if (asked) { const whole = page.createElement("p"), words = page.createElement("em"); words.textContent = asked; whole.append(words); body.append(whole); }
    if (answer) body.append(drawn(answer));
  }
  return body;
}

const lastWord = t => { const last = t.messages.at(-1); return last ? +new Date(last.ts) || 0 : Infinity; };
/** What the owner keeps at the top, then the chat used last. A new empty chat stays first of the rest. */
export function inOrder(threads) {
  const at = new Map(threads.map(t => [t, lastWord(t)]));
  return threads.toSorted((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (at.get(a) === at.get(b) ? 0 : at.get(b) - at.get(a)));
}
