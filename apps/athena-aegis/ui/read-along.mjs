// READ-ALONG-1: the sentence she is reading aloud is lit in the chat.
//
// An answer that is read aloud stood still on the screen: nothing showed where
// she was in it, and in a long answer her voice went on below the window. Now
// the sentence she is saying is softly lit where it is written, and the chat
// moves along when her voice reaches the end of what is in sight.
//
// The mark is a CSS highlight over a range of the text (`::highlight(read-along)`),
// so the answer itself is not touched: no element is added, moved or drawn again.
// Where a browser has no such highlights, nothing is lit and nothing else changes.
//
// What she says is not word for word what is written: code is left out, a table
// is said with the names of its columns, a list with its numbers. So a passage
// of her voice is found by its words, in order, from where the passage before it
// ended. Which of its sentences she is in is worked out from the sound that is
// playing, as on the Talk screen (talk-words.mjs): close, not measured. What is
// not found on the page is not lit, and nothing else is lit in its place.

import { wordTimes } from "./talk-words.mjs";

/** A word as it is compared: letters and figures alone. */
export const plainWord = word => word.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/** The words of a passage, as they are compared. */
export const wordsOf = text => String(text ?? "").split(/\s+/).map(plainWord).filter(Boolean);

const REACH = 4;        // words on the page that a passage may leave out in one place
const ENOUGH = .4;      // this share of a passage has to stand on the page

function walk(page, at, said, from) {
  const where = new Array(said.length).fill(-1);
  let first = -1, last = -1, hits = 0;
  const hit = (i, found) => { if (first < 0) first = found; last = found; hits++; where[i] = found; at = found + 1; };
  for (let i = from; i < said.length && at < page.length; i++) {
    if (page[at] === said[i]) { hit(i, at); continue; }
    // Further on: only where the next word agrees too, so "the" does not jump ahead.
    for (let step = 1; step <= REACH && at + step < page.length; step++) {
      if (page[at + step] !== said[i]) continue;
      if (i + 1 < said.length ? page[at + step + 1] === said[i + 1] : first >= 0) { hit(i, at + step); break; }
    }
  }
  return { first, last, hits, where };
}

/**
 * Where a passage stands among the words of the page: `{ first, last, where }`,
 * or null when it is not there. `page` and `said` are plain words; `from` is
 * where the passage before it ended. `where[i]` is the place of `said[i]`, or -1.
 */
export function locatePassage(page, from, said) {
  if (!said.length) return null;
  const need = Math.max(1, Math.ceil(said.length * ENOUGH));
  const near = walk(page, from, said, 0);
  if (near.hits >= need) return near;
  // Not right here (a passage before it was not on the page): where two of its
  // first words stand together further on.
  for (let at = from + 1; at + 1 < page.length; at++) {
    for (let skip = 0; skip < 3 && skip + 1 < said.length; skip++) {
      if (page[at] !== said[skip] || page[at + 1] !== said[skip + 1]) continue;
      if (said[skip].length + said[skip + 1].length < 7 && skip + 2 < said.length && page[at + 2] !== said[skip + 2]) continue;
      const far = walk(page, at, said, skip);
      if (far.hits >= need) return far;
    }
  }
  return null;
}

/**
 * The sentences of a passage, as she says them: `{ words, parts }`. `words[i]`
 * is `{ plain, raw }`, where `raw` counts every word of the text as talk-words
 * times them; `parts` are `{ from, to }` among `words`, one for each sentence.
 * A number that stands alone ("2.") belongs to the sentence after it.
 */
export function sentencesOf(text) {
  const words = [], parts = [];
  let from = 0, alone = true;
  String(text ?? "").split(/\s+/).filter(Boolean).forEach((word, raw, all) => {
    const plain = plainWord(word);
    if (plain) { words.push({ plain, raw }); if (/\p{L}/u.test(plain)) alone = false; }
    const ends = /[.!?…]["'”’)\]]*$/u.test(word) && !alone;
    if ((ends || raw === all.length - 1) && words.length > from) { parts.push({ from, to: words.length - 1 }); from = words.length; alone = true; }
  });
  return { words, parts };
}

// What stands on the page and is never said: code, the site under a link, buttons.
const UNSAID = ".md-code,.md-link small,button,svg";

/** The words written in `root`, each with the piece of text it stands in. */
export function pageWords(root) {
  const words = [], walker = root.ownerDocument.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const within = node.parentElement;
    if (!within || within.closest(UNSAID)) continue;
    // From three columns on, the names of the columns are said with each value, not as a row.
    const head = within.closest("thead");
    if (head && head.querySelectorAll("th").length > 2) continue;
    for (const found of node.data.matchAll(/\S+/g)) {
      const plain = plainWord(found[0]);
      if (plain) words.push({ plain, node, from: found.index, to: found.index + found[0].length });
    }
  }
  return words;
}

const SETTLE = .03;      // a sentence is lit just before it is heard

/**
 * READ-ON-1: how many letters of a passage stand before the sentence she is
 * in, `seconds` into the `sound` that says it (`{ samples, rate }`). Stopped
 * there, she goes on with that sentence and not with the whole passage again.
 */
export function lettersBefore(text, sound, seconds) {
  const times = wordTimes(text, sound), said = Math.max(0, times.filter(time => time <= seconds + SETTLE).length - 1);
  const { words, parts } = sentencesOf(text), part = parts.find(part => words[part.to].raw >= said) ?? parts.at(-1);
  if (!part) return 0;
  return [...text.matchAll(/\S+/g)][words[part.from].raw]?.index ?? 0;
}

