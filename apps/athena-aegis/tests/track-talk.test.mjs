// TRACK-WORDS-1: the short, everyday ways to say it, for somebody who keeps these things with her.
import test from "node:test";
import assert from "node:assert/strict";
import { answerTrack, createTrack, parseTrackRequest } from "../ui/track.mjs";
import { readFileSync } from "node:fs";

// A Wednesday afternoon.
const NOW = new Date(2026, 11, 23, 14, 0), at = back => new Date(2026, 11, 23 - back, 12).getTime();
const USED = [[9, "weight", 182, "lb"], [2, "weight", 180, "lb"], [8, "sleep", 7, "h"], [1, "sleep", 6, "h"], [6, "water", 3, "glass"], [1, "water", 5, "glass"], [0, "water", 1, "glass"], [3, "exercise", 30, "min", "walk"],
  [20, "money", 900, "$", "rent"], [5, "money", 40, "$", "gas"], [4, "money", 33, "$", "lamp"], [1, "money", 12, "$", "lunch"], [0, "money", 5, "$", "coffee"]];
/** Says each line in turn to a log that holds `used`, and gives her answers. */
function chat(used = USED) {
  const kept = new Map(), book = createTrack({ storage: () => ({ getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }), now: () => NOW.getTime() }); let lately = null;
  for (const [back, kind, value, unit, text = ""] of used) book.add([{ kind, value, unit, text, at: at(back) }]);
  const say = said => { const request = parseTrackRequest(said, NOW, { lately, book }), got = request && answerTrack(request, book, { now: NOW, lately }); lately = got?.lately ?? null; return got?.reply ?? null; };
  return { book, say };
}
const once = (said, used) => chat(used).say(said);

test("few words are enough for somebody who keeps it", () => {
  for (const [said, want] of [["groceries 85", "$85 for groceries"], ["coffee 4.50", "$4.50 for coffee"], ["$12 lunch", "$12 for lunch"], ["lunch was 14 dollars", "$14 for lunch"], ["dinner cost me 55", "$55 for dinner"], ["filled up the car for 45", "$45 for gas"], ["I paid rent 900", "$900 for rent"], ["I spent 20", "$20"], ["add 20 dollars to my spending", "$20"], ["bought groceries for 85", "$85 for groceries"],
    ["I weigh 180 pounds", "180 pounds"], ["my weight today is 180.5", "180.5 pounds"], ["I'm down to 178 pounds", "178 pounds"], ["the scale says 179", "179 pounds"], ["I slept 7 hours", "7 hours of sleep"], ["I only got 5 hours of sleep last night", "5 hours of sleep"], ["slept from 11 to 6:30", "7 hours and 30 minutes of sleep"], ["went to bed at 10pm and woke up at 6am", "8 hours of sleep"],
    ["I ran 3 miles", "3 miles, run"], ["did 30 minutes of yoga", "30 minutes, yoga"], ["I walked 8000 steps", "8,000 steps"]]) assert.ok(once(said)?.startsWith(`Written down: ${want}.`), `${said}: ${once(said)}`);
  assert.match(once("yesterday's lunch was 14 dollars"), /^Written down: \$14 for lunch, yesterday\./); assert.match(once("walked 5000 steps yesterday"), /^Written down: 5,000 steps, yesterday\./);
  // A price somebody paid needs no habit.
  assert.equal(once("bought coffee for $5", []), "Written down: $5 for coffee.");
});

test("without such a habit it stays a conversation", () => {
  for (const said of ["I weigh 180 pounds", "I slept 7 hours", "I ran 3 miles", "groceries 85", "lunch was 14 dollars", "how did I sleep last night", "how much have I lost", "did I drink enough water today", "how much was the rent", "what do I spend the most on", "change lunch to 15 dollars"]) assert.equal(once(said, []), null, said);
  // Nor does one from last year count.
  assert.equal(once("I weigh 180 pounds", [[200, "weight", 180, "lb"]]), null);
});

