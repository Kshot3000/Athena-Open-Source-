// MISHEARD-1: what her recogniser wrote when everyday sentences were said aloud, put right before a tool reads it.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { onlyEcho, putHeard } from "../ui/misheard.mjs";
import { withoutFillers } from "../ui/where-to.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { parseTrackRequest } from "../ui/track-words.mjs";
import { createLists, parseListRequest } from "../ui/lists.mjs";
import { parseMeetingRequest } from "../ui/meeting-source.mjs";
import { parseScoreRequest } from "../ui/scores-source.mjs";
import { parseWheelRequest } from "../ui/wheel-source.mjs";

const NOW = new Date("2026-12-31T10:05:00"), hear = text => putHeard(withoutFillers(text));

test("what she wrote down wrongly is what was said", () => {
  for (const [wrote, said] of [
    ["at a time of 10 minutes.", "Set a timer for 10 minutes"], ["city timer for 10 minutes", "Set a timer for 10 minutes"],
    ["lit $126 four ways.", "Split $126 four ways."], ["How many tablespoons and a quarter cup?", "How many tablespoons in a quarter cup?"],
    ["What time is air in London?", "What time is it in London?"], ["Place some relaxing music.", "Play some relaxing music."],
    ["What's Apple Stockette?", "What's Apple stock at?"], ["Friends late, where is the bathroom to French?", "Translate where is the bathroom to French?"],
    ["Start a game of pseudo-crew.", "Start a game of sudoku."], ["Start the stopwatch it", "Start the stopwatch"],
    ["Mark called the bank has done.", "Mark call the bank as done."], ["Quizmy on the state capitals", "Quiz me on the state capitals"],
    ["Start a metronome at 90 Beach", "Start a metronome at 90 beats per minute"], ["Start the metronome at 1.20.", "Start the metronome at 120."],
    ["In the wheel for dinner, pizza, tacos or sushi.", "Spin the wheel for dinner, pizza, tacos or sushi."], ["Set an alarm for 6 45 in the morning.", "Set an alarm for 6:45 in the morning."],
    ["at olive oil and garlic to my shopping list.", "Add olive oil and garlic to my shopping list."], ["I spent 6380 at the grocery store.", "I spent $63.80 at the grocery store."],
    ["IP $20 for parking.", "I paid $20 for parking."], ["At lunch with Mike tomorrow at noon.", "Add lunch with Mike tomorrow at noon."],
    ["Jomi Mars", "Show me Mars"], ["Bell rhythm", "Spell rhythm"], ["Make it a do list for the move.", "Make a to-do list for the move."],
    ["along until five o'clock.", "How long until five o'clock."], ["Thank you, Asina.", "Thank you Athena."],
  ]) assert.equal(hear(wrote), said);
});

test("hesitating is not part of what was said", () => {
  for (const [wrote, said] of [
    ["Add milk to the, uh, list", "Add milk to the list"], ["And some, like, olive oil too.", "And some olive oil too."],
    ["Set a a timer for, like, five minutes", "Set a timer for five minutes"], ["What is on my, um, on my calendar tomorrow?", "What is on my calendar tomorrow?"],
    ["Remind me to, uh, call mom at, like, six", "Remind me to call mom at six"],
  ]) assert.equal(hear(wrote), said);
});

test("a sentence that makes sense stays as it was heard", () => {
  for (const said of ["Show my timers", "What was on my calendar yesterday?", "I spent 2019 on the road.", "Set the metronome to 120 bpm.", "At lunch we talked about Rome.", "Who is it for, Anna?",
    "My plan is A, B and C.", "Is a, b and c a list?", "I like jazz.", "What is it like in Oslo?", "It was very, very good.", "The road is long until the bridge.", "How long until Christmas?", "Place names in Greece",
    "Tell me about the Liberty Bell.", "I know that that is true.", "He had had enough."]) assert.equal(hear(said), said);
});

test("one word over and over is no sentence", () => {
  for (const echo of ["Keep Keep Keep Keep Keep Keep Keep Keep", "the list, the list, the list, the list, the list, the list, the list, the list"]) assert.ok(onlyEcho(echo), echo);
  for (const said of ["no no no", "Row, row, row your boat", "very very very good", "", "bye bye"]) assert.ok(!onlyEcho(said), said);
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), from = app.indexOf("function receiveVoiceTranscript"), heard = app.slice(from, from + 1200);
  assert.match(heard, /putHeard\(withoutFillers\(text\)\)/); assert.match(heard, /one word over and over/);
  assert.equal(app.split("putHeard(").length, 2, "what was typed never comes through here");
});

