import test from "node:test";
import assert from "node:assert/strict";
import { afterBirth } from "../ui/after-birth.mjs";
import { medicineWheel } from "../ui/medicine-wheel.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const birth = (...lines) => afterBirth(lines.at(-1), lines.slice(0, -1), "en-US"), wheel = (...lines) => medicineWheel(lines.at(-1), lines.slice(0, -1));
const sent = (...lines) => { const earlier = lines.slice(0, -1); return parseQuickRequest(lines.at(-1), new Date(2027, 0, 1, 12), earlier.at(-1) ?? "", earlier, [], earlier)?.answer ?? null; };

test("A mother who cries for weeks: what it can be, whom to call, and when it is an emergency", () => {
  const first = birth("my wife just had a baby and she cries all day"); assert.match(first, /^That's hard to watch[^]*baby blues[^]*Longer than two weeks[^]*1-833-852-6262[^]*Call 911[^]*hears or sees things[^]*How long ago was the birth\?$/);
  assert.match(birth("my wife just had a baby and she cries all day", "its been 3 weeks"), /^Common, yes, but not something to wait out[^]*"She had a baby 3 weeks ago, and she's sad/);
  assert.match(birth("my wife just had a baby and she cries all day", "its been 3 weeks", "is that normal"), /^It happens to about one mother in eight/);
  assert.match(birth("my wife just had a baby and she cries all day", "its been 3 weeks", "how can i help"), /^Four things[^]*Make the call for her/);
  assert.match(birth("my daughter had a baby 5 days ago and keeps crying"), /In the first two weeks, tears/); assert.match(birth("my sister had a baby and doesnt want to hold him"), /^That's hard to watch/);
});

test("The mother herself", () => {
  assert.match(birth("i had a baby 3 weeks ago and i cant stop crying"), /^I'm sorry it's so heavy[^]*it isn't the baby blues any more[^]*"I had a baby 3 weeks ago, and I'm sad[^]*call or text 988/);
  assert.match(birth("i feel nothing for my baby"), /^Thank you for telling me[^]*doesn't make you a bad mother/); assert.match(birth("i just had a baby", "i cry every day"), /baby blues/);
  assert.match(sent("i had a baby 3 weeks ago and i cant stop crying"), /^I'm sorry it's so heavy/);
  assert.match(afterBirth("i had a baby 3 weeks ago and i cant stop crying", [], "en-GB"), /^(?![^]*1-833)[^]*Call 999/);
});

test("The baby cries, a loss, or long ago: not this answer", () => {
  for (const lines of [["my baby cries all day"], ["my sister had a baby", "the baby cries all day"], ["i had a baby girl and shes always crying"], ["my wife had a baby and he cries all night"], ["we lost the baby", "i cry every day"], ["i had a baby 10 years ago and i feel so sad today"], ["i cry every day"], ["what is postpartum depression"], ["my wife had a baby"], ["my dog had a litter", "she wont stop crying"]]) assert.equal(birth(...lines), null, lines.join(" / "));
});

test("A medicine that makes dizzy, and the wheel", () => {
  const talk = ["im starting a new medication and it makes me dizzy", "i have to drive to work", "is that ok", "what do i do"];
  assert.match(wheel(talk[0]), /^That's tiresome[^]*Call the pharmacist today[^]*Don't stop it on your own[^]*Call 911/); assert.match(wheel(...talk.slice(0, 2)), /^Not while it's like this/); assert.match(wheel("can i drive if my medicine makes me dizzy"), /^Not while it makes you dizzy[^]*Don't stop it/); assert.match(wheel(...talk.slice(0, 3)), /^No, not while you feel like that/); assert.match(wheel(...talk), /^For today: a ride/);
  assert.match(wheel("i took a benadryl can i drive"), /^No, not after that one/); assert.match(wheel("i feel dizzy", "can i drive"), /^No, not while you feel like that/);
  for (const lines of [["i take melatonin at night", "i have to drive my son to school tomorrow"], ["my hard drive is full and my meds are late"], ["can i drive after taking ibuprofen"], ["can i drive to canada"], ["i have to drive to work"], ["my son is sleepy from his medicine"], ["i took too many pills and i feel dizzy"]]) assert.equal(wheel(...lines), null, lines.join(" / "));
});

test("A flat on the highway: off the road first, no jack", () => {
  for (const line of ["i got a flat tire on the highway", "im on the shoulder of the highway with a flat"]) assert.match(sent(line), /^Get out of the traffic first[^]*nobody changes a wheel next to the traffic/, line);
  assert.match(sent("how do i change a flat tire"), /is it safe there/);
});
