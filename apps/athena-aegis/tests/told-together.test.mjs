import test from "node:test";
import assert from "node:assert/strict";
import { toldTogether } from "../ui/told-together.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const ask = (text, earlier) => parseQuickRequest(text, new Date(2027, 0, 1, 15), earlier.at(-1) ?? "", earlier)?.answer ?? "";
test("TOLD-TOGETHER-1: a bare question is read with what was told before it", () => {
  assert.match(ask("how do i do it", ["my car battery died", "i have jumper cables"]), /clamp|red/i);
  assert.match(ask("what should i do", ["my wifi is slow"]), /Unplug the modem/);
  assert.match(ask("is it bad", ["i found a lump"]), /doctor/);
});

test("not for another subject, an old story, a goodbye, or the same answer again", () => {
  const read = line => /battery/.test(line) ? "Yes. Red first." : "";
  assert.equal(toldTogether("what do i do", ["my battery died"], line => line.includes("what do i do") ? "Yes. Red first." : ""), "Red first.");
  assert.equal(toldTogether("is it bad", ["my battery died"], line => line.includes("is it bad") ? "Yes. Red first." : ""), "Yes. Red first.");
  assert.equal(toldTogether("what do i do", ["my battery died"], read), "", "said already");
  for (const earlier of [["my battery died last year"], ["my battery died 2 years ago"], ["my battery died", "what is a volt"], ["my battery died", "play music"], ["we had to put our dog down", "the battery too"], ["a game about a battery"], []]) assert.equal(toldTogether("what do i do", earlier, line => line.includes("what do i do") && /battery/.test(line) ? "Red first." : ""), "", earlier.join());
  assert.equal(toldTogether("what is a battery", ["my battery died"], read), "");
  assert.equal(ask("is it bad", ["we drove down the silk road"]), ""); assert.doesNotMatch(ask("is it dangerous", ["there was mold on the basement wall"]), /soft fruit|bread/i);
});
