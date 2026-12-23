// Dates people name: "Christmas", "March 3", "Friday", "Mother's Day 2028".
// Read by the quick answers, the date sums and the reminders.
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const FIXED = Object.freeze({ __proto__: null, "christmas": [12, 25], "christmas day": [12, 25], "christmas eve": [12, 24], "xmas": [12, 25], "new year": [1, 1], "new years": [1, 1], "new year's": [1, 1], "new year's day": [1, 1], "new years day": [1, 1],
  "new year's eve": [12, 31], "new years eve": [12, 31], "halloween": [10, 31], "valentine's day": [2, 14], "valentines day": [2, 14], "saint patrick's day": [3, 17], "st patrick's day": [3, 17], "st. patrick's day": [3, 17], "independence day": [7, 4], "the fourth of july": [7, 4], "veterans day": [11, 11] });
/** The nth weekday of a month; the last one when nth is 0. */
function nthWeekday(year, month, weekday, nth) {
  if (!nth) { const last = new Date(year, month, 0); return new Date(year, month - 1, last.getDate() - (last.getDay() - weekday + 7) % 7); }
  const first = new Date(year, month - 1, 1);
  return new Date(year, month - 1, 1 + (weekday - first.getDay() + 7) % 7 + (nth - 1) * 7);
}
const MOVING = Object.freeze({ __proto__: null, "thanksgiving": [11, 4, 4], "mother's day": [5, 0, 2], "mothers day": [5, 0, 2], "father's day": [6, 0, 3], "fathers day": [6, 0, 3], "labor day": [9, 1, 1], "memorial day": [5, 1, 0], "martin luther king day": [1, 1, 3] });
/** The next time a named day comes round, today included, or null. */
export function nextDate(name, now) {
  // "July 4th next year", "Christmas in 2027".
  const later = /^(.{3,30}?),? (?:(next year)|(?:in |of )?(20\d\d))$/i.exec(name.trim());
  if (later && (/\d/.test(later[1]) || /^(?:christmas|halloween|thanksgiving|easter|new year|valentine|mother|father|labor|memorial|independence)/i.test(later[1]))) {
    const year = later[2] ? now.getFullYear() + 1 : Number(later[3]);
    return year < now.getFullYear() ? null : nextDate(later[1], new Date(year, 0, 1));
  }
  const said = name.toLowerCase().replace(/^(?:this |next )(?=[a-z']+ (?:day|eve)$|christmas|halloween|thanksgiving)/, ""), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const coming = make => { const date = make(now.getFullYear()); return date && date < today ? make(now.getFullYear() + 1) : date; };
  if (FIXED[said]) return coming(year => new Date(year, FIXED[said][0] - 1, FIXED[said][1]));
  if (MOVING[said]) return coming(year => nthWeekday(year, ...MOVING[said]));
  const weekday = WEEKDAYS.indexOf(said);
  if (weekday >= 0) return new Date(today.getFullYear(), today.getMonth(), today.getDate() + ((weekday - today.getDay() + 7) % 7 || 7));
  const hit = /^(?:the )?(?:([a-z]+) (\d{1,2})(?:st|nd|rd|th)?|(\d{1,2})(?:st|nd|rd|th)? (?:of )?([a-z]+))(?:,? (\d{4}))?$/.exec(said);
  const month = hit ? MONTHS.findIndex(full => full === (hit[1] ?? hit[4]) || full.slice(0, 3) === (hit[1] ?? hit[4])) : -1;
  if (month < 0) return null;
  const day = Number(hit[2] ?? hit[3]), make = year => { const date = new Date(year, month, day); return date.getMonth() === month ? date : null; };
  return hit[5] ? make(Number(hit[5])) : coming(make);
}
