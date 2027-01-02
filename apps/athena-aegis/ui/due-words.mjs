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

const NTHS = { es: ["primer", "segundo", "tercer", "cuarto", "último"], fr: ["premier", "deuxième", "troisième", "quatrième", "dernier"], de: ["ersten", "zweiten", "dritten", "vierten", "letzten"], it: ["primo", "secondo", "terzo", "quarto", "ultimo"], pt: ["primeir", "segund", "terceir", "quart", "últim"] };
const STEPS = { es: { day: "días", week: "semanas", month: "meses", year: "años", hour: "horas", minute: "minutos" }, fr: { day: "jours", week: "semaines", month: "mois", year: "ans", hour: "heures", minute: "minutes" }, de: { day: "Tage", week: "Wochen", month: "Monate", year: "Jahre", hour: "Stunden", minute: "Minuten" }, it: { day: "giorni", week: "settimane", month: "mesi", year: "anni", hour: "ore", minute: "minuti" }, pt: { day: "dias", week: "semanas", month: "meses", year: "anos", hour: "horas", minute: "minutos" } };
const LISTED = `(?:${DAYS.join("|")})(?:(?:, and |, | and )(?:${DAYS.join("|")}))*`, CLOCKS = "\\d{1,2}:\\d{2} [ap]m(?:(?:, and |, | and )\\d{1,2}:\\d{2} [ap]m)*", NTH_DAY = "(?:\\d{1,2}(?:st|nd|rd|th)|last day)", WHICH = `(?:(first|second|third|fourth|last) (${DAYS.join("|")})|(${NTH_DAY}(?:(?:, and |, | and )${NTH_DAY})*))`;
const REPEAT = new RegExp(`^(?:(today)|(every day)|(every weekday)|every day except (${LISTED})|every (${LISTED})|every other (${DAYS.join("|")})|(?:every (?:(other)|(\\d+)) (day|week|month|year)s?|every (year))(?: on (${LISTED})| on (${MONTHS.join("|")}) (\\d{1,2})| on the ${WHICH})?|on the ${WHICH} of every month)?(?:^|, |(?= at ))(?: at (${CLOCKS})|every (?:(hour)|(\\d+) (minute|hour)s)(?: from (\\d{1,2}:\\d{2} [ap]m) to (\\d{1,2}:\\d{2} [ap]m)|(, day and night)))(?: until (${DAYS.join("|")}), (${MONTHS.join("|")}) (\\d{1,2}))?$`, "i");
/**
 * REPEAT-ABROAD-1: how often something comes back, as `whenWords` in routine-rules.mjs writes it: "every other Sunday at
 * 8:00 am", "on the last Friday of every month at 6:00 pm until Monday, March 1". Null for anything else.
 */
