// FIX-TALK-1: what they say after the steps belongs to the thing that broke, and a machine gets a machine's advice.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { helpHint, withFixTalk } from "../ui/everyday-help.mjs";

test("a machine that won't drain or heat is no sink and no house", () => {
  assert.match(helpHint("my washing machine won't drain"), /Drain and Spin/);
  assert.match(helpHint("my dishwasher won't drain"), /garbage disposal/);
  assert.match(helpHint("my dryer isn't heating"), /lint screen.*electric dryer has two/);
  assert.match(helpHint("my sink won't drain"), /plunger/);
  assert.match(helpHint("the heater isn't working"), /thermostat on heat/);
});
test("the next line gets what is known about it, and no second list", () => {
  const talk = (...said) => said.flatMap((line, i) => i < said.length - 1 ? [{ role: "user", content: line }, { role: "assistant", content: "1. ..." }] : [{ role: "user", content: line }]);
  const sent = (...said) => withFixTalk(talk(...said), said.at(-1)).at(-1).content;
  assert.match(sent("my car won't start", "it just clicks"), /Clicking or dim lights mean the battery.*Do not give the whole list again/s);
  assert.match(sent("wifi is not working", "only on my phone", "I did that already"), /forget the network/);
  for (const said of [["my car won't start", "thanks"], ["my car won't start", "that worked!"], ["I'm bored", "it just clicks"], ["my car won't start", "my sink is clogged"]]) assert.equal(sent(...said), said.at(-1), said.join(" / "));
  assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /platform==="android"&&!task&&!about&&!photo&&!attached\)plan\.messages=withFixTalk/);
});
