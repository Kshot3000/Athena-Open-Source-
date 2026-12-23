import { test } from "node:test";
import assert from "node:assert/strict";
import { WRITE_HINT, asksForText, withWriteHint } from "../ui/write-it.mjs";

test("an order for a text is told from a question about one", () => {
  for (const text of ["write my landlord a letter, the heating is broken since friday and he doesnt answer my calls", "can you write a birthday message for my sister", "please draft an email to my boss saying I'm sick", "help me write a cover letter", "I need to write a complaint to the airline", "write me a short poem about autumn"])
    assert.equal(asksForText(text), true, text);
  for (const text of ["how do I write a cover letter", "what should I write in a letter to my landlord", "give me tips for writing a speech", "write a python script that sends a message", "write down that the letter came", "who wrote the letter", "explain what a letter of intent is", "write an outline for an essay"])
    assert.equal(asksForText(text), false, text);
});
test("the line goes to the model with the owner's words, and nowhere else", () => {
  const messages = [{ role: "assistant", content: "Hi." }, { role: "user", content: "write a letter to my landlord" }];
  assert.equal(withWriteHint(messages, messages[1].content)[1].content, messages[1].content + WRITE_HINT);
  assert.equal(messages[1].content, "write a letter to my landlord");
  assert.equal(withWriteHint(messages, "how are you"), messages);
});
