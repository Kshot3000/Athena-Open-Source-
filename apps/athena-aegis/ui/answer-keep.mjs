/**
 * ANSWER-KEEP-1: what can be done with an answer.
 *
 * She could already turn an answer into a Word document or print it, but only
 * who knew the words found out. "Save or send" under every answer shows the
 * ways, and only those that work for this answer on this device. Nothing is
 * written, printed or sent by the press itself: the Studio, Windows' print
 * window and the letter each ask in their own place.
 *
 * Copy puts the answer on the clipboard twice, as clean text and as formatted
 * text, so Word and an email get real headings and tables, not ** and |.
 */
import { onlyTheText, sheetFrom } from "./answer-document.mjs";
import { isGrocery } from "./list-aisles.mjs";
import { linesOf, toBuy } from "./list-from-answer.mjs";
import { noAmount } from "./list-words.mjs";
import { boxesOf, parseMarkdown } from "./markdown.mjs";

const said = pieces => pieces.map(piece => piece.inside ? said(piece.inside) + (piece.url && said(piece.inside) !== piece.url ? ` (${piece.url})` : "") : piece.text).join("");
const lines = (text, by) => text.split("\n").map(line => by + line).join("\n");
function listText({ items, ordered, start = 1, tasks, under }) {
  return items.map((item, i) => {
    const mark = tasks?.[i] === true ? "☑ " : tasks?.[i] === false ? "☐ " : ordered ? `${start + i}. ` : "• ", more = under?.[i]?.length ? `\n${lines(blocksText(under[i], "\n"), "   ")}` : "";
    return mark + said(item).replace(/\n/g, "\n   ") + more;
  }).join("\n");
}
function blocksText(blocks, between = "\n\n") {
  return blocks.map(block => {
    if (block.type === "list") return listText(block);
    if (block.type === "table") return [block.head, ...block.rows].map(row => row.map(cell => said(cell).replace(/\s+/g, " ")).join("\t")).join("\n");
    if (block.type === "rule") return "";
    return block.inline ? said(block.inline) : block.text;
  }).filter(Boolean).join(between);
}
/** An answer as plain text: no Markdown signs, a tab between table cells. */
export const answerText = answer => blocksText(parseMarkdown(answer, { rich: true }));

const safe = text => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const TAGS = { strong: "strong", em: "em", del: "s" };
const drawn = pieces => pieces.map(piece => piece.type === "link" ? `<a href="${safe(piece.url)}">${drawn(piece.inside)}</a>`
  : TAGS[piece.type] ? `<${TAGS[piece.type]}>${drawn(piece.inside)}</${TAGS[piece.type]}>` : piece.type === "code" ? `<code>${safe(piece.text)}</code>` : safe(piece.text).replace(/\n/g, "<br>")).join("");
function blocksHtml(blocks) {
  return blocks.map(block => {
    if (block.type === "para") return `<p>${drawn(block.inline)}</p>`;
    if (block.type === "heading") return `<h${Math.min(block.level, 4)}>${drawn(block.inline)}</h${Math.min(block.level, 4)}>`;
    if (block.type === "quote") return `<blockquote>${drawn(block.inline)}</blockquote>`;
    if (block.type === "rule") return "<hr>";
    if (block.type === "math") return `<p>${safe(block.text)}</p>`;
    if (block.type === "code") return `<pre>${safe(block.text)}</pre>`;
    if (block.type === "table") {
      const row = (cells, tag) => `<tr>${cells.map((cell, i) => `<${tag}${block.aligns[i] ? ` align="${safe(block.aligns[i])}"` : ""}>${drawn(cell)}</${tag}>`).join("")}</tr>`;
      return `<table border="1" cellpadding="6" style="border-collapse:collapse">${row(block.head, "th")}${block.rows.map(cells => row(cells, "td")).join("")}</table>`;
    }
    const tag = block.ordered ? "ol" : "ul";
    return `<${tag}${block.ordered && block.start > 1 ? ` start="${Number(block.start)}"` : ""}>${block.items.map((item, i) => `<li>${block.tasks?.[i] === true ? "☑ " : block.tasks?.[i] === false ? "☐ " : ""}${drawn(item)}${block.under?.[i]?.length ? blocksHtml(block.under[i]) : ""}</li>`).join("")}</${tag}>`;
  }).join("");
}
/** The same as formatted text. Everything she wrote is escaped, so it can only ever be read. */
export const answerHtml = answer => blocksHtml(parseMarkdown(answer, { rich: true }));