/**
 * Lights what she reads. `telling()` gives `{ root, plan, place, grows }`: the
 * element the answer stands in, her plan of passages, where her voice is in it
 * (`{ index, sound, seconds }` of the player, null while no sound plays) and
 * whether the answer is still being written; or null while she says nothing in
 * the chat. `speaking()`: she is reading something aloud, in the chat or not.
 * With `begin`, an element in `root`, the words before it are not looked at:
 * she started to read there. `heard(range)` is told what has just been lit.
 * `scroller` is what the chat scrolls in; `still()`: nothing may glide.
 */
export function createReadAlong({ scroller, telling, speaking, still = () => false, name = "read-along", every = 120, heard = () => {} }) {
  const view = scroller.ownerDocument.defaultView, marks = view.CSS?.highlights;
  const lit = marks && typeof view.Highlight === "function" ? new view.Highlight() : null;
  let plan = null, root = null, page = null, found = [], shown = null, words = "", at = "", timer = 0, seen = true;
  let sound = null, times = [], aimed = 0, begun = false;
  const clear = () => { lit?.clear(); shown = null; at = ""; };
  const forget = () => { clear(); found = []; page = null; seen = true; sound = null; begun = false; };
  function inSight(box) {
    const frame = scroller.getBoundingClientRect();
    return box.bottom > frame.top && box.top < frame.bottom;
  }
  /** The chat moves on when her voice has reached the end of what is in sight. */
  function follow(range) {
    const box = range.getBoundingClientRect(), frame = scroller.getBoundingClientRect();
    if (!frame.height || !box.height) return;
    if (box.top >= frame.top + 8 && box.bottom <= frame.bottom - 24) return;
    const top = Math.max(0, scroller.scrollTop + box.top - frame.top - frame.height * .28);
    aimed = view.performance.now();
    scroller.scrollTo({ top, behavior: still() ? "auto" : "smooth" });
  }
  /** Where passage `index` stands on the page, after those before it. */
  function passage(index, grows) {
    const plain = page.map(word => word.plain);
    if (plan.before && found.before === undefined) found.before = (locatePassage(plain, 0, wordsOf(plan.before))?.last ?? -1) + 1;
    let from = found.before ?? 0;
    for (let i = 0; i <= index && i < plan.chunks.length; i++) {
      // While she writes, the end of the passage she is in may not stand on the page yet.
      if (found[i] === undefined || i === index && (grows || !found[i].place)) {
        const said = sentencesOf(plan.chunks[i].text);
        found[i] = { ...said, place: locatePassage(plain, from, said.words.map(word => word.plain)) };
      }
      if (i < index && found[i].place) from = Math.max(from, found[i].place.last + 1);
    }
    return found[index] ?? null;
  }
  function tick() {
    const now = telling();
    if (!lit || !now?.root?.isConnected || !now.plan) { if (plan) { plan = root = null; forget(); } return; }
    if (now.plan !== plan) { plan = now.plan; root = now.root; forget(); }
    // The same answer in another element: written out, it takes the place of its draft.
    else if (now.root !== root) { root = now.root; clear(); found = []; page = null; }
    // No sound yet, or the short gap between two passages: what is lit stays.
    if (!now.place) return;
    const index = now.place.index;
    if (now.place.sound !== sound) {
      sound = now.place.sound;
      times = plan.chunks[index] ? wordTimes(plan.chunks[index].text, { samples: sound.getChannelData(0), rate: sound.sampleRate }) : [];
    }
    // The word she is saying; its sentence is found below.
    const said = Math.max(0, times.filter(time => time <= now.place.seconds + SETTLE).length - 1);
    // What is lit is still what was lit: a draft that is drawn again takes its words away.
    const intact = !shown || shown.startContainer.isConnected && shown.endContainer.isConnected && shown.toString() === words;
    const known = found[index]?.place ? found[index] : null;
    const part = known ? Math.max(0, known.parts.findIndex(part => known.words[part.to].raw >= said)) : -1;
    if (known && `${index}:${part}` === at && intact && (shown || !now.grows)) return;
    if (!intact || now.grows || !page) { page = pageWords(root); if (now.begin) page = page.filter(word => !(now.begin.compareDocumentPosition(word.node) & 2 /* before it */)); }
    const here = passage(index, now.grows);
    const sentence = here?.place ? Math.max(0, here.parts.findIndex(part => here.words[part.to].raw >= said)) : -1;
    const key = `${index}:${sentence}`, moved = key !== at;
    // The owner scrolled away from her voice: the chat stays where they put it.
    // (Not while the chat is still on its way to the sentence before.)
    if (moved && shown && intact && view.performance.now() - aimed > 900) seen = inSight(shown.getBoundingClientRect());
    at = key;
    const places = sentence < 0 ? [] : here.place.where.slice(here.parts[sentence].from, here.parts[sentence].to + 1).filter(place => place >= 0);
    if (!places.length) { lit.clear(); shown = null; return; }
    const first = page[places[0]], last = page[places.at(-1)];
    if (shown && intact && shown.startContainer === first.node && shown.startOffset === first.from && shown.endContainer === last.node && shown.endOffset === last.to) return;
    const range = root.ownerDocument.createRange();
    range.setStart(first.node, first.from); range.setEnd(last.node, last.to);
    lit.clear(); lit.add(range); shown = range; words = range.toString(); heard(range);
    // She begins an answer the owner is not looking at: the chat is not pulled to it.
    if (!begun) { begun = true; seen = inSight(root.getBoundingClientRect()); }
    if (moved && seen) follow(range);
  }
  if (lit) marks.set(name, lit);
  return {
    /** Call when what she says, or what stands on the page, may have changed. */
    sync() {
      if (!lit) return;
      tick();
      // While she speaks it looks again by itself: her voice moves on without a word from the page.
      const on = !!speaking();
      if (on && !timer) timer = view.setInterval(tick, every);
      else if (!on && timer) { view.clearInterval(timer); timer = 0; }
    },
  };
}
