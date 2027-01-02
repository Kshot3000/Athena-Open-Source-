// SET-CARD-1: a timer, a reminder, a day in the calendar and the stopwatch
// stand on a card when she has set them: the time large, what it is for below
// it, and its picture beside it. A timer's picture lies in a dial that is gold
// for as much of an hour as it runs.
// She says the same words as before, letter for letter: the parts are read
// from her own line, and what fits no form stays a sentence.
import { RegExp } from "./kept-pattern.mjs";
const AT = "\\d{1,2}(?::\\d{2})? ?[ap]m", LASTS = "\\d+ (?:second|minute|hour)s?", LONG = `${LASTS}(?:(?:,| and|, and)? ${LASTS})*`, DAY = `(?:today|tonight|tomorrow|[A-Z][a-z]+day(?:, [A-Z][a-z]+ \\d{1,2})?)`;
const DONE = "(?:(?:Moved|Changed|Snoozed|Put back)\\. |Yes, )?", part = (kind, text) => ({ kind, text });
const FORMS = [
  // "Your pasta timer is set: 9 minutes, until 8:02 am. Reminders appear while …"
  ["timer", `(Your (?:(.{1,40}?) )?timer is set)(: )(${LONG})(?:(, )(until [^.]{4,40}\\.))?(\\.)?( )?(.*)`, ([, lead, about = "", join, most, comma = "", until = "", dot = "", gap = "", note]) => ({ about, lasts: most, parts: [part("lead", lead), part("mark", join), part("most", most), part("mark", comma), part("rest", until), part("mark", dot + gap), part("note", note)] })],
  // "Your pasta timer has 1 hour 20 minutes left." and "Your alarm is set for today at 7:00 am."
  ["timer", `((?:Your |The )?(?:(.{1,40}?) )?[Tt]imer (?:has|is paused, with))( )((?:about )?${LASTS}(?: (?:and )?${LASTS})*)( )(left\\.)`, ([, lead, about = "", gap, most, space, rest]) => ({ about: about.replace(/^your /i, ""), lasts: most, parts: [part("lead", lead), part("mark", gap), part("most", most), part("mark", space), part("rest", rest)] })],
  ["remind", `([^.:]{1,60}? is set for)( )(${DAY} at ${AT})(\\.)`, ([, lead, gap, most, dot]) => ({ about: "", time: most, parts: [part("lead", lead), part("mark", gap), part("most", most), part("mark", dot)] })],
  // "I will remind you today at 5:00 pm: set the table. Reminders appear while …"
  ["remind", `(${DONE}I will remind you(?: again)?)( )(${DAY} at ${AT}|in ${LONG})(: )(.+?\\.)(?:( )((?:Reminders appear|If |A notice|I will also|This device|Your ).*))?`, ([, lead, gap, most, join, what, space = "", note = ""]) => ({ about: what, time: most, parts: [part("lead", lead), part("mark", gap), part("most", most), part("mark", join), part("what", what), part("mark", space), part("note", note)] })],
  // "Every weekday at 8:00 am I will remind you: take my pills. The first time is …"
  ["remind", `(Every .{2,70}?|On .{2,70}?)( )(I will remind you)(: )(.+?\\.)( )(The first time is .+)`, ([, most, gap, lead, join, what, space, note]) => ({ about: what, time: most, parts: [part("most", most), part("mark", gap), part("lead", lead), part("mark", join), part("what", what), part("mark", space), part("note", note)] })],
  // "It is on your calendar: Dentist, tomorrow from 3:00 pm to 4:00 pm."
  ["day", `(It is on your calendar)(: )(.{1,80}?)(, )((?:on )?${DAY}(?:,? from ${AT} to ${AT}|, all day| all day)?\\.)(?:( )(.+))?`, ([, lead, join, most, comma, when, space = "", note = ""]) => ({ about: most, time: when, parts: [part("lead", lead), part("mark", join), part("most", most), part("mark", comma), part("what", when), part("mark", space), part("note", note)] })],
  ["watch", `(Lap \\d+|Stopped at|It stands at|It is running|Going on from)(: | )(${LONG})( so far)?(\\.)(?:( )(.+))?`, ([, lead, join, most, far = "", dot, space = "", note = ""]) => ({ about: "", parts: [part("lead", lead), part("mark", join), part("most", most), part("mark", far + dot + space), part("note", note)] })],
  ["watch", `()()(${LONG})( )(so far\\.)`, ([, , , most, gap, what]) => ({ about: "", parts: [part("most", most), part("mark", gap), part("rest", what)] })],
  ["watch", "()()(Go|Back to zero, and running)(\\. ?)(.*)", ([, , , most, dot, what]) => ({ about: "", parts: [part("most", most), part("mark", dot), part("what", what)] })],
].map(([kind, form, read]) => [kind, new RegExp(`^${form}$`, "u"), read]);
const OF = { reminder: ["timer", "remind"], routine: ["remind"], calendar: ["day"], clock: ["watch"] }, LONGEST = 420, SECONDS = { second: 1, minute: 60, hour: 3600 };

