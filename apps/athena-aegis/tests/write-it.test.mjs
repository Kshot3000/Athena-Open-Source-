import { test } from "node:test";
import assert from "node:assert/strict";
import { REWRITE_HINT, WRITE_HINT, asksForAgain, asksForText, daysMeant, withWriteHint } from "../ui/write-it.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

test("an order for a text is told from a question about one", () => {
  for (const text of ["write my landlord a letter, the heating is broken since friday and he doesnt answer my calls", "can you write a birthday message for my sister", "please draft an email to my boss saying I'm sick", "help me write a cover letter", "I need to write a complaint to the airline", "write me a short poem about autumn"])
    assert.equal(asksForText(text), true, text);
  for (const text of ["how do I write a cover letter", "what should I write in a letter to my landlord", "give me tips for writing a speech", "write a python script that sends a message", "write down that the letter came", "who wrote the letter", "explain what a letter of intent is", "write an outline for an essay"])
    assert.equal(asksForText(text), false, text);
});
test("the line goes to the model with the owner's words, and nowhere else", () => {
  const messages = [{ role: "assistant", content: "Hi." }, { role: "user", content: "write a letter to my landlord" }];
  assert.equal(withWriteHint(messages, messages[1].content)[1].content, messages[1].content + WRITE_HINT.replace(/\)$/, " Work out no other date yourself.)"));
  assert.equal(messages[1].content, "write a letter to my landlord");
  assert.equal(withWriteHint(messages, "how are you"), messages);
});
test("the days in a letter are worked out for her, not by her", () => {
  const now = new Date(2026, 11, 22, 22), ask = "write my landlord a letter, the heating is broken since friday, i need it fixed by monday";
  assert.deepEqual(daysMeant(ask, now), ['"since friday" is Friday, December 18, 2026', '"by monday" is Monday, December 28, 2026']);
  assert.deepEqual(daysMeant("not next friday but tomorrow, it was fine yesterday", now).map(day => day.replace(/^.* is /, "")), ["Friday, December 25, 2026", "Wednesday, December 23, 2026", "Monday, December 21, 2026"]);
  assert.deepEqual(daysMeant("write a poem about friday nights", now), []);
  const sent = withWriteHint([{ role: "user", content: "the heating is broken since friday" }, { role: "assistant", content: "I am sorry." }, { role: "user", content: "write my landlord a letter about it" }], "write my landlord a letter about it", now);
  assert.match(sent.at(-1).content, /In it, "since friday" is Friday, December 18, 2026\. Work out no other date yourself\.\)$/);
});

test("make it sound like a kid wrote it: her own text, written again", () => {
  const essay = "School uniforms are a much debated topic. ".repeat(8), chat = [{ role: "user", content: "write an essay about school uniforms" }, { role: "assistant", content: essay }];
  for (const text of ["make it sound like a kid wrote it", "make it shorter", "can you make that more formal", "rewrite the letter without the part about money"]) {
    assert.equal(asksForAgain(text), true, text);
    assert.ok(withWriteHint([...chat, { role: "user", content: text }], text).at(-1).content.endsWith(REWRITE_HINT), text);
  }
  for (const text of ["make it 6 instead", "make it louder", "make this a reminder", "change it to 5pm", "make a cake"]) assert.equal(asksForAgain(text), false, text);
  const short = [{ role: "assistant", content: "Hello." }, { role: "user", content: "make it shorter" }]; assert.equal(withWriteHint(short, "make it shorter"), short);
  assert.deepEqual(screenInput(REWRITE_HINT), []);
});
