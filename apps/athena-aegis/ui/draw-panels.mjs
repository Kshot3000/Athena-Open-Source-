/**
 * DRAW-2: what stands around the board: tools, inks, the page of an empty board,
 * the list of boards and the menu. It draws small pictures and calls the view.
 */
import { INKS, boundsOfAll, settle } from "./draw-board.mjs";
import { LOOKS, drawItem } from "./draw-ink.mjs";
import { nameOf } from "./draw-boards.mjs";
import { STARTS, startItems } from "./draw-starts.mjs";
import { doodleStrokes } from "./draw-source.mjs";
import { LOCALE, inLanguage } from "./language.mjs";

export const ICONS = {
  move: "M5 3l14 7.5-6.200 1.800L10 19z", hand: "M7 11V6.500a1.500 1.500 0 0 1 3 0V11m0-5.500V4.500a1.500 1.500 0 0 1 3 0V11m0-5a1.500 1.500 0 0 1 3 0v6m0-3a1.500 1.500 0 0 1 3 0v5c0 4-2.500 7-6.500 7-3.500 0-5-1.500-7-5L4 13.500c-.8-1.500 1-2.500 2-1.500l1 1.500", pen: "M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM14 6.500l3.500 3.500", marker: "M9 14l6 0M8 14l1.500-8.500h5L16 14v3l-2 3h-4l-2-3zM4 21.500h16", erase: "M9 20l-5-5L14 5l6 6-9 9zM9 10l6 6M9 20h11", shape: "M3.500 9.500h10v10h-10zM11 6.200a5 5 0 1 1 5.800 7", arrow: "M5 19L19 5M11 5h8v8", line: "M5 19L19 5", text: "M5 6V4.500h14V6M12 4.500v15M9 19.500h6", note: "M4 4h16v10l-6 6H4zM20 14h-6v6", photo: "M4 5h16v14H4zM4 16l4.500-4.500 3.500 3.500 3-3 5 5M15.500 9h.01",
  box: "M4 6h16v12H4z", oval: "M12 5c5 0 8.500 3 8.500 7S17 19 12 19s-8.500-3-8.500-7S7 5 12 5z", diamond: "M12 3l9 9-9 9-9-9z", triangle: "M12 4l9 16H3z", fill: "M4 6h16v12H4zM5 17L16 6M9.500 18L20 7.500M4 12l6-6M15 18l5-5",
  ideas: "M12 3v3M4.500 6.500l2 2M19.500 6.500l-2 2M8.500 15.500a5 5 0 1 1 7 0c-.8.8-1 1.500-1 2.500h-5c0-1-.2-1.700-1-2.500zM10 21h4", write: "M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z", copy: "M8 8h12v12H8zM16 8V4H4v12h4", front: "M12 20V6M6 11l6-6 6 6M5 3h14", back: "M12 4v14M6 13l6 6 6-6M5 21h14", gone: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13", plus: "M12 5v14M5 12h14",
};
const TOOL_WORDS = { move: "Pick", hand: "Hand", pen: "Pen", marker: "Marker", erase: "Eraser", shape: "Shape", arrow: "Arrow", text: "Text", note: "Note", photo: "Picture" }, SHAPE_WORDS = { box: "Rectangle", oval: "Oval", diamond: "Diamond", triangle: "Triangle" }, INK_WORDS = { chalk: "White ink", light: "Blue ink", gold: "Gold ink", leaf: "Green ink", coral: "Coral ink", violet: "Violet ink" }, LOOK_WORDS = { night: "Night glass", slate: "Blackboard", paper: "Paper" }, KEYS = { move: "V", hand: "H", pen: "P", marker: "M", erase: "E", shape: "S", arrow: "A", text: "T", note: "N", box: "B", oval: "O", diamond: "D", line: "L" };
const IDEAS = [["the water cycle", ["cloud", "ocean", "sun"]], ["how a bill becomes law", ["postcard", "pencil", "book"]], ["a cat", ["cat"]], ["my morning routine", ["alarm clock", "coffee cup", "toothbrush"]]];

