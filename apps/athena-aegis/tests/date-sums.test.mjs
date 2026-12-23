import test from "node:test";
import assert from "node:assert/strict";
import { dayOf, moved } from "../ui/date-sums.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const now = new Date(2026, 11, 23, 14, 5);
const answers = pairs => { for (const [ask, want] of Object.entries(pairs)) assert.equal(parseQuickRequest(ask, now)?.answer ?? null, want, ask); };

test("a date some time away", () => answers({
  "What's the date 90 days from now?": "Tuesday, March 23, 2027.",
  "what day will it be in 10 days": "Saturday, January 2, 2027.",
  "what was the date 100 days ago": "Monday, September 14, 2026.",
  "what's the date a week from Friday": "Friday, January 1, 2027.",
  "30 days after January 15": "Sunday, February 14, 2027.",
  "3 months from January 31 2027": "Friday, April 30, 2027.",
  "subtract 2 weeks from June 1": "Tuesday, May 18, 2027.",
}));
test("the weekday of a date", () => answers({
  "what day of the week was July 4 1976": "Sunday, July 4, 1976.",
  "what day was Christmas 2020": "Friday, December 25, 2020.",
  "what day will Christmas be in 2030": "Wednesday, December 25, 2030.",
  "what day was March 3": "Tuesday, March 3, 2026.",
  "what's tomorrow's date": "Thursday, December 24, 2026.",
  "what day was yesterday": "Tuesday, December 22, 2026.",
}));
test("clocks", () => answers({
  "what time will it be in 3 hours": "5:05 PM.", "what time will it be in 12 hours": "2:05 AM tomorrow.", "what time was it 20 hours ago": "6:05 PM yesterday.",
  "how many hours between 9am and 5:30pm": "8 hours and 30 minutes.", "how many hours from 9 to 5": "8 hours.", "how many hours is it from 10pm to 6am": "8 hours.",
  "how many minutes between 9 and 10:15": "75 minutes.", "how long until 5pm": "2 hours and 55 minutes, until 5:00 PM.", "how long until 2": "11 hours and 55 minutes, until 2:00 AM.",
  // 9 in the morning or 9 at night?
  "how long is 9 to 11pm": null,
}));
test("time between dates", () => answers({
  "how many days between March 3 and June 10": "99 days, which is 14 weeks and 1 day.",
  "how many days between December 1 and January 5": "35 days, which is 5 weeks.",
  "how many days from July 4 1976 to July 4 2026": "18,262 days, which is 2,608 weeks and 6 days.",
  "how many days since March 3": "295 days, which is 42 weeks and 1 day.",
  "how long ago was March 3 2020": "2,486 days, which is 355 weeks and 1 day.",
  "how many weeks until March 3": "10 weeks.",
}));
test("ages, leap years and the week number", () => {
  answers({
    "how old is someone born in 1950": "76, or 75 if this year's birthday is still to come.",
    "how old am I if I was born on March 3 1990": "36.", "how old am I if I was born on December 24 1990": "35.", "how old am I if I was born on December 23 1990": "36.",
    "is 2028 a leap year": "Yes, February 2028 has 29 days.", "is 2100 a leap year": "No, February 2100 has 28 days.", "what week is it": "Week 52 of 2026, counting weeks from Monday.",
  });
  // The first days of January can belong to the last week of the old year.
  assert.match(parseQuickRequest("what week is it", new Date(2027, 0, 2)).answer, /^Week 53 of 2026/);
  assert.match(parseQuickRequest("what week is it", new Date(2027, 0, 4)).answer, /^Week 1 of 2027/);
});
test("months of different length, and the last or the coming one", () => {
  assert.deepEqual(moved(new Date(2027, 0, 31), 1, "month"), new Date(2027, 1, 28));
  assert.deepEqual(moved(new Date(2028, 1, 29), 1, "year"), new Date(2029, 1, 28));
  assert.deepEqual(dayOf("march 3", now, true), new Date(2026, 2, 3));
  assert.deepEqual(dayOf("march 3", now), new Date(2027, 2, 3));
  assert.deepEqual(dayOf("december 31", now, true), new Date(2025, 11, 31));
  assert.equal(dayOf("february 30 2027", now), null);
  assert.equal(dayOf("friday 2027", now), null);
});
test("anything unsure goes to Athena", () => answers(Object.fromEntries(["in 3 days", "3 weeks", "a year ago", "what's in 2 weeks", "what happened 3 days ago", "what was the weather 3 days ago", "how many weeks until summer", "how long until dinner",
  "how old is the universe", "how old is someone born in France", "how many people from 1900 to 2000", "how many days between flights and hotels", "what day is trash day", "what day was the moon landing", "how many days since we met"].map(ask => [ask, null]))));
