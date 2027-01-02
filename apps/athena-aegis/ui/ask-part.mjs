/**
 * ASK-PART-1: a few words marked in one of her answers, and a question about
 * just those. A small bar stands by the marked words: "Explain" asks at once,
 * "Ask about this" takes them along to the Ask bar, where they stand in quotes
 * until the question is sent. The words are the owner's quote: they go to her
 * model as text, never as something to do.
 */
import { sign } from "./answer-keep.mjs";
import { tooLong } from "./selected.mjs";

/** Whether words on this element can be marked: it is seen, and no part around it says they cannot. */
function markable(element, win) {
  if (element.checkVisibility && !element.checkVisibility({ visibilityProperty: true })) return false;
  for (let each = element; each; each = each.parentElement) { const way = win.getComputedStyle(each).userSelect; if (way === "none") return false; if (way !== "auto") return true; }
  return true;
}

/**
 * True when words outside the answer are marked too. Three clicks mark a
 * paragraph up to the next thing that can be marked. Buttons cannot
 * (OWN-WINDOW-1), so after a last paragraph that is far down the page: what
 * lies between is looked at, not just counted.
 */
function reachesBeyond(range, home) {
  if (home.contains(range.endContainer)) return false;
  const doc = home.ownerDocument, win = doc.defaultView, walk = doc.createTreeWalker(range.commonAncestorContainer, 4 /* text */);
  let last = home; while (last.lastChild) last = last.lastChild;
  walk.currentNode = last;
  for (let node; (node = walk.nextNode());) {
    if (range.comparePoint(node, 0) > 0) return false;
    const marked = node === range.endContainer ? node.data.slice(0, range.endOffset) : node.data;
    if (marked.trim() && markable(node.parentElement, win)) return true;
  }
  return false;
}

/** The words marked in one answer, or "" for anything else that is marked on the page. */
export function markedIn(selection, root) {
  if (!selection?.rangeCount || selection.isCollapsed) return "";
  const range = selection.getRangeAt(0), node = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  const home = node?.closest(".message:not(.message-user,.message-pending) .message-content"); if (!home || !root.contains(home)) return "";
  if (reachesBeyond(range, home)) return "";
  const words = String(selection).replace(/\n{3,}/g, "\n\n").trim();
  return words.replace(/[^\p{L}\p{N}]/gu, "").length < 2 || tooLong(words, false) ? "" : words;
}

/** Above the marked words when there is room and a mouse, else below; whole in the window. */
export function placePart(marked, bar, room, { below = false, edge = 8 } = {}) {
  const up = marked.top - bar.height - 8, y = !below && up >= edge ? up : marked.bottom + 8;
  return { x: Math.max(edge, Math.min((marked.left + marked.right) / 2 - bar.width / 2, room.width - bar.width - edge)), y: Math.max(edge, Math.min(y, room.height - bar.height - edge)) };
}

/**
 * @param {HTMLElement} root the bar, a manual popover
 * @param {{ messages: HTMLElement, scroller: HTMLElement, ways: () => {id: string, name: string, use: (words: string) => void}[] }} host
 */
export function createAskPart(root, host) {
  const doc = root.ownerDocument, win = doc.defaultView, finger = win.matchMedia("(pointer:coarse)");
  let pressed = false, soon = 0, words = "";
  const hide = () => { words = ""; if (root.matches(":popover-open")) root.hidePopover(); };
  function look() {
    clearTimeout(soon); if (pressed) return;
    const now = markedIn(doc.getSelection(), host.messages), ways = now ? host.ways() : []; if (!ways.length) return hide();
    words = now;
    root.replaceChildren(...ways.map(way => {
      const go = doc.createElement("button"), name = doc.createElement("span"); go.type = "button"; go.dataset.way = way.id; name.textContent = way.name; go.append(sign(doc, way.id), name);
      go.addEventListener("click", () => { const said = words; hide(); doc.getSelection()?.removeAllRanges(); way.use(said); }); return go;
    }));
    if (!root.matches(":popover-open")) root.showPopover();
    const range = doc.getSelection().getRangeAt(0), lines = [...range.getClientRects()].filter(box => box.width > 1), all = range.getBoundingClientRect(), first = lines[0] ?? all, view = host.scroller.getBoundingClientRect();
    // Marked words that are out of sight need no bar.
    if (all.bottom < view.top || all.top > view.bottom) return hide();
    const above = { left: first.left, right: first.right, top: first.top, bottom: Math.min(all.bottom, view.bottom - 60) };
    const at = placePart(above, root.getBoundingClientRect(), { width: win.innerWidth, height: win.innerHeight }, { below: finger.matches });
    root.style.left = `${Math.round(at.x)}px`; root.style.top = `${Math.round(at.y)}px`;
  }
  const later = wait => { clearTimeout(soon); soon = setTimeout(look, wait); };
  // The marked words stay marked while the bar is pressed.
  root.addEventListener("pointerdown", event => event.preventDefault()); root.addEventListener("mousedown", event => event.preventDefault());
  doc.addEventListener("pointerdown", event => { if (root.contains(event.target)) return; pressed = event.pointerType === "mouse"; hide(); }, true);
  doc.addEventListener("pointerup", () => { pressed = false; later(10); }, true); doc.addEventListener("pointercancel", () => { pressed = false; }, true);
  doc.addEventListener("selectionchange", () => { if (doc.getSelection()?.isCollapsed) hide(); else later(finger.matches ? 400 : 160); });
  host.scroller.addEventListener("scroll", () => { if (words) { hide(); later(180); } }, { passive: true });
  win.addEventListener("resize", hide);
  return { hide, get open() { return root.matches(":popover-open"); } };
}

/** The words as they stand over the Ask bar: one line, in quotes. */
export const inQuotes = (words, quoted = said => `“${said}”`) => { const line = words.replace(/\s+/g, " ").trim(); return quoted(line.length > 160 ? `${line.slice(0, 159).replace(/\s+\S*$/, "")}…` : line); };
