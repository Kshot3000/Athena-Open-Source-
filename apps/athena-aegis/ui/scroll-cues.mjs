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
