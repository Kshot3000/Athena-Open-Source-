/**
 * REMIND-TONGUES-1: the day and the length of time in her answers, in the
 * other five languages. Her answers are written in English and translated text
 * by text; "tomorrow at 9:00 am" is no fixed text, so it stayed English inside
 * a Spanish sentence. No DOM and no clock.
 */
import { RegExp } from "./kept-pattern.mjs";
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const CLOCK = "(\\d{1,2}):(\\d{2}) ([ap]m)", DUE = `(?:(today|tomorrow|yesterday)|(${DAYS.join("|")}), (${MONTHS.join("|")}) (\\d{1,2})) at ${CLOCK}`;
const ONLY = new RegExp(`^${DUE}$`), LINE = new RegExp(`^(${DUE}): (.+)$`, "s"), PIECE = "\\d+ (?:hour|minute|second)s?", LONG = new RegExp(`^${PIECE}(?:(?:,? and|,)? ${PIECE}){0,2}$`), ALONE = new RegExp(`^${CLOCK}$`);

const each = (today, tomorrow, yesterday) => ({ today, tomorrow, yesterday });
const SAY = {
  es: { and: "y", until: (h, m) => `${h === 1 ? "la" : "las"} ${h}:${m}`, near: each("hoy", "mañana", "ayer"), date: (day, d, month) => `el ${day} ${d} de ${month}`, clock: (h, m) => `a ${h === 1 ? "la" : "las"} ${h}:${m}`, units: { hour: ["hora", "horas"], minute: ["minuto", "minutos"], second: ["segundo", "segundos"] } },
  fr: { and: "et", until: (h, m) => `${h} h${m === "00" ? "" : ` ${m}`}`, near: each("aujourd’hui", "demain", "hier"), date: (day, d, month) => `le ${day} ${d === 1 ? "1er" : d} ${month}`, clock: (h, m) => `à ${h} h${m === "00" ? "" : ` ${m}`}`, units: { hour: ["heure", "heures"], minute: ["minute", "minutes"], second: ["seconde", "secondes"] } },
  de: { and: "und", until: (h, m) => `${h}:${m} Uhr`, near: each("heute", "morgen", "gestern"), date: (day, d, month) => `am ${day}, ${d}. ${month}`, clock: (h, m) => `um ${h}:${m} Uhr`, units: { hour: ["Stunde", "Stunden"], minute: ["Minute", "Minuten"], second: ["Sekunde", "Sekunden"] } },
  it: { and: "e", until: (h, m) => SAY.it.clock(h, m), near: each("oggi", "domani", "ieri"), date: (day, d, month) => `${day} ${d} ${month}`, clock: (h, m) => `${h === 1 ? "all’" : "alle "}${h}:${m}`, units: { hour: ["ora", "ore"], minute: ["minuto", "minuti"], second: ["secondo", "secondi"] } },
  pt: { and: "e", until: (h, m) => SAY.pt.clock(h, m), near: each("hoje", "amanhã", "ontem"), date: (day, d, month) => `${/^s[áa]b|^dom/.test(day) ? "no" : "na"} ${day}, ${d === 1 ? "1º" : d} de ${month}`, clock: (h, m) => `${h === 1 ? "à" : "às"} ${h}:${m}`, units: { hour: ["hora", "horas"], minute: ["minuto", "minutos"], second: ["segundo", "segundos"] } },
};
const hour = (said, half) => Number(said) % 12 + (half === "pm" ? 12 : 0);
const names = (code, options, date) => new Intl.DateTimeFormat(code === "pt" ? "pt-BR" : code, options).format(date);

/** The first of a month is "1er" in French and "1º" in Portuguese. */
export const firstDay = (date, code) => code === "fr" ? date.replace(/(^| )1 (?=\p{L})/u, "$11er ") : code === "pt" ? date.replace(/(^| )1 (?=de )/u, "$11º ") : date;

/** "tomorrow at 9:00 am" as "mañana a las 9:00", "5 minutes" as "5 minutos"; null for other words. */
export function dueWords(text, code) {
  const say = SAY[code]; if (!say) return null;
  if (LONG.test(text)) {
    const pieces = [...text.matchAll(/(\d+) (hour|minute|second)/g)].map(([, n, unit]) => `${n} ${say.units[unit][Number(n) === 1 ? 0 : 1]}`), last = pieces.pop();
    return pieces.length ? `${pieces.join(", ")} ${say.and} ${last}` : last;
  }
  // "Until 1:00 pm": the clock alone, as it stands after "until" in each pack.
  const alone = ALONE.exec(text); if (alone) return say.until(hour(alone[1], alone[3]), alone[2]);
  const m = ONLY.exec(text); if (!m) return null;
  // Any week and any year serve for the names of a day and a month.
  const day = m[1] ? say.near[m[1]] : say.date(names(code, { weekday: "long" }, new Date(2023, 0, 1 + DAYS.indexOf(m[2]))), Number(m[4]), names(code, { month: "long" }, new Date(2023, MONTHS.indexOf(m[3]), 1)));
  return `${day} ${say.clock(hour(m[5], m[7]), m[6])}`;
}

