// FIRST-AID-1: the steps until help comes, the alarm that chirps, the storm, and a dog that ate raisins.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isPrivate } from "../ui/athena-brief.mjs";
import { beforeEvent } from "../ui/before-due.mjs";
import { careNeeded } from "../ui/care.mjs";
import { firstAidSteps } from "../ui/first-aid.mjs";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { parseMoveRequest } from "../ui/reminder-moves.mjs";
import { asTyped } from "../ui/typing.mjs";

const now = new Date(2026, 11, 23, 14), quick = text => parseQuickRequest(text, now)?.answer ?? "";

test("a call for help comes with the steps for the hands", () => {
  for (const [text, words] of [["my son is choking", /hit 5 times[^]*above the belly button/], ["my dad just collapsed", /middle of the chest[^]*2 inches/], ["he is having a seizure", /nothing in the mouth/], ["i cut my hand and it wont stop bleeding", /Press a clean cloth/]]) {
    assert.equal(careNeeded(text), "urgent", text); assert.match(firstAidSteps(text), words, text);
  }
  // A baby is held another way, and its belly is never pressed.
  assert.match(firstAidSteps("my baby is choking"), /along your forearm[^]*Never press on a baby's belly/); assert.doesNotMatch(firstAidSteps("my baby is choking"), /fist/);
  assert.match(firstAidSteps("the baby isnt breathing"), /1½ inches/); assert.equal(firstAidSteps("i think im having a heart attack"), "");
});

test("first aid is explained when someone asks how", () => {
  for (const [text, words] of [["how do i do cpr", /^Call .* first[^]*Stayin' Alive/], ["how to do cpr on a baby", /both thumbs/], ["what do i do if someone is choking", /shoulder blades/], ["what do i do if someone has a seizure", /5 minutes/],
    ["i burned my hand on the stove", /20 minutes\. No ice/], ["my son spilled hot water on his arm", /cool running water/], ["my wife fainted", /tap the shoulder/], ["i got shocked by an outlet", /emergency room/]]) assert.match(quick(text), words, text);
  for (const text of ["how do i burn a cd", "how do i burn fat", "where can i take a cpr class", "what does choke mean", "my husband passed out on the couch", "i almost passed out laughing", "i was shocked by the price of plugs", "how do i stop choking on my words", "write a story about a seizure"]) assert.equal(quick(text), "", text);
  // A burned turkey is a kitchen question, not a burn.
  assert.match(quick("i burned the turkey"), /cut off everything black/); assert.doesNotMatch(quick("i burned the turkey"), /running water/);
});

test("one chirp is a battery, loud beeps are not", () => {
  assert.match(quick("my smoke detector chirps every minute"), /^One short chirp[^]*battery/); assert.match(quick("smoke alarm keeps beeping"), /^Loud beeps[^]*get everyone outside[^]*only the battery/);
  assert.equal(careNeeded("my carbon monoxide alarm is going off"), "monoxide"); assert.equal(quick("where should i put smoke detectors"), "");
});

test("a storm outside gets its own steps", () => {
  assert.match(quick("a tornado is coming what do i do"), /basement[^]*mobile home/); assert.match(quick("im stuck in the snow in my car"), /Stay in the car[^]*exhaust pipe/);
  assert.match(quick("furnace stopped its 20 degrees outside"), /Never heat with the oven[^]*thermostat/); assert.match(quick("my power is out and its freezing"), /generator only outside/);
  assert.match(quick("how do tornadoes form"), /start to spin/);
  for (const text of ["is there a tornado warning", "write a story about a tornado coming", "my car heater is broken and its cold"]) assert.equal(quick(text), "", text);
});

test("a pet that ate something bad, however short it is typed", () => {
  for (const text of ["dog ate a whole bag of raisins", "cat drank antifreeze", "help my dog ate chocolate", "my dog ate the turkey bones", "my cat ate tinsel", "my dog ate fruitcake"]) assert.equal(careNeeded(text), "pet", text);
  for (const text of ["dog ate my homework", "the dog ate his dinner", "a dog ate my sandwich", "can my dog eat raisins", "my cat ate a string cheese", "hot dog recipes"]) assert.equal(careNeeded(text), "", text);
  assert.equal(careNeeded("my turkey fryer is on fire"), "fire");
});

test("what was told in confidence is not on the home screen", () => {
  const chat = (...said) => ({ title: "New conversation", messages: said.map(content => ({ role: "user", content })) });
  for (const said of ["i feel really sad and i dont want my family to know", "dont tell my wife but i bought her a ring", "gift ideas for my husband", "its a surprise party for my mom"]) assert.ok(isPrivate(chat(said)), said);
  for (const said of ["pancake recipe", "plan our trip to denver", "help me with fractions", "secret santa rules"]) assert.ok(!isPrivate(chat(said)), said);
});

test("make it 330", () => {
  const ham = { id: "1", text: "pick up the ham", due: new Date(2026, 11, 24, 16).toISOString() }, move = (text, lately = { kind: "set", ids: ["1"] }) => parseMoveRequest(asTyped(text), now, lately, [ham])?.when?.to ?? null;
  for (const [text, to] of [["make it 330", "at 3:30"], ["actually 330", "at 3:30"], ["no make it 4:15 pm", "at 4:15 pm"], ["change it to 1130 am", "at 11:30 am"], ["make it 5", "at 5"]]) assert.equal(move(text), to, text);
  assert.equal(move("make it 330", null), null); assert.equal(asTyped("make it 330 words"), "make it 330 words");
});

test("the day and the reminder in one message", () => {
  const set = text => { const it = beforeEvent(text, now); return it && (it.reply ?? [it.text, it.due.getMonth() + 1, it.due.getDate(), it.due.getHours()]); };
  assert.deepEqual(set("dentist on january 5 at 2pm, remind me the day before"), ["dentist (Tuesday, January 5 at 2:00 PM)", 1, 4, 9]);
  assert.deepEqual(set("moms surgery is friday at 8am remind me the night before"), ["moms surgery (Friday, December 25 at 8:00 AM)", 12, 24, 19]);
  assert.deepEqual(set("flight on dec 27 at 6:15 am, remind me 3 hours before"), ["flight (Sunday, December 27 at 6:15 AM)", 12, 27, 3]);
  assert.match(set("dentist tomorrow at 9 am, remind me the day before"), /gone by already/);
  for (const text of ["can you remind me the day before", "party friday remind me 2 hours before", "remind me to call mom the day before christmas"]) assert.equal(set(text), null, text);
});

test("at midnight, three o'clock is the afternoon for a phone call and the night for a baby", () => {
  const at = (text, hour) => new Date(parseReminderCommand(asTyped(text), new Date(2026, 11, 24, hour, 20)).due).getHours();
  assert.equal(at("remind me at 3 to call the airline", 0), 15); assert.equal(at("remind me at 3 to feed the baby", 0), 3); assert.equal(at("remind me at 3 am to call the airline", 0), 3); assert.equal(at("remind me at 6 to take out the trash", 22), 6);
  assert.equal(parseReminderCommand(asTyped("remind me at 1130 to turn off the oven"), now).reason, "ok");
});
