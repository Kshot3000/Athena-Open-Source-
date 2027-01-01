// RUN-UP-1: the polite, hurried and spoken ways to ask, and the plain requests
// that reached no tool: a list of 350 everyday sentences, played through the app.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plainOrder } from "../ui/run-up.mjs";
import { asTyped } from "../ui/typing.mjs";
import { plainWish } from "../ui/plain-wish.mjs";
import { parseSayAloud } from "../ui/voice-asks.mjs";
import { parseCalendarRequest } from "../ui/calendar-source.mjs";
import { parseFixRequest, fixAnswer } from "../ui/fix-source.mjs";
import { parseOwnHowTo } from "../ui/own-howto.mjs";
import { parsePieRequest } from "../ui/chart-talk.mjs";
import { readNumbers } from "../ui/graph-numbers.mjs";
import { parseSheetRequest } from "../ui/sheet-source.mjs";
import { parseToldAsk } from "../ui/told.mjs";
import { nextDate } from "../ui/named-days.mjs";
import { answerTrack, createTrack, parseTrackRequest } from "../ui/track.mjs";
import { unknownBill } from "../ui/bills-source.mjs";
import { createBills } from "../ui/bills-logic.mjs";
import { parseBillRequest } from "../ui/bills-talk.mjs";
import { whenOfThing } from "../ui/reminder-day.mjs";
const now = new Date(2027, 0, 1, 10, 5), order = text => plainOrder(asTyped(text));