test("amounts said in words are turned into other units", () => {
  const ask = said => parseQuickRequest(said, NOW)?.answer ?? "";
  for (const [said, answer] of [
    ["convert two cups to milliliters", "2 cups is about 473.2 milliliters."], ["how many ml are in two and a half cups", "2.5 cups is about 591.5 milliliters."], ["a cup and a half in ml", "1.5 cups is about 354.9 milliliters."],
    ["five miles in kilometers", "5 miles is about 8.047 kilometers."], ["a gallon in liters", "1 gallon is about 3.785 liters."], ["how many days in six weeks", "6 weeks is 42 days."],
    ["what's 72 degrees in celsius", "72°F is 22.2°C."], ["20 degrees in fahrenheit", "20°C is 68°F."], ["minus five celsius in fahrenheit", "-5°C is 23°F."], ["convert 350 to celsius", "350°F is 176.7°C."],
  ]) assert.equal(ask(said), answer, said);
  for (const said of ["two in one", "one on one in spanish", "4 in c", "two birds in a bush"]) assert.ok(!/°|is about/.test(ask(said)), said);
});

test("half an amount belongs to it, in the log and on a list", () => {
  const log = (said, more) => parseTrackRequest(said, NOW, more), lists = createLists({}), list = said => parseListRequest(said, lists);
  const row = (said, more) => { const got = log(said, more)?.rows?.[0]; return got && [got.kind, got.value, got.unit, got.text]; };
  assert.deepEqual(row("log that i ran two and a half miles"), ["exercise", 2.5, "mi", "run"]); assert.deepEqual(row("log 7 and a half hours of sleep"), ["sleep", 7.5, "h", ""]);
  assert.equal(log("write in my journal that i ran two and a half miles").rows[0].text, "I ran two and a half miles", "a diary keeps the words");
  for (const said of ["add two and a half pounds of chicken to the list", "add two and a half pounds of chicken to my grocery list"]) assert.deepEqual([list(said).list, list(said).items], ["shopping", ["two and a half pounds of chicken"]], said);
  assert.deepEqual(list("add a pound and a half of beef and milk to the list").items, ["a pound and a half of beef", "milk"]);
  assert.equal(list("put paper towels, dish soap and a flashlight on the list").list, "shopping"); assert.equal(list("add call mom, milk and eggs to the list").list, "todo"); assert.equal(list("add milk and homework to the list").list, "todo");
});

test("a run without a number is asked about, and the answer is written down", () => {
  assert.deepEqual(parseTrackRequest("log a run", NOW), { do: "far", what: "run" }); assert.deepEqual(parseTrackRequest("log a workout", NOW), { do: "far", what: "workout" });
  const lately = { kind: "exercise", wants: "run" }, next = said => parseTrackRequest(said, NOW, { raw: said, lately })?.rows?.[0];
  assert.deepEqual([next("three miles").value, next("three miles").unit], [3, "mi"]); assert.deepEqual([next("about half an hour").value, next("about half an hour").unit], [30, "min"]); assert.equal(next("two and a half miles").value, 2.5);
  assert.equal(parseTrackRequest("what is 3 miles", NOW, { raw: "what is 3 miles", lately }), null); assert.equal(parseTrackRequest("track a package", NOW), null);
});

test("meetings, games and the wheel in the words people say", () => {
  for (const said of ["start a meeting recording", "start recording the meeting", "start a recording of our team meeting"]) assert.equal(parseMeetingRequest(said)?.do, "start", said);
  assert.equal(parseMeetingRequest("start recording"), null);
  assert.deepEqual(parseScoreRequest("start a game of hearts with ann and bob").names, ["ann", "bob"]); assert.equal(parseScoreRequest("start a game of chess"), null);
  for (const said of ["spin the wheel for dinner: pizza, tacos or sushi", "spin the wheel for dinner, pizza, tacos or sushi"]) assert.deepEqual(parseWheelRequest(said).items, ["Pizza", "Tacos", "Sushi"]);
  assert.deepEqual(parseWheelRequest("spin the wheel for breakfast, lunch or dinner").items, ["Breakfast", "Lunch", "Dinner"]);
});
