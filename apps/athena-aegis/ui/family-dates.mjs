/**
 * FAMILY-TREE-1: days in a family tree. They are kept as "1932-03-12",
 * "1932-03" or "1932", with a "~" in front of a guess, because of a
 * grandmother often only the year is known.
 */
const ABOUT = /^(?:~|(?:about|around|circa|approximately|roughly|ungefähr|etwa|environ|hacia|sobre|verso|por volta de|cerca (?:de|del)|um|vers|ca\.?|c\.|abt\.?|est\.?)\s)\s*/iu;
const pad = number => String(number).padStart(2, "0"), days = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

const books = new Map();
/** "march", "mar", "märz" and the like, in the language of the app and in English. */
function monthsOf(locale) {
  if (books.has(locale)) return books.get(locale); const names = new Map();
  for (const place of ["en-US", locale]) for (const month of ["long", "short"]) for (const day of [undefined, "numeric"]) for (let at = 0; at < 12; at++) {
    const name = new Intl.DateTimeFormat(place, { month, day, timeZone: "UTC" }).formatToParts(Date.UTC(2001, at, 5)).find(part => part.type === "month").value.toLowerCase().replace(/\.$/, "");
    if (/\p{L}/u.test(name)) names.set(name, at + 1);
  }
  names.set("sept", 9); books.set(locale, names); return names;
}
const dayFirst = locale => { const order = new Intl.DateTimeFormat(locale, { day: "numeric", month: "numeric", year: "numeric" }).formatToParts(0).map(part => part.type); return order.indexOf("day") < order.indexOf("month"); };

/** What was typed, as it is kept. Null when it is no day, month or year that has been; "" for nothing. */
export function readDay(typed, locale = "en-US", now = new Date()) {
  let text = String(typed ?? "").trim().toLowerCase().replace(/\s+/g, " "); if (!text) return ""; const about = ABOUT.test(text); text = text.replace(ABOUT, "").trim();
  let year, month, day, found;
  if (found = /^(\d{3,4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(text)) [, year, month, day] = found;
  else if (found = /^(\d{1,2})[./-](\d{4})$/.exec(text)) [, month, year] = found;
  else if (found = /^(\d{1,2})[./-] ?(\d{1,2})[./-] ?(\d{4})$/.exec(text)) { const [, a, b, c] = found; year = c; [day, month] = dayFirst(locale) && Number(b) <= 12 || Number(a) > 12 ? [a, b] : [b, a]; }
  else {
    const words = text.replace(/[,.]/g, " ").split(" ").filter(word => word && !/^(?:of|the|in|on|de|del|di|do|da|den|der|le|el|il|em|en|am|im)$/.test(word)), names = monthsOf(locale), at = words.findIndex(word => names.has(word));
    if (at < 0) return null; month = names.get(words[at]); const numbers = words.filter((_, index) => index !== at).map(word => /^(\d{1,4})(?:st|nd|rd|th|er|º|°)?$/.exec(word)?.[1]); if (!numbers.length || numbers.length > 2 || numbers.some(number => !number)) return null;
    year = numbers.at(-1); day = numbers.length === 2 ? numbers[0] : undefined; if (year.length < 3) return null;
  }
  [year, month, day] = [year, month, day].map(part => part === undefined ? undefined : Number(part));
  if (!year || month !== undefined && !(month >= 1 && month <= 12) || day !== undefined && !(day >= 1 && day <= days(year, month))) return null;
  if (year > now.getFullYear() || day && new Date(year, month - 1, day) > now) return null;
  return `${about ? "~" : ""}${String(year).padStart(4, "0")}${month ? `-${pad(month)}` : ""}${day ? `-${pad(day)}` : ""}`;
}
const parts = kept => { const [, about, year, month, day] = /^(~?)(\d{4})(?:-(\d\d))?(?:-(\d\d))?$/.exec(kept ?? "") ?? []; return year ? { about: !!about, year: Number(year), month: Number(month) || 0, day: Number(day) || 0 } : null; };
export const yearOf = kept => parts(kept)?.year ?? null;
export const isDay = kept => kept === "" || !!parts(kept);
/** "March 12, 1932", "March 1932" or "1932", as it is said in this language. */
export function dayWords(kept, locale = "en-US") {
  const known = parts(kept); if (!known) return ""; const { about, year, month, day } = known, at = new Date(0); at.setUTCFullYear(year, (month || 1) - 1, day || 1);
  const said = month ? new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", ...day ? { day: "numeric" } : {}, timeZone: "UTC" }).format(at) : String(year); return about ? `~ ${said}` : said;
}
/** "1932 – 2010", "* 1932", "† 2010", or nothing. */
export function lifeYears(person) { const born = yearOf(person.born), died = yearOf(person.died), sign = kept => kept.startsWith("~") ? "~" : ""; return born && died ? `${sign(person.born)}${born} – ${sign(person.died)}${died}` : born ? person.gone ? `${sign(person.born)}${born} – ?` : `* ${sign(person.born)}${born}` : died ? `† ${sign(person.died)}${died}` : ""; }
/** Whole years from one day to the other, or null when the days are not known well enough. */
export function yearsBetween(from, to) { const a = parts(from), b = parts(to); if (!a || !b || a.about || b.about || !a.day || !b.day) return null; const years = b.year - a.year - (b.month < a.month || b.month === a.month && b.day < a.day ? 1 : 0); return years >= 0 ? years : null; }
const GEDCOM = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
/** "ABT 12 MAR 1932", as other family tree programs read it. */
export function gedcomDay(kept) { const known = parts(kept); if (!known) return ""; const { about, year, month, day } = known; return [about && "ABT", day, month && GEDCOM[month - 1], year].filter(Boolean).join(" "); }
/** A day as Topola reads it out of a file. */
export function dayOfRecord(event) {
  const known = event?.date ?? event?.dateRange?.from ?? event?.dateRange?.to; if (!known?.year || known.year > 9999) return ""; const { year, month, day, qualifier } = known, real = month >= 1 && month <= 12;
  const kept = `${qualifier || !event.date ? "~" : ""}${String(year).padStart(4, "0")}${real ? `-${pad(month)}` : ""}${real && day >= 1 && day <= days(year, month) ? `-${pad(day)}` : ""}`; return isDay(kept) ? kept : "";
}
