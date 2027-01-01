// Dates people name: "Christmas", "March 3", "Friday", "Mother's Day 2028".
// Read by the quick answers, the date sums and the reminders.
import { kept } from "./kept-pattern.mjs";
export const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
export const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
/** One day in a sentence, also "mon" and "tuesdays", a list of them ("mon & wed"), and which ones it names (0 is Sunday). */
export const DAY_SAID = "(?:(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tues?|weds?|thurs?|thu|fri|sat)s?\\b\\.?";
export const DAY_LIST = `${DAY_SAID}(?:(?:,? (?:and|&|n|or) |, ?| ?/ ?)(?:on |every )?${DAY_SAID})*`;
export const namedDays = text => WEEKDAYS.flatMap((name, i) => kept(`\\b${name.slice(0, 3)}`, "i").test(text) ? [i] : []);
const FIXED = Object.freeze({ __proto__: null, "christmas": [12, 25], "christmas day": [12, 25], "christmas eve": [12, 24], "xmas": [12, 25], "new year": [1, 1], "new years": [1, 1], "new year's": [1, 1], "new year's day": [1, 1], "new years day": [1, 1],
  "new year's eve": [12, 31], "new years eve": [12, 31], "halloween": [10, 31], "valentine's day": [2, 14], "valentines day": [2, 14], "saint patrick's day": [3, 17], "st patrick's day": [3, 17], "st. patrick's day": [3, 17], "independence day": [7, 4], "the fourth of july": [7, 4], "veterans day": [11, 11], "juneteenth": [6, 19], "groundhog day": [2, 2], "april fools": [4, 1], "april fools' day": [4, 1], "april fools day": [4, 1], "cinco de mayo": [5, 5], "boxing day": [12, 26] });
/** The nth weekday of a month; the last one when nth is 0. */
export function nthWeekday(year, month, weekday, nth) {
  if (!nth) { const last = new Date(year, month, 0); return new Date(year, month - 1, last.getDate() - (last.getDay() - weekday + 7) % 7); }
  const first = new Date(year, month - 1, 1);
  return new Date(year, month - 1, 1 + (weekday - first.getDay() + 7) % 7 + (nth - 1) * 7);
}
const MOVING = Object.freeze({ __proto__: null, "thanksgiving": [11, 4, 4], "mother's day": [5, 0, 2], "mothers day": [5, 0, 2], "father's day": [6, 0, 3], "fathers day": [6, 0, 3], "labor day": [9, 1, 1], "memorial day": [5, 1, 0], "martin luther king day": [1, 1, 3], "mlk day": [1, 1, 3], "presidents day": [2, 1, 3], "presidents' day": [2, 1, 3], "president's day": [2, 1, 3], "columbus day": [10, 1, 2] });
// Easter Sunday in the Western churches, by the rule of the Gregorian calendar,
// and the days counted from it.
function easter(year) {
  const a = year % 19, b = Math.trunc(year / 100), c = year % 100, h = (19 * a + b - Math.trunc(b / 4) - Math.trunc((b - Math.trunc((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.trunc(c / 4) - h - c % 4) % 7, m = Math.trunc((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(year, Math.trunc(n / 31) - 1, n % 31 + 1);
}
const FROM_EASTER = Object.freeze({ __proto__: null, "easter": 0, "easter sunday": 0, "good friday": -2, "easter monday": 1, "palm sunday": -7, "ash wednesday": -46, "mardi gras": -47, "fat tuesday": -47 });
/** SEASON-DAYS-1: the days the seasons begin, from the mean solstices and equinoxes (Meeus), exact to about a quarter of an hour. South of the equator they stand the other way round. */
const TURNS = [[2451623.80984, 365242.37404, .05169], [2451716.56767, 365241.62603, .00325], [2451810.21715, 365242.01767, -.11575], [2451900.05952, 365242.74049, -.06223]], SEASONS = ["spring", "summer", "fall", "winter"];
const SOUTH = /^(?:Australia|Antarctica)\/|^Pacific\/(?:Auckland|Chatham|Fiji|Tongatapu|Apia)$|^Africa\/(?:Johannesburg|Maputo|Harare|Windhoek|Gaborone|Lusaka)$|^Indian\/(?:Antananarivo|Mauritius|Reunion)$|^America\/(?:Sao_Paulo|Argentina\/.+|Buenos_Aires|Santiago|Montevideo|Asuncion|La_Paz|Lima|Bahia|Recife|Fortaleza)$/;
function seasonStart(season, year, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const [a, b, c] = TURNS[(SEASONS.indexOf(season) + (SOUTH.test(zone) ? 2 : 0)) % 4], y = (year - 2000) / 1000, at = new Date((a + b * y + c * y * y - 2440587.5) * 864e5);
  return new Date(at.getFullYear(), at.getMonth(), at.getDate());
}
/** The next time a named day comes round, today included, or null. */
export function nextDate(name, now) {
  // "July 4th next year", "Christmas in 2027".
  const later = /^(.{3,30}?),? (?:(next year)|(?:in |of )?(20\d\d))$/i.exec(name.trim());
  if (later && (/\d/.test(later[1]) || /^(?:christmas|halloween|thanksgiving|easter|new year|valentine|mother|father|labor|memorial|independence|good friday|palm|ash|mardi|fat|mlk|president|columbus|juneteenth|black|cyber|veterans)/i.test(later[1]))) {
    const year = later[2] ? now.getFullYear() + 1 : Number(later[3]);
    return year < now.getFullYear() ? null : nextDate(later[1], new Date(year, 0, 1));
  }
  const said = name.toLowerCase().replace(/^(?:this |next )(?=[a-z']+ (?:day|eve)$|christmas|halloween|thanksgiving|easter|good friday)/, ""), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const coming = make => { const date = make(now.getFullYear()); return date && date < today ? make(now.getFullYear() + 1) : date; };
  if (FIXED[said]) return coming(year => new Date(year, FIXED[said][0] - 1, FIXED[said][1]));
  if (MOVING[said]) return coming(year => nthWeekday(year, ...MOVING[said]));
  if (said in FROM_EASTER) return coming(year => { const sunday = easter(year); return new Date(year, sunday.getMonth(), sunday.getDate() + FROM_EASTER[said]); });
  const season = /^(?:the )?(?:start of |beginning of |first day of )?(?:the )?(spring|summer|fall|autumn|winter)(?:time)?$/.exec(said)?.[1]; if (season) return coming(year => seasonStart(season === "autumn" ? "fall" : season, year));
  if (said === "black friday" || said === "cyber monday") return coming(year => { const thursday = nthWeekday(year, 11, 4, 4); return new Date(year, 10, thursday.getDate() + (said === "black friday" ? 1 : 4)); });
  const weekday = WEEKDAYS.indexOf(said);
  if (weekday >= 0) return new Date(today.getFullYear(), today.getMonth(), today.getDate() + ((weekday - today.getDay() + 7) % 7 || 7));
  const hit = /^(?:the )?(?:([a-z]+) (\d{1,2})(?:st|nd|rd|th)?|(\d{1,2})(?:st|nd|rd|th)? (?:of )?([a-z]+))(?:,? (\d{4}))?$/.exec(said);
  const month = hit ? MONTHS.findIndex(full => full === (hit[1] ?? hit[4]) || full.slice(0, 3) === (hit[1] ?? hit[4])) : -1;
  if (month < 0) return null;
  const day = Number(hit[2] ?? hit[3]), make = year => { const date = new Date(year, month, day); return date.getMonth() === month ? date : null; };
  return hit[5] ? make(Number(hit[5])) : coming(make);
}
