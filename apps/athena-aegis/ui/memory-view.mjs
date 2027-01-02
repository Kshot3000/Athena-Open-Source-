// MEMORY-WINDOW-1: the notes in the Memory window. Newest first, each with the
// day it was kept; a few at a time, with a field to find one once there are
// many. It changes nothing by itself: the app hands in what a press does.
import { MEMORY_LIMITS } from "./athena-memory.mjs";
import { whenFull, whenShort } from "./chat-days.mjs";
import { withThings } from "./things-later.mjs";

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
 * @param {{ notes: () => object[], forget: (note: object) => (() => void) | void, change: (note: object, words: string) => {ok: boolean, reply: string, id?: string}, forgetAll: () => void, start: (words: string) => void, locale?: string }} host
 */
export function createMemoryView($, { notes, forget, change, forgetAll, start, locale }) {
  const list = $("memory-list"), find = $("memory-find"), more = $("memory-more"), every = $("memory-forget-all");
  const ideas = [...$("memory-empty").querySelectorAll("[data-start]")];
  // NO-SLIP-1: the note that was just forgotten leaves its place to one line that has it back.
  let all = false, sure = 0, writing = null, lost = null;
  function lostRow() {
    const li = document.createElement("li"), said = document.createElement("span"), back = document.createElement("button"); li.className = "memory-lost"; li.setAttribute("role", "status"); said.textContent = "Forgotten."; back.type = "button"; back.dataset.took = "undo"; back.textContent = "Undo";
    back.addEventListener("click", () => { const { back: again, text } = lost; lost = null; again(); draw(); const row = [...list.children].find(each => each.querySelector("span")?.textContent === text); (row?.querySelector(".memory-acts button:last-child") ?? tell()).focus(); });
    li.append(said, back); return li;
  }

  const tell = () => notes().length ? $("memory-tell") : ideas[0];
  const notSure = () => { clearTimeout(sure); sure = 0; every.textContent = "Forget all notes"; delete every.dataset.sure; };

  // NOTE-FIND-1: a note is put right where it stands. What is being written outlives a new
  // drawing of the list, which happens when another device hands over its notes.
  function writingRow(note) {
    const [li, box, field, wrong, buttons, save, cancel] = ["li", "form", "textarea", "p", "div", "button", "button"].map(tag => document.createElement(tag));
    li.dataset.writing = ""; field.value = writing.text; field.rows = 2; field.maxLength = MEMORY_LIMITS.maxNoteChars - 1; field.setAttribute("aria-label", "Your note"); field.enterKeyHint = "done";
    wrong.setAttribute("role", "status"); wrong.textContent = writing.wrong; wrong.hidden = !writing.wrong;
    save.type = "submit"; save.textContent = "Save changes"; cancel.type = "button"; cancel.textContent = "Cancel";
    const back = id => { writing = null; draw(); (list.querySelector(`[data-note="${CSS.escape(id)}"] button`) ?? tell()).focus(); };
    field.addEventListener("input", () => { writing.text = field.value; });
    field.addEventListener("keydown", event => {
      if (event.isComposing) return;
      if (event.key === "Enter") { event.preventDefault(); box.requestSubmit(); }
      // The first Escape leaves the note, not the window.
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); back(note.id); }
    });
    box.addEventListener("submit", event => {
      event.preventDefault();
      // The app draws the list again as soon as a note is stored, so the row closes first.
      const held = writing; writing = null;
      const done = change(note, field.value);
      if (done.ok) { find.value = ""; back(done.id ?? note.id); return; }
      writing = { ...held, wrong: done.reply }; draw(); list.querySelector("textarea")?.focus();
    });
    cancel.addEventListener("click", () => back(note.id));
    buttons.append(save, cancel); box.append(field, wrong, buttons); li.append(box);
    return li;
  }

  // KEPT-ROWS-1: with a thousand notes a press on Forget drew all of them again, a second on a fast PC. A row stays
  // as long as its note, its day and the words that are looked for are the same, and only what changed is moved.
  let rows = new Map();
  function rowsFor(shown, looked) {
    const next = new Map(), made = shown.map(note => {
      const day = keptOn(note.ts, Date.now(), locale), old = rows.get(note.id); if (writing?.id === note.id) return writingRow(note);
      const one = old && old.note === note && old.text === note.text && old.looked === looked && old.day === day && !next.has(note.id) ? old : { note, text: note.text, looked, day, li: row(note, looked, day) };
      next.set(note.id, one); return one.li;
    });
    rows = next; return made;
  }
  function place(wanted) {
    const stays = new Set(wanted); for (const child of [...list.children]) if (!stays.has(child)) child.remove();
    let at = list.firstElementChild; for (const li of wanted) if (li === at) at = at.nextElementSibling; else list.insertBefore(li, at);
  }

  function row(note, looked, day) {
    const [li, box, text, when, button] = ["li", "div", "span", "time", "button"].map(tag => document.createElement(tag)), edit = document.createElement("button"), acts = document.createElement("div");
    li.dataset.note = note.id; withThings(things => things.showThing(li, "", things.toldThing(note.text))); acts.className = "memory-acts";
    edit.type = "button"; edit.textContent = "Change"; edit.setAttribute("aria-label", "Change: " + note.text);
    edit.addEventListener("click", () => {
      writing = { id: note.id, text: note.text.replace(/\.$/, ""), wrong: "" }; draw();
      const field = list.querySelector("textarea"); field.focus(); field.setSelectionRange(field.value.length, field.value.length);
    });
    text.translate = false;
    text.append(...litNotePieces(note.text, looked).map(piece => {
      if (!piece.found) return piece.text;
      const lit = document.createElement("mark"); lit.textContent = piece.text; return lit;
    }));
    if (day) { when.dateTime = note.ts; when.textContent = day; when.title = whenFull(Date.parse(note.ts), locale); }
    button.type = "button"; button.textContent = "Forget"; button.setAttribute("aria-label", "Forget: " + note.text);
    button.addEventListener("click", () => {
      const at = [...list.children].filter(each => !each.matches(".memory-lost")).indexOf(li); lost = null;
      const back = forget(note);
      if (typeof back === "function") lost = { at, back, text: note.text };
      // The list is drawn again, and the keyboard stands on the way back.
      draw(); (list.querySelector(".memory-lost button") ?? list.children[Math.min(at, list.children.length - 1)]?.querySelector(".memory-acts button:last-child") ?? tell()).focus();
    });
    box.append(text, ...(day ? [when] : [])); acts.append(edit, button); li.append(box, acts);
    return li;
  }

  function draw() {
    const held = notes(), field = document.activeElement?.matches("#memory-list textarea"), many = held.length >= FIND_FROM;
    if (!many) find.value = "";
    const { found, shown } = notesToShow(held, find.value, all);
    place(rowsFor(shown, find.value));
    if (lost) list.insertBefore(lostRow(), list.children[lost.at] ?? null);
    find.hidden = !many;
    $("memory-none").hidden = !held.length || found.length > 0;
    $("memory-empty").hidden = held.length > 0;
    $("memory-actions").hidden = !held.length;
    more.hidden = !(shown.length < found.length || all && !find.value.trim() && notesToShow(held).shown.length < held.length);
    more.textContent = all ? "Show fewer" : `Show all ${held.length} notes`;
    more.setAttribute("aria-expanded", String(all));
    notSure();
    if (field) { const next = list.querySelector("textarea"); next?.focus(); next?.setSelectionRange(next.value.length, next.value.length); }
  }

  find.addEventListener("input", () => { lost = null; draw(); });
  more.addEventListener("click", () => {
    all = !all; lost = null; draw();
    if (!all) $("memory-dialog").scrollTop = 0;
  });
  // Everything at once is asked for twice, as with all chats.
  every.addEventListener("click", event => {
    if (event.detail > 1) return;   // a double click is one press, not a yes
    if (!sure) { every.textContent = "Forget all for good?"; every.dataset.sure = ""; sure = setTimeout(notSure, SURE_MS); return; }
    notSure(); lost = null; forgetAll(); tell().focus();
  });
  $("memory-tell").addEventListener("click", () => start("Remember that "));
  for (const idea of ideas) idea.addEventListener("click", () => start(idea.dataset.start));
  return {
    draw,
    /** The window was closed: next time it opens on its first notes. */
    closed() { all = false; writing = lost = null; find.value = ""; notSure(); },
  };
}
