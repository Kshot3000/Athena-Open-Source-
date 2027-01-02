/**
 * SHEET-TIMES-1: times and days in a sheet, as people write them. The engine
 * knows "11/3/2026" but takes "9:00", "5:30 pm" and "Nov 3, 2026" for words,
 * and gives an answer the look of the first cell it came from: the days between
 * two dates read "1/30/1900". Pure reading, no engine and no page.
 */
/** Whether it is worth looking for times and written days in a longer text. */
export const WHEN = /\d:[0-5]\d|\d ?[ap]\.?m\b|\p{L}{3}\.? \d|\d\.? (?:de )?\p{L}{3}/iu;
const DAY = 86_400_000, bare = format => String(format ?? "").replace(/"[^"]*"|\\.|_.|\*.|\[(?:red|black|blue|green|white|cyan|magenta|yellow|color ?\d+|\$[^\]]*)\]|general|standard/gi, "");
/** Whether a number with this look is read as a day, or as a time of day or a length of time. */
export const isDay = format => /[dy]/i.test(bare(format)), isClock = format => !isDay(format) && /[hs]|\[m+\]/i.test(bare(format));
const isMoney = format => /[$€£¥₹]|kr|zł/i.test(String(format ?? "")) && !isDay(format);
const serialOf = (year, month, day) => { const at = new Date(Date.UTC(year, month, day)); return at.getUTCMonth() === month && at.getUTCDate() === day && year > 1900 && year < 9999 ? Math.round(at.getTime() / DAY) + 25569 : NaN; };

/** How a day and a time are written where the owner lives. */
export function looksOf(region) {
  let parts; try { parts = new Intl.DateTimeFormat(region, { year: "numeric", month: "numeric", day: "numeric", calendar: "gregory", numberingSystem: "latn" }).formatToParts(new Date(2026, 10, 23)); } catch { return { day: "m/d/yyyy", clock: "h:mm AM/PM", order: ["month", "day", "year"] }; }
  const twelve = new Intl.DateTimeFormat(region, { hour: "numeric" }).resolvedOptions().hour12 === true;
  return { day: parts.map(({ type, value }) => ({ day: "d", month: "m", year: "yyyy" })[type] ?? value).join(""), clock: twelve ? "h:mm AM/PM" : "h:mm", order: parts.map(({ type }) => type).filter(type => type !== "literal") };
}
const plainWord = word => word.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f.]/g, "");
const tongues = new Map();
/** The names of the months, in English and in the owner's language. */
function months(language) {
  if (!tongues.has(language)) {
    const names = new Map([["sept", 8]]); for (const tongue of ["en", language]) for (const month of ["long", "short"]) for (const day of [undefined, "numeric"]) { const format = new Intl.DateTimeFormat(tongue, { month, day, timeZone: "UTC" }); for (let at = 0; at < 12; at++) { const name = plainWord(format.formatToParts(Date.UTC(2026, at, 9)).find(({ type }) => type === "month").value); if (name.length > 2) names.set(name, at); } }
    tongues.set(language, names);
  }
  return tongues.get(language);
}
/** "9:00", "5:30 pm", "7am", "26:15": { part of a day, format }, or null. */
function clockIn(text) {
  const [, h, m, s, half] = /^(\d{1,4})(?::([0-5]\d))?(?::([0-5]\d))?(?: ?([ap])\.? ?m\.?)?$/i.exec(text) ?? []; if (h === undefined || !m && !half) return null;
  const hour = Number(h); if (half ? hour < 1 || hour > 12 : hour > 9999) return null; if (!half && h.length > 2 && hour < 24) return null;
  const hours = half ? hour % 12 + (/p/i.test(half) ? 12 : 0) : hour, long = hours > 23;
  return { part: (hours * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0)) / 86_400, long, format: `${long ? "[h]" : "h"}:mm${s ? ":ss" : ""}${half ? " AM/PM" : ""}` };
}
/** "Nov 3, 2026", "3 November", "Tuesday, November 3": { serial, format }, or null. */
function dayIn(text, { language, looks, year }) {
  const said = text.replace(/^\p{L}{2,}\.?, +(?=\p{L}|\d)/u, ""), names = months(language);
  let got = /^(\p{L}{3,})\.? (\d{1,2})(?:st|nd|rd|th)?(?:(?:,| ,)? ?(\d{4}))?$/u.exec(said), first = true; if (got) got = [got[0], got[2], got[1], got[3]];
  else { first = false; got = /^(\d{1,2})(?:\.|st|nd|rd|th|er)? (?:de )?(\p{L}{3,})\.?(?:,? (?:de )?(\d{4}))?$/u.exec(said); }
  if (!got) return null; const month = names.get(plainWord(got[2])), serial = month === undefined ? NaN : serialOf(Number(got[3] ?? year), month, Number(got[1])); if (!serial) return null;
  // The engine writes the names of the months in English only.
  if (!/^en/i.test(language)) return { serial, format: looks.day }; const name = got[2].length > 4 ? "mmmm" : "mmm";
  return { serial, format: first ? `${name} d${got[3] ? ", yyyy" : ""}` : `d ${name}${got[3] ? " yyyy" : ""}` };
}
/** A day in figures, for a day with a time behind it. */
function figuresIn(text, { looks }) {
  const iso = /^(\d{4})-(\d\d?)-(\d\d?)$/.exec(text); if (iso) return { serial: serialOf(Number(iso[1]), iso[2] - 1, Number(iso[3])), format: "yyyy-mm-dd" };
  const got = /^(\d{1,4})[./-](\d{1,2})[./-](\d{4}|\d{2})$/.exec(text); if (!got) return null; const at = Object.fromEntries(looks.order.map((type, nr) => [type, Number(got[nr + 1])])); if (at.year < 100) at.year += 2000;
  return { serial: serialOf(at.year, at.month - 1, at.day), format: looks.day };
}
/**
 * What was typed, if it is a time or a day the engine would keep as words.
 * @param how { language, looks, year }
 * @returns {{ serial: number, format: string }|null}
 */
