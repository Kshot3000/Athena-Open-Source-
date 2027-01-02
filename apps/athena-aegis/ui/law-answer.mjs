// LAW-CHAT-1: what the Law page found, as it stands in the chat. A case is a
// volume with its year on the cover, and says at once when it is no longer
// law; a case in plain words keeps its five steps on one line; an amendment is
// written on paper; and under an answer stands each law and case it leans on,
// with a number that leads there. Only the look: her words stay letter for
// letter, and joining words are only hidden from the eye.
import { take } from "./help-answer.mjs";

const part = (kind, text) => ({ kind, text }), filled = list => list.filter(({ text }) => text);
/** The sentence that says whether a ruling still counts, and how: "gone", or "changed" where part of it does. */
const STANDS = /^(?:No longer law\.|Still law, but |Students for Fair Admissions v\. Harvard \(\d{4}\) ended )/;
export const standing = text => STANDS.test(text) ? /^No longer/.test(text) ? "gone" : "changed" : "";
/** "No longer law." stands out; why it is so follows. */
const stands = text => { const head = /^No longer law\./.exec(text)?.[0] ?? ""; return filled([part("mark", " "), part("stands", head), ...(head ? [part("mark", " "), part("why", text.slice(head.length + 1))] : [part("stands", text)])]); };
/** Cuts a line in two where the sentence about its standing begins. */
function cut(text) { for (const { index } of text.matchAll(/ (?=[NS])/g)) if (standing(text.slice(index + 1))) return [text.slice(0, index), text.slice(index + 1)]; return [text, ""]; }

const CASE = /^(.{3,200}? v\. .{1,160}?|[^.:]{3,200}?)( \()([^()]{3,60}?)(, )([12]\d{3})(\))(?:(: )(.+))?$/s;
/** "Roe v. Wade (410 U.S. 113, 1973): Found …" as { parts, state }, or null. Joined, the parts are the sentence again. */
export function readCase(text) {
  const hit = CASE.exec(text); if (!hit) return null; const [, name, open, cite, comma, year, close, colon = "", said = ""] = hit, [line, now] = cut(said);
  return { state: standing(now), parts: filled([part("name", name), part("mark", open), part("cite", cite), part("mark", comma), part("year", year), part("mark", close), part("mark", colon), part("line", line), ...(now ? stands(now) : [])]) };
}
/** ", 347 U.S. 483 (1954). No longer law. …", as it stands behind the name of a case in a list. */
export function readFound(text) {
  const hit = /^(, )([^()]{2,60}?)(?:( \()([12]\d{3})(\)))?(?:(\.)( )([NS]\D.+))?$/s.exec(text); if (!hit) return null; const [, comma, cite, open = "", year = "", close = "", stop = "", , now = ""] = hit;
  if (now && !standing(now)) return null;
  return { state: standing(now), parts: filled([part("mark", comma), part("cite", cite), part("mark", open), part("year", year), part("mark", close), part("mark", stop), ...(now ? stands(now) : [])]) };
}
/** What she found in a contract: how many parts, what to do with them, and whose advice it is not. */
export function readContractAnswer(text) {
  const hit = /^(I found (?:\d+ parts?|none of the usual clauses)[^.]*\.)( )(.+?)( )(Athena explains the law\. .+)$/s.exec(text);
  return hit && { parts: [part("most", hit[1]), part("mark", hit[2]), part("line", hit[3]), part("mark", hit[4]), part("note", hit[5])] };
}
export const wholeLaw = ({ parts }) => parts.map(({ text }) => text).join("");

