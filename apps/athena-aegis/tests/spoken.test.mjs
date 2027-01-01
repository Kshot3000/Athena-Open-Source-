// SPOKEN-1: "um", a restart and a correction in the middle of a sentence don't keep a wish from its tool.
import test from "node:test";
import assert from "node:assert/strict";
import { asSaid } from "../ui/spoken.mjs";
import { asTyped } from "../ui/typing.mjs";
import { plainOrder } from "../ui/run-up.mjs";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

test("the ums, the restarts and the first try are read past", () => {
  for (const [said, meant] of [["Um, set a timer for uh ten minutes.", "Set a timer for ten minutes."], ["Set a, set a timer for ten minutes.", "Set a timer for ten minutes."], ["Can you, uh, set a timer for, like, ten minutes?", "Can you set a timer for ten minutes?"],
    ["Set a timer for five minutes, actually make that ten.", "Set a timer for ten minutes."], ["Set the timer for an hour, no, half an hour", "Set the timer for half an hour"], ["What's the, uh, the weather like tomorrow?", "What's the weather like tomorrow?"], ["What's on my, on my calendar tomorrow?", "What's on my calendar tomorrow?"],
    ["Add, um, milk to the shopping list.", "Add milk to the shopping list."], ["Add milk, um, eggs and bread to the list", "Add milk, eggs and bread to the list"], ["Add milk, I mean butter, to the list", "Add butter to the list"], ["Put it on monday, no, tuesday", "Put it on tuesday"], ["Call my mom, no, my dad", "Call my dad"],
    ["What's 5 times 6, sorry, 5 times 7?", "What's 5 times 7?"], ["How do you say, um, good morning in Spanish?", "How do you say good morning in Spanish?"], ["I wanna hear some jazz.", "I want to hear some jazz."], ["Uh, never mind, cancel the timer.", "Cancel the timer."]]) assert.equal(asSaid(said), meant, said);
});
test("whatever is meant as it stands stays", () => {
  for (const said of ["Oh no", "No, no, no", "Very, very good", "Uh-oh", "I mean it", "What do you mean, no?", "row, row, row your boat", "There is no one here", "at ten no later", "I said no, seven times", "a table for five, no smoking", "He said that that was fine", "I had had enough", "one and one is two", "I want to scratch that itch.", "what does um mean", "50 × 70 mm", "arrange 5 cm, 2 m, 3 mm from smallest to largest",
    "put half and half on my shopping list", "a part goes round and round and says where it is", "3 ft 4 in in front", "Erinnere mich um 7 Uhr", "assinar um pdf", "Comprei um carro.", "tira o ruído do áudio", "pon contraseña a un pdf", "move Meeting with Bob, Meeting with Bob, today to 6 pm", "right, but not for long enough", "don't remind me", "write \"um, hello\" on the card", "one\num, two"]) assert.equal(asSaid(said), said, said);
});
test("the reminder gets the second time, and the sum the second number", () => {
  const now = new Date(2027, 0, 1, 14), at = said => { const got = parseReminderCommand(plainOrder(asTyped(said)), now); return [new Date(got.due).getDay(), new Date(got.due).getHours(), new Date(got.due).getMinutes(), got.text]; };
  assert.deepEqual(at("Remind me at five, no, six to call mom."), [5, 18, 0, "call mom"]);
  assert.deepEqual(at("Remind me tomorrow at 9, I mean 10, to call Bob"), [6, 10, 0, "call Bob"]);
  assert.deepEqual(at("Remind me on Monday, no, Tuesday to pay rent"), [2, 9, 0, "pay rent"]);
  assert.match(parseQuickRequest(asTyped("What's twelve times, no wait, thirteen times eight?"), now).answer, /104/);
});