export function writtenWhen(text, how) {
  const said = String(text ?? "").trim().replace(/[\u00a0\u202f]/g, " "); if (said.length > 40 || !/\d/.test(said) || said.startsWith("=")) return null;
  const clock = clockIn(said); if (clock) return { serial: clock.part, format: clock.format };
  const day = dayIn(said, how); if (day) return day;
  const both = /^(.+?\d)(?:,|T| at)? ?(?<=[ ,T])(\d{1,2}(?::\d\d){0,2}(?: ?[ap]\.?m\.?)?)$/i.exec(said); if (!both) return null;
  const date = figuresIn(both[1], how) ?? dayIn(both[1], how), time = clockIn(both[2]); return date?.serial && time && !time.long ? { serial: date.serial + time.part, format: `${date.format} ${time.format}` } : null;
}

/** The parts of a formula between its outermost + - * /, each with its sign, or null when something else joins them. */
function partsOf(formula) {
  let text = formula.trim(); const closes = () => { let deep = 0; for (let at = 0; at < text.length; at++) { if (text[at] === "(") deep++; else if (text[at] === ")" && !--deep) return at; } return -1; };
  while (text.startsWith("(") && closes() === text.length - 1) text = text.slice(1, -1).trim();
  const parts = []; let deep = 0, from = 0, sign = "+", quoted = false;
  for (let at = 0; at <= text.length; at++) {
    const each = text[at]; if (each === '"') quoted = !quoted; if (quoted) continue; if (each === "(" || each === "{") deep++; else if (each === ")" || each === "}") deep--;
    if (deep || at < text.length && !"+-*/&=<>^".includes(each)) continue; if (each && "&=<>^".includes(each)) return null;
    const part = text.slice(from, at).trim(); if (!part) { if (at || !each) return null; sign = each; from = at + 1; continue; } parts.push({ sign, part }); sign = each; from = at + 1;
  }
  return parts;
}
/**
 * The look an answer should have when its cell had none: a length of time and not
 * "8:30 AM", a number of days and not "1/30/1900", pay and not "12:00".
 * @param formula in English, with its "="  @param now the look the engine gave it
 * @param lookOf(name of a cell or an area) its look  @param looks from looksOf
 * @returns {string} empty when the engine's own is right
 */
export function answerLook(formula, now, lookOf, looks) {
  const text = formula.replace(/^=/, "").trim(), whole = /^([A-Z][A-Z.]*)\((.*)\)$/s.exec(text), AREA = /^\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?$/, parts = partsOf(text); if (!parts?.length) return "";
  const look = part => AREA.test(part) ? lookOf(part.replace(/\$/g, "")) : /^TODAY\(\)$|^DATE\(/.test(part) ? "yyyy" : /^NOW\(\)$/.test(part) ? "yyyy h:mm" : /^TIME\(/.test(part) ? "h:mm" : "";
  if (parts.length === 1) {
    if (!whole) return ""; const [, name, inside] = whole, first = inside.split(",").map(each => look(each.trim())).find(each => isDay(each) || isClock(each)) ?? "";
    if (/^(?:EDATE|EOMONTH|WORKDAY(?:\.INTL)?)$/.test(name)) return isDay(now) ? "" : looks.day; if (/^TIME(?:VALUE)?$/.test(name)) return looks.clock;
    if (/^(?:MAX|MIN|MEDIAN)$/.test(name)) return first; if (/^(?:SUM|SUBTOTAL)$/.test(name) && isClock(first)) return "[h]:mm"; if (name === "AVERAGE" && isClock(first)) return /^\[?h/i.test(first) ? first : ""; return "";
  }
  if (parts.some(({ sign }) => sign === "*" || sign === "/")) {
    if (!isDay(now) && !isClock(now)) return ""; const money = [...text.matchAll(/\$?[A-Z]{1,3}\$?\d+/g)].map(([name]) => lookOf(name.replace(/\$/g, ""))).find(isMoney); if (money) return money;
    // Twice a length of time is one too; times 24 it is a number of hours.
    return isClock(now) && !/(?<![\d.A-Z$])(?:24|1440|86400)(?![\d.])/.test(text) ? "[h]:mm" : "general";
  }
  let days = 0, clocks = 0, dated = 0, timed = 0, exact = false; for (const { sign, part } of parts) { const own = look(part), by = sign === "-" ? -1 : 1; if (isDay(own)) { days += by; dated++; exact ||= /h/i.test(own); } else if (isClock(own)) { clocks += by; timed++; } }
  if (dated) return dated > 1 && !days ? exact && !/TODAY\(\)/.test(text) ? "[h]:mm" : "general" : ""; return timed > 1 ? "[h]:mm" : "";
}
