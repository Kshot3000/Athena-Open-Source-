import { test } from "node:test";
import assert from "node:assert/strict";
import { withTopic } from "../ui/it-is.mjs";

test("a short question about 'it' gets the word of the line before", () => {
  const then = (before, now) => withTopic(now, [before].flat());
  assert.equal(then("tell me about the moon", "how far is it"), "how far is the moon");
  assert.equal(then("Tell me about the Eiffel Tower", "How tall is it?"), "How tall is the Eiffel Tower?");
  assert.equal(then("tell me about the Eiffel Tower", "who built it"), "who built the Eiffel Tower");
  assert.equal(then(["tell me about the Eiffel Tower", "how tall is it"], "who built it"), "who built the Eiffel Tower");
  assert.equal(then("tell me about Portugal", "what language do they speak there"), "what language do they speak in Portugal");
  assert.equal(then("tell me about Portugal", "how many people live there"), "how many people live in Portugal");
  assert.equal(then("who was Marie Curie", "when did she die"), "when did Marie Curie die");
});

test("where 'it' is something else, the question stays as it is", () => {
  for (const [before, now] of [
    ["tell me about the moon", "how cold is it in Boston"], ["tell me about the moon", "when does it get dark"], ["tell me about the moon", "how long does it take to fry an egg"],
    ["what is my next appointment", "where is it"], ["what is the weather tomorrow", "how hot is it"], ["I bought a car yesterday", "how old is it"],
    ["tell me about the moon", "thanks"], ["what are you doing", "how is it going"], ["tell me about the moon", "what time is it"], ["what is going on", "why is it"],
    ["tell me about my sister", "how is she"], ["tell me about the moon", "how is it"], ["tell me about the moon", "why is it"],
  ]) assert.equal(withTopic(now, [before]), "", `${before} / ${now}`);
  assert.equal(withTopic("how far is it", []), "");
  // Something else was said in between.
  assert.equal(withTopic("how far is it", ["tell me about the moon", "I have to drive to my sister's place"]), "");
});