export function icon(document, name) { const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), line = document.createElementNS("http://www.w3.org/2000/svg", "path"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); line.setAttribute("d", ICONS[name]); svg.append(line); return svg; }
/** DRAW-3D-1: a tool as the thing itself (release/abilities/pieces.py, `draw_*`). */
function thing(document, tool) { const picture = document.createElement("img"); picture.src = tool === "photo" ? "./assets/near/picture.webp" : `./assets/draw/${tool}.webp`; picture.alt = ""; picture.width = picture.height = 120; picture.draggable = false; return picture; }
export function button(document, { words, sign = "", label = false, press, data = {} }) { const node = document.createElement("button"); node.type = "button"; if (data.tool) node.append(thing(document, data.tool)); else if (sign) node.append(icon(document, sign)); if (label) { const span = document.createElement("span"); span.textContent = words; node.append(span); } else node.setAttribute("aria-label", words); const key = KEYS[data.tool ?? data.shape ?? data.form]; node.title = key ? `${inLanguage(words)} (${key})` : words; if (key) node.setAttribute("translate", "no"), node.setAttribute("aria-label", inLanguage(words)), node.querySelector("span") && (node.querySelector("span").textContent = inLanguage(words)); Object.assign(node.dataset, data); node.addEventListener("click", press); return node; }

/** A small picture of some things, fitted to its canvas. */
export function miniature(canvas, items, { look = "night", pad = 10, floor = false, most = 1.2 } = {}) {
  const pen = canvas.getContext("2d"), { width: w, height: h } = canvas; pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, w, h); if (floor) { pen.fillStyle = { night: "#0a1d31", slate: "#263630", paper: "#f8f4ea" }[look]; pen.fillRect(0, 0, w, h); }
  items = settle(items); const b = boundsOfAll(items); if (!b) return; const k = Math.min(most, (w - pad * 2) / Math.max(1, b.w), (h - pad * 2) / Math.max(1, b.h)); pen.setTransform(k, 0, 0, k, w / 2 - (b.x + b.w / 2) * k, h / 2 - (b.y + b.h / 2) * k); for (const item of items) drawItem(pen, k < .8 && item.kind !== "photo" ? { ...item, ...(item.kind === "pen" ? { size: Math.max(item.size, 1.7 / k) } : { line: Math.max(item.line ?? 2.6, 2.4 / k) }) } : item, { look });
}
const sheet = (document, w, h) => { const own = document.createElement("canvas"); own.width = w; own.height = h; own.setAttribute("aria-hidden", "true"); return own; };
const doodles = names => names.flatMap((name, i) => doodleStrokes(name, { x: i * 116, y: 0, w: 96, h: 74 }).map((stroke, n) => ({ kind: "pen", ink: ["light", "coral", "leaf"][i % 3], size: 2.8, seed: n + 1, points: stroke.map(p => [p.x, p.y, .5]) })));

/** Fills the page of an empty board. */
export function fillStart(ui, { sketch, start, days }) {
  const document = ui.hint.ownerDocument; const card = (words, items, w, h, press) => { const node = document.createElement("button"), picture = sheet(document, w * 2, h * 2); node.type = "button"; const words2 = document.createElement("span"); words2.textContent = words; node.append(picture, words2); node.addEventListener("click", press); return { node, draw: () => miniature(picture, items, { pad: 14, most: 1.7 }) }; };
  const all = [...IDEAS.map(([words, names]) => card(words, doodles(names), 176, 72, () => sketch(words))), ...STARTS.map(([id, words]) => card(words, startItems(id, { t: inLanguage, days }), 116, 78, () => start(id)))]; ui.ideas.append(...all.slice(0, IDEAS.length).map(c => c.node)); ui.ready.append(...all.slice(IDEAS.length).map(c => c.node));
  // One in each picture of the page: all at once they held up the tap that opened it on a phone.
  return () => { const rest = [...all], next = () => { rest.shift()?.draw(); if (rest.length) requestAnimationFrame(next); }; next(); };
}
/** Tools, shapes, inks and sizes. */
export function fillTools(ui, tools, shapes, { pick, shape, form, fill, ink, size }) {
  const document = ui.tools.ownerDocument; ui.tools.append(...tools.map(tool => button(document, { words: TOOL_WORDS[tool], label: true, press: () => pick(tool), data: { tool } })));
  ui.shapes.append(...shapes.map(name => button(document, { words: SHAPE_WORDS[name], sign: name, press: () => shape(name), data: { shape: name } })), button(document, { words: "Filled", sign: "fill", press: fill, data: { fill: "" } }), button(document, { words: "Arrow", sign: "arrow", press: () => form("arrow"), data: { form: "arrow" } }), button(document, { words: "Line", sign: "line", press: () => form("line"), data: { form: "line" } }));
  ui.inks.append(...Object.keys(INKS).map(name => button(document, { words: INK_WORDS[name], press: () => ink(name), data: { ink: name } }))); ui.sizes.append(...["Small", "Medium", "Large"].map((words, i) => { const node = button(document, { words, press: () => size(i), data: { size: String(i) } }); node.style.setProperty("--dot", [6, 11, 17][i]); return node; }));
}
export function showStyle(ui, { tool, shape, form, solid, ink, size, look, chosen }) {
  for (const node of ui.tools.children) node.setAttribute("aria-pressed", String(node.dataset.tool === tool)); const kinds = new Set(chosen.map(i => i.kind)), shaped = [...kinds].some(k => Object.hasOwn(SHAPE_WORDS, k)); ui.style.hidden = !chosen.length && !["pen", "marker", "shape", "arrow", "text", "note"].includes(tool) || kinds.size === 1 && kinds.has("photo");
  for (const node of ui.shapes.children) { const { shape: s, form: f } = node.dataset; node.hidden = s ? tool !== "shape" : f ? tool !== "arrow" : !(tool === "shape" || shaped); node.setAttribute("aria-pressed", String(s ? s === shape : f ? f === form : solid)); } ui.shapes.hidden = [...ui.shapes.children].every(n => n.hidden);
  for (const node of ui.inks.children) { node.style.setProperty("--ink", LOOKS[look].inks[node.dataset.ink]); node.setAttribute("aria-pressed", String(node.dataset.ink === ink)); } ui.sizes.hidden = tool === "note" || kinds.size === 1 && kinds.has("note"); for (const node of ui.sizes.children) node.setAttribute("aria-pressed", String(Number(node.dataset.size) === size));
}
export function fillLooks(ui, names, press) { const document = ui.looks.ownerDocument, all = names.map(name => { const picture = sheet(document, 160, 104), node = document.createElement("button"), words = document.createElement("span"); node.type = "button"; node.dataset.name = name; words.textContent = LOOK_WORDS[name]; node.append(picture, words); node.addEventListener("click", () => press(name)); return { name, node, picture }; }); ui.looks.append(...all.map(a => a.node)); return now => { for (const { name, node, picture } of all) { node.setAttribute("aria-pressed", String(name === now)); miniature(picture, doodles(["sun", "flower"]), { look: name, floor: true, pad: 18 }); } }; }

