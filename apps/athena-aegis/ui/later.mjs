// FAST-START-1: a page's code is read when the page is first needed.
//
// Athena has some eighty pages. Reading and building all of them before the
// home screen stood there kept a phone dark for seconds, for pages most people
// open once a month. `later` stands in for such a page: the first thing asked
// of it that needs the page brings its code, and from then on it is the page.

/** What a page that was never opened answers. It is closed, hears nothing and has nothing to draw. */
export const ASLEEP = Object.freeze({
  isOpen: false, running: false, listening: false, busy: false,
  hear: () => false, takesStop: () => false, render() {}, refresh() {}, tell() {}, close() {},
  // What it keeps is in storage, and privacy.mjs takes that away itself.
  forget() {},
});

/**
 * @param {() => Promise<object>} load the page's module
 * @param {(module: object) => object} make builds the page, once
 * @param {object} asleep what is answered without the page, where ASLEEP is not enough. Each
 *   value (not function) that others read from the page has to stand here or in ASLEEP.
 * @param {(error: unknown) => void} problem hears when the page's code could not be read
 */
export function later(load, make, asleep = {}, problem = () => {}) {
  let page = null, coming = null;
  const ready = () => coming ??= load().then(module => page = make(module)).catch(error => { coming = null; throw error; });
  const still = Object.create(null, { ...Object.getOwnPropertyDescriptors(ASLEEP), ...Object.getOwnPropertyDescriptors(asleep) });
  return new Proxy(Object.freeze({}), {
    get(_, name) {
      if (name === "ready") return ready;
      // Not a promise: `await page` gives the page's stand-in back.
      if (name === "then" || typeof name === "symbol") return undefined;
      if (page) { const value = page[name]; return typeof value === "function" ? value.bind(page) : value; }
      if (name in still) return still[name];
      return async (...args) => { let made; try { made = await ready(); } catch (error) { problem(error); return undefined; } return made[name](...args); };
    },
  });
}

/** How long a mouse rests on a button before it means it: one that only passes over reads nothing. */
export const DWELL = 90;
/**
 * Reads a page while its button is being pressed, or while a mouse rests on it.
 * @param {Record<string, {ready: () => Promise<object>}>} pages by the name of their button, without "nav-"
 */
export function readSoon(document, pages, wait = (run, ms) => setTimeout(run, ms), stop = timer => clearTimeout(timer)) {
  let over = "", timer = 0;
  const of = event => { const node = event.target.closest?.("[id^=nav-],[data-opens]"), name = (node?.dataset.opens ?? node?.id ?? "").replace(/^nav-/, ""); return Object.hasOwn(pages, name) ? name : ""; };
  // What goes wrong here is told when the page is opened.
  const read = name => void pages[name].ready().catch(() => {});
  document.addEventListener("pointerdown", event => { const name = of(event); if (name) read(name); }, { capture: true, passive: true });
  document.addEventListener("pointerover", event => {
    const name = event.pointerType === "mouse" ? of(event) : "";
    if (name === over) return;
    stop(timer); over = name;
    if (name) timer = wait(() => read(name), DWELL);
  }, { capture: true, passive: true });
}
