// FOLLOW-ON-1: the short second sentence, and what it must leave alone.
import test from "node:test";
import assert from "node:assert/strict";
import { followOn } from "../ui/follow-on.mjs";
import { noteFollow } from "../ui/note-asks.mjs";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { parseChangeAsk } from "../ui/calendar-change.mjs";
import { parseToldAsk } from "../ui/told.mjs";

const now = new Date(2026, 11, 31, 10, 5);
const row = (id, text, minutes, ago = 0) => ({ id, text, due: new Date(+now + minutes * 60_000).toISOString(), set: new Date(+now - ago * 1000).toISOString() });
const pasta = row("a", "your pasta timer", 10, 20), sauce = row("b", "your sauce timer", 5, 10), plain = row("c", "your timer", 3, 5), dentist = row("d", "call the dentist", 3 * 1440), milk = row("e", "buy milk", 300);
const set = one => ({ open: [one], lately: { kind: "set", ids: [one.id] }, just: one });
const all = { open: [pasta, sauce, plain], lately: { kind: "listed", ids: ["a", "b", "c"] } };
const each = (on, rows) => { for (const [said, want] of rows) assert.deepEqual(followOn(said, on, now), want, said); };

test("one more timer right after a timer", () => each(set(pasta), [
  ["and 5 minutes for the sauce", "set a timer for 5 minutes for the sauce"],
  ["set another one for 20 minutes for the rice", "set a timer for 20 minutes for the rice"],
  ["the eggs for 6 minutes", "set a timer for 6 minutes for the eggs"],
  ["another one for 3 min", "set a timer for 3 min"],
  // These give the one that runs more time, as before.
  ["another 5 minutes", null], ["5 more minutes", null], ["and 5 minutes for the pasta", null],
]));

test("a timer called by what it is for", () => each(all, [
  ["how long on the pasta", "how much time is left on the pasta timer"], ["is the sauce done yet?", "how much time is left on the sauce timer"], ["how's the pasta doing", "how much time is left on the pasta timer"],
  ["add 2 minutes to the sauce", "add 2 minutes to the sauce timer"], ["give the pasta 3 more minutes", "add 3 minutes to the pasta timer"], ["take 1 minute off the sauce", "take 1 minute off the sauce timer"],
  ["stop the sauce", "cancel the sauce timer"], ["pause the pasta", "pause the pasta timer"], ["cancel the first one", { drop: ["a"] }], ["cancel the last one", { drop: ["c"] }],
  ["cancel all of them", { drop: ["a", "b", "c"] }], ["how's the weather doing", null], ["add 2 eggs to the list", null], ["stop the music", null], ["how long is the flight", null],
]));

test("told to end two of three, she asks and ends none", () => {
  assert.match(followOn("cancel both", all, now).say, /^There are 3: /);
  assert.match(followOn("cancel both", set(milk), now).say, /^There is only one: buy milk\./);
  assert.deepEqual(followOn("cancel both", { open: [dentist, milk], lately: { kind: "set", ids: ["e"] }, just: milk }, now), { drop: ["d", "e"] });
});

test("another reminder measured from the one just set", () => {
  const due = said => { const got = followOn(said, set(dentist), now); return typeof got === "string" ? parseReminderCommand(got, now) : got; };
  for (const [said, text, when] of [
    ["also remind me to preheat the oven an hour later", "preheat the oven", new Date(2027, 0, 3, 11, 5)],
    ["remind me 30 minutes before that to get ready", "get ready", new Date(2027, 0, 3, 9, 35)],
    ["remind me to buy milk at the same time", "buy milk", new Date(2027, 0, 3, 10, 5)],
    ["remind me the day after to follow up", "follow up", new Date(2027, 0, 4, 10, 5)],
    ["remind me again an hour later", "call the dentist", new Date(2027, 0, 3, 11, 5)],
    ["and remind me the day before too", "call the dentist (Sunday, January 3 at 10:05 AM)", new Date(2027, 0, 2, 10, 5)],
  ]) { const got = due(said); assert.equal(got.text, text, said); assert.equal(+new Date(got.due), +when, said); }
  assert.match(followOn("remind me the day before too", set(row("f", "pay", 60)), now).say, /has gone by already/);
  each(set(dentist), [["remind me to call her tomorrow at 9", null], ["remind me an hour later to", null], ["turn it off", "cancel it"], ["what's next", "when is my next reminder"], ["what day is that", { say: "Sunday, January 3 at 10:05 am: call the dentist." }]]);
});

