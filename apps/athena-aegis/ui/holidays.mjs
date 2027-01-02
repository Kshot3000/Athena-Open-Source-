/**
 * HOLIDAY-1: "is tomorrow a holiday", "are banks open on Monday", "is the post
 * office open today", "when is Easter". Worked out from the rules, not
 * remembered by the model. The holidays are the federal ones of the United
 * States, so this answers only on a device set to it, or when the words name it.
 * Rules: 5 U.S.C. 6103 and the Federal Reserve's list K.8, read 2026-12-23. A
 * holiday on a Sunday is kept on Monday. One on a Saturday is kept on Friday by
 * federal offices, while banks and the post office stay open that Friday.
 */
import { RegExp } from "./kept-pattern.mjs";
import { WEEKDAYS, nextDate, nthWeekday } from "./named-days.mjs";

const RULES = [["New Year's Day", y => new Date(y, 0, 1)], ["Martin Luther King Jr. Day", y => nthWeekday(y, 1, 1, 3)], ["Presidents' Day", y => nthWeekday(y, 2, 1, 3)], ["Memorial Day", y => nthWeekday(y, 5, 1, 0)], ["Juneteenth", y => new Date(y, 5, 19)], ["Independence Day", y => new Date(y, 6, 4)],
  ["Labor Day", y => nthWeekday(y, 9, 1, 1)], ["Columbus Day", y => nthWeekday(y, 10, 1, 2)], ["Veterans Day", y => new Date(y, 10, 11)], ["Thanksgiving", y => nthWeekday(y, 11, 4, 4)], ["Christmas Day", y => new Date(y, 11, 25)]];
// Days people ask about that close no bank by law.
const KNOWN = { "12-24": "Christmas Eve", "12-31": "New Year's Eve", "10-31": "Halloween", "2-14": "Valentine's Day", "3-17": "St. Patrick's Day" };
const key = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, words = d => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(d);
const plus = (d, days) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
/** { name, on, kept, friday }: the day itself, the day it is kept, and whether only federal offices keep it. */
/** The federal holidays of one year. */
export function list(year) { return RULES.map(([name, day]) => { const on = day(year), w = on.getDay(); return { name, on, kept: w === 0 ? plus(on, 1) : w === 6 ? plus(on, -1) : on, friday: w === 6 }; }); }
const around = day => [day.getFullYear(), day.getFullYear() + 1].flatMap(list);
export const holidayOn = day => around(day).find(h => key(h.on) === key(day)) ?? around(day).find(h => key(h.kept) === key(day)) ?? null;
const nextAfter = day => around(day).find(h => h.kept >= day);