/** The owner's boards: a picture, the name, the day, rename and delete. */
export function showBoards(ui, shelf, { open, rename, remove }) {
  const document = ui.boards.ownerDocument, today = new Date().toDateString(), day = at => { const date = new Date(at); return date.toDateString() === today ? date.toLocaleTimeString(LOCALE, { hour: "numeric", minute: "2-digit" }) : date.toLocaleDateString(LOCALE, { day: "numeric", month: "long" }); };
  ui.boards.replaceChildren(...shelf.list.map(board => {
    const row = document.createElement("li"), press = document.createElement("button"), picture = sheet(document, 560, 236), line = document.createElement("div"), about = document.createElement("span"), name = document.createElement("strong"), when = document.createElement("small"), own = nameOf(board); if (board === shelf.now) row.dataset.on = "";
    press.type = "button"; press.className = "drawing-open"; press.setAttribute("aria-label", `${inLanguage("Open")} ${own || inLanguage("New board")}`); press.setAttribute("translate", "no"); press.append(picture); press.addEventListener("click", () => open(board.id)); miniature(picture, board.items, { look: board.look, floor: true, pad: 22 }); name.textContent = own || inLanguage("New board"); name.setAttribute("translate", "no"); when.textContent = board.items.length ? day(board.at) : inLanguage("Empty"); when.setAttribute("translate", "no"); about.append(name, when); line.className = "drawing-line"; line.append(about);
    if (board.items.length) {
      const change = button(document, { words: "Rename", sign: "write", press() { const field = document.createElement("input"); field.value = own; field.maxLength = 60; field.setAttribute("aria-label", "Name of the board"); let done = false; const end = keep => { if (done) return; done = true; if (keep) rename(board.id, field.value); else about.replaceChildren(name, when); field.replaceWith(about); }; field.addEventListener("keydown", event => { event.stopPropagation(); if (event.key === "Enter" || event.key === "Escape") { event.preventDefault(); end(event.key === "Enter"); } }); field.addEventListener("blur", () => end(true)); about.replaceWith(field); field.focus(); field.select(); } });
      const gone = button(document, { words: "Delete", sign: "gone", press() { if ("sure" in gone.dataset) { remove(board.id); return; } gone.dataset.sure = ""; gone.textContent = inLanguage("Delete?"); gone.setAttribute("aria-label", inLanguage("Press again to delete")); setTimeout(() => { if (!gone.isConnected) return; delete gone.dataset.sure; gone.replaceChildren(icon(document, "gone")); gone.setAttribute("aria-label", "Delete"); }, 4000); } }); line.append(change, gone);
    }
    row.append(press, line); return row;
  }));
}
