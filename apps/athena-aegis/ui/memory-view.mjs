// MEMORY-WINDOW-1: the notes in the Memory window. Newest first, each with the
// day it was kept; a few at a time, with a field to find one once there are
// many. It changes nothing by itself: the app hands in what a press does.
import { whenFull, whenShort } from "./chat-days.mjs";

/** So many notes stand in the window before "Show all". */
export const FIRST_NOTES = 6;
/** From so many notes on there is a field to find one. */
export const FIND_FROM = 9;
const SURE_MS = 5000;

const midnight = at => { const day = new Date(at); return day.setHours(0, 0, 0, 0); };
/** The day a note was kept: "Today", "Yesterday", a weekday, then the date. "" when it has no readable time. */
export function keptOn(ts, now = Date.now(), locale = undefined) {
  const at = Date.parse(ts);
  if (Number.isNaN(at)) return "";
  const nights = Math.round((midnight(now) - midnight(at)) / 86_400_000);
  return nights <= 0 ? "Today" : nights === 1 ? "Yesterday" : whenShort(at, now, locale);
}

const plain = text => String(text ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/gu, " ").trim();
/**
 * The pieces of a note with what was looked for lit. The finder matches every
 * looked-for word, in any order, accents and capitals aside, so the lighting
 * does the same: a word of the note is lit whole when a looked-for word is in
 * it, every time it stands there. (Chat search keeps its own phrase lighting.)
 */
export function litNotePieces(text, looked = "") {
  const whole = String(text ?? "");
  const words = plain(looked).split(" ").filter(Boolean);
  if (!whole || !words.length) return whole ? [{ text: whole, found: false }] : [];
  const pieces = [];
  for (const part of whole.match(/[\p{L}\p{N}\p{M}]+|[^\p{L}\p{N}\p{M}]+/gu) ?? []) {
    const found = /^[\p{L}\p{N}\p{M}]/u.test(part) && words.some(word => plain(part).includes(word));
    const last = pieces[pieces.length - 1];
    if (last && last.found === found) last.text += part; else pieces.push({ text: part, found });
  }
  return pieces;
}
/** What the window shows: newest first, only notes with every word looked for, and `first` of them unless all are asked for. */
export function notesToShow(notes, looked = "", all = false, first = FIRST_NOTES) {
  const words = plain(looked).split(" ").filter(Boolean);
  const found = [...notes].reverse().filter(note => { const text = plain(note.text); return words.every(word => text.includes(word)); });
  // One note behind a button would take the room the button takes.
  return all || words.length || found.length <= first + 1 ? { found, shown: found } : { found, shown: found.slice(0, first) };
}

/**
 * @param {(id: string) => HTMLElement} $ finds a part of the window
 * @param {{ notes: () => object[], forget: (note: object) => void, forgetAll: () => void, start: (words: string) => void, locale?: string }} host
 */
export function createMemoryView($, { notes, forget, forgetAll, start, locale }) {
  const list = $("memory-list"), find = $("memory-find"), more = $("memory-more"), every = $("memory-forget-all");
  const ideas = [...$("memory-empty").querySelectorAll("[data-start]")];
  let all = false, sure = 0;

  const tell = () => notes().length ? $("memory-tell") : ideas[0];
  const notSure = () => { clearTimeout(sure); sure = 0; every.textContent = "Forget all notes"; delete every.dataset.sure; };

  function row(note, looked) {
    const [li, box, text, when, button] = ["li", "div", "span", "time", "button"].map(tag => document.createElement(tag));
    text.translate = false;
    text.append(...litNotePieces(note.text, looked).map(piece => {
      if (!piece.found) return piece.text;
      const lit = document.createElement("mark"); lit.textContent = piece.text; return lit;
    }));
    const day = keptOn(note.ts, Date.now(), locale);
    if (day) { when.dateTime = note.ts; when.textContent = day; when.title = whenFull(Date.parse(note.ts), locale); }
    button.type = "button"; button.textContent = "Forget"; button.setAttribute("aria-label", "Forget: " + note.text);
    button.addEventListener("click", () => {
      const at = [...list.children].indexOf(li);
      forget(note);
      // The list was drawn again: the keyboard goes on with the note that took its place.
      (list.children[Math.min(at, list.children.length - 1)]?.querySelector("button") ?? tell()).focus();
    });
    box.append(text, ...(day ? [when] : [])); li.append(box, button);
    return li;
  }

  function draw() {
    const held = notes(), many = held.length >= FIND_FROM;
    if (!many) find.value = "";
    const { found, shown } = notesToShow(held, find.value, all);
    list.replaceChildren(...shown.map(note => row(note, find.value)));
    find.hidden = !many;
    $("memory-none").hidden = !held.length || found.length > 0;
    $("memory-empty").hidden = held.length > 0;
    $("memory-actions").hidden = !held.length;
    more.hidden = !(shown.length < found.length || all && !find.value.trim() && notesToShow(held).shown.length < held.length);
    more.textContent = all ? "Show fewer" : `Show all ${held.length} notes`;
    more.setAttribute("aria-expanded", String(all));
    notSure();
  }

  find.addEventListener("input", draw);
  more.addEventListener("click", () => {
    all = !all; draw();
    if (!all) $("memory-dialog").scrollTop = 0;
  });
  // Everything at once is asked for twice, as with all chats.
  every.addEventListener("click", event => {
    if (event.detail > 1) return;   // a double click is one press, not a yes
    if (!sure) { every.textContent = "Forget all for good?"; every.dataset.sure = ""; sure = setTimeout(notSure, SURE_MS); return; }
    notSure(); forgetAll(); tell().focus();
  });
  $("memory-tell").addEventListener("click", () => start("Remember that "));
  for (const idea of ideas) idea.addEventListener("click", () => start(idea.dataset.start));
  return {
    draw,
    /** The window was closed: next time it opens on its first notes. */
    closed() { all = false; find.value = ""; notSure(); },
  };
}
