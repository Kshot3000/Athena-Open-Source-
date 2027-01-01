/**
 * START-1: the first page of a screen where one asks her for something. The
 * picture, one sentence, the box to type in, and a few things to begin with.
 * The box is the screen's own form: it stands here while nothing is open and
 * goes back to the bar at the top when something is.
 */
import { dressSign } from "./signs.mjs";
const make = (document, tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };

/** Things to press: {title, line, icon, tag, act}. */
export const ideaCards = (document, ideas) => ideas.map(({ title: name, line, icon, tag, act }) => {
  const card = make(document, "button", "start-idea"); card.type = "button"; card.addEventListener("click", act);
  if (icon) { card.append(dressSign(make(document, "span", "start-glyph"), icon)); }
  const said = make(document, "span"); said.append(make(document, "strong", "", name)); if (line) said.append(make(document, "small", "", line)); if (tag) said.append(make(document, "em", "", tag)); card.append(said);
  return card;
});

/**
 * @param ask whether there is a place for the form; seatForm puts it there
 * @param ideas {title, line, icon, tag, act}: a press fills the box or opens something
 * @param steps what will happen, in order, in a few words each
 */
export function startPage(document, { picture, title, words, ask = true, ideas = [], steps = [], more = [] }) {
  const page = make(document, "section", "start"), art = make(document, "img", "start-art");
  art.src = `./assets/start/${picture}.webp`; art.alt = ""; art.decoding = "async";
  page.append(art, make(document, "h3", "", title), make(document, "p", "start-words", words));
  if (ask) page.append(make(document, "div", "start-ask"));
  if (ideas.length) {
    const list = make(document, "div", "start-ideas"); list.dataset.many = String(ideas.length);
    list.append(...ideaCards(document, ideas)); page.append(list);
  }
  if (steps.length) { const list = make(document, "ol", "start-steps"); list.append(...steps.map(step => make(document, "li", "", step))); page.append(list); }
  page.append(...more);
  return page;
}

const lines = new WeakMap();
/** What went wrong with the address just typed stands right under it, not in the far corner of the window. */
function seatLine(form, bar, box) {
  if (!lines.has(form)) { const line = bar.closest?.("dialog")?.querySelector('.jobs-side>p[role="status"]'); lines.set(form, line ? { line, home: line.parentElement, next: line.nextElementSibling } : null); }
  const kept = lines.get(form); if (!kept) return; const { line, home, next } = kept;
  if (box) { if (line.parentElement !== box) box.append(line); } else if (line.parentElement !== home) home.insertBefore(line, next?.parentElement === home ? next : null);
}
/** Puts the form in its place: on the first page, or in the bar before the way out. */
export function seatForm(form, bar, page = null) {
  const box = page?.querySelector(".start-ask") ?? null, had = form.contains(form.ownerDocument.activeElement) ? form.ownerDocument.activeElement : null;
  if (box) { if (form.parentElement !== box) box.append(form); } else if (form.parentElement !== bar) bar.append(form);
  seatLine(form, bar, box); if (had) had.focus({ preventScroll: true });
}
