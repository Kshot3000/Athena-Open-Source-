// GO-ON-1: a cut answer goes on where it broke, not after it.
import test from "node:test";
import assert from "node:assert/strict";
import { GO_ON, cutEnd, isGoOn, stoppedAnswer, withCutEnd } from "../ui/go-on.mjs";

test("the broken piece is found", () => {
  assert.equal(cutEnd("288. Zebra: striped.\n289. **Giant Panda"), "289. **Giant Panda");
  assert.equal(cutEnd("A list.\n12."), "12.");
  assert.equal(cutEnd("It is all said."), ""); assert.equal(cutEnd('She said "yes."'), "");
  assert.equal(cutEnd(`${"A long paragraph about cold air. ".repeat(9)}The compressor sucks gas from the evapor`), "The compressor sucks gas from the evapor");
});

test("only Go on after a cut answer tells the model more, and the chat keeps the owner's words", () => {
  const before = [{ role: "user", content: "List 300 animals" }, { role: "assistant", content: "1. Cat\n2. Do", cut: true }], ask = { role: "user", content: GO_ON }, all = [...before, ask];
  const sent = withCutEnd(all, before);
  assert.match(sent.at(-1).content, /^Go on from where you stopped\. [\s\S]*\n2\. Do\n/); assert.equal(ask.content, GO_ON); assert.equal(all.at(-1), ask);
  assert.equal(withCutEnd([...before, { role: "user", content: "Thanks" }], before).at(-1).content, "Thanks");
  const whole = [before[0], { role: "assistant", content: "Done.", cut: false }];
  assert.deepEqual(withCutEnd([...whole, ask], whole), [...whole, ask]);
});

test("what she wrote before Stop is kept whole", () => {
  assert.equal(stoppedAnswer("Once upon a time, there was a dra"), "Once upon a time, there was a"); assert.equal(stoppedAnswer("It costs 12.50."), "It costs 12.50.");
  assert.equal(stoppedAnswer("Hello th"), ""); assert.equal(stoppedAnswer(undefined), "");
  assert.equal(stoppedAnswer("A list here:\n```py\nprint(1)\nfo"), "A list here:\n```py\nprint(1)\n```", "an open code block is closed");
  for (const text of [GO_ON, "go on", "keep going please", "Continue.", "ok, go on"]) assert.ok(isGoOn(text), text);
  for (const text of ["go on a trip with me", "more milk", "continue the story with a dog"]) assert.ok(!isGoOn(text), text);
});
