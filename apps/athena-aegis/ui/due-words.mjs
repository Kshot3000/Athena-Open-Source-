/**
 * REMIND-TONGUES-1: the day and the length of time in her answers, in the
 * other five languages. Her answers are written in English and translated text
 * by text; "tomorrow at 9:00 am" is no fixed text, so it stayed English inside
 * a Spanish sentence. No DOM and no clock.
 */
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
  pt: { and: "e", until: (h, m) => SAY.pt.clock(h, m), near: each("hoje", "amanhã", "ontem"), date: (day, d, month) => `${/^s[áa]b|^dom/.test(day) ? "no" : "na"} ${day}, ${d} de ${month}`, clock: (h, m) => `${h === 1 ? "à" : "às"} ${h}:${m}`, units: { hour: ["hora", "horas"], minute: ["minuto", "minutos"], second: ["segundo", "segundos"] } },
};
const hour = (said, half) => Number(said) % 12 + (half === "pm" ? 12 : 0);
const names = (code, options, date) => new Intl.DateTimeFormat(code === "pt" ? "pt-BR" : code, options).format(date);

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