/** "1 hour and 20 minutes" in seconds. */
export const secondsOf = words => [...words.matchAll(/(\d+) (second|minute|hour)/g)].reduce((sum, [, many, of]) => sum + many * SECONDS[of], 0);
/** The hands of a clock for the first time in her words, in degrees. */
export const handsOf = words => { const found = /(\d{1,2})(?::(\d{2}))? ?[ap]m/.exec(words), minute = Number(found?.[2] ?? 0); return found ? [found[1] % 12 * 30 + minute / 2, minute * 6] : null; };
/**
 * Her sentence as { kind, about, parts, … }, or null. Joined, the parts are the sentence again.
 * @param {string} text  @param {string} source whose answer it is: "reminder", "routine", "calendar" or "clock"
 */
export function readSet(text, source) {
  if (!Object.hasOwn(OF, source ?? "") || text.length > LONGEST) return null;
  for (const [kind, form, read] of FORMS) { const found = OF[source].includes(kind) && form.exec(text); if (found) { const { parts, ...rest } = read(found); return { kind, ...rest, parts: parts.filter(each => each.text) }; } }
  return null;
}

/**
 * @param {Element} node her answer as it was drawn
 * @param {string} source
 * @param {{ thing: (words: string) => string, say?: (text: string) => string }} by the picture of what it is for, and the owner's language: a sentence it has words for is left to it
 * @returns {boolean} whether it is a card now
 */
export function dressSet(node, source, { thing, say = text => text }) {
  const document = node.ownerDocument, [first, ...more] = node.children ?? []; /* The laps stand below a stopwatch as the list they are. */ if (!first || more.some(each => source !== "clock" || !/^[UO]L$/.test(each.tagName)) || first.tagName !== "P" || first.children.length) return false;
  const text = first.textContent, read = say(text) === text ? readSet(text, source) : null; if (!read) return false;
  const make = (name, words = "") => { const made = document.createElement("span"); made.className = name; made.textContent = words; made.translate = false; return made; };
  const own = name => { const made = make(name); made.setAttribute("aria-hidden", "true"); first.prepend(made); return made; };
  const picture = read.about && thing(read.about), hands = handsOf(read.time ?? "");
  first.replaceChildren(...read.parts.map(({ kind, text: words }) => make(kind === "mark" ? "money-mark" : kind === "what" || kind === "note" ? `set-${kind}` : `figure-${kind}`, words)));
  first.classList.add("figure-card", "set-card"); first.dataset.set = read.kind; first.toggleAttribute("data-long", read.parts.find(({ kind }) => kind === "most").text.length > 26);
  if (read.kind === "timer") { const dial = own("set-dial"); dial.style.setProperty("--part", Math.min(1, secondsOf(read.lasts) / 3600).toFixed(4)); dial.style.setProperty("--thing", `url("${picture || "./assets/clock/timer.webp"}")`); }
  else if (!picture && hands && read.kind !== "day") { const face = own("exact-clock"); face.style.setProperty("--hour", `${hands[0]}deg`); face.style.setProperty("--minute", `${hands[1]}deg`); }
  else first.style.setProperty("--thing", `url("${picture || `./assets/${read.kind === "watch" ? "clock/watch" : read.kind === "day" ? "signs/calendar" : "shelves/remind-bell"}.webp`}")`);
  return true;
}
