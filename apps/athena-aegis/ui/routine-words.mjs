/**
 * REPEAT-WORDS-1: the times of a repeating reminder in the owner's language,
 * for the Reminders window: "Jeden Monat: 1. Freitag, 18:00". English keeps
 * its whole sentence (whenWords). Days, dates and clocks come from the system.
 */
import { LOCALE, inLanguage, language } from "./language.mjs";
import { dayFrom, dayKey, gapOf, whenWords } from "./routine-rules.mjs";
import { nextOff } from "./routines.mjs";

// Which weekday of a month. The ending follows the day: "ultima domenica", "último sábado".
const WHICH = {
  de: (n, day) => (n < 0 ? `letzter ${day}` : `${n}. ${day}`), es: (n, day) => (n < 0 ? `último ${day}` : `${n}.º ${day}`), fr: (n, day) => (n < 0 ? `dernier ${day}` : `${n === 1 ? "1er" : `${n}e`} ${day}`),
  it: (n, day, at) => (n < 0 ? `${at ? "ultimo" : "ultima"} ${day}` : `${n}${at ? "º" : "ª"} ${day}`), pt: (n, day, at) => { const he = at === 0 || at === 6; return n < 0 ? `${he ? "último" : "última"} ${day}` : `${n}${he ? "º" : "ª"} ${day}`; },
};
const EVERY = { day: ["Every day", "Every {} days"], week: ["Every week", "Every {} weeks"], month: ["Every month", "Every {} months"], year: ["Every year", "Every {} years"] };

/** One line for a routine, with `say` for the texts and `locale` for the days and clocks. */
export function whenShort({ days, times, every, from, until, made }, say = inLanguage, code = language, locale = LOCALE) {
  const list = items => new Intl.ListFormat(locale, { type: "conjunction" }).format(items), weekday = at => new Date(2026, 1, 1 + at).toLocaleDateString(locale, { weekday: "long" });
  const clock = minutes => new Date(2026, 1, 1, 0, minutes).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }), date = (at, more = {}) => at.toLocaleDateString(locale, { day: "numeric", month: "long", ...more });
  const on = every?.unit === "week" ? every.days : days, step = every?.step ?? 1, each = unit => (step === 1 ? say(EVERY[unit][0]) : say(EVERY[unit][1].replace("{}", step)));
  let start;
  if (!every || every.unit === "week") {
    const all = on.map(weekday);
    start = step > 1 ? `${each("week")}: ${list(all)}` : on.length === 7 ? say("Every day") : on.join() === "1,2,3,4,5" ? say("Every weekday")
      : on.length > 4 ? say(`Every day except ${list([0, 1, 2, 3, 4, 5, 6].filter(at => !on.includes(at)).map(weekday))}`) : `${say("Every week")}: ${list(all)}`;
  } else start = each(every.unit) + (every.unit === "day" ? "" : `: ${every.unit === "year" ? date(dayFrom(from)) : every.nth ? WHICH[code](every.nth, weekday(every.days[0]), every.days[0]) : list(every.on.map(at => say(at === 31 ? "on the last day" : `on day ${at}`)))}`);
  const gap = gapOf(times), today = until && made && until === dayKey(new Date(made)) && gap;
  const clocks = !gap ? list(times.map(clock)) : `${say(gap === 60 ? "Every hour" : gap % 60 ? `Every ${gap} minutes` : `Every ${gap / 60} hours`)}, ${clock(times[0])} – ${clock(times.at(-1))}`;
  return [today || gap && !every && on.length === 7 ? "" : start, clocks, today ? say("Today").toLocaleLowerCase(locale) : until ? say(`until ${date(dayFrom(until), { weekday: "long" })}`) : ""].filter(Boolean).join(", ");
}
/** What the window shows. */
export const whenHere = routine => (WHICH[language] ? whenShort(routine) : whenWords(routine));
/** REMIND-MEND-1: " · paused until Monday, January 4" after it in the window, or "" while it comes as always. */
export function offHere(routine, now = new Date(), say = inLanguage, locale = LOCALE) {
  const days = nextOff(routine, now); if (!days) return "";
  const day = (key, add = 0) => { const at = dayFrom(key); at.setDate(at.getDate() + add); return at.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" }); }, [first, last] = days, today = dayKey(now);
  return ` · ${first <= today ? (last === today ? say("not today") : say(`paused until ${day(last, 1)}`)) : first === last ? say(`not on ${day(first)}`) : say(`not from ${day(first)} to ${day(last)}`)}`;
}
