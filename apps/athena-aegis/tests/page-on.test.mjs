import assert from "node:assert/strict";
import test from "node:test";
import { pageOn } from "../ui/page-on.mjs";

const NOW = new Date(2027, 0, 2, 11, 0), on = (said, here = {}) => pageOn(said, here, NOW);
test("water, the wheel and a score", () => {
  const water = { source: "track", answer: "Water is open. Say “I drank a glass of water”, or write it there.", asks: ["track my water"] };
  assert.deepEqual(on("i drank 2 glasses", water), { as: "i drank 2 glasses of water" }); assert.deepEqual(on("one more", { ...water, answer: "Written down: 2 glasses of water." }), { as: "i drank one more glass of water" }); assert.deepEqual(on("how many is that today", water), { as: "how much water did i drink today" });
  assert.equal(on("i drank 2 glasses", { source: "" }), null); assert.equal(on("one more", { source: "track", answer: "Written down: $40 for gas." }), null);
  const wheel = { source: "wheel", answer: "The wheel stopped at Tacos.", onWheel: ["Pizza", "Tacos"] };
  assert.deepEqual(on("pizza tacos sushi", wheel), { as: "make a wheel with pizza, tacos and sushi" }); assert.deepEqual(on("fried rice, tacos and thai curry", wheel), { as: "make a wheel with fried rice, tacos and thai curry" }); assert.equal(on("again", wheel), "spin again"); assert.equal(on("take off pizza", wheel), "take pizza off the wheel");
  for (const other of ["what about pizza", "play some music", "thanks a lot", "add pizza", "how are you", "take out the trash", "remove the last one", "milk, eggs and bread", "air quality today"]) assert.equal(on(other, wheel), null, other);
  assert.match(on("score 10 for me").say, /Who is playing/); assert.deepEqual(on("score 10 for me", { scoring: true }), { as: "10 points for me" }); assert.equal(on("10 points for me", { scoring: true }), null, "the score keeper reads it");
});
test("family, a molecule, a password, a meeting, a page to watch", () => {
  assert.equal(on("whats on my family tree"), "who is in my family tree"); assert.deepEqual(on("add my mom ana", { asks: ["whats on my family tree"] }), { as: "add my mom ana to my family tree" }); assert.equal(on("add my mom ana"), null);
  assert.match(on("what is the angle", { answer: "Water (H2O). The bent shape leaves one side slightly negative." }).say, /\*\*104\.5°\*\*: bent/); assert.equal(on("what is the angle", { answer: "Here is y = 2x." }), null);
  assert.match(on("where is it saved", { source: "password" }).say, /^Nowhere/); assert.equal(on("where is it saved", { source: "poster" }), null); assert.equal(on("summarize my last meeting"), "what did we decide in my last meeting");
  const asked = on("watch this page for a price drop"); assert.match(asked.say, /Which page/); assert.deepEqual(on("amazon.com", { source: "watch", answer: asked.say, asks: ["watch this page for a price drop"] }), { as: "watch amazon.com for a price drop" }); assert.equal(on("amazon.com"), null);
});
test("a timer made shorter, and a minute before it ends", () => {
  const timer = { source: "reminder", answer: "Your timer is set: 12 minutes, until 11:12 am.", timerNear: true, open: [{ id: "1", text: "Timer", due: new Date(2027, 0, 2, 11, 12).toISOString() }] };
  assert.equal(on("make that 2 minutes less", timer), "take 2 minutes off the timer"); assert.equal(on("make it 5 minutes longer", timer), "add 5 minutes to the timer"); assert.equal(on("how long now", timer), "how long is left on the timer");
  assert.deepEqual(on("tell me when theres 1 minute left", timer), { as: "remind me in 11 minutes that 1 minute is left" }); assert.match(on("tell me when theres 20 minutes left", timer).say, /less than that/); assert.equal(on("make that 2 minutes less"), null);
});
test("a rent that goes up", () => {
  const asks = ["my rent is going up 8 percent from 1450"]; assert.match(on("how much is that", { asks }).say, /\*\*\$1,566\*\* a month\. That is \$116 more than the \$1,450/); assert.match(on("per year", { asks }).say, /\*\*\$1,392\*\* more a year.*\$18,792/);
  assert.match(on("can i afford it", { asks: [...asks, "i make 4200"] }).say, /37%.*\$1,260.*a bit over/); assert.match(on("can i afford it", { asks }).say, /How much do you make/); assert.equal(on("how much is that", { asks: ["my rent is 1450"] }), null);
  assert.deepEqual(on("whats 30 percent of my income if i make 4200"), { as: "what is 30 percent of $4200" });
});