test("what only looks like it is left alone", () => {
  for (const said of ["lunch 12", "dinner 7", "lunch was at 12", "bus 42", "best laptop $500", "shoes under $80", "the house was 300000 dollars", "the turkey was 14 pounds", "my salary was 5000 dollars", "got tickets for 4", "2.5 cups coffee", "2 coffees", "5 eggs", "convert 40 dollars to euros", "I'm 40", "I'm 180", "my dog is 40 pounds", "I'm 140 pounds", "I'm down 5 pounds", "I want to weigh 170", "I slept like a baby", "I slept badly", "I got 3 hours of homework", "I walked the dog", "I got paid 1200", "lunch was great", "change lunch to 1", "change lunch to 1:30", "how much was the moon landing", "when did I last see Mia", "how much more water should I drink"]) assert.equal(once(said), null, said);
});

test("questions people really ask", () => {
  assert.equal(once("what do I spend the most on"), "Home and bills: $900 of the $990 you wrote down since December 3.\n\n- Home and bills: $900\n- Getting around: $40\n- Lamp: $33\n- Food: $17");
  assert.match(once("where does my money go this week"), /^Food: \$17 you wrote down|^Lunch: \$12 of the \$17 you wrote down this week/); assert.match(once("what's my average spending"), /a week, from what you wrote down in the 21 days/);
  assert.equal(chat([...USED, [0, "money", 7, "€", "taxi"]]).say("what do I spend the most on").split("\n").at(-1), "The €7 you also spent is not counted in.");
  assert.equal(once("how much was the rent"), "$900 for rent, on December 3."); assert.equal(once("when did I last buy gas"), "The last one you told me about was on Friday: $40 for gas."); assert.equal(once("when did I last work out"), "The last one you told me about was on Sunday: 30 minutes, walk.");
  assert.equal(once("how is my weight doing"), "2 pounds less: from 182 pounds on December 14 to 180 pounds on Monday."); assert.equal(once("how much have I lost"), once("how is my weight doing")); assert.equal(once("what did I weigh on monday"), "180 pounds, on Monday.");
  assert.equal(once("how did I sleep yesterday"), "6 hours of sleep, yesterday."); assert.equal(once("how did I sleep last night"), "Nothing is written down about sleep last night."); assert.equal(once("what's my average sleep"), "6 hours and 30 minutes of sleep a night, over the 2 nights you told me about.");
  assert.equal(once("how much water do I drink a day"), "About 3 glasses a day, over the 3 days you told me about."); assert.equal(chat([[0, "water", 2, "glass"], [1, "water", 1, "liter"]]).say("how much water do I drink a day"), "About 740 milliliters a day, over the 2 days you told me about.");
  // She counts, and does not say whether it is enough.
  assert.equal(once("did I drink enough water today?"), "1 glass of water today. I only count it: how much is enough differs from person to person.");
});

test("what was wrong is put right, on its own day", () => {
  const { say, book } = chat(); say("I spent 14 on lunch"); assert.equal(say("that was wrong, it was 15"), "Changed to $15 for lunch."); assert.equal(say("no, that was yesterday"), "Changed: $15 for lunch, yesterday."); assert.equal(book.of("money", at(0) - 12 * 3_600_000).length, 1); assert.equal(say("undo"), "It is today again: $15 for lunch.");
  assert.equal(once("change the gas expense to 45"), "Changed to $45 for gas, on Friday."); assert.equal(once("the gas was 45 not 40"), "Changed to $45 for gas, on Friday."); assert.equal(once("the gas was 45 not 41"), null); assert.equal(once("change the taxi to 15 dollars"), null, "no such expense");
  assert.equal(once("remove the 40 for gas"), "Taken out: $40 for gas, on Friday. Say “undo” to have it back.");
  const other = chat(); other.say("I spent 14 on lunch"); assert.equal(other.say("actually lunch was 15"), "Changed to $15 for lunch."); assert.equal(other.book.of("money").filter(row => row.text === "lunch" && row.value === 12).length, 1, "yesterday's lunch is as it was");
  const sorry = chat(); sorry.say("I spent 14 on lunch"); assert.equal(sorry.say("that's wrong, delete it"), "Taken out again: $14 for lunch.");
});

test("the app gives the log to what reads the sentence", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"); assert.match(app, /parseTrackRequest\(said,new Date\(\),\{raw:content,lately:trackLately\(\),book:track\}\)/);
});
