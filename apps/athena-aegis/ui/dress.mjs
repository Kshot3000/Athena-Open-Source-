// DRESS-LATER-1: the home screen is painted before the looks of the pages are read.
//
// A browser paints nothing until every stylesheet in the head is there. Eighty
// of them belong to pages that are closed at the start, and a phone waited half
// a second for those. They stand in index.html with `disabled`, in their usual
// order, so which rule wins has not changed. They are put on as soon as the home
// screen stands, or at the first press or key. A page opened in that moment is
// kept out of sight (`data-dressing`, dialogs.css) until its looks are there.

const LATEST = 4000;
/** After the first picture, when nothing else is waiting. A window nobody sees draws none, so not for ever. */
const afterPicture = run => {
  requestAnimationFrame(() => (globalThis.requestIdleCallback ?? (run => setTimeout(run, 100)))(run, { timeout: 600 }));
  setTimeout(run, 2500);
};
/** @returns a promise: every page has its looks. */
export function dressPages(document, soon = afterPicture) {
  const root = document.documentElement, links = [...document.querySelectorAll("link[rel=stylesheet][disabled]")];
  if (!links.length) return Promise.resolve();
  root.dataset.dressing = "";
  return new Promise(done => {
    let begun = false;
    const begin = () => {
      if (begun) return;
      begun = true;
      for (const name of ["pointerdown", "keydown"]) document.removeEventListener(name, begin, true);
      // One that can't be read never keeps the others, or a page, out of sight.
      const each = links.map(link => new Promise(next => { link.onload = link.onerror = next; link.disabled = false; }));
      const late = new Promise(next => setTimeout(next, LATEST));
      void Promise.race([Promise.all(each), late]).then(() => { delete root.dataset.dressing; done(); });
    };
    for (const name of ["pointerdown", "keydown"]) document.addEventListener(name, begin, { capture: true, passive: true });
    soon(begin);
  });
}
