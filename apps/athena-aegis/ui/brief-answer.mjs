// BRIEF-CARD-1: what she does by herself every morning stands on a card: when
// it comes, on the face of a clock, and below it everything it tells, each with
// its own picture. The greeting that opens a briefing has the sun or the moon.
// She says the same words as before, letter for letter: the parts are read
// from her own line, and what fits no form stays a sentence.
import { RegExp } from "./kept-pattern.mjs";
import { handsOf } from "./set-answer.mjs";
const AT = "\\d{1,2}(?::\\d{2})? ?[ap]m", WHEN = `[Ee]very .{2,90}?${AT}.{0,60}?|[Oo]n .{2,90}?${AT}.{0,60}?`, NEXT = "The (?:next|first) time is .+|Paused until .+|Not .+|After that .+", part = (kind, text) => ({ kind, text });
const FORMS = [
  ["brief", `(${WHEN})( )(I will do this by myself)(: )(.+?)(\\. )(The first time is .+)`, ([, most, gap, lead, join, steps, dot, note]) => ({ time: most, steps, parts: [part("most", most), part("mark", gap), part("rest", lead), part("mark", join), part("steps", steps), part("mark", dot), part("note", note)] })],
  ["brief", `(All right|It is on|You have one already)?(, |\\. )?(${WHEN})(: )([^:]+?)(\\.)(?:( )(${NEXT}))?`, ([, lead = "", comma = "", most, join, steps, dot, gap = "", note = ""]) => ({ time: most, steps, parts: [part("lead", lead), part("mark", comma), part("most", most), part("mark", join), part("steps", steps), part("mark", dot + gap), part("note", note)] })],
  ["brief", `(As it was)(: )(${WHEN})(, )(.+?)(\\.)`, ([, lead, join, most, comma, steps, dot]) => ({ time: most, steps, parts: [part("lead", lead), part("mark", join), part("most", most), part("mark", comma), part("steps", steps), part("mark", dot)] })],
  ["rest", `(Not [^:]{3,40}|Paused until [^:]{3,40})(: )([^:]+?)(\\. )(The next time is .+)`, ([, most, join, steps, dot, note]) => ({ steps, parts: [part("most", most), part("mark", join), part("steps", steps), part("mark", dot), part("note", note)] })],
  ["brief", `(It comes again as before)(: )([^:]+?)(\\. )(The next time is .+)`, ([, most, join, steps, dot, note]) => ({ time: note, steps, parts: [part("most", most), part("mark", join), part("steps", steps), part("mark", dot), part("note", note)] })],
  ["hello", `(?:(Good morning|Good evening)(\\. ))?(Here is your routine)(: )(.+?)(\\.)(?:( )(It was due at .+))?`, ([, hello = "", dot = "", line, join, steps, end, gap = "", note = ""]) => ({ hello: /evening/.test(hello) ? "evening" : hello ? "morning" : "", steps, parts: [part(hello ? "most" : "rest", hello), part("mark", dot), part(hello ? "rest" : "most", line), part("mark", join), part("steps", steps), part("mark", end + gap), part("note", note)] })],
].map(([kind, form, read]) => [kind, new RegExp(`^(?:${form})$`, "u"), read]);
/** What a part of a briefing looks like: the labels of `PARTS` in routines.mjs. */
const KNOWN = [
  [/^the weather\b/, "weather/partly"], [/^your calendar$/, "signs/calendar"], [/^your new email$/, "signs/mail"], [/^your reminders$/, "shelves/remind-bell"], [/^your to-do list$/, "signs/lists"], [/^your shopping list$/, "map/bag"], [/^the news$/, "now/paper"], [/^world events$/, "signs/world"],
  [/^the scores$/, "now/basketball"], [/^the markets$/, "now/bars"], [/^the sky tonight$/, "signs/sky"], [/^your bills$/, "signs/bills"], [/^your habits$/, "signs/habits"], [/^the bitcoin price$/, "now/coin"], [/^a joke$/, "plan/party"], [/^a fun fact$/, "house/lit"],
];
/** Every picture named here, for the test that looks whether each is there. */
export const briefThings = () => [...KNOWN.map(([, file]) => file), "weather/clear", "weather/night", "start/served", "track/sleep", "signs/search"];
/** The picture of one part of a briefing, or "". */
export const stepThing = words => { const file = KNOWN.find(([test]) => test.test(words))?.[1]; return file ? `./assets/${file}.webp` : ""; };
/** "the weather, your calendar and the news" as its parts and the words between them. */
export const splitSteps = words => words.split(/(, and |, | and )/).map((text, at) => part(at % 2 ? "mark" : "step", text));

/** Her sentence as { kind, time, hello, steps, parts }, or null. Joined, the parts are the sentence again. */
export function readBrief(text) {
  if (text.length > 700) return null;
  for (const [kind, form, read] of FORMS) { const found = form.exec(text); if (found) { const { parts, ...rest } = read(found); return { kind, ...rest, parts: parts.filter(each => each.text) }; } }
  return null;
}

/**
 * @param {Element} node her answer as it was drawn
 * @param {string} source
 * @param {{ thing: (words: string) => string, say?: (text: string) => string }} by the picture of a thing of the day, and the owner's language: a sentence it has words for is left to it
 * @returns {boolean} whether it is a card now
 */
export function dressBrief(node, source, { thing, say = text => text }) {
  const document = node.ownerDocument, [first, ...more] = node.children ?? [];
  if (source !== "routine" && source !== "reminder" || !first || more.length || first.tagName !== "P" || first.children.length) return false;
  const text = first.textContent, read = say(text) === text ? readBrief(text) : null; if (!read) return false;
  const pieces = splitSteps(read.steps), steps = pieces.filter(({ kind }) => kind === "step"), known = steps.filter(({ text: words }) => stepThing(words));
  // "Take my pills" is no briefing: one thing to do keeps its words in one line.
  const briefing = known.length > 0 || steps.length > 1 && read.kind === "hello";
  const make = (name, words = "", tag = "span") => { const made = document.createElement(tag); made.className = name; made.textContent = words; made.translate = false; return made; };
  const row = () => { const made = make("brief-steps"); made.style.setProperty("--across", steps.length > 5 ? 4 : steps.length); made.style.setProperty("--narrow", Math.min(steps.length, steps.length === 4 ? 2 : 3)); made.append(...pieces.map(({ kind, text: words }) => { if (kind === "mark") return make("money-mark", words); const step = make("brief-step", words); step.style.setProperty("--thing", `url("${stepThing(words) || thing(words) || "./assets/signs/search.webp"}")`); return step; })); return made; };
  first.replaceChildren(...read.parts.map(({ kind, text: words }) => kind === "steps" ? briefing ? row() : make("set-what", words) : make(kind === "mark" ? "money-mark" : kind === "note" ? "set-note" : `figure-${kind}`, words)));
  first.classList.add("figure-card", "set-card", "brief-card"); first.dataset.brief = read.kind; first.toggleAttribute("data-long", read.parts.find(({ kind }) => kind === "most").text.length > 26);
  const hands = read.kind === "brief" && handsOf(read.time ?? ""), picture = make("brief-picture"); picture.setAttribute("aria-hidden", "true");
  if (hands) { picture.classList.add("exact-clock"); picture.style.setProperty("--hour", `${hands[0]}deg`); picture.style.setProperty("--minute", `${hands[1]}deg`); }
  else picture.style.setProperty("--thing", `url("./assets/${read.kind === "rest" ? "track/sleep" : read.hello === "morning" ? "weather/clear" : read.hello === "evening" ? "weather/night" : "start/served"}.webp")`);
  first.prepend(picture); return true;
}
