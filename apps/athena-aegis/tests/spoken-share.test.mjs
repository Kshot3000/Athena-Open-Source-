// SPOKEN-SHARE-1: a long answer in a spoken conversation stops after its first part, and she asks.
import test from "node:test";
import assert from "node:assert/strict";
import { GO_ON, goesOn, mayShare, sharePlan } from "../ui/spoken-share.mjs";
import { shortPlan, spokenShort, wantsRest } from "../ui/spoken-short.mjs";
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

// SPOKEN-SHORT-1
const DOCTOR = "Then call his doctor this week, it's time.\n1. **Write down for two weeks** what happens and when. One line each, like \"Tuesday, asked three times what day it is\". Doctors can do a lot with that.\n2. **Call before the visit** and tell it. They may not be allowed to tell you much, but they may listen.\n3. **Go along, with every pill he takes,** also the ones without a prescription. Some of them cause exactly this.\n\nWould he go, if you ask him?";
test("a list whose points begin in bold is said as its gist, with her question at the end", () => {
  assert.equal(spokenShort(DOCTOR), "Then call his doctor this week, it's time.\n1. **Write down for two weeks** what happens and when.\n2. **Call before the visit** and tell it.\n3. **Go along, with every pill he takes,** also the ones without a prescription.\n\nWould he go, if you ask him?".replaceAll("**", ""));
  const plan = shortPlan(DOCTOR, true); assert.match(said(plan), /I can say more about each of them\. Would he go, if you ask him\?$/); assert.equal(sharePlan(plan), null);
  const rest = said(planOf(DOCTOR, plan.more)); assert.match(rest, /^First, Write down for two weeks[\s\S]*Tuesday/); assert.equal(`Then call his doctor this week, it's time. ${rest}`, said(planOf(DOCTOR)), "tell me more: the whole list, from its first point");
});
test("what is no such list stays whole, and short or hands-on answers too", () => {
  assert.equal(spokenShort("**One.** Two.\n\nThree?"), ""); assert.equal(shortPlan(""), null); assert.equal(spokenShort(`## Pancakes\n${DOCTOR}`), "");
  const named = "Look at four things on your next visit, without calling it a check, and without any hurry:\n1. **Batteries.** Two new ones, and wait a minute until the screen comes back.\n2. **Front only?** Often enough. Ask why, if they want to do all four of them at once.\n3. **Say it once:** \"Not today, uncle Bob. Tell us about your trip.\" Then get up and help in the kitchen for a while.\n\nAll of it is done in an hour, and most of it costs nothing at all.\n\nWho is there?";
  assert.match(spokenShort(named), /Batteries\. Two new ones[\s\S]*Front only\? Often enough\.\n[\s\S]*"Not today, uncle Bob\. Tell us about your trip\."\n\nWho is there\?$/); assert.ok(!mayShare("what stretches can I do", DOCTOR));
  const line = spokenShort(DOCTOR.replace("call his doctor this week", "call 1-800-799-7233, free, day and night")); assert.ok(!line || /call 1-800-799-7233, free, day and night/.test(line), "a point with a helpline is said to its end");
  assert.match(spokenShort(DOCTOR.replace("**Call before the visit** and", "**Call before the visit**, and")), /visit, and tell it/);
});
test("only plain words ask for the rest of it, yes does not", () => {
  for (const words of ["tell me more", "Go on.", "okay go on", "the details please", "read it all", "explain that", "more"]) assert.ok(wantsRest(words), words);
  for (const words of ["yes", "ok", "yes please", "no", "please", "thanks", "what about his pills", "he wouldn't go", ""]) assert.ok(!wantsRest(words), words);
});

// SPOKEN-SHORT-2
test("a list without bold words is said as the first sentence of each point; a question goes with its answer, a warning stays", () => {
  assert.match(spokenShort(LIST), /2\. Water deep and seldom\.\n[\s\S]*4\. Leave the grass longer\.\n/);
  const sleep = "Then don't force it, that only wakes you more.\n1. Turn the clock around. Counting the hours is the worst part.\n2. Awake for what feels like twenty minutes? **Get up.** Another room, a small lamp, something dull: a book you know, folding laundry.\n3. Things going round in your head? Write them down, one line each. Tomorrow they'll still be there, and you can let go.\n4. Breathe in for 4, out for 6, ten times. The long way out is what calms.\n\nWhat keeps you up?";
  assert.equal(spokenShort(sleep), "Then don't force it, that only wakes you more.\n1. Turn the clock around.\n2. Awake for what feels like twenty minutes? **Get up.**\n3. Things going round in your head? Write them down, one line each.\n4. Breathe in for 4, out for 6, ten times.\n\nWhat keeps you up?");
  const warns = sleep.replace("The long way out is what calms.", "Never hold it if you feel dizzy."); assert.match(spokenShort(warns), /ten times\. Never hold it if you feel dizzy\./);
  assert.equal(spokenShort("Five simple things, one after the other, and none of them costs any money at all:\n- Walk to the corner and back.\n- Call somebody you like, and ask about the day they had.\n- Open the window for ten minutes, also when it's cold outside.\n- Put away the one thing that has bothered you longest.\n\nWhich one first?"), "", "one sentence each: nothing to leave out");
});