/** Both on the clipboard. A device that takes plain text only gets that. */
export async function copyAnswer(answer, { clipboard = navigator.clipboard, Item = globalThis.ClipboardItem } = {}) {
  const text = answerText(answer);
  if (Item && clipboard.write) {
    try { return await clipboard.write([new Item({ "text/plain": new Blob([text], { type: "text/plain" }), "text/html": new Blob([answerHtml(answer)], { type: "text/html" }) })]); } catch { /* Plain text is allowed where this is not. */ }
  }
  return clipboard.writeText(text);
}

const SUBJECT = /^(?:\*\*)?subject(?: line)?:(?:\*\*)?\s*(.{2,180}?)\**\s*(?:\n|$)/i;
/** An answer as a letter to send: { subject, text }. */
export function letterFrom(answer, title = "") {
  const own = onlyTheText(answer).trim(), line = SUBJECT.exec(own);
  return { subject: line ? line[1].trim() : title, text: answerText(line ? own.slice(line[0].length) : own) };
}

/** The lines of an answer that make a list to cross off, or none. What is ticked already stays behind. */
export function listFrom(answer) {
  const boxes = boxesOf(answer); if (boxes.length > 2) return boxes.filter(box => !box.done && box.text).map(box => box.text);
  const lines = linesOf(onlyTheText(String(answer ?? "").replace(/^ *(```|~~~)[\s\S]*?(?:^ *\1|(?![\s\S]))/gm, "").replace(/^\s*[-*•+]\s+\[[xX]\]\s.*$/gm, "")), "asked");
  // Three things or more, and things: not paragraphs with a dot in front.
  return lines.length > 2 && lines.filter(line => line.length <= 90).length * 4 >= lines.length * 3 ? lines : [];
}

const FOR_THE_SHOP = /^\W*(?:(?:your|the|full|complete|weekly) )*(?:ingredients?|(?:shopping|grocery)(?: list)?|groceries|(?:things |what )?to buy)\b/im;
/**
 * Where those lines go: { list, name, things }. Food under "Ingredients" is for the
 * shopping list; anything else becomes a list with the name of the answer.
 * @param {(name: string) => string|null} find the list the owner has under a name
 */
export function listPlan(answer, title, find = () => null) {
  const lines = listFrom(answer), buy = toBuy(lines), food = buy.filter(thing => isGrocery(noAmount(thing))).length * 2 > buy.length;
  const list = food && (FOR_THE_SHOP.test(answer) || FOR_THE_SHOP.test(title)) ? "shopping" : find(title);
  let name = title.replace(/ (?:check)?list$/i, "") || "List";
  if (name.length > 40) name = name.slice(0, 41).replace(/\s+\S*$/, "").replace(/(?:[\s,;:–-]+|\s(?:and|or|the|an?|for|to|of|with|in|on))+$/i, "");
  return { list, name, things: list === "shopping" ? buy : lines };
}

/** What works for this answer here, in the order most people want it. None for a word or two, or for the app's own "I set your timer". */
export function waysFor(answer, { pc = false, child = false, app = false } = {}) {
  if (String(answer ?? "").trim().length <= (app ? 200 : 40)) return [];
  return [
    { id: "word", name: "Word document", line: "Opens in the Studio, ready to change and save" },
    ...(sheetFrom(answer) ? [{ id: "sheet", name: "Excel sheet", line: "The table, with cells you can change" }] : []),
    ...(listFrom(answer).length ? [{ id: "list", name: "My lists", line: "Each line gets a star to cross off" }] : []),
    ...(pc ? [{ id: "print", name: "Print or save as PDF", line: "Opens the print window" }] : []),
    ...(child ? [] : [{ id: "mail", name: "Email", line: "You choose who gets it and press Send" }]),
  ];
}

/** What can be done with a whole chat, from its row in the list. */
export function waysForChat({ pinned = false, pc = false, child = false } = {}) {
  return [
    { id: "edit", name: "Rename" },
    pinned ? { id: "unpin", name: "No longer at the top" } : { id: "pin", name: "Keep at the top" },
    { id: "word", name: "Save as Word" },
    ...(pc ? [{ id: "print", name: "Print or save as PDF" }] : []),
    ...(child ? [] : [{ id: "bin", name: "Delete this chat" }]),
  ];
}

const SIGNS = {
  listen: "M5 9.5v5h3l4.5 4v-13L8 9.5ZM16 9.4a4 4 0 0 1 0 5.2M18.5 7a7.4 7.4 0 0 1 0 10",
  stop: "M8 8h8v8H8Z",
  again: "M19 12a7 7 0 1 1-2.1-5M19 4.2v4h-4",
  copy: "M10.5 8.5h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM5.6 15.5a1.1 1.1 0 0 1-1.1-1.1V6.5a2 2 0 0 1 2-2h7.9a1.1 1.1 0 0 1 1.1 1.1",
  done: "m5 12.5 4.5 4.5L19 7.5",
  save: "M12 15V4.2M8 8l4-4 4 4M5 13.5v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4",
  edit: "m5 19 .9-3.9L16 5l3 3L8.9 18.1Z",
  word: "M7 3.8h6.8L18 8v12.2H7ZM13.6 4v4.2h4.2M9.6 12.2h5.6M9.6 15.8h5.6",
  sheet: "M4.5 5.5h15v13h-15ZM4.5 9.9h15M4.5 14.2h15M10 5.5v13",
  list: "m4.5 7 1.5 1.5L8.500 5.500M4.500 13.500 6 15l2.500-3M4.800 19.500h2.400M12 7.200h7.500M12 13.500h7.500M12 19.500h7.500",
  print: "M7.5 9V4h9v5M7.5 16.5H6A1.5 1.5 0 0 1 4.5 15v-4.5A1.5 1.5 0 0 1 6 9h12a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 1-1.5 1.5h-1.5M7.5 14h9v6h-9Z",
  mail: "M4 6.5h16v11H4ZM4 7.2l8 6 8-6",
  photo: "M4.5 7.5h3.3l1.5-2.3h5.4l1.5 2.3h3.3v11h-15ZM12 9.9a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4",
  screen: "M4 5.5h16v10.7H4ZM9.2 19.5h5.6M12 16.2v3.3",
  folder: "M4 7.3a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2.2h6.8A1.5 1.5 0 0 1 20 9.5v7.7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.2Z",
  write: "M4 7.3a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2.2h6.8A1.5 1.5 0 0 1 20 9.5v7.7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.2ZM12 10.9v5M9.5 13.4h5",
  text: "M5.5 6.5h13M5.5 10.2h13M5.5 13.9h13M5.5 17.6h7.5",
  skill: "m12 4.3 1.9 5.8 5.8 1.9-5.8 1.9L12 19.7l-1.9-5.8L4.3 12l5.8-1.9Z",
  brain: "M8 8h8v8H8ZM10 4.5V8M14 4.5V8M10 16v3.5M14 16v3.5M4.5 10H8M4.5 14H8M16 10h3.5M16 14h3.5",
  clear: "m6.8 6.8 10.4 10.4M17.2 6.8 6.8 17.2",
  pin: "M9 4.500h6l-.8 5.700 3.300 3.300H6.500l3.300-3.300ZM12 13.500v6",
  unpin: "M9 4.500h6l-.8 5.700 3.300 3.300H6.500l3.300-3.300ZM12 13.500v6M5 5l14 14",
  bin: "M5 7.200h14M9.500 7V4.500h5V7M7 7.200l.8 12.300h8.400L17 7.200M10.300 10.800v5M13.700 10.800v5",
  more: "M6 12h.01M12 12h.01M18 12h.01",
  detail: "M5 6h14M5 10h14M5 14h14M5 18h9",
  shorter: "M5 9.500h14M5 14.500h8",
  simpler: "M4.500 5.500h15v10.500h-8l-4 3.500v-3.500h-3ZM8.500 9.200h7M8.500 12.400h4.500",
  think: "M12 4.500a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15M12 8v4.200l2.800 1.800",
  quote: "M5 8.500h5v5a4 4 0 0 1-3.500 3M14 8.500h5v5a4 4 0 0 1-3.500 3",
  report: "M6.500 20V4.500M6.500 5.200h11l-2.300 3.800 2.300 3.800h-11",
  back: "m14 7-5 5 5 5",
  next: "m10 7 5 5-5 5",
  open: "M10.5 6.5H7a1.5 1.5 0 0 0-1.5 1.500V17A1.500 1.500 0 0 0 7 18.500h9.500A1.500 1.500 0 0 0 18 17v-3.500M13.500 5.500h5v5M18.500 5.500l-7.500 7.500",
  link: "M10.2 13.8a3.4 3.4 0 0 0 4.800 0l3-3a3.400 3.400 0 0 0-4.800-4.800l-1.200 1.200M13.800 10.200a3.400 3.400 0 0 0-4.800 0l-3 3a3.400 3.400 0 0 0 4.800 4.800l1.200-1.200",
};
/** A small line drawing before a word. */
export function sign(doc, name) {
  const NS = "http://www.w3.org/2000/svg", box = doc.createElementNS(NS, "svg"), path = doc.createElementNS(NS, "path");
  box.setAttribute("viewBox", "0 0 24 24"); box.setAttribute("aria-hidden", "true"); box.setAttribute("class", "act-sign");
  path.setAttribute("d", SIGNS[name] ?? SIGNS.save); box.append(path); return box;
}

/** Where the list opens: above its button when there is room, else below, always whole in the window. */
export function placeWays(button, list, room, edge = 8) {
  const y = button.top - list.height - 6 >= edge ? button.top - list.height - 6 : button.bottom + 6;
  return { x: Math.max(edge, Math.min(button.left, room.width - list.width - edge)), y: Math.max(edge, Math.min(y, room.height - list.height - edge)) };
}

/** The one list of ways, opened from the answer it belongs to. */
export function createWays(root) {
  const doc = root.ownerDocument, win = doc.defaultView;
  let from = null, last = null, shut = 0, stood = 0;
  // Before, not after: a press on the same button closes it first and is then a press on that button.
  root.addEventListener("beforetoggle", event => {
    if (event.newState !== "closed") return;
    from?.setAttribute("aria-expanded", "false"); shut = performance.now(); last = from; from = null;
  });
  root.addEventListener("keydown", event => {
    // Esc closes the list and nothing else.
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); root.hidePopover(); last = null; return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key], all = [...root.children]; if (!step) return;
    event.preventDefault(); all[(all.indexOf(doc.activeElement) + step + all.length) % all.length].focus();
  });
  // It belongs to its button, so it goes when that moves. Something else on the page may move.
  doc.addEventListener("scroll", event => { if (from && event.target !== root && Math.abs(from.getBoundingClientRect().top - stood) > 2) root.hidePopover(); }, { capture: true, passive: true });
  win.addEventListener("resize", () => { if (from) root.hidePopover(); });
  return {
    /** Closes it; false when it was not open. */
    close() { if (!from) return false; root.hidePopover(); return true; },
    show(button, ways, pick) {
      // The press that closed it does not open it again. A press on another button does.
      if (from || button === last && performance.now() - shut < 250) return;
      root.replaceChildren(...ways.map(way => {
        const row = doc.createElement("button"), name = doc.createElement("strong"), line = doc.createElement("small");
        row.type = "button"; row.setAttribute("role", "menuitem"); row.dataset.way = way.id; name.textContent = way.name; line.textContent = way.line ?? "";
        row.append(sign(doc, way.id), name, ...(way.line ? [line] : [])); row.addEventListener("click", () => { root.hidePopover(); last = null; pick(way.id); }); return row;
      }));
      from = button; stood = button.getBoundingClientRect().top; button.setAttribute("aria-expanded", "true"); root.showPopover();
      const at = placeWays(button.getBoundingClientRect(), root.getBoundingClientRect(), { width: win.innerWidth, height: win.innerHeight });
      root.style.left = `${at.x}px`; root.style.top = `${at.y}px`; root.firstElementChild?.focus({ preventScroll: true });
    },
  };
}
