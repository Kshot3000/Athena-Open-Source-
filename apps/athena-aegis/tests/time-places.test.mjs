// DATE-ASKS-2: clocks in two places, from the device's time zone data.
import test from "node:test";
import assert from "node:assert/strict";
import { nextClockChange, placeTimes } from "../ui/time-places.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const ZONES = { london: "Europe/London", "new york": "America/New_York", tokyo: "Asia/Tokyo", paris: "Europe/Paris", sydney: "Australia/Sydney", india: "Asia/Kolkata", chicago: "America/Chicago" };
const zoneOf = place => ZONES[place] ?? null;
// 9:30 in the morning in Chicago, two days before Christmas.
const winter = new Date(Date.UTC(2026, 11, 23, 15, 30));
const ask = (words, now = winter, mine = "America/Chicago") => placeTimes(words, now, zoneOf, mine);

test("an hour in one place, read off the clock of another", () => {
  assert.equal(ask("when it's 3pm in new york what time is it in london"), "3:00 PM in New York is **8:00 PM** in London. London is 5 hours ahead of New York.");
  assert.equal(ask("what time is it in london when it's 3pm in new york"), ask("when it's 3pm in new york what time is it in london"));
  assert.equal(ask("3pm new york time in london"), ask("when it's 3pm in new york what time is it in london"));
  assert.equal(ask("11pm tokyo in new york"), "11:00 PM in Tokyo is **9:00 AM** in New York. New York is 14 hours behind Tokyo.");
  assert.equal(ask("what time is 1500 hours utc in tokyo"), "3:00 PM UTC is **12:00 AM** the next day in Tokyo. Tokyo is 9 hours ahead of UTC.");
});
test("summer time in one place and not yet in the other", () => {
  // The United States change on March 14, 2027, Britain on March 28.
  const between = new Date(Date.UTC(2027, 2, 20, 15, 0));
  assert.match(ask("when it's 3pm in new york what time is it in london", between), /\*\*7:00 PM\*\* in London\. London is 4 hours ahead/);
  assert.match(ask("when it's 3pm in new york what time is it in london", new Date(Date.UTC(2027, 3, 2, 15, 0))), /\*\*8:00 PM\*\*/);
});
test("the zones by the names people use", () => {
  assert.equal(ask("what is 9am pacific in eastern"), "9:00 AM Pacific time is **12:00 PM** Eastern time. Eastern time is 3 hours ahead of Pacific time.");
  assert.equal(ask("convert 5pm pacific to central"), "5:00 PM Pacific time is **7:00 PM** Central time. Central time is 2 hours ahead of Pacific time.");
  assert.equal(ask("what's 3pm est in my time"), "3:00 PM Eastern time is **2:00 PM** here. You are 1 hour behind Eastern time.");
  assert.equal(ask("what time is 14:00 utc here"), "2:00 PM UTC is **8:00 AM** here. You are 6 hours behind UTC.");
  assert.equal(ask("noon et to pt"), "12:00 PM Eastern time is **9:00 AM** Pacific time. Pacific time is 3 hours behind Eastern time.");
  // India, Ireland or Israel: not guessed.
  assert.equal(ask("8am central to ist"), null);
});
test("how far apart two places are", () => {
  assert.equal(ask("what is the time difference between new york and london"), "New York is 5 hours behind London. Right now it is 10:30 AM on Wednesday in New York and 3:30 PM on Wednesday in London.");
  assert.equal(ask("how many hours ahead is tokyo"), "Tokyo is 15 hours ahead of you. Right now it is 12:30 AM on Thursday in Tokyo and 9:30 AM on Wednesday here.");
  assert.equal(ask("how many hours ahead of london is tokyo"), "Tokyo is 9 hours ahead of London. Right now it is 12:30 AM on Thursday in Tokyo and 3:30 PM on Wednesday in London.");
  assert.match(ask("what's the time difference between here and india"), /^India is 11 hours and 30 minutes ahead of you\./);
  assert.equal(ask("time difference to chicago"), "Chicago has the same time as you.");
  assert.equal(ask("what time is it in new york and london"), "- New York: **10:30 AM on Wednesday**\n- London: **3:30 PM on Wednesday**");
});
test("her own time zone, and when its clocks change", () => {
  assert.equal(ask("what time zone am i in"), "Central Standard Time. This device is set to America/Chicago, 6 hours behind UTC.");
  assert.equal(ask("when do the clocks change"), "The clocks go forward one hour on Sunday, March 14, 2027, at 2:00 AM, 81 days from now. That is for your time zone, America/Chicago.");
  assert.match(ask("when does daylight saving time end"), /^The clocks go back one hour on Sunday, November 7, 2027, at 2:00 AM/);
  assert.match(ask("when do the clocks go back", winter, "Europe/London"), /^The clocks go back one hour on Sunday, October 31, 2027, at 2:00 AM/);
  assert.match(ask("when do the clocks change", winter, "Australia/Sydney"), /^The clocks go back one hour on Sunday, April 4, 2027, at 3:00 AM/);
  assert.equal(ask("when do the clocks change", winter, "America/Phoenix"), "Your time zone, America/Phoenix, keeps the same time all year, so the clocks do not change.");
  assert.equal(nextClockChange("Europe/London", new Date(Date.UTC(2027, 2, 27, 12))).at.toISOString(), "2027-03-28T01:00:00.000Z");
  assert.equal(nextClockChange("Asia/Tokyo", winter), null);
});
test("an hour with no am or pm is told both ways", () => {
  assert.equal(ask("what's 5 pacific time in mountain time"), "5:00 AM Pacific time is **6:00 AM** Mountain time, and 5:00 PM is **6:00 PM**. Mountain time is 1 hour ahead of Pacific time.");
  assert.equal(ask("9:30 in london in tokyo"), "9:30 AM in London is **6:30 PM** in Tokyo, and 9:30 PM is **6:30 AM** the next day. Tokyo is 9 hours ahead of London.");
  // 14:00 and 12 noon say which half of the day they are.
  assert.doesNotMatch(ask("14:00 london in tokyo"), /, and /);
});
test("the clocks of another place", () => {
  assert.equal(ask("when do the clocks change in london"), "The clocks go forward one hour on Sunday, March 28, 2027, at 1:00 AM, 95 days from now. That is for London.");
  assert.equal(ask("when do the clocks go back in tokyo"), "Tokyo keeps the same time all year, so the clocks do not change there.");
  assert.equal(ask("when do the clocks change in my kitchen"), null);
});
test("what is not a question about two clocks stays with Athena", () => {
  for (const words of ["is china ahead", "is london behind", "what is 3pm in blah in london", "convert 5 miles to km", "convert 5 dollars to euros", "what's 12 in roman numerals", "when do the shops change their prices", "how far ahead is the project", "what is 10 in binary to decimal", "is london nice in spring"]) assert.equal(ask(words), null, words);
});
test("asked in plain words, the app answers", () => {
  assert.equal(parseQuickRequest("When it's 3pm in New York, what time is it in London?", winter)?.answer, "3:00 PM in New York is **8:00 PM** in London. London is 5 hours ahead of New York.");
  assert.equal(parseQuickRequest("Hey Athena, what is 9am Pacific in Eastern?", winter)?.answer, "9:00 AM Pacific time is **12:00 PM** Eastern time. Eastern time is 3 hours ahead of Pacific time.");
  assert.match(parseQuickRequest("What's the time difference between Tokyo and Paris?", winter)?.answer, /^Tokyo is 8 hours ahead of Paris\./);
  // The older wordings keep their own answers.
  assert.match(parseQuickRequest("what time is it in Tokyo", winter)?.answer, /^It is /);
});
