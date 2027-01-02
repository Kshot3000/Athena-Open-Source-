// OWN-CARD-1: what she says of the owner's own day. A timer that is over, what
// she was asked to remind of, a habit with its days as lit stars, and how good
// a password is. The words are hers, letter for letter; what fits no form
// stays a sentence. Of a password only the verdict is here, never the password.
import { RegExp } from "./kept-pattern.mjs";
const part = (kind, text) => ({ kind, text }), mark = text => part("mark", text), full = parts => parts.filter(({ text }) => text);
const DAY = "(?:today|yesterday|tomorrow|on |last |[A-Z][a-z]+day)", RUN = "\\d+ (?:day|week|time)s? in a row", WEEK = "(\\d+) of (\\d+) this week", ONE = "[^:\\n]{1,80}?", LAST = "That was the last one for today\\.";
const RANG = new RegExp(`^(.{1,60}? was done)( )(${DAY}?[^,]{2,40})(, )(while (?:Athena was closed|I was busy)\\.)$`, "u"), OVER = /^(.{1,60}? is)( )(done)(\.)$/u, DUE = new RegExp(`^(You asked me to remind you(?: ${DAY}.{0,36}?)?)(: )(.+?)(\\.)(?:( )(It came due while (?:Athena was closed|I was busy)\\.))?$`, "su");
const DID = new RegExp(`^(Done(?: yesterday| that day)?|Yes, you did|Written down already|Not yet\\. Still open today|That is all right\\. Still open today)(: )(${ONE})(\\.)(?:( )(${RUN}|${WEEK})(\\.))?(?:( )(${RUN}\\.))?(?:( )(${LAST}))?$`, "u"), STREAK = new RegExp(`^(${ONE})(: )(${RUN})(\\.)(?:( )(Your best: \\d+\\.|That is your best so far\\.))?$`, "u");
// Several at once: "Reading: 4 days in a row. Gym: 2 weeks in a row."
const RUNS = new RegExp(`^${ONE}: ${RUN}\\.(?: [^:.\\n]{1,80}: ${RUN}\\.)+$`, "u"), EACH = new RegExp(`([^:]{1,80}?)(: )(${RUN})(\\. ?)`, "gu");
const MADE = new RegExp(`^(Your new habit)(: )(${ONE})(\\. )([^.]{3,90}\\.)( )(Tell me when .+)$`, "u"), OPEN = /^((\d+) of (\d+) done today)(\. )(Still open: .+\.)$/u, ALL = /^(All of today's habits are)( )(done)(\.)$/u;
const MOST_STARS = 10;
/** How good a password is, by the first words of her verdict: the picture of its lock and how many of four lights are on. */
const LOCKS = [["best", 4, /^(Very strong)(\. )(.+)$/su], ["strong", 3, /^(Strong)(\. )(.+)$/su], ["fair", 2, /^(Fair|Nothing stands out as weak in it|It is better than most, but short)(\. )(.+)$/su], ["weak", 1, /^(Weak|No|Not a good one|Only for something that locks after a few wrong tries)(\. )(.+)$/su]];

/**
 * One paragraph as { look, about?, stars?: [lit, all], lock?, parts }, or null. Joined, the parts are the sentence again.
 * @param {string} text  @param {string} source "reminder", "habits" or "password"
 */
export function readOwn(text, source) {
  let found;
  if (source === "reminder") {
    if ((found = OVER.exec(text))) return { look: "over", about: found[1].replace(/^your | is$/giu, ""), parts: [part("lead", found[1]), mark(found[2]), part("most", found[3]), mark(found[4])] };
    if ((found = RANG.exec(text))) return { look: "over", about: found[1].replace(/^your | was done$/giu, ""), parts: [part("lead", found[1]), mark(found[2]), part("most", found[3]), mark(found[4]), part("rest", found[5])] };
    found = DUE.exec(text); return found && { look: "due", about: found[3], parts: full([part("lead", found[1]), mark(found[2]), part("most", found[3]), mark(found[4] + (found[5] ?? "")), part("rest", found[6] ?? "")]) };
  }
  if (source === "habits") {
    const inRow = words => { const n = Number(/^\d+/.exec(words)[0]); return [Math.min(n, MOST_STARS), Math.min(n, MOST_STARS)]; };
    if (RUNS.test(text)) return { look: "runs", rows: [...text.matchAll(EACH)].map(([, name, join, run, stop]) => ({ about: name, stars: inRow(run), parts: [part("name", name), mark(join), part("days", run), mark(stop)] })) };
    if ((found = STREAK.exec(text))) return { look: "habit", about: found[1], stars: inRow(found[3]), parts: full([part("lead", found[1]), mark(found[2]), part("most", found[3]), mark(found[4] + (found[5] ?? "")), part("rest", found[6] ?? "")]) };
    if ((found = DID.exec(text))) { const [, lead, join, name, dot, gap = "", run = "", did, want, stop = "", space = "", weeks = "", air = "", last = ""] = found; return { look: "habit", about: name, stars: want ? [Number(did), Math.max(Number(did), Number(want))] : run ? inRow(run) : null, parts: full([part("lead", lead), mark(join), part("most", name), mark(dot + gap), part("rest", run + stop + space + weeks), mark(air), part("note", last)]) }; }
    if ((found = MADE.exec(text))) return { look: "habit", about: found[3], parts: [part("lead", found[1]), mark(found[2]), part("most", found[3]), mark(found[4]), part("rest", found[5]), mark(found[6]), part("note", found[7])] };
    if ((found = OPEN.exec(text))) return { look: "habit", stars: [Number(found[2]), Number(found[3])], parts: [part("most", found[1]), mark(found[4]), part("rest", found[5])] };
    found = ALL.exec(text); return found && { look: "habit", parts: [part("lead", found[1]), mark(found[2]), part("most", found[3]), mark(found[4])] };
  }
  if (source === "password") for (const [lock, lit, form] of LOCKS) if ((found = form.exec(text))) return { look: "lock", lock, stars: [lit, 4], parts: [part("most", found[1]), mark(found[2]), part("rest", found[3])] };
  return null;
}
/**
 * @param {Element} node her answer as it was drawn  @param {string} source
 * @param {{ thing: (words: string) => string, say?: (text: string) => string }} by the picture of what it is about, and the owner's language: a sentence it has words for is left to it
 * @returns {boolean} whether it is a card now
 */
export function dressOwn(node, source, { thing, say = text => text }) {
  const [first, more] = node.children ?? [], document = node.ownerDocument; if (!first || more || first.tagName !== "P" || first.children.length || first.textContent.length > 420) return false;
  const text = first.textContent, read = say(text) === text ? readOwn(text, source) : null; if (!read) return false;
  const make = (name, words = "", tag = "span") => { const made = document.createElement(tag); made.className = name; made.textContent = words; made.translate = false; return made; };
  const own = name => { const made = make(name); made.setAttribute("aria-hidden", "true"); return made; };
  const lights = ([lit, all]) => { const row = own("own-stars"); for (let at = 0; at < all; at++) { const star = document.createElement("i"); if (at < lit) star.className = "own-lit"; row.append(star); } return row; };
  if (read.look === "runs") {
    first.replaceChildren(...read.rows.map(({ about, stars, parts }) => { const row = make("own-run"); row.style.setProperty("--thing", `url("${thing(about) || "./assets/start/habits.webp"}")`); row.append(...parts.map(({ kind, text: words }) => make(kind === "mark" ? "money-mark" : `own-${kind}`, words)), lights(stars)); return row; }));
    first.classList.add("game-score", "own-card", "own-runs"); first.dataset.own = "runs"; return true;
  }
  const picture = read.look === "lock" ? `./assets/shelves/lock-${read.lock}.webp` : read.about && thing(read.about) || { over: "./assets/clock/timer.webp", due: "./assets/shelves/remind-bell.webp" }[read.look] || "./assets/start/habits.webp";
  first.replaceChildren(...read.parts.map(({ kind, text: words }) => make(kind === "mark" ? "money-mark" : kind === "note" ? "set-note" : `figure-${kind}`, words)));
  first.classList.add("figure-card", "set-card", "own-card"); first.dataset.own = read.look; if (read.lock) first.dataset.lock = read.lock; first.toggleAttribute("data-long", read.parts.find(({ kind }) => kind === "most").text.length > 26);
  if (read.look === "over") { const dial = own("set-dial"); dial.style.setProperty("--part", 1); dial.style.setProperty("--thing", `url("${picture}")`); first.prepend(dial); }
  else first.style.setProperty("--thing", `url("${picture}")`);
  if (read.stars?.[1] > 1 && read.stars[1] <= MOST_STARS) first.querySelector(".figure-most").after(lights(read.stars));
  return true;
}
