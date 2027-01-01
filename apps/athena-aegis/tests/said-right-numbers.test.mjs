import test from "node:test";
import assert from "node:assert/strict";
import { bodyFacts } from "../ui/body-facts.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { heardFigures } from "../ui/reminder-times.mjs";
import { plainOrder } from "../ui/run-up.mjs";

const NOW = new Date(2027, 0, 1, 18), says = text => parseQuickRequest(text, NOW, "", [])?.answer ?? "", read = text => bodyFacts(text, [], "en-US") ?? "";

test("the tools get a sentence with its numbers in figures", () => {
  for (const [said, heard] of Object.entries({
    "cancel my three pm": "cancel my 3 pm", "Reschedule my nine thirty": "Reschedule my 9:30", "set the thermostat to seventy": "set the thermostat to 70", "remind me at five oh five to call Bob": "remind me at 5:05 to call Bob",
    "add Hulu seven point nine nine a month": "add Hulu 7.99 a month", "make me a twenty twenty seven calendar": "make me a 2027 calendar", "start a metronome at a hundred and twenty bpm": "start a metronome at 120 bpm",
    "log my blood pressure one twenty over eighty": "log my blood pressure 120 over 80", "my blood pressure is two hundred over one thirty": "my blood pressure is 200 over 130", "dinner is on March third": "dinner is on March 3", "the twenty first of June": "June 21"
  })) assert.equal(heardFigures(said), heard, said);
  for (const same of ["one of these", "split us into two teams", "play twenty one pilots", "a movie called \"Nineteen Seventeen\"", "I have twenty twenty vision", "meet me at seven eleven", "add twelve eggs", "may one of them come", "may second thoughts be allowed", ""]) assert.equal(heardFigures(same), same, same);
  assert.match(plainOrder("Okay, can you set the thermostat to seventy please"), /set the thermostat to 70$/);
});
test("a question with spoken numbers gets the answer for that number", () => {
  for (const [said, part] of Object.entries({
    "how much tylenol for a forty pound kid": "7.5 mL", "how long do i cook a fourteen pound turkey": "A 14 pound turkey", "how many days until march third": "61 days", "what day is july fourth": "Sunday, July 4", "how old is somebody born in nineteen eighty four": "43",
    "can i leave my eight year old home alone": "At 8", "my blood pressure is one eighty over one ten": "180 over 110 is very high", "is sixty five a good heart rate": "65 at rest is normal"
  })) assert.ok(says(said).includes(part), `${said}: ${says(said).slice(0, 90)}`);
});
test("a reading from a cuff, a clip, a watch or a thermometer", () => {
  for (const [said, part] of Object.entries({
    "my heart rate is 55": "normal if you are fit", "is 65 a good heart rate": "Yes, 65", "my resting heart rate is 110": "Call your doctor", "my heart rate is 110 and i'm dizzy": "Call 911 now", "what is a normal resting heart rate": "60 to 100",
    "my 2 year old has a heart rate of 150": "above what is usual", "what's a normal heart rate for a 5 year old": "75 to 118", "my oxygen is 97": "normal", "my oxygen is 91": "Call your doctor now", "my oxygen level is 87": "Call 911 now",
    "my moms oxygen is 93 and she is breathing hard": "Call 911 now", "what's a normal oxygen level": "95 to 100", "is 98.6 normal": "98.6° is normal", "is 101 a fever": "baby under 3 months", "is 99.5 a fever": "no fever", "is 135/85 high": "135 over 85"
  })) assert.ok(read(said).includes(part), `${said}: ${read(said).slice(0, 90)}`);
  for (const other of ["my sugar is 1 cup", "the sugar is 2 cups and the flour is 3", "set a metronome to 120 bpm", "what's the bpm of Billie Jean", "how much oxygen is in the air", "what should my heart rate be when i run", "is 20 normal", "my dogs heart rate is 120"]) assert.equal(read(other), "", other);
});

// FIGURES-HEARD-2
test("fractions in a sum, heights, rents and model names are figures; the same words elsewhere stay", () => {
  for (const [said, figures] of [["two thirds plus one sixth", "2/3 plus 1/6"], ["whats a half times three quarters", "whats 1/2 times 3/4"], ["simplify eighteen twenty fourths", "simplify 18/24"], ["I'm five ten, how much should I weigh", "I'm 5'10, how much should I weigh"],
    ["split rent eighteen fifty between three", "split rent 1850 between three"], ["my rent is twelve oh five", "my rent is 1205"], ["switch to llama three", "switch to llama 3"], ["open chapter twelve", "open chapter 12"],
    ["two thirds of a cup", "two thirds of a cup"], ["I'm five minutes late", "I'm five minutes late"], ["he's four", "he's four"], ["rent is due on the twelfth", "rent is due on the twelfth"]]) assert.equal(heardFigures(said), figures, said);
  const answer = text => parseQuickRequest(text, new Date(2027, 0, 1, 12), "", [])?.answer ?? "";
  assert.match(answer("whats two thirds plus one sixth"), /\*\*5\/6\*\*/); assert.match(answer("split rent eighteen fifty between three"), /\$616\.67 each/); assert.match(answer("what's my BMI, I'm five ten and a hundred and eighty pounds"), /\*\*25\.8\*\*/);
});