const DAY = `(today|tonight|tomorrow|(?:this |next |on )?(?:${WEEKDAYS.join("|")})|(?:on )?(?:[a-z.]+ \\d{1,2}(?:st|nd|rd|th)?|(?:[a-z.']+ ){1,3}(?:eve|day))|(?:on )?(?:christmas|thanksgiving|halloween|easter|juneteenth|(?:the )?(?:4th|fourth) of july)(?: (?:eve|day))?)`;
const IS = new RegExp(`^is ${DAY} (?:a |an )?(?:(?:federal|bank|public|national|legal|us|american) )*holiday(?: (?:in the (?:us|usa|states|united states)))?$`);
const OPEN = new RegExp(`^(?:(?:are|is|will) )(?:the |my )?(banks?|post offices?|dmv|courts?|libraries|library|government offices|stock market|schools?) (?:be )?(open|closed)(?: ${DAY})?$`), MAIL = new RegExp(`^(?:is there|do we get|will there be|does the mail (?:come|run)|is the mail (?:coming|running)) ?(?:any )?(?:(?:mail|post)(?: delivery| delivered)?)? ?${DAY}$`);
const NEXT = /^(?:when is|what is|what's) the next (?:(?:federal|bank|public|national) )*holiday$/;
const dayOf = (said, now) => { const text = said.replace(/^(?:on|this|next) /, ""), today = plus(now, 0); return /^to(?:day|night)$/.test(text) ? today : text === "tomorrow" ? plus(now, 1) : WEEKDAYS[today.getDay()] === text ? today : nextDate(text.replace("the fourth of july", "july 4").replace(/^fourth of july|^(?:the )?4th of july/, "july 4"), now); };
const said = (day, now) => (key(day) === key(now) ? `Today, ${words(day)},` : key(day) === key(plus(now, 1)) ? `Tomorrow, ${words(day)},` : words(day));

/** The answer in words, or null when Athena should answer. */
export function holidayAnswer(text, now = new Date(), tag = globalThis.navigator?.language ?? "") {
  const ask = String(text ?? "").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").trim().replace(/[?!.\s]+$/, "").replace(/^(?:hey |ok |so |and )?(?:athena[, ]+)?/, "").replace(/^whats /, "what's ").replace(/^whens /, "when is ");
  if (!ask || ask.length > 80 || !(/-US\b/i.test(tag) || /\b(?:federal|us|usa|american|united states)\b/.test(ask))) return null;
  if (NEXT.test(ask)) { const h = nextAfter(plus(now, 0)); return `${h.name}, ${words(h.kept)}${h.friday ? `. It falls on Saturday this time, so federal offices close on Friday and banks stay open` : ""}.`; }
  let m = IS.exec(ask);
  if (m) {
    const day = dayOf(m[1], now); if (!day) return null;
    const h = holidayOn(day), lead = said(day, now);
    if (h) return key(h.on) === key(day) ? `Yes. ${lead} is ${h.name}, a federal holiday.` : `Yes. ${h.name} falls on a ${h.friday ? "Saturday" : "Sunday"}, so federal offices keep it on ${words(day)}.${h.friday ? " Banks and the post office stay open that Friday." : ""}`;
    const known = KNOWN[`${day.getMonth() + 1}-${day.getDate()}`], next = nextAfter(day);
    return `No. ${lead} is ${known ? `${known}, which is not` : "not"} a federal holiday.${/Eve/.test(known ?? "") ? " Many places close early all the same." : ""} The next one is ${next.name}, ${words(next.kept)}.`;
  }
  m = OPEN.exec(ask); const mail = m ? null : MAIL.exec(ask);
  if (!m && !(mail && /\b(?:mail|post)\b/.test(ask))) return null;
  const what = m ? m[1] : "mail", day = dayOf((m ? m[3] : mail[1]) ?? "today", now); if (!day || /school|librar|dmv|stock/.test(what)) return null;
  const h = holidayOn(day), bank = /bank/.test(what), post = /post|mail/.test(what), closed = h && !(h.friday && key(h.on) !== key(day) && (bank || post)), w = day.getDay();
  const name = bank ? "banks" : post && m ? "post offices" : what === "mail" ? "mail" : m[1];
  const when = key(day) === key(now) ? `today, ${words(day)}` : key(day) === key(plus(now, 1)) ? `tomorrow, ${words(day)}` : `on ${words(day)}`, Name = name[0].toUpperCase() + name.slice(1);
  if (closed) return `${what === "mail" ? "No regular mail" : `${Name} are closed`} ${when}. It is ${key(h.on) === key(day) ? h.name : `the day ${h.name} is kept`}, a federal holiday.${what === "mail" ? " Only Priority Mail Express is delivered." : ""}`;
  if (w === 0) return what === "mail" ? `No regular mail ${when}, a Sunday. Some packages come all the same.` : `Most ${name} are closed ${when}, because it is a Sunday.`;
  const early = /Eve/.test(KNOWN[`${day.getMonth() + 1}-${day.getDate()}`] ?? "");
  return `${what === "mail" ? "Mail comes as usual" : `${Name} are open`} ${when}. It is not a federal holiday.${what === "mail" ? "" : w === 6 ? " On Saturdays many close around noon or stay shut, so look up yours first." : early ? " Some close early that day, so go in the morning." : ""}`;
}
