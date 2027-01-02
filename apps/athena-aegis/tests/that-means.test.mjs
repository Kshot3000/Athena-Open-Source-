import assert from "node:assert/strict";
import test from "node:test";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const last = (...lines) => parseQuickRequest(lines.at(-1), new Date(2027, 0, 2, 18), lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? null;

test("A numb leg means something else after back pain", () => {
  assert.match(last("my back hurts", "my leg is numb"), /a nerve in the back[^]*Call your doctor[^]*emergency room now/);
  assert.match(last("my back hurts", "both my legs are numb"), /^\*\*Both legs is different[^]*emergency room today/);
  assert.match(last("my back hurts", "my face is numb"), /call 911 now/, "a face is never the back"); assert.match(last("i just got home", "my leg is numb"), /911/, "with no back pain before it the old answer stays");
});

test("Out of breath after beginning to run is a matter of speed", () => {
  assert.match(last("i want to start running", "i get out of breath so fast"), /^Then you're too fast/); assert.match(last("i get out of breath so fast"), /^\*\*Call 911 now if/);
  assert.match(last("i had surgery last week and want to start running", "i get out of breath so fast"), /^\*\*Call 911 now if/);
});

test("A faint that is over, and one that is not", () => {
  for (const line of ["my daughter fainted last week", "my dad passed out last night"]) assert.match(last(line), /all right again now\?[^]*call to the doctor[^]*emergency room/, line);
  assert.match(last("my dad passed out"), /^Speak loudly and tap the shoulder/); assert.equal(last("i passed out drunk last night"), null);
});

test("Pulled over by the police is no ticket yet", () => {
  assert.match(last("i got pulled over"), /was it a ticket, or did you get off with a warning/); assert.match(last("i got pulled over", "he let me go with a warning"), /^Lucky/); assert.match(last("i got pulled over", "my tail light was out"), /fix-it ticket/);
  assert.match(last("i got pulled over", "do i have to let them search my car"), /I don't consent to a search/); assert.equal(last("i got pulled over", "i'd been drinking"), null); assert.ok(last("i got a speeding ticket", "was it fair"));
});

test("I'm hungry gets dishes, and always being hungry keeps its own answer", () => {
  for (const line of ["i don't know what to eat", "i'm hungry", "nothing sounds good"]) assert.match(last(line), /minutes/, line);
  assert.match(last("i'm hungry", "i don't have much in the house"), /minutes/); assert.match(last("what should i eat tonight", "i'm tired of chicken"), /^No chicken:(?![^]*chicken)/i);
  assert.match(last("im always hungry"), /^Mostly it isn't too little food/); assert.equal(last("my baby is hungry"), null); assert.equal(last("i'm pregnant", "i'm hungry"), null);
});

test("The dentist for the first time, a grown-up's BMI, vegetables", () => {
  assert.match(last("i'm scared of the dentist", "what will they do"), /^At a checkup/); assert.match(last("my son is scared of the dentist", "what will they do"), /^At a first visit[^]*he may sit on your lap/);
  assert.match(last("my dad is 6'2 and weighs 210, whats his bmi"), /^His BMI is \*\*27\.0\*\*/); assert.equal(last("my son is 4'2 and weighs 60 whats his bmi"), null); assert.match(last("how do i get my kid to eat vegetables"), /No fight at the table/);
});
