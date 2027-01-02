// MOMENT-TALK-1: what is said a moment later, in words the tools know.
import assert from "node:assert/strict";
import test from "node:test";
import { momentTalk } from "../ui/moment-talk.mjs";
import { listWords } from "../ui/list-real.mjs";
import { nearTo, spokenOf, stillOn } from "../ui/near-talk.mjs";

const NOW = new Date(2027, 0, 2, 10), soon = minutes => new Date(+NOW + minutes * 60000).toISOString();
const MOM = { id: "r", text: "Call mom", due: soon(1380) }, WAKE = { id: "w", text: "Wake up", due: soon(1260) }, WAKE2 = { id: "w2", text: "Wake up", due: soon(1275) }, TIMER = { id: "t", text: "Your timer", kind: "timer", due: soon(10) };
const LUNCH = { id: "e", title: "Lunch with Sarah", start: soon(3000), end: soon(3060) };
const on = {
  reminder: { source: "reminder", answer: "I will remind you", asks: ["remind me to call mom tomorrow"], lately: { kind: "set", ids: ["r"] }, open: [MOM] },
  alarm: { source: "reminder", answer: "I will wake you", asks: ["wake me up at 7"], lately: { kind: "set", ids: ["w"] }, open: [WAKE, WAKE2] },
  timer: { source: "reminder", answer: "Your timer is set", asks: ["set a timer for 10 minutes"], lately: { kind: "set", ids: ["t"] }, open: [TIMER] },
  entry: { source: "calendar", answer: "It is on your calendar", asks: ["lunch with sarah thursday at noon"], entry: LUNCH }, near: { asks: ["lunch with sarah thursday at noon", "where should we go"], answer: "Somewhere quiet.", entryNear: LUNCH },
  free: { source: "calendar", answer: "Yes, you are free today at 5 pm.", asks: ["am i free at 5"] }, empty: { source: "calendar", answer: "Nothing is on your calendar today.", asks: ["whats on my calendar today"] },
  list: { source: "list", answer: "I put eggs on your shopping list.", asks: ["add eggs to the list"] }, pills: { source: "track", answer: "Written down: you took your pills at 8:36 am.", asks: ["i took my pills"] }, money: { source: "track", answer: "Written down: $40 for gas.", asks: ["i spent 40 on gas"], budgeted: true },
  birthday: { source: "memory", answer: "You have not told me mom's birthday yet. Say “remember that mom's birthday is”, then the day.", asks: ["when is moms birthday"] }, budget: { source: "studio", answer: "Here is your budget", asks: ["make a budget"], budget: true },
};
const say = (said, where = {}) => momentTalk(said, where, NOW), same = (where, pairs) => { for (const [said, want] of pairs) assert.deepEqual(say(said, where), want, said); };