export function repeatWords(text, code) {
  const say = SAY[code]; if (!say || text.length > 200 || !/^(?:every|on the|today)\b/i.test(text)) return null;
  const m = REPEAT.exec(text); if (!m) return null;
  const [, today, daily, weekday, except, list, otherDay, other, number, unit, yearly, onDays, month, date, nth, nthDay, monthDays, nth2, nthDay2, monthDays2, at, hourly, gap, gapUnit, from, to, always, endDay, endMonth, endDate] = m;
  const day = name => names(code, { weekday: "long" }, new Date(2023, 0, 1 + DAYS.findIndex(d => d.toLowerCase() === name.toLowerCase()))), cut = words => words.split(/, and |, | and /), and = words => new Intl.ListFormat(code).format(words);
  const monthName = name => names(code, { month: "long" }, new Date(2023, MONTHS.indexOf(name), 1)), man = name => code === "it" ? name !== "domenica" : /^s[áa]b|^dom/.test(name), plural = name => name.replace(/(?<!s)$/, "s");
  const the = name => ({ es: "el ", fr: "le ", it: man(name) ? "il " : "la ", pt: man(name) ? "no " : "na ", de: "" })[code] + name;
  const two = which => ({ es: `cada dos ${STEPS.es[which]}`, fr: `${which === "week" ? "toutes" : "tous"} les deux ${STEPS.fr[which]}`, de: which === "day" ? "jeden zweiten Tag" : `alle zwei ${STEPS.de[which]}`, it: `ogni due ${STEPS.it[which]}`, pt: `a cada ${which === "week" ? "duas" : "dois"} ${STEPS.pt[which]}` })[code];
  const many = (n, which) => `${{ es: "cada", fr: /week|hour|minute/.test(which) ? "toutes les" : "tous les", de: "alle", it: "ogni", pt: "a cada" }[code]} ${n} ${STEPS[code][which]}`;
  const ofMonth = (n, name, dates) => {
    if (n) { const i = ["first", "second", "third", "fourth", "last"].indexOf(n.toLowerCase()), word = NTHS[code][i], d = day(name); return { es: `el ${word} ${d}`, fr: `le ${word} ${d}`, de: `am ${word} ${d}`, it: man(d) ? `${i === 4 ? "l’" : "il "}${word} ${d}` : `${i === 4 ? "l’" : "la "}${word.replace(/o$/, "a")} ${d}`, pt: man(d) ? `no ${word}o ${d}` : `na ${word}a ${d}` }[code]; }
    const each = cut(dates).map(d => /last/i.test(d) ? { es: "el último día", fr: "le dernier jour", de: "letzten Tag", it: "l’ultimo giorno", pt: "no último dia" }[code] : { es: `el día ${parseInt(d, 10)}`, fr: `le ${parseInt(d, 10) === 1 ? "1er" : parseInt(d, 10)}`, de: `${parseInt(d, 10)}.`, it: `il giorno ${parseInt(d, 10)}`, pt: `no dia ${parseInt(d, 10)}` }[code]); return code === "de" ? `am ${and(each)}` : and(each);
  };
  const weekly = days => { const all = cut(days).map(day); return code === "pt" ? and(all.map((d, i) => i && man(d) === man(all[i - 1]) ? d : `${man(d) ? "todo" : "toda"} ${d}`)) : `${{ es: "todos los", fr: "tous les", de: "jeden", it: "ogni" }[code]} ${and(code === "es" || code === "fr" ? all.map(plural) : all)}`; };
  let words = today ? say.near.today : daily ? { es: "todos los días", fr: "tous les jours", de: "jeden Tag", it: "ogni giorno", pt: "todo dia" }[code] : weekday ? { es: "de lunes a viernes", fr: "du lundi au vendredi", de: "von Montag bis Freitag", it: "dal lunedì al venerdì", pt: "de segunda a sexta" }[code]
    : except ? `${{ es: "todos los días excepto", fr: "tous les jours sauf", de: "jeden Tag außer", it: "ogni giorno tranne", pt: "todo dia, exceto" }[code]} ${and(cut(except).map(day).map(d => code === "pt" ? d : the(d)))}` : list ? weekly(list)
    : otherDay ? (d => ({ es: `cada dos ${plural(d)}`, fr: `un ${d} sur deux`, de: `jeden zweiten ${d}`, it: `${man(d) ? "un" : "una"} ${d} su due`, pt: `${d} sim, ${d} não` })[code])(day(otherDay)) : "";
  if (other || number || yearly) words = yearly ? { es: "cada año", fr: "chaque année", de: "jedes Jahr", it: "ogni anno", pt: "todo ano" }[code] : other ? two(unit.toLowerCase()) : many(number, unit.toLowerCase());
  const behind = onDays ? (code === "de" ? `am ${and(cut(onDays).map(day))}` : and(cut(onDays).map(day).map(the))) : month ? { es: `el ${date} de ${monthName(month)}`, fr: `le ${date === "1" ? "1er" : date} ${monthName(month)}`, de: `am ${date}. ${monthName(month)}`, it: `${/^(?:8|11)$/.test(date) ? "l’" : "il "}${date} ${monthName(month)}`, pt: `em ${date === "1" ? "1º" : date} de ${monthName(month)}` }[code] : nth || monthDays ? ofMonth(nth, nthDay, monthDays) : "";
  if (behind) words += `${code === "de" ? " " : ", "}${behind}`;
  if (nth2 || monthDays2) words = `${ofMonth(nth2, nthDay2, monthDays2)} ${{ es: "de cada mes", fr: "de chaque mois", de: "jedes Monats", it: "di ogni mese", pt: "de cada mês" }[code]}`;
  const parts = said => { const [h, mm, half] = said.toLowerCase().split(/[: ]/); return [hour(h, half), mm]; }, clock = said => say.clock(...parts(said)), until = said => say.until(...parts(said));
  const time = at ? (code === "de" ? `um ${and(cut(at).map(c => until(c).replace(" Uhr", "")))} Uhr` : and(cut(at).map(clock)))
    : `${hourly ? { es: "cada hora", fr: "toutes les heures", de: "jede Stunde", it: "ogni ora", pt: "a cada hora" }[code] : many(gap, gapUnit.toLowerCase())}${always ? { es: ", día y noche", fr: ", jour et nuit", de: ", Tag und Nacht", it: ", giorno e notte", pt: ", dia e noite" }[code] : ` ${{ es: () => `de ${until(from)} a ${until(to)}`, fr: () => `de ${until(from)} à ${until(to)}`, de: () => `von ${until(from).replace(" Uhr", "")} bis ${until(to)}`, it: () => `${clock(from).replace(/^all/, "dall")} ${clock(to)}`, pt: () => `${clock(from).replace(/^à/, "da")} ${clock(to)}` }[code]()}`}`;
  const end = endDay ? ` ${{ es: `hasta el ${day(endDay)} ${endDate} de ${monthName(endMonth)}`, fr: `jusqu’au ${day(endDay)} ${endDate === "1" ? "1er" : endDate} ${monthName(endMonth)}`, de: `bis ${day(endDay)}, ${endDate}. ${monthName(endMonth)}`, it: `fino a ${day(endDay)} ${endDate} ${monthName(endMonth)}`, pt: `até ${day(endDay)}, ${endDate === "1" ? "1º" : endDate} de ${monthName(endMonth)}` }[code]}` : "";
  const whole = `${words}${words ? (at ? " " : ", ") : ""}${time}${end}`; return /^[A-Z]/.test(text) ? whole[0].toUpperCase() + whole.slice(1) : whole;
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
  // "6:35 AM tomorrow", as the Night sky writes it: the day goes first, as in every other place.
  const turned = /^(\d{1,2}:\d{2}[ \u202f][AP]M) (today|tomorrow|yesterday)$/i.exec(text); if (turned) return dayWords(`${turned[2]}, ${turned[1]}`, code);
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

const DAYS_OF = { es: ["día", "días"], fr: ["jour", "jours"], de: ["Tag", "Tage"], it: ["giorno", "giorni"], pt: ["dia", "dias"] };
/**
 * FIGURES-1: "12,742 km" read in German or French is twelve kilometres and a bit. A number the page wrote the English
 * way, alone or before a short unit, in the way of the language; null for everything else. A number of three places
 * behind a dot may already be the local way ("12.742") and stays.
 */
export function figureWords(text, code) {
  if (!SAY[code] || text.length > 24) return null;
  // "27.3 days", "88 days": the unit is a word, so it is turned as well.
  const days = /^([\d.,]+) days?$/.exec(text); if (days) return `${figureWords(days[1], code) ?? days[1]} ${DAYS_OF[code][days[1] === "1" ? 0 : 1]}`;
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
