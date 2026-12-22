import assert from "node:assert/strict";
import test from "node:test";
import { EXPRESSIONS, expressionOf, toneOf } from "../ui/athena-head.mjs";
import { gestureOf } from "../ui/statue.mjs";

test("her lips move only with her real voice", () => {
  for (let seconds = 0; seconds < 30; seconds += .1) {
    const quiet = expressionOf({ seconds, state: "speaking" });
    assert.equal(quiet.open + quiet.wide + quiet.round, 0);
    const loud = expressionOf({ seconds, voice: .8, state: "speaking" });
    assert.ok(loud.open > .1 && loud.open <= 1);
    assert.deepEqual(Object.keys(loud).sort(), [...EXPRESSIONS].sort());
    assert.ok(Object.values(loud).every(share => share >= 0 && share <= 1));
  }
});

test("her face fits what she is saying", () => {
  assert.ok(toneOf("Congratulations, that is wonderful!") > 0);
  assert.ok(toneOf("I'm sorry, the flight was cancelled and I couldn't rebook it.") < 0);
  assert.equal(toneOf("The meeting is at 3."), 0);
  assert.equal(toneOf(undefined), 0);
  const glad = expressionOf({ tone: 1 }), sorry = expressionOf({ tone: -1 });
  assert.ok(glad.smile > sorry.smile && sorry.care > glad.care);
  assert.equal(expressionOf({ state: "aegis" }).smile, 0);
  assert.ok(expressionOf({ state: "listening" }).lift > expressionOf({}).lift);
});

test("her hands stay down in silence and reach to the side of the tool she uses", () => {
  for (let seconds = 0; seconds < 20; seconds += .1) {
    assert.ok(gestureOf({ seconds }).every(lift => lift > 0 && lift < .08));
    assert.ok(gestureOf({ seconds, voice: 1, state: "speaking" }).every(lift => lift < .7));
  }
  const [left, right] = gestureOf({ state: "tool", toward: 1 });
  assert.ok(right > .5 && left < .1);
});
