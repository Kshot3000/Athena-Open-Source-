import { test } from "node:test";
import assert from "node:assert/strict";
import { REWRITE_HINT, WRITE_HINT, asksForAgain, asksForText, daysMeant, madeUp, withWriteHint, wordsAsked } from "../ui/write-it.mjs";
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

test("a story, a poem and a song are made up: nothing in brackets, nothing looked up, as long as they asked", () => {
  const sent = text => withWriteHint([{ role: "user", content: text }], text)[0].content.slice(text.length);
  // Seen on a real PC: with the letter's note she searched Wikipedia for a lighthouse keeper and then
  // said that she may not make up facts. "About 300 words" stood beside the 1500 that were asked for.
  const long = sent("write a very long story of about 1500 words about a lighthouse keeper");
  assert.match(long, /about 1,500 words, and there is room for every one of them\./); assert.match(long, /the rule about short answers is not for it/); assert.match(long, /It is made up, .* and look nothing up\./);
  assert.doesNotMatch(long, /square brackets|300 words|happy end|Work out no other date/);
  for (const [text, words] of [["write a 1500 word story about a lighthouse keeper", "1,500"], ["write a 2k word story about space", "2,000"], ["tell me a story of a thousand words about a fox", "1,000"], ["write a two page story about a fox", "800"], ["can you tell me a really long story about pirates", "1,200"], ["write a long story about a robot", "800"], ["tell me a short story", "150"], ["tell me a story", "300"], ["write a story about a long journey", "300"]])
    assert.match(sent(text), new RegExp(`write all of it, about ${words} words[,.]`), text);
  // More than one answer holds: she is not told that there is room, and "Go on" carries on.
  assert.doesNotMatch(sent("write a 5000 word story about a dragon"), /there is room/); assert.match(sent("write a 5000 word story about a dragon"), /about 5,000 words\./);
  assert.doesNotMatch(withWriteHint([{ role: "user", content: "write a 900 word story" }], "write a 900 word story", new Date(), { room: 200 })[0].content, /there is room/);
  // Told in one breath, a long story went round in circles on her small model, so it is told in parts.
  assert.match(long, /Tell it in six parts of about 250 words each, with no headings: every part brings something new and says nothing twice, and the last part is the end\./);
  assert.match(sent("write a 5000 word story about a dragon"), /Tell it in parts of about 250 words each, with no headings: every part brings something new and says nothing twice\. Begin/); assert.doesNotMatch(sent("tell me a story"), /parts/);
  // A bedtime story stays calm however long it is, and the child is still its hero.
  assert.match(sent("write a five minute bedtime story about a horse"), /about 650 words, .*a small problem and a calm, happy end that makes sleepy\./);
  assert.match(sent("tell me a bedtime story about a dragon who is scared of the dark, my son is called Leo"), /about 300 words\. .*Leo is the child and must be in the story as the hero who helps; every other being gets a different name\. Begin with the first sentence of the story/);
  assert.match(sent("write a poem about autumn"), /^\n\n\(A poem is not a short answer, so the rule about short answers is not for it: write all of it\. It is made up, so use what they told you, invent the rest yourself and look nothing up\. Begin with its first line and write nothing but the poem\.\)$/);
  assert.match(sent("write me a short poem about autumn"), /a short one with four to eight lines\./); assert.match(sent("write a long poem about the sea"), /at least six verses\./); assert.match(sent("write a poem of 100 words about rain"), /about 100 words\./);
  assert.match(sent("write me a song about my dog Max"), /write all the words of the song\. .* nothing but the song\.\)$/); assert.match(sent("compose a lullaby for my baby"), /nothing but the song/);
  for (const text of ["i need a poem for my moms 60th birthday, she loves gardening", "make me a limerick about a cat", "give me a haiku about snow", "write a rap about math", "how about a bedtime story"]) { assert.ok(madeUp(text), text); assert.doesNotMatch(sent(text), /square brackets/, text); assert.deepEqual(screenInput(text + sent(text)), [], text); }
  // What happened, a poem somebody else wrote and the music are none of this.
  for (const text of ["how do I write a poem", "ideas for a story about dragons", "tell me the story of the titanic", "write a news story about the flood", "read me a poem by robert frost", "give me the lyrics to yesterday", "play a song", "i want to hear a song", "write a long essay about the Roman empire", "write my landlord a letter", "what's the story with the new iphone"])
    assert.equal(madeUp(text), "", text);
  assert.match(sent("write a news story about the flood"), /square brackets/);
  assert.equal(wordsAsked("a 1.5k word story"), 1500); assert.equal(wordsAsked("write 1.500 words"), 1500); assert.equal(wordsAsked("in 3 words"), 0); assert.equal(wordsAsked("my 5 minute break"), 650); assert.equal(wordsAsked("a story"), 0);
});
