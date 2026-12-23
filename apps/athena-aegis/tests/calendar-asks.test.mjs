// DATE-ASKS-2: calendar questions her model had to count in its head.
import test from "node:test";
import assert from "node:assert/strict";
import { calendarAsk, looseDay } from "../ui/calendar-asks.mjs";
import { dayOf } from "../ui/date-sums.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

// A Wednesday morning.
const now = new Date(2026, 11, 23, 9, 30);
const answers = pairs => { for (const [ask, want] of Object.entries(pairs)) assert.equal(parseQuickRequest(ask, now)?.answer ?? null, want, ask); };
const day = (y, m, d) => new Date(y, m - 1, d).getTime();

test("a weekday named with this, next or last", () => {
  answers({
    "What's the date next Friday?": "Friday, December 25, 2026, 2 days from now. If you mean the Friday of the week after, that is Friday, January 1, 2027.",
    "what date is next monday": "Monday, December 28, 2026, 5 days from now.",
    "what's the date this saturday": "Saturday, December 26, 2026, 3 days from now.",
    "what was the date last tuesday": "Tuesday, December 22, 2026, yesterday.",
    "when is next wednesday": "Wednesday, December 30, 2026, 7 days from now.",
    "what is the date on friday": "Friday, December 25, 2026, 2 days from now.",
    "how many days until next friday": "2 days. It falls on Friday, December 25, 2026. The Friday of the week after is 9 days away.",
    "how many days since last friday": "5 days, since Friday, December 18, 2026.",
  });
  assert.equal(looseDay("this wednesday", now).date.getTime(), day(2026, 12, 23));
  assert.equal(looseDay("last wednesday", now).date.getTime(), day(2026, 12, 16));
  // On a Saturday nobody means the day after tomorrow by "next Monday" and something else too.
  assert.equal(looseDay("next monday", new Date(2026, 11, 26)).other, undefined);
});
test("a day of the month by its number", () => {
  answers({
    "what day is the 15th": "Friday, January 15, 2027, 23 days from now.",
    "what day was the 15th": "Tuesday, December 15, 2026, 8 days ago.",
    "what day of the week is the 1st": "Friday, January 1, 2027, 9 days from now.",
    "what day is the 31st of next month": "Sunday, January 31, 2027, 39 days from now.",
    "how many days until the 1st": "9 days. It falls on Friday, January 1, 2027.",
    "how many days between the 1st and the 15th": "14 days, which is 2 weeks.",
    "3 weeks from next friday": "Friday, January 15, 2027.",
  });
  // There is no February 30.
  assert.equal(looseDay("the 30th of next month", new Date(2027, 0, 10)), null);
  assert.equal(looseDay("the 31st", new Date(2027, 1, 10)).date.getTime(), day(2027, 3, 31));
  assert.equal(dayOf("the 15th", now).getTime(), day(2027, 1, 15));
});
test("how long a month or a year is, and what is left of it", () => answers({
  "how many days in february": "February has 28 days, and 29 in a leap year. In 2026 it has 28.",
  "how many days in february 2028": "February 2028 has 29 days.",
  "how many days does april have": "April has 30 days.",
  "how many days are in this month": "December 2026 has 31 days.",
  "how many days in a year": "A year has 365 days, and 366 in a leap year. 2026 has 365.",
  "how many days are left in the year": "8 days after today. The year ends on Thursday, December 31, 2026.",
  "how many weeks left in the year": "1 week and 1 day after today. The year ends on Thursday, December 31, 2026.",
  "how many days until the end of the month": "8 days after today. The month ends on Thursday, December 31, 2026.",
  "what day of the year is it": "Day 357 of 365. 8 days of 2026 are left after today.",
  "what quarter is it": "The fourth quarter of 2026, counting from January. It ends on Thursday, December 31, 2026.",
  "what month is it": "It is December 2026.",
  "what's the last day of the month": "Thursday, December 31, 2026, 8 days from now.",
  "when is the last day of february": "Sunday, February 28, 2027, 67 days from now.",
  "what is the first day of next month": "Friday, January 1, 2027, 9 days from now.",
}));
test("the last day of the year, asked on it", () => assert.equal(parseQuickRequest("how many days are left in the year", new Date(2026, 11, 31, 8))?.answer, "None after today. Today, Thursday, December 31, 2026, is the last day of the year."));
test("the first, third or last weekday of a month", () => answers({
  "when is the first monday of february": "Monday, February 1, 2027, 40 days from now.",
  "what is the last friday of january": "Friday, January 29, 2027, 37 days from now.",
  "when is the third thursday in november": "Thursday, November 18, 2027, 330 days from now.",
  "what's the 2nd tuesday of next month": "Tuesday, January 12, 2027, 20 days from now.",
  "when is the fifth friday of january": "Friday, January 29, 2027, 37 days from now.",
  "when is the fifth monday in february": "February 2027 has only four Mondays. The last one is Monday, February 22, 2027.",
  "when was the first monday of december 2026": "Monday, December 7, 2026, 16 days ago.",
}));
test("working days, with the federal holidays out on a device set to the United States", () => {
  const us = ask => calendarAsk(ask, now, dayOf, "en-US"), elsewhere = ask => calendarAsk(ask, now, dayOf, "en-GB");
  assert.equal(us("how many business days until friday"), "1 working day after today, up to and including Friday, December 25, 2026. That leaves out weekends and Christmas Day.");
  assert.equal(us("how many business days until january 4"), "6 working days after today, up to and including Monday, January 4, 2027. That leaves out weekends and Christmas Day and New Year's Day.");
  assert.equal(us("what's 3 business days from today"), "Tuesday, December 29, 2026. That leaves out weekends and Christmas Day.");
  assert.equal(us("how many work days until january 15"), "15 working days after today, up to and including Friday, January 15, 2027. That leaves out weekends and Christmas Day and New Year's Day.");
  assert.equal(us("what is 2 working days from december 28"), "Wednesday, December 30, 2026. That leaves out weekends and federal holidays.");
  assert.equal(elsewhere("how many business days until friday"), "2 working days after today, up to and including Friday, December 25, 2026. That counts Monday to Friday and takes no public holidays out.");
  assert.equal(elsewhere("3 business days"), null);
});
test("a clock some hours on, and how long until one tomorrow", () => answers({
  "what time is 90 minutes after 2:45pm": "4:15 PM.",
  "what's 2:45pm plus 90 minutes": "4:15 PM.",
  "what is 3 hours before 1am": "10:00 PM the day before.",
  "add 45 minutes to 11:30": "12:15.",
  "how many hours until 8am tomorrow": "22 hours and 30 minutes, until 8:00 AM tomorrow.",
  "how long until 8 tomorrow night": "34 hours and 30 minutes, until 8:00 PM tomorrow.",
  "how long until 7 tonight": "9 hours and 30 minutes, until 7:00 PM.",
  "how long until midnight tonight": "14 hours and 30 minutes, until 12:00 AM tomorrow.",
  "how many sleeps until Christmas": "2 days. It falls on Friday, December 25, 2026.",
}));
test("what only sounds like one of these goes to Athena", () => {
  for (const ask of ["what is the next step", "when is the last day of school", "how many days are in the week", "what day is the party", "what's the date of the first moon landing", "how many business days does shipping take", "what is the first monday", "when is next year's budget due", "what's 3 hours after the movie", "the 15th amendment", "what was the 19th amendment"]) assert.equal(parseQuickRequest(ask, now)?.answer ?? null, null, ask);
});
