// HINTS-1: her own small hint boxes. A thing with a `title` used to show the
// grey box of Windows: another program's look on her screen, late, and never
// for the keyboard. Now the words come in her own colours, a little sooner,
// also for a button that is only a sign, and for the Tab key. A hint never
// repeats words that can already be read where they stand.
//
// While the pointer is on a thing its `title` is kept here and the attribute
// is empty, which is how a page tells the system to show no box of its own.
// `node.title` still reads and writes the real words in that time, and the
// attribute is back the moment the pointer leaves.

/** How long the pointer rests on a thing before its hint shows, in ms. */
export const WAIT = 450;
/** After a hint closed, the next one shows at once for this long, in ms. */
export const SOON = 700;
/** Above this size a thing is an area, and its hint stands by the pointer. */
export const AREA = Object.freeze({ wide: 280, high: 96 });
/** A button that is only a sign is no larger than this; anything larger speaks for itself. */
export const SIGN = 72;

const GAP = 8, EDGE = 8, BY_POINTER = 22;
const CONTROL = "button,a[href],summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=switch]";

const STEPS = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"]);

const flat = text => String(text ?? "").replace(/\s+/gu, " ").trim();
/** A name in letters or digits; "×", "…" or an arrow is a sign, not a name. */
const says = text => /[\p{L}\p{N}]/u.test(text);

/**
 * The words of a thing's hint, or "" when it needs none.
 * @param {{ title?: string | null, label?: string | null, text?: string, sign?: boolean, cut?: () => boolean }} thing
 *   `text` is what can be read on it, `sign` whether it is a small button,
 *   `cut` tells whether some of its words are cut off.
 */
export function hintWords({ title, label, text, sign = false, cut = () => false }) {
  const said = flat(title), shown = flat(text);
  if (said) return said === shown && !cut() ? "" : said;
  // A sign alone gets its name. A button that already says something needs none.
  return sign && !says(shown) ? flat(label) : "";
}

/**
 * Where a hint stands: under its thing and centred on it, above when there is
 * no room below, and never over the edge of the window. Over an area it stands
 * by the pointer instead.
 * @param {{ left: number, top: number, width: number, height: number }} thing
 * @param {{ width: number, height: number }} hint
 * @param {{ width: number, height: number }} room
 * @param {{ x: number, y: number } | null} [pointer]
 */
export function placeHint(thing, hint, room, pointer = null) {
  const area = pointer && (thing.width > AREA.wide || thing.height > AREA.high);
  const middle = area ? pointer.x : thing.left + thing.width / 2;
  const under = area ? pointer.y + BY_POINTER : thing.top + thing.height + GAP;
  const over = (area ? pointer.y - GAP : thing.top - GAP) - hint.height;
  const below = under + hint.height <= room.height - EDGE || over < EDGE;
  const x = Math.max(EDGE, Math.min(middle - hint.width / 2, room.width - EDGE - hint.width));
  const y = Math.max(EDGE, Math.min(below ? under : over, room.height - EDGE - hint.height));
  return { x: Math.round(x), y: Math.round(y), side: below ? "below" : "above" };
}

/** Whether some of what a thing says is cut off (three dots, a clamped line). */
function cutOff(node, view) {
  for (const part of [node, ...node.querySelectorAll("*")]) {
    if (part.scrollWidth <= part.clientWidth + 1 && part.scrollHeight <= part.clientHeight + 1) continue;
    const style = view.getComputedStyle(part);
    if (style.overflowX !== "visible" || style.overflowY !== "visible") return true;
  }
  return false;
}

/** The nearest thing that can have a hint: one with a title, or a control with a name. */
function hinted(node, kept) {
  for (let at = node?.nodeType === 1 ? node : node?.parentElement; at; at = at.parentElement) {
    if (at === kept || at.hasAttribute("title") || (at.hasAttribute("aria-label") && at.matches(CONTROL))) return at;
  }
  return null;
}

/**
 * @param {Document} doc
 * @param {{ say?: (text: string) => string }} [host] `say` puts a text into the chosen language
 */