test("a reminder or an alarm set a moment ago: its hour, another hour, one more", () => {
  assert.match(say("what time", on.reminder).say, /^Tomorrow at 9:00 am: Call mom\.$/); assert.match(say("tell me again when", on.reminder).say, /9:00 am/);
  same(on.reminder, [["7", "move it to 7"], ["no, 715", "move it to 7:15"], ["actually make it the evening", "move it to 7 pm"], ["she wont answer then, try sunday", "move it to sunday"]]);
  same(on.alarm, [["and 715", "wake me up at 7:15"], ["which ones are on", "what alarms do i have"], ["turn off the second one", "cancel my 7:15 am alarm"]]);
  // The time of day is the clock's, and a number after "and" is no hour for a reminder.
  for (const said of ["what time is it", "Hey, Athena, what time is it?", "and 10", "and 200", "thanks", "add milk to my list"]) assert.equal(say(said, on.reminder), null, said); for (const said of ["and 60", "and 50"]) assert.equal(say(said, on.alarm), null, said);
  assert.equal(say("set an alarm for 6 30 every weekday"), "set an alarm for 6:30 every weekday");
  const first = { ...MOM, text: "My dentist appointment" }, before = { id: "b", text: "My dentist appointment (Friday, January 8 at 2:00 PM)", due: soon(1320) }; assert.deepEqual(say("cancel the first one", { ...on.reminder, lately: { kind: "set", ids: ["b"] }, open: [first, before] }), { drop: ["r"] });
});
test("a timer that runs", () => {
  same(on.timer, [["how much is left", "how much time is left on the timer"], ["add 5", "add 5 minutes to the timer"], ["is it done", "how much time is left on the timer"]]); assert.equal(say("hey Athena, how's it going?", on.timer), null);
  same({ timerNear: true, open: [TIMER], answer: "Yes." }, [["pause it", "pause the timer"], ["cancel it", "cancel the timer"]]);
});
test("the calendar: the address, another day, and the entry a little earlier", () => {
  same(on.entry, [["add the address 45 main street", "it's at 45 main street"], ["how long until then", "how long until the lunch with Sarah"]]); for (const said of ["how long is it", "how far is it", "Address Book", "Place some relaxing music."]) assert.equal(say(said, on.entry), null, said);
  same(on.near, [["cancel it", "cancel the lunch with Sarah"], ["move it an hour later", "move the lunch with Sarah an hour later"]]); assert.equal(say("move it up 3", on.near), null);
  same(on.empty, [["and tomorrow", "what's on my calendar tomorrow"]]); same(on.free, [["add dinner with mike then", "add dinner with mike today at 5 pm"]]); for (const said of ["put it there", "add a lemon to the list then"]) assert.equal(say(said, on.free), null, said);
  assert.match(say("invite her", on.entry).say, /can't send invitations/); assert.equal(say("tell her", on.entry), null);
});
test("lists, pills, weight, money", () => {
  same(on.list, [["take it off", "take eggs off my shopping list"], ["undo that", "take eggs off my shopping list"]]); same(on.list, [["put cheese instead", "i meant cheese instead of eggs"]]); assert.equal(say("make it 10 instead", on.list), null);
  same(on.pills, [["did i take them yesterday", "did i take my pills yesterday"], ["remind me again tonight", "remind me tonight to take my pills"]]);
  // What is to be remembered is in the sentence already: the pills have no place in it.
  for (const said of ["remind me at 5 to call Sam", "remind me every day at 8 to take my pills", "remind me tomorrow at 9 about the meeting", "remind me tomorrow to call mom after lunch"]) assert.equal(say(said, on.pills), null, said);
  same(on.money, [["whats left", "how much is left of my budget"], ["and a 2 mile run", "log 2 mile run"], ["how much on coffee this month", "how much did i spend on coffee this month"], ["how many pushups this week", "how many pushups did i do this week"]]);
});
test("a budget takes what belongs to a household, never a code or an age", () => {
  same(on.budget, [["rent is 1200", "set rent to 1200"], ["how much can i spend on food", "what is left over"], ["Netflix is 17.99 now", "set Netflix to 17.99"]]);
  for (const said of ["my pin is 4821", "the gate code is 5522", "she is 18", "his fever is 102", "my grandma is 90", "the version is 2.0"]) assert.equal(say(said, on.budget), null, said);
});
test("a figure, a word, a city, a birthday", () => {
  same({ answer: "15% of 80 is 12.", asks: ["whats 15 percent of 80"] }, [["add that to 80", "80 + 12"]]); same({ answer: "180°C is 356°F.", asks: ["180 c to f"] }, [["back to celsius", "convert 356 f to c"]]);
  same({ answer: "Definitely: D-E-F-I-N-I-T-E-L-Y.", asks: ["spell definitely"] }, [["use it in a sentence", { ask: "use definitely in a sentence" }]]); same(on.birthday, [["its may 3", "remember that mom's birthday is may 3"]]);
  const clock = time => ({ answer: `It is ${time} on Saturday in London.`, asks: ["what time is it in london"] });
  assert.match(say("is it too late to call", clock("2:41 PM")).say, /fine time/); assert.match(say("is it too late to call", clock("9:30 PM")).say, /getting late/); assert.match(say("can i call them now", clock("3:10 AM")).say, /asleep/); assert.match(say("should i call now", clock("7:30 AM")).say, /early/);
  for (const said of ["ok", "okay", "Fine.", "Too late."]) assert.equal(say(said, clock("2:41 PM")), null, said);
  const up = { answer: "For a flight at 6 am you should get up at 3 am.", asks: ["my flight is at 6 am", "when should i get up"] }; assert.equal(say("set an alarm for that", up), "set an alarm for 3 am"); assert.equal(say("set an alarm for that", { ...up, answer: "Between 3 am and 4 am." }), null);
});
test("what the talk is on, with a word of her own brain in between", () => {
  const list = { role: "assistant", source: "list", content: "I put eggs on your shopping list." }, talk = (...said) => ({ messages: [{ role: "user", content: "add eggs" }, list, ...said.flatMap(content => [{ role: "user", content }, { role: "assistant", content: "Six." }])] });
  assert.equal(spokenOf(talk()), list); assert.equal(spokenOf(talk("how many do i need")), list); assert.equal(spokenOf(talk("is that enough")), list); assert.equal(spokenOf(talk("what is the capital of france")), null);
  assert.equal(nearTo(talk("what is the capital of france"), ["list"]).message, list); assert.ok(stillOn(talk("where should we go"), list));
});
test("one thing instead of another on a list is a change, never a thing of that name", () => {
  const rows = { shopping: [{ id: "1", text: "Eggs", done: 0 }] }, book = { things: id => rows[id] ?? [], nameOf: () => "Shopping", names: () => [] };
  assert.equal(listWords("add cheese instead of eggs to my shopping list", { book }), "i meant cheese instead of eggs"); assert.equal(listWords("put oat milk instead of milk on the list", { book }), "add oat milk to my shopping list");
  assert.equal(listWords("use honey instead of sugar", { book }), null); assert.equal(listWords("put honey instead of sugar", { book }), null);
});
