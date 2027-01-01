// SPOKEN-SHARE-1: a long answer in a spoken conversation stops after its first part, and she asks.
import test from "node:test";
import assert from "node:assert/strict";
import { GO_ON, goesOn, mayShare, sharePlan } from "../ui/spoken-share.mjs";
import { createGrowingPlan, speechChunkPlan } from "../ui/speech-stream.mjs";

const planOf = (text, from = 0) => speechChunkPlan({ text, gatePassed: true, from }), said = plan => plan.chunks.map(chunk => chunk.text).join(" ");
const LIST = "Here is what helps most people with a dry garden in July.\n\n1. Water early in the morning, before the sun is high, so less of it dries away on the ground.\n2. Water deep and seldom. Twice a week for half an hour beats ten minutes every day, because roots grow down after it.\n3. Put straw or bark around the plants. It keeps the soil cool, and the weeds stay small.\n4. Leave the grass longer. Short grass burns first.\n5. Move the pots into the shade after noon.\n6. Collect rain in a barrel under the gutter. One summer storm fills it, and plants like it better than water from the tap.\n\nIf a plant hangs its leaves at noon and stands up again at night, it is fine. If it still hangs in the morning, it needs water now.";

test("a long answer stops before the next step of its list, and the rest follows without a gap", () => {
  const whole = planOf(LIST), part = sharePlan(whole), first = part.chunks.slice(0, -1).map(chunk => chunk.text).join(" ");
  assert.equal(part.chunks.at(-1).text, GO_ON); assert.deepEqual(part.chunks.map(chunk => chunk.index), part.chunks.map((_, index) => index));
  assert.ok(first.length >= 350 && first.length < 620, String(first.length));
  const rest = planOf(LIST, part.more); assert.match(said(rest), /^(?:Third|Fourth|Fifth), /); assert.equal(`${first} ${said(rest)}`, said(whole));
  assert.equal(sharePlan(part), null, "only once"); assert.equal(sharePlan(rest)?.more > part.more, sharePlan(rest) !== null);
});
test("a short answer, and one with little left, is said whole", () => {
  assert.equal(sharePlan(planOf("It is a river in Egypt. It is very long.")), null);
  assert.equal(sharePlan(planOf(LIST.slice(0, 560))), null);
  assert.equal(sharePlan(planOf(LIST.replace(/[.!?]/g, ","))), null, "no place to stop");
  assert.equal(sharePlan({ speakable: false }), null); assert.equal(sharePlan(null), null);
});
test("what may be sound already stays as it is", () => {
  const growing = createGrowingPlan(); for (let end = 20; end < 330; end += 20) growing.feed(LIST.slice(0, end), 0);
  assert.equal(sharePlan(growing.plan), null, "she is still writing");
  const made = growing.plan.chunks.length, before = growing.plan.chunks.map(chunk => chunk.text); assert.ok(made > 1); assert.ok(growing.finish(LIST));
  const part = sharePlan(growing.plan, made); assert.deepEqual(part.chunks.slice(0, made).map(chunk => chunk.text), before); assert.ok(part.chunks.length > made);
  assert.equal(`${part.chunks.slice(0, -1).map(chunk => chunk.text).join(" ")} ${said(planOf(LIST, part.more))}`, said(planOf(LIST)));
});
test("stories, recipes and anything pressing are never halved", () => {
  for (const asked of ["tell me a story", "read it to me", "give me a pancake recipe", "tell me everything about Rome", "write a toast for my dad", "my toilet is overflowing", "explain it in detail", "what's in the news", "help me relax"]) assert.ok(!mayShare(asked, "A fine day."), asked);
  for (const answer of ["Call 911 now.", "Poison Control is free.", "Take 400 mg.", "Call your doctor today."]) assert.ok(!mayShare("what should I do", answer), answer);
  for (const asked of ["I can't sleep", "how do I save money", "why is the sky blue", "what should I pack for Maine"]) assert.ok(mayShare(asked, "A fine day."), asked);
});
test("yes, no, and anything else", () => {
  for (const words of ["yes", "Yes, please.", "yeah go on", "okay", "sure", "go ahead", "Yes, thank you.", "please", "keep going", "oh yes please do", "tell me more", "mhm"]) assert.equal(goesOn(words), "on", words);
  for (const words of ["no", "No, thank you.", "no that's enough", "okay thanks", "I'm good", "thanks", "not now", "no I get it", "never mind"]) assert.equal(goesOn(words), "off", words);
  for (const words of ["", "what about melatonin", "yes but what about melatonin", "no what about tea", "yesterday was better", "stop", "is that enough water", "more salt?", "okay set a timer for 5 minutes"]) assert.equal(goesOn(words), null, words);
});