const MONTH = `(?:${MONTHS.map(m => m === "May" ? m : `${m}|${m.slice(0, 3)}|${m.slice(0, 4)}`).join("|")})`, WEEKDAY = `(?:${DAYS.map(d => `${d}|${d.slice(0, 3)}`).join("|")})`;
const ALL_DAY = { es: "todo el día", fr: "toute la journée", de: "ganztägig", it: "tutto il giorno", pt: "o dia todo" };
const ATOMS = new RegExp(`^(?:(\\d{1,2})(?::(\\d{2}))?[ \\u202f]?([ap])\\.?m\\.?|(noon|midnight)|(today|tomorrow|yesterday)|(?:(${WEEKDAY}),? )?(?:(${MONTH})\\.? (\\d{1,2})|(\\d{1,2}) (${MONTH}))(?:,? (\\d{4}))?|(${WEEKDAY}))$`, "i");
const index = (names, said) => names.findIndex(name => name.slice(0, 3).toLowerCase() === said.slice(0, 3).toLowerCase());
/**
 * DATES-1: a text that is nothing but a day or a clock, as the pages write it: "5 pm", "3 pm to 4:30 pm", "Jan 1, 2027",
 * "Fri, Jan 1, 5:30 PM". Null for everything else, and for a weekday alone, because Sun, Sat and Mon mean other things too.
 */
export function dayWords(text, code) {
  const say = SAY[code]; if (!say || text.length > 60 || !/\d|noon|midnight|, all day$|^(?:on \w{3,6}day|today|tomorrow|yesterday)$/i.test(text)) return null;
  const said = [], parts = text.replace(/^on (?=\p{Lu})/iu, "").split(/( to | ?– ?| at | until |, (?=\d{1,2}(?::\d{2})? ?(?:[ap]m| to )|noon|midnight|today|tomorrow|all day)|(?<=day|today|tomorrow|yesterday|Mon|Tue|Wed|Thu|Fri|Sat|Sun),? (?=\d{1,2}(?::\d{2})?[ \u202f]?[ap]m))/i);
  for (const [i, part] of parts.entries()) {
    if (i % 2) { said.push(/to|–|until/.test(part) ? " – " : ", "); continue; }
    if (part === "all day" && i) { said.push(ALL_DAY[code]); continue; }
    // "3 to 4 pm": the first hour is in the same half of the day.
    const half = /^\d{1,2}(?::\d{2})?$/.test(part) && /^ ?(?:to|–) ?$/.test(parts[i + 1] ?? "") ? / ?[ap]m$/i.exec(parts[i + 2] ?? "")?.[0] ?? "" : "", m = ATOMS.exec(part + half); if (!m) return null;
    if (m[1] || m[4]) { const h = m[4] ? /noon/i.test(m[4]) ? 12 : 0 : hour(m[1], `${m[3].toLowerCase()}m`), min = m[2] ?? "00"; if (m[1] && (m[1] > 12 || m[1] < 1) || min > 59) return null; said.push(code === "fr" ? `${h} h${min === "00" ? "" : ` ${min}`}` : `${h}:${min}`); continue; }
    if (m[5]) { said.push(say.near[m[5].toLowerCase()]); continue; }
    const day = m[6] ?? m[12], month = m[7] ?? m[10], options = {};
    if (!month && parts.length === 1 && !/^on /i.test(text)) return null;
    if (day) options.weekday = day.length > 4 ? "long" : "short";
    // Any week and any year serve for a name; with both, the names are put together by the language's own order.
    if (!month) { said.push(names(code, options, new Date(2023, 0, 1 + index(DAYS, day)))); continue; }
    const at = new Date(Number(m[11] ?? 2024), index(MONTHS, month), Number(m[8] ?? m[9])), full = month.length > 4;
    const date = firstDay(names(code, { month: full ? "long" : "short", day: "numeric", ...(m[11] && { year: "numeric" }) }, at), code);
    said.push(day ? `${names(code, options, new Date(2023, 0, 1 + index(DAYS, day)))} ${date}` : date);
  }
  const whole = said.join(""); return /^\p{Lu}/u.test(text) ? whole.replace(/^./u, c => c.toLocaleUpperCase(code)) : whole;
}

/**
 * FIGURES-1: "12,742 km" read in German or French is twelve kilometres and a bit. A number the page wrote the English
 * way, alone or before a short unit, in the way of the language; null for everything else. A number of three places
 * behind a dot may already be the local way ("12.742") and stays.
 */
export function figureWords(text, code) {
  if (!SAY[code] || text.length > 24) return null;
  const m = /^([-−+]?)([1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?|\d+\.\d{1,2})( ?(?:%|°[CF]?|[A-Za-zµ]{1,4}[²³]?(?:\/[a-z]{1,2})?))?$/u.exec(text); if (!m) return null;
  const places = /\.(\d+)$/.exec(m[2])?.[1].length ?? 0;
  return `${m[1]}${new Intl.NumberFormat(code === "pt" ? "pt-BR" : code, { minimumFractionDigits: places, maximumFractionDigits: places, useGrouping: "always" }).format(Number(m[2].replaceAll(",", "")))}${m[3] ?? ""}`;
}

/**
 * An answer about reminders in the chosen language, line by line, so that what
 * is spoken and kept is what is read. `say` translates one text of the app.
 */
export function reminderWords(reply, code, say) {
  if (!SAY[code]) return reply;
  const name = thing => (/^(?:your (?:.+ )?(?:timer|alarm)|wake up)$/i.test(thing) ? say(thing) : thing);
  return String(reply).split("\n").map(line => {
    const [, mark, words] = /^(- )?(.*)$/s.exec(line), due = LINE.exec(words), left = /^(paused: )?(your .*timer), (.+) left( \(paused\))?$/.exec(due ? due[9] : words);
    const thing = left ? `${left[1] || left[4] ? `${say("paused")}: ` : ""}${name(left[2])}, ${dueWords(left[3], code) ?? left[3]}` : due && name(due[9]);
    return `${mark ?? ""}${due ? `${dueWords(due[1], code)}: ${thing}` : left ? thing : say(words)}`;
  }).join("\n");
}