const STEPS = /^(?:What happened|The question|The decision|Why|What it means):$/, NOTE = /^Athena explains the law\. She is not a lawyer/;
/** Lays the parts over a block; what is bold or a link in it stays so. */
function lay(block, { parts, state }, name) { block.classList.add(...name.split(" ")); if (state) block.dataset.state = state; const made = parts.map(({ kind, text }) => take(block, text.length, kind === "mark" ? "money-mark" : `court-${kind}`)); block.replaceChildren(...made); }
/** "[1] 15 U.S.C. § 1692c law.cornell.edu" on one line each, as rows with their number. */
function laySources(block) {
  const lines = [[]]; for (const node of [...block.childNodes]) if (node.nodeType !== 3) lines.at(-1).push(node); else for (const [at, text] of node.data.split("\n").entries()) { if (at) lines.push([]); if (text.trim()) lines.at(-1).push({ data: text }); }
  const rows = lines.map(([first, link, title]) => /^\s*\[\d+\] $/.test(first?.data ?? "") && link?.classList?.contains("md-link") ? { number: /\d+/.exec(first.data)[0], link, title } : null); if (!rows.every(Boolean)) return null;
  const document = block.ownerDocument, span = (name, text) => { const node = document.createElement("span"); node.className = name; node.textContent = text; node.translate = false; return node; }, links = new Map();
  block.classList.add("court-sources"); block.replaceChildren(...rows.flatMap(({ number, link, title }, at) => {
    const row = span("court-source", ""), site = link.querySelector(":scope>small"), said = title?.data.replace(/^, /, "") ?? "", kind = / v\. /.test(link.firstChild.textContent) ? "case" : /§|Amendment/.test(link.firstChild.textContent) ? "law" : "page";
    row.dataset.kind = kind; row.append(span("money-mark", "["), span("court-number", number), span("money-mark", "] "), link); if (said) row.append(span("money-mark", ", "), span("court-title", said)); if (site) site.classList.add("court-site"); links.set(number, link);
    return at ? [span("money-mark", "\n"), row] : [row];
  })); return links;
}
/** [1] behind a sentence becomes a small number to press, which does what its source does. */
function layNumbers(block, links) {
  const document = block.ownerDocument, walker = document.createTreeWalker(block, 4), found = []; for (let node; (node = walker.nextNode());) if (/\[\d+\]/.test(node.data) && !node.parentElement.closest(".md-link,code")) found.push(node);
  for (const node of found) node.replaceWith(...node.data.split(/(\[\d+\])/).filter(Boolean).map(text => {
    const number = /^\[(\d+)\]$/.exec(text)?.[1], link = links.get(number); if (!link) return document.createTextNode(text);
    const mark = document.createElement("button"), hidden = sign => { const made = document.createElement("span"); made.className = "money-mark"; made.textContent = sign; return made; };
    mark.type = "button"; mark.className = "court-mark"; mark.translate = false; mark.append(hidden("["), number, hidden("]")); mark.setAttribute("aria-label", `Source ${number}: ${link.firstChild.textContent}`); mark.addEventListener("click", () => link.click()); return mark;
  }));
}

/** Gives an answer of the Law page its look. True when it has one. */
export function dressLaw(node, source) {
  if (source !== "law") return false; const blocks = [...node.children ?? []], [first] = blocks; if (!first) return false; let done = false, links = null;
  for (const block of blocks) {
    const text = block.textContent, bold = block.firstElementChild?.tagName === "STRONG" && !block.firstChild.data ? block.firstElementChild.textContent : "";
    if (block.tagName === "UL") {
      // The cases she found: the name leads to the case, the year stands in gold.
      const rows = [...block.children].map(row => { const link = row.firstElementChild, name = link?.textContent ?? ""; return link?.classList.contains("md-link") && row.firstChild === link ? { row, link, read: readFound(row.textContent.slice(name.length)) } : null; }); if (!rows.length || !rows.every(each => each?.read)) continue;
      block.classList.add("court-list"); for (const { row, link, read } of rows) { link.remove(); lay(row, read, "court-row"); row.prepend(link); link.querySelector(":scope>small")?.classList.add("court-site"); } done = true; continue;
    }
    if (block.tagName !== "P") continue;
    if (NOTE.test(text)) { block.classList.add("court-note"); done = true; continue; }
    if (/^\s*\[\d+\] /.test(text) && block.querySelector(".md-link")) { links = laySources(block); done ||= Boolean(links); continue; }
    if (STEPS.test(bold)) { const gap = text.slice(bold.length).match(/^\s*/)[0]; lay(block, { parts: filled([part("label", bold.slice(0, -1)), part("mark", `:${gap}`), part("line", text.slice(bold.length + gap.length))]) }, "court-step"); done = true; continue; }
    if (standing(text)) { lay(block, { parts: stands(text).slice(1), state: standing(text) }, "court-now"); done = true; continue; }
    if (/^\w+ Amendment:$/.test(bold)) { lay(block, { parts: [part("name", bold.slice(0, -1)), part("mark", ": "), part("line", text.slice(bold.length + 1))] }, "court-law"); done = true; continue; }
    const read = bold && block === first ? readCase(text) : null; if (read?.parts[0].text === bold) { lay(block, read, "court-case"); done = true; continue; }
    const contract = block === first && readContractAnswer(text); if (contract) { lay(block, contract, "court-contract"); done = true; }
  }
  if (links) for (const block of blocks) if (!/court-/.test(block.className)) layNumbers(block, links);
  return done;
}
