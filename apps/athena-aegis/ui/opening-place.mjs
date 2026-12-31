// FAST-START-2: where the orb stands on the home screen, kept for the next
// start. opening.js puts its picture there before anything else is read.
// It belongs to this window, not to a person, so it is not in a profile.
export const OPENING_KEY = "athena.opening.v1";
/** After the orb came to rest: the greeting under it moves it a little while the start goes on. */
export const REST = 2500;
/** The canvas takes .9 s to come up over the picture (olympus.css). */
export const COMES_UP = 1000;

/** @param home whether the orb is in its place on the home screen, held still by nothing else */
export function keepOpening(core, { home, window = globalThis, storage = () => window.localStorage } = {}) {
  const root = core.ownerDocument.documentElement;
  let timer = 0;
  function keep() {
    if (!home()) return false;
    const at = /translate3d\((-?[\d.]+)px, ?(-?[\d.]+)px/.exec(core.style.transform), size = parseFloat(core.style.width);
    if (!at || !(size > 0)) return false;
    try { storage().setItem(OPENING_KEY, JSON.stringify({ w: window.innerWidth, h: window.innerHeight, x: +at[1], y: +at[2], size })); } catch { return false; }
    return true;
  }
  const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(keep, REST); };
  window.addEventListener("resize", soon);
  return {
    keep,
    /** The real orb is on the screen: it comes up over its picture, and then the picture goes. */
    lit() { soon(); if (root.dataset.opening) window.setTimeout(() => delete root.dataset.opening, COMES_UP); },
  };
}
