import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { EXPRESSIONS, expressionOf, faceMesh, toneOf } from "../ui/athena-head.mjs";
import { gestureOf } from "../ui/statue.mjs";

const art = name => new URL(`../ui/assets/goddess/athena-face-${name}.webp`, import.meta.url);
const source = readFileSync(new URL("../ui/athena-head.mjs", import.meta.url), "utf8");

test("her face comes from her own painting, in four small pictures", () => {
  let whole = 0;
  for (const name of ["light", "form", "parts", "depth"]) {
    const file = readFileSync(art(name));
    assert.equal(file.toString("latin1", 8, 12), "WEBP");
    whole += file.length;
  }
  assert.ok(whole < 600_000, "her face loads quickly");
  assert.ok(!existsSync(new URL("../ui/assets/goddess/athena-head.bin", import.meta.url)), "the rejected sculpted head is gone");
});

test("her face is one whole sheet, with her nose in front of her neck", () => {
  const size = 9, depth = new Uint8Array(size * size).fill(118);
  depth[4 * size + 4] = 200;
  const { spots, cells } = faceMesh(depth, size);
  assert.equal(spots.length, size * size * 3);
  assert.equal(cells.length, (size - 1) ** 2 * 6);
  assert.ok(cells.every(corner => corner < size * size));
  assert.ok(spots[(4 * size + 4) * 3 + 2] > spots[2]);
});

test("every expression is used by the drawing", () => {
  for (let k = 0; k < EXPRESSIONS.length; k++) assert.ok(source.includes(`mix_[${k}]`), EXPRESSIONS[k]);
});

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
