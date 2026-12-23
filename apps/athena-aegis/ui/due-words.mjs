/**
 * REMIND-TONGUES-1: the day and the length of time in her answers, in the
 * other five languages. Her answers are written in English and translated text
 * by text; "tomorrow at 9:00 am" is no fixed text, so it stayed English inside
 * a Spanish sentence. No DOM and no clock.
 */
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const CLOCK = "(\\d{1,2}):(\\d{2}) ([ap]m)", DUE = `(?:(today|tomorrow|yesterday)|(${DAYS.join("|")}) (\\d{1,2}) (${MONTHS.join("|")})) at ${CLOCK}`;
const ONLY = new RegExp(`^${DUE}$`), LINE = new RegExp(`^(${DUE}): (.+)$`, "s"), LONG = /^(\d+) (hour|minute|second)s?(?: (\d+) minutes?)?$/;

const each = (today, tomorrow, yesterday) => ({ today, tomorrow, yesterday });
const SAY = {
  es: { near: each("hoy", "mañana", "ayer"), date: (day, d, month) => `el ${day} ${d} de ${month}`, clock: (h, m) => `a ${h === 1 ? "la" : "las"} ${h}:${m}`, units: { hour: ["hora", "horas"], minute: ["minuto", "minutos"], second: ["segundo", "segundos"] } },
  fr: { near: each("aujourd’hui", "demain", "hier"), date: (day, d, month) => `le ${day} ${d === 1 ? "1er" : d} ${month}`, clock: (h, m) => `à ${h} h${m === "00" ? "" : ` ${m}`}`, units: { hour: ["heure", "heures"], minute: ["minute", "minutes"], second: ["seconde", "secondes"] } },
  de: { near: each("heute", "morgen", "gestern"), date: (day, d, month) => `am ${day}, ${d}. ${month}`, clock: (h, m) => `um ${h}:${m} Uhr`, units: { hour: ["Stunde", "Stunden"], minute: ["Minute", "Minuten"], second: ["Sekunde", "Sekunden"] } },
  it: { near: each("oggi", "domani", "ieri"), date: (day, d, month) => `${day} ${d} ${month}`, clock: (h, m) => `${h === 1 ? "all’" : "alle "}${h}:${m}`, units: { hour: ["ora", "ore"], minute: ["minuto", "minuti"], second: ["secondo", "secondi"] } },
  pt: { near: each("hoje", "amanhã", "ontem"), date: (day, d, month) => `${/^s[áa]b|^dom/.test(day) ? "no" : "na"} ${day}, ${d} de ${month}`, clock: (h, m) => `${h === 1 ? "à" : "às"} ${h}:${m}`, units: { hour: ["hora", "horas"], minute: ["minuto", "minutos"], second: ["segundo", "segundos"] } },
};
const names = (code, options, date) => new Intl.DateTimeFormat(code === "pt" ? "pt-BR" : code, options).format(date);

/** "tomorrow at 9:00 am" as "mañana a las 9:00", "5 minutes" as "5 minutos"; null for other words. */
export function dueWords(text, code) {
  const say = SAY[code]; if (!say) return null;
  const long = LONG.exec(text), count = (n, unit) => `${n} ${say.units[unit][Number(n) === 1 ? 0 : 1]}`;
  if (long) return [count(long[1], long[2]), long[3] && count(long[3], "minute")].filter(Boolean).join(" ");
  const m = ONLY.exec(text); if (!m) return null;
  // Any week and any year serve for the names of a day and a month.
  const day = m[1] ? say.near[m[1]] : say.date(names(code, { weekday: "long" }, new Date(2023, 0, 1 + DAYS.indexOf(m[2]))), Number(m[3]), names(code, { month: "long" }, new Date(2023, MONTHS.indexOf(m[4]), 1)));
  return `${day} ${say.clock(Number(m[5]) % 12 + (m[7] === "pm" ? 12 : 0), m[6])}`;
}

/**
 * An answer about reminders in the chosen language, line by line, so that what
 * is spoken and kept is what is read. `say` translates one text of the app.
 */
export function reminderWords(reply, code, say) {
  if (!SAY[code]) return reply;
  const name = thing => (/^(?:your (?:.+ )?(?:timer|alarm)|wake up)$/i.test(thing) ? say(thing) : thing);
  return String(reply).split("\n").map(line => {
    const [, mark, words] = /^(- )?(.*)$/s.exec(line), due = LINE.exec(words), left = /^(your .*timer), (.+) left$/.exec(due ? due[9] : words);
    const thing = left ? `${name(left[1])}, ${dueWords(left[2], code) ?? left[2]}` : due && name(due[9]);
    return `${mark ?? ""}${due ? `${dueWords(due[1], code)}: ${thing}` : left ? thing : say(words)}`;
  }).join("\n");
}