export function createHints(doc, { say = text => text } = {}) {
  const win = doc.defaultView, mouse = win.matchMedia("(hover:hover) and (pointer:fine)");
  const box = doc.createElement("div");
  box.className = "hint"; box.popover = "manual"; box.translate = false; box.setAttribute("aria-hidden", "true");
  doc.body.append(box);

  // `kept` is the thing whose title is held here, `standIn` the attribute that says it meanwhile.
  let kept = null, title = null, standIn = "", byKey = false, waiting = false, timer = 0, closedAt = -Infinity, tabbed = false;
  const pointer = { x: -1, y: -1 };

  const inWords = text => kept.closest("[translate=no]") ? text : say(text);
  const words = () => {
    const at = kept.getBoundingClientRect();
    return hintWords({
      title: title && inWords(title), label: standIn === "aria-label" ? "" : kept.getAttribute("aria-label"), text: kept.textContent,
      sign: kept.matches(CONTROL) && at.width <= SIGN && at.height <= SIGN, cut: () => cutOff(kept, win)
    });
  };

  const hide = () => {
    win.clearTimeout(timer); timer = 0; waiting = false;
    if (!box.matches(":popover-open")) return;
    closedAt = win.performance.now(); box.hidePopover();
  };
  const show = () => {
    timer = 0;
    const text = kept?.isConnected ? words() : "";
    if (!text) return hide();
    box.textContent = text;
    // Shown afresh, so that it stands above a small window that opened since.
    if (box.matches(":popover-open")) box.hidePopover();
    box.showPopover();
    const place = placeHint(kept.getBoundingClientRect(), box.getBoundingClientRect(), { width: win.innerWidth, height: win.innerHeight }, byKey ? null : pointer);
    box.style.left = `${place.x}px`; box.style.top = `${place.y}px`; box.dataset.side = place.side;
  };
  const soon = () => { win.clearTimeout(timer); waiting = false; timer = win.setTimeout(show, win.performance.now() - closedAt < SOON ? 60 : WAIT); };

  const release = () => {
    if (!kept) return;
    const node = kept, was = title;
    kept = null; title = null; byKey = false;
    delete node.title;
    if (was === null) node.removeAttribute("title"); else node.setAttribute("title", was);
    if (standIn) node.removeAttribute(standIn);
    standIn = ""; hide();
  };
  const keep = node => {
    kept = node; title = node.getAttribute("title");
    // What a screen reader took from the title stays said.
    const label = node.getAttribute("aria-label");
    if (flat(title)) standIn = !flat(label) && !flat(node.textContent) ? "aria-label" : flat(label) !== flat(title) && !node.hasAttribute("aria-description") ? "aria-description" : "";
    if (standIn) node.setAttribute(standIn, inWords(title));
    // An empty title tells the system to show nothing here, not even an outer thing's words.
    node.setAttribute("title", "");
    Object.defineProperty(node, "title", {
      configurable: true, get: () => title ?? "",
      set(next) { title = String(next); if (standIn) node.setAttribute(standIn, inWords(title)); if (box.matches(":popover-open")) show(); }
    });
  };

  doc.addEventListener("pointerover", event => {
    if (event.pointerType === "touch" || !mouse.matches) return release();
    // The page moved under a pointer that lies still: no hint until it moves.
    const still = event.clientX === pointer.x && event.clientY === pointer.y;
    if (still && byKey) return;
    pointer.x = event.clientX; pointer.y = event.clientY;
    const node = hinted(event.target, kept);
    if (node === kept) return;
    release();
    if (!node) return;
    keep(node); if (still) waiting = true; else soon();
  }, { capture: true, passive: true });
  doc.addEventListener("pointermove", event => {
    pointer.x = event.clientX; pointer.y = event.clientY;
    // A thing that was taken off the page has no hint left.
    if (kept && !kept.isConnected) release(); else if (kept && waiting) soon();
  }, { capture: true, passive: true });
  doc.documentElement.addEventListener("pointerleave", release, { passive: true });

  // A press, a key or a turn of the wheel means the words are not needed now.
  doc.addEventListener("pointerdown", () => { tabbed = false; hide(); }, { capture: true, passive: true });
  doc.addEventListener("wheel", hide, { capture: true, passive: true });
  doc.addEventListener("scroll", hide, { capture: true, passive: true });
  win.addEventListener("resize", hide); win.addEventListener("blur", hide);

  // The keyboard: a thing reached with Tab or the arrow keys shows its hint too.
  doc.addEventListener("keydown", event => { tabbed = STEPS.has(event.key); hide(); }, { capture: true, passive: true });
  doc.addEventListener("focusin", event => {
    const node = event.target;
    if (!tabbed || !mouse.matches || !node.matches?.(":focus-visible") || hinted(node, kept) !== node) return;
    if (node !== kept) { release(); keep(node); }
    byKey = true; soon();
  }, { capture: true, passive: true });
  doc.addEventListener("focusout", event => { if (byKey && event.target === kept) release(); }, { capture: true, passive: true });

  return { release };
}
