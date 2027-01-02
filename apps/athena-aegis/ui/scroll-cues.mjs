// CALM-SCROLL-1: what shows that a page goes on.
//
// At rest a scroll bar is a faint line. It comes up while its page moves or
// when it is pointed at (design.css reads data-scrolling). A long page of
// cards or settings fades out above the Ask bar, and a small arrow there says
// that more follows. At its end the arrow and the fade are gone, so the last
// row is never half hidden.

/** Whether enough is left below to speak of. */
export const goesOn = ({ scrollTop, scrollHeight, clientHeight }) => clientHeight > 0 && scrollHeight - clientHeight - scrollTop > 24;

/**
 * @param {{document:Document, pages:HTMLElement, below:HTMLButtonElement,
 *   still?:()=>boolean, wait?:number}} parts
 */
export function createScrollCues({ document, pages, below, still = () => false, wait = 900 }) {
  const moving = new WeakMap();
  function look() {
    const on = !pages.hidden && goesOn(pages);
    if (below.hidden !== on) return;
    // The button is pressed until there is nothing more: whoever is on it stays on the page.
    if (!on && document.activeElement === below) pages.focus({ preventScroll: true });
    below.hidden = !on;
    pages.dataset.below = String(on);
  }
  document.addEventListener("scroll", event => {
    const at = event.target === document ? document.documentElement : event.target;
    if (!at?.dataset) return;
    if (at.dataset.scrolling === undefined) at.dataset.scrolling = "";
    clearTimeout(moving.get(at));
    moving.set(at, setTimeout(() => { delete at.dataset.scrolling; }, wait));
    if (at === pages) look();
  }, { capture: true, passive: true });
  below.addEventListener("click", () => pages.scrollBy({ top: pages.clientHeight * .8, behavior: still() ? "auto" : "smooth" }));
  const sizes = new ResizeObserver(look);
  for (const node of [pages, ...pages.children]) sizes.observe(node);
  look();
  return { look };
}

const WRITES = "input:not([type=range],[type=checkbox],[type=radio],[type=file]),textarea,[contenteditable=true]";
/**
 * KEEP-SIGHT-1: a phone that is turned, or a window that gets another width, lays a page out anew, and what somebody
 * was reading can end up far above or below. The line that stood in the middle, or the field they write in, is brought
 * back to the middle when it went out of sight. A keyboard that comes up changes only the height and moves nothing.
 */
export function keepInSight(window, { rest = 150, settle = 400 } = {}) {
  const { document } = window; let mark = null, timer = 0, later = 0, wide = 0, still = 0;
  // Asked later: at the start this question alone would have the whole page laid out once more.
  setTimeout(() => { wide ||= window.innerWidth; }, 1500);
  const seen = node => { const { top, bottom, height } = node.getBoundingClientRect(); return height > 0 && (top + bottom) / 2 > 40 && (top + bottom) / 2 < window.innerHeight - 24; };
  const take = box => {
    if (!box.isConnected || box.clientHeight < 120) return; if (box.scrollTop <= 4) { mark = null; return; }
    const { left, top, width, height } = box.getBoundingClientRect(), at = document.elementFromPoint(left + width / 2, top + height / 2);
    // The gap between two cards says nothing: look a little above and below it, too.
    const found = [0, 30, -30, 60, -60, 100, -100].map(by => document.elementFromPoint(left + width / 2, top + height / 2 + by)).find(node => node && node !== box && box.contains(node) && node.getBoundingClientRect().height < height * .6);
    mark = found ?? (at && at !== box && box.contains(at) ? at : null);
  };
  document.addEventListener("scroll", event => {
    const box = event.target; if (performance.now() < still || !box?.getBoundingClientRect) return;
    clearTimeout(timer); timer = setTimeout(() => { if (window.innerWidth === wide) take(box); }, rest);
  }, { capture: true, passive: true });
  window.addEventListener("resize", () => {
    if (window.innerWidth === wide) return; wide = window.innerWidth; still = performance.now() + settle; clearTimeout(timer);
    const writes = document.activeElement, kept = mark?.contains(writes) || writes?.matches?.(WRITES) && mark ? writes : mark; if (!kept) return;
    clearTimeout(later); later = setTimeout(() => { if (kept.isConnected && kept.checkVisibility() && !seen(kept)) kept.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" }); still = performance.now() + 120; }, 120);
  });
}
