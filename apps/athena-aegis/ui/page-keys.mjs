/**
 * PAGE-KEYS-1: PageDown, PageUp, Home, End and the arrows move what can be
 * moved. The browser only scrolls the part the keyboard stands in, and that is
 * a page's title, a tab or the Ask bar: beside the part that is longer than the
 * window. On about twenty pages, on the tabs and in the chat these keys did
 * nothing. Whatever handles a key itself has taken it before this is asked.
 */
const TURN = new Set(["PageDown", "PageUp"]), WALK = new Set(["ArrowDown", "ArrowUp", "Home", "End"]), OWN_KEYS = "input[type=range],input[type=number],select,audio,video,iframe,[role=slider],[role=spinbutton],[role=listbox],[role=menu],[role=application]";
const PRESSED = "a[href],button,summary,input,textarea,[contenteditable]:not([contenteditable=false]),[role=button],[role=tab],[role=menuitem],[role=option],[role=gridcell],canvas,svg";
const DOWN = new Set(["PageDown", "ArrowDown", "End"]);

/** How far one key goes in a part so high. */
export const stepOf = (key, high) => key.startsWith("Page") ? Math.max(high * .875, high - 120) : key.startsWith("Arrow") ? 48 : Infinity;

/** Can this part still go that way? */
const goes = (node, down) => node.scrollHeight > node.clientHeight + 1 && (down ? node.scrollTop + node.clientHeight < node.scrollHeight - 1 : node.scrollTop > 0);

export function pageKeys(page, { still = () => false } = {}) {
  const window = page.defaultView, rolls = node => /auto|scroll/.test(window.getComputedStyle(node).overflowY);
  let last = null, goal = { part: null, to: 0, until: 0 };
  /** The largest part in sight that can go that way. */
  function largest(root, down) {
    if (last?.isConnected && root.contains(last) && last.checkVisibility() && goes(last, down)) return last;
    let best = null, most = 0;
    for (const node of [root, ...root.querySelectorAll("*")]) {
      const area = node.clientHeight * node.clientWidth;
      if (area > most && node.clientHeight > 80 && goes(node, down) && rolls(node) && node.checkVisibility({ visibilityProperty: true }) && !node.matches("textarea")) { best = node; most = area; }
    }
    return last = best;
  }
  window.addEventListener("keydown", event => {
    const { key, target } = event;
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || !TURN.has(key) && !WALK.has(key) || !target.closest) return;
    if (target.closest(OWN_KEYS) || WALK.has(key) && target.closest(PRESSED)) return;
    const down = DOWN.has(key), root = [...page.querySelectorAll("dialog[open]")].at(-1) ?? page.body;
    // A part around the keyboard that can move is moved by the browser.
    for (let node = target; node && node !== root.parentElement; node = node.parentElement) if (goes(node, down) && rolls(node)) return;
    const part = largest(root, down);
    if (!part) return;
    event.preventDefault();
    // Pressed again while it still glides: from where it is going, or two quick presses would be one and a half.
    const step = stepOf(key, part.clientHeight), now = window.performance.now(), from = goal.part === part && now < goal.until ? goal.to : part.scrollTop, most = part.scrollHeight - part.clientHeight;
    const to = step === Infinity ? down ? most : 0 : Math.min(most, Math.max(0, from + (down ? step : -step)));
    goal = { part, to, until: now + 400 };
    part.scrollTo({ top: to, behavior: event.repeat || still() ? "instant" : "smooth" });
  });
}