test("without an answer about it before, such words are left alone", () => {
  for (const said of ["cancel both", "what's next", "turn it off", "what time is that", "and 5 minutes for the sauce", "cancel the first one", "remind me an hour later to call"]) assert.equal(followOn(said, { open: [dentist, milk] }, now), null, said);
  assert.equal(followOn("turn it off", { routine: true }, now), "cancel the routine");
});

test("notes: what she was told about somebody, and a thing put right", () => {
  const notes = [{ text: "Jake's shoe size is 9." }, { text: "The dentist is at 9." }];
  each({ notes }, [["what did I tell you about Jake", "find my notes about Jake"], ["what do you know about Rome", null], ["what do you remember about me", null], ["change Jake's shoe size to 10", "change my note about Jake's shoe size to: 10"], ["change the dentist to 10", null]]);
  assert.equal(noteFollow("actually it's bluebird43").now, "bluebird43"); assert.equal(noteFollow("no, it's 5544 now").now, "5544");
  for (const said of ["it's cold", "actually it's fine", "no it's not", "actually it's a nice day"]) assert.equal(noteFollow(said), null, said);
});

test("a code or a size is read back as it was told", () => {
  const facts = [["my locker combination is 12-30-8", 5], ["Jake's shoe size is 9", 4], ["remember that the wifi password at the cabin is bluebird42", 3], ["my car's license plate is KJR 4821", 2], ["My dentist is Dr. Lee.", 1], ["my knee is killing me", 6], ["my rent is not paid", 7]].map(([text, ts]) => ({ text, ts: +now - 60_000 * ts }));
  const told = said => parseToldAsk(said, facts, now)?.answer.replace(/ You told me.*/, "") ?? null;
  assert.equal(told("what's my locker combination"), "Your locker combination is 12-30-8.");
  assert.equal(told("what size shoe does Jake wear"), "Jake's shoe size is 9.");
  assert.equal(told("what's the cabin wifi password?"), "The wifi password at the cabin is bluebird42.");
  assert.equal(told("what is my license plate"), "Your car's license plate is KJR 4821.");
  assert.equal(told("who's my dentist"), "Your dentist is Dr. Lee.");
  for (const said of ["what's my knee", "what's my rent", "what's my favorite color", "what is the capital of France", "what's my schedule"]) assert.equal(told(said), null, said);
  // The newest wins, and two different ones are for her model to ask about.
  assert.equal(parseToldAsk("what's my locker combination", [...facts, { text: "my locker combination is 1-2-3", ts: +now }], now).answer.slice(0, 35), "Your locker combination is 1-2-3. Y");
  assert.equal(parseToldAsk("what's the wifi password", [{ text: "the wifi password at home is a1", ts: 1 }, { text: "the wifi password at work is b2", ts: 2 }], now), null);
});

test("somebody comes along to what is on the calendar", () => {
  const dinner = { id: "x", title: "Dinner with Sarah", start: new Date(2027, 0, 2, 19), end: new Date(2027, 0, 2, 20), allDay: false }, lunch = { ...dinner, title: "Lunch" };
  assert.equal(parseChangeAsk("invite Tom too", now, [dinner], dinner).title, "Dinner with Sarah and Tom");
  assert.equal(parseChangeAsk("Tom and Ann are coming too", now, [lunch], lunch).title, "Lunch with Tom and Ann");
  for (const said of ["add milk", "invite Tom too", "Monday is coming"]) assert.equal(parseChangeAsk(said, now, [dinner], said.startsWith("invite") ? null : dinner), null, said);
});

test("and one for the garlic bread", () => {
  const on = { open: [pasta], lately: { kind: "timer", ids: ["a"] }, just: pasta };
  assert.match(JSON.stringify(followOn("and one for the garlic bread, 8 minutes", on, now)), /garlic bread/); assert.ok(followOn("and one for 5 minutes", on, now));
});

test("one more that repeats, right after one that does", () => {
  const on = { routine: true, again: { text: "take out the trash", times: [1140] } };
  each(on, [
    ["and the recycling every other Tuesday", "remind me about the recycling every other Tuesday at 7:00 pm"], ["and water the plants every friday at 8", "remind me to water the plants every friday at 8"],
    ["and on thursdays too", "remind me every thursday at 7:00 pm to take out the trash"], ["and every friday", "remind me every friday at 7:00 pm to take out the trash"],
    ["and how are you every day", null], ["I go running every day", null], ["the recycling", null],
  ]);
  assert.equal(followOn("and the recycling every other Tuesday", {}, now), null);
});
