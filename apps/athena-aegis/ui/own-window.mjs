/**
 * OWN-WINDOW-1: her window is an app, not a page in a browser. She is drawn
 * with a browser's parts, and three of its habits showed through (owner,
 * 2026-12-22: "top tier professional grade"; 2026-12-23: "improving User
 * experience and interface"):
 *
 * - the right mouse button opened the browser's list (Back, Refresh, Save
 *   as, Print) anywhere on her screen. Here it opens her own short list where
 *   there is something to do, and nothing where there is not;
 * - F5 and Ctrl+R loaded her page again, and with it went a chat that is not
 *   kept. Those keys, and a few more that are a browser's, do nothing now;
 * - the words on buttons and headings could be marked like text on a web
 *   page (the rule for that is in olympus.css).
 *
 * A field for typing keeps the system's own list: cut, copy, paste.
 */
import { sign } from "./answer-keep.mjs";

const FIELD = "textarea,[contenteditable]:not([contenteditable=false]),input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit],[type=reset],[type=color],[type=file],[type=image])";

/**
 * The list for a place. `null` leaves the place its own list, an empty list
 * means no list at all.
 * @param {{ field?: boolean, marked?: string, link?: string, opens?: boolean, picture?: boolean, message?: "" | "answer" | "own" }} place
 */
export function waysAt({ field = false, marked = "", link = "", opens = false, picture = false, message = "" } = {}) {
  if (field) return null;
  if (marked.trim()) return [{ id: "copy", name: "Copy" }];
  if (link) return [...(opens ? [{ id: "open", name: "Open link" }] : []), { id: "link", name: "Copy link" }];
  // A picture in a chat keeps the system's "Save picture as" and "Copy picture".
  if (picture) return null;
  if (message) return [{ id: "copy", name: message === "own" ? "Copy message" : "Copy answer" }];
  return [];
}

/**
 * True for a key that is the browser's and would load her page again, leave
 * it, or ask a browser's question. Keys with a use in her app are not here:
 * Ctrl+F is her search, Ctrl+P prints the open chat.
 */
export function browsersKey(event) {
  const key = event.key?.length === 1 ? event.key.toLowerCase() : event.key, held = event.ctrlKey || event.metaKey;
  // F5 loads the page again, F7 asks about "caret browsing".
  if (key === "F5" || key === "F7" || key === "BrowserRefresh") return true;
  if (!held || event.altKey) return false;
  // Ctrl+R loads it again (with Shift too), Ctrl+S saves the page as a file, Ctrl+O opens a file in its place, Ctrl+U shows its source.
  return key === "r" || !event.shiftKey && (key === "s" || key === "o" || key === "u");
}

/** At the pointer, down and to the right; turned over where the window ends. */
export function placeAt(point, list, room, edge = 8) {
  const x = point.x + list.width + edge <= room.width ? point.x : point.x - list.width, y = point.y + list.height + edge <= room.height ? point.y : point.y - list.height;
  return { x: Math.max(edge, Math.min(x, room.width - list.width - edge)), y: Math.max(edge, Math.min(y, room.height - list.height - edge)) };
}

/** What stands under the pointer, read from the page. */
export function placeOf(target, selection, messageOf = () => "") {
  const node = target?.nodeType === 1 ? target : target?.parentElement;
  if (!node?.closest) return {};
  if (node.closest(FIELD)) return { field: true };
  // Marked words count where the pointer is on them, not somewhere else on the screen.
  const marked = selection && !selection.isCollapsed && selection.containsNode(node, true) ? String(selection) : "";
  const link = node.closest(".message-content .md-link"), picture = !!node.closest(".message img");
  return { node, marked, link: link?.title ?? "", opens: link?.getAttribute("role") === "link", linkNode: link, picture, message: messageOf(node) };
}

/**
 * @param {HTMLElement} list a popover with the look of the other small lists
 * @param {{ message: (node: Element) => "" | "answer" | "own", use: (way: string, place: object) => void }} host
 */
export function createOwnWindow(list, host) {
  const doc = list.ownerDocument, win = doc.defaultView, mouse = win.matchMedia("(hover:hover) and (pointer:fine)");
  const close = () => { if (list.matches(":popover-open")) list.hidePopover(); };
  list.tabIndex = -1;
  list.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key], all = [...list.children]; if (!step) return;
    const now = all.indexOf(doc.activeElement); event.preventDefault(); all[now < 0 ? (step > 0 ? 0 : all.length - 1) : (now + step + all.length) % all.length].focus();
  });
  // The right button on her own list is not a second list.
  list.addEventListener("contextmenu", event => { event.preventDefault(); event.stopPropagation(); });
  doc.addEventListener("contextmenu", event => {
    // A part with its own list (a chat in the column, a 3D view) has shown it already.
    // A finger held on words marks them and brings the phone's own bar: that stays.
    if (event.defaultPrevented || !mouse.matches || event.pointerType === "touch" || event.pointerType === "pen") return;
    const place = placeOf(event.target, doc.getSelection(), host.message), ways = waysAt(place);
    if (!ways) return;
    event.preventDefault(); close();
    if (!ways.length) return;
    const back = doc.activeElement;
    list.replaceChildren(...ways.map(way => {
      const row = doc.createElement("button"), name = doc.createElement("strong");
      row.type = "button"; row.setAttribute("role", "menuitem"); row.dataset.way = way.id; name.textContent = way.name;
      row.append(sign(doc, way.id), name); row.addEventListener("click", () => { close(); host.use(way.id, place); }); return row;
    }));
    list.showPopover();
    const at = placeAt({ x: event.clientX, y: event.clientY }, list.getBoundingClientRect(), { width: win.innerWidth, height: win.innerHeight });
    list.style.left = `${Math.round(at.x)}px`; list.style.top = `${Math.round(at.y)}px`;
    // The arrow keys work at once. Opened with the mouse no entry is ringed; opened with the keyboard the first one is.
    (event.button === 2 ? list : list.firstElementChild).focus({ preventScroll: true });
    // Focus goes back where it was when the list closes.
    list.addEventListener("toggle", () => { if (!list.matches(":popover-open") && doc.activeElement === doc.body) back?.focus?.({ preventScroll: true }); }, { once: true });
  });
  // The list belongs to a place on the screen, so it goes when the screen moves.
  doc.addEventListener("scroll", event => { if (event.target !== list) close(); }, { capture: true, passive: true });
  win.addEventListener("resize", close); win.addEventListener("blur", close);
  // Last in line: a view that uses one of these keys itself has had it by now.
  win.addEventListener("keydown", event => { if (!event.defaultPrevented && browsersKey(event)) event.preventDefault(); });
  return { close };
}
