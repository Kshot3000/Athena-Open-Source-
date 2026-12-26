import assert from "node:assert/strict";
import test from "node:test";
import { EXPRESSIONS, expressionOf, toneOf, attentionOf } from "../ui/athena-head.mjs";
import { gestureOf, goddessFrame, groundOf, STATUE } from "../ui/statue.mjs";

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

test("tool focus follows the working row and yields to the owner on the next turn", () => {
  assert.equal(attentionOf("standby", 12), null);
  assert.ok(attentionOf("tool", 1, .4).x < 0);
  assert.equal(attentionOf("tool", 1, 2).y, .75);
  assert.equal(attentionOf("tool", 1, -2).y, -.75);
  assert.equal(attentionOf("listening", .2).x, 0);
  assert.ok(attentionOf("thinking", .7).y > attentionOf("thinking", 3).y);
  assert.ok(attentionOf("listening", .34).pitch > .05);
  assert.ok(Math.abs(attentionOf("listening", 1).pitch) < 1e-8);
});

test("both camera distances clear the controls and leave space for the orb", () => {
  for (const [width, height, unit] of [[208, 540, 16], [256, 900, 16], [304, 1080, 16], [380, 720, 20]]) {
    const near = goddessFrame(width, height, unit);
    const far = goddessFrame(width, height, unit, false);
    assert.ok(near.tall > far.tall * 1.8);
    assert.ok(near.fade[0] > STATUE.heart[1] && far.fade[0] > STATUE.feet);
    for (const { tall, waist, fade } of [near, far]) {
      const top = waist - tall / 2, base = top + tall * Math.min(STATUE.feet, groundOf(fade));
      assert.ok(top > unit * 6);
      assert.ok(Math.abs(base - (height - unit * 5.6)) < .01);
      assert.ok(tall * .29 < width, "her astrolabe fits");
    }
  }
  assert.equal(goddessFrame(0, 800, 16).tall, 0);
});