test("what stands before an order is taken off for her tools", () => {
  for (const [said, meant] of [
    ["i was wondering if you could set a timer for 10 minutes", "set a timer for 10 minutes"], ["do you think you could add milk to my shopping list?", "add milk to my shopping list"],
    ["can you go ahead and open my calendar", "open my calendar"], ["do me a favor and remind me at 5 to call bob", "remind me at 5 to call bob"], ["i want you to play some jazz", "play some jazz"],
    ["would you be able to scan a receipt", "scan a receipt"], ["any chance you could flip a coin", "flip a coin"], ["yo set a timer for 5 minutes", "set a timer for 5 minutes"], ["real quick, whats 15% of 80", "what's 15% of 80"],
    ["can you help me make a budget spreadsheet", "make a budget spreadsheet"], ["i need help making a resume", "make a resume"], ["i need help setting up my printer", "set up my printer"], ["could you maybe just tell me a joke", "tell me a joke"],
    ["um, can you remind me to, uh, call the dentist tomorrow at nine", "can you remind me to call the dentist tomorrow at nine"], ["thanks, now open my notes", "open my notes"], ["is there a way to merge two pdfs", "merge two pdfs"],
  ]) assert.equal(order(said), meant, said);
});
test("what is not an order stays whole", () => {
  for (const said of ["i want you to know that I'm sad", "is it ok to give my cat milk", "is it safe to take two of these", "can you help me stop bleeding", "what does um mean", "help me", "do you think we can be friends",
    "is there a way to stop hiccups", "like a virgin is a song", "good morning", "thank you", "hello", "hey", "sorry note to teacher my son hit another kid", "I need you", "one more thing"]) assert.equal(plainOrder(said), said, said);
  const long = `could you maybe ${"read this ".repeat(60)}`; assert.equal(plainOrder(long), long);
});
test("everyday requests come through as they were", () => {
  const asks = readFileSync(new URL("./everyday/requests.txt", import.meta.url), "utf8").split("\n").filter(line => line.includes("|") && !line.startsWith("#")).map(line => asTyped(line.split("|").at(-1).trim()));
  // Only what stands around it may go: what is left is a piece of what was said.
  for (const ask of asks) { const left = plainOrder(ask); assert.ok(ask.includes(left.replace(/[\s?]+$/, "")), `${ask} => ${left}`); }
  for (const ask of asks) { assert.equal(parseSayAloud(ask), "", ask); assert.doesNotMatch(parseOwnHowTo(ask)?.id ?? "", /^(?:no-game|station|count-photos|convert|camera)$/, ask); }
});
test("a text is read aloud as it stands", () => {
  for (const [said, text] of [["read this text to me: the cat sat on the mat", "the cat sat on the mat"], ["read this out loud:\nDear Tom,\nsee you soon.", "Dear Tom,\nsee you soon."], ["say good morning bob out loud", "good morning bob"], ["repeat after me: I can do this.", "I can do this."], ["could you say this: “hello there”", "hello there"]]) assert.equal(parseSayAloud(said), text, said);
  for (const said of ["say it out loud", "read that to me", "read your last answer aloud", "read this to me: https://example.com/a", "read this: what does it mean", "how do you say hello", "say hello", "read me a story"]) assert.equal(parseSayAloud(said), "", said);
});
test("a stretch of hours after a day is a time", () => {
  const at = said => { const { title, when } = parseCalendarRequest(said, now); return when.allDay ? `${title} all day` : `${title} ${when.start.getDate()} ${when.start.getHours()}-${when.end.getHours()}`; };
  assert.equal(at("schedule lunch with amy friday 12 to 1"), "Lunch with amy 1 12-13"); assert.equal(at("schedule a zoom with lisa thursday 11 to 12"), "Zoom with lisa 7 11-12"); assert.equal(at("schedule soccer saturday 9-11"), "Soccer 2 9-11");
  assert.match(at("schedule a party saturday for ages 2 to 4"), /all day/);
});
test("plain wishes of a fourth list", () => {
  for (const [said, meant] of [["i need to be up by 6:30", "wake me up at 6:30"], ["gotta get up at 5 tomorrow", "wake me up at 5 tomorrow"], ["start a 5 minute meditation", "start a breathing exercise for 5 minutes"], ["take a screenshot", "how do i take a screenshot"],
    ["when's the next nfl game", "nfl games"], ["help my kid with fractions", "teach me fractions"], ["practice my speech", "open the teleprompter"], ["turn an mp4 into an mp3", "turn a video into an mp3"], ["i have a pdf to fill out", "fill out a pdf"],
    ["blur someone's face", "blur faces in a photo"], ["1/3 cup doubled", "double 1/3 cup"], ["make a chart of my spending", "show my spending chart"], ["use a man's voice", "use a male voice"], ["how do i delete my data", "delete all my data"]]) assert.equal(plainWish(said), meant, said);
  for (const said of ["I have to be up front with you", "i want a man", "take a picture frame off the wall", "my voice is too loud", "I need to get up the courage to quit", "help my kid with his cough", "learn from your mistakes", "delete my data plan"]) assert.equal(plainWish(said), "", said);
});
test("what a photo page can't do is said for what it is", () => {
  assert.match(fixAnswer(parseFixRequest("put a logo on a photo")), /poster/); assert.match(fixAnswer(parseFixRequest("turn a photo into a cartoon")), /can't redraw/); assert.match(fixAnswer(parseFixRequest("sharpen a photo")), /can't sharpen/);
});
test("games and things she does not have are said, never played from memory", () => {
  for (const [said, id] of [["play tic tac toe", "no-game"], ["let's play checkers", "no-game"], ["how many photos do i have", "count-photos"], ["convert a file", "convert"], ["open the camera", "camera"]]) assert.equal(parseOwnHowTo(said)?.id, id, said);
  for (const said of ["play chess", "play trivia", "who invented monopoly", "how do snakes move", "what is the iss", "convert 5 miles to km", "how many photos fit on a page"]) assert.doesNotMatch(parseOwnHowTo(said)?.id ?? "", /^(?:no-game|station|count-photos|convert|camera)$/, said);
});
test("numbers said without commas, as a voice says them", () => {
  assert.deepEqual(readNumbers("rent 1200 food 500 gas 150").names, ["rent", "food", "gas"]); assert.deepEqual(readNumbers("car insurance $90 and rent $1,200").values, [90, 1200]); assert.ok(parsePieRequest("make a pie chart of cats 12 dogs 30"));
  assert.deepEqual(readNumbers("Jan 120, Feb 140 and Mar 90").values, [120, 140, 90]); assert.equal(readNumbers("boeing 747"), null);
});
test("a new sheet is empty, a note comes before Windows, and seasons have a day", () => {
  assert.deepEqual(parseSheetRequest("open a new spreadsheet"), { fresh: true }); assert.deepEqual(parseSheetRequest("open a spreadsheet"), {});
  assert.match(parseToldAsk("what's my wifi password", [{ text: "Wifi password is on the fridge", ts: +now }], now).answer, /on the fridge/); assert.equal(parseToldAsk("what's my phone number", [{ text: "My phone is on", ts: +now }], now), null);
  const summer = nextDate("summer", now); assert.ok([5, 11].includes(summer.getMonth()) && Math.abs(summer.getDate() - 21) < 2); assert.equal(nextDate("fall off", now), null);
});
test("how many times, and a bill that is not written down yet", () => {
  const box = new Map(), book = createTrack({ storage: () => ({ getItem: key => box.get(key) ?? null, setItem: (key, value) => void box.set(key, value), removeItem: key => void box.delete(key) }), now: () => +now });
  const say = said => { const request = parseTrackRequest(said, now); return request && answerTrack(request, book, { now }).reply; };
  say("I ran 3 miles today"); say("I walked for 20 minutes today");
  assert.match(say("how many workouts did I do this week"), /^Twice this week/); assert.match(say("how many times did I run this week"), /^Once this week.*3 miles \(run\)/); assert.match(say("how often did I swim this month"), /^Nothing is written down/);
  assert.match(unknownBill("when is rent due"), /^You have not told me yet\..*“rent 50 dollars on the 1st”/); assert.match(unknownBill("when is my electric bill due?"), /electric bill/);
  for (const said of ["when is my library book due", "when is the baby due", "when is my essay due", "when do I rent a car"]) assert.equal(unknownBill(said), "", said);
});
test("when something is due is known from a reminder, or from what was said", () => {
  const open = [{ text: "pay rent", due: +now + 9e7 }, { text: "buy baby food", due: +now + 9e7 }]; assert.equal(whenOfThing("when is rent due", { open }), "when is my pay rent reminder"); assert.equal(whenOfThing("when is the baby due", { open }), "");
  const facts = [{ text: "My library book is due on the 20th.", ts: +now }]; assert.match(parseToldAsk("when is my library book due", facts, now).answer, /^Your library book is due on the 20th\. You told me that/); assert.equal(parseToldAsk("when is my essay due", facts, now), null);
  const bills = createBills({ now: () => now }), add = said => parseBillRequest(said, bills, now); assert.equal(add("rent 1200 on the 5th").every, "month"); assert.equal(add("rent 50 dollars on the 1st").cents, 5000); assert.equal(add("water 2 plants on the 5th"), null);
});

// ANYWAY-1
test("an order after the word that leads back to it, without a comma", () => {
  for (const lead of ["anyway ", "by the way ", "btw ", "so anyway ", "right so ", "okay cool ", "thanks ", "one more thing "]) for (const order of ["set a timer for 5 minutes", "add milk to my shopping list", "what time is it in Tokyo"]) assert.equal(plainOrder(lead + order).replace(/\?$/, ""), order, lead + order);
  for (const line of ["great job", "nice write up", "cool show", "great book", "right now", "right turn here", "thanks for the help", "by the way I like it"]) assert.equal(plainOrder(line), line);
});
