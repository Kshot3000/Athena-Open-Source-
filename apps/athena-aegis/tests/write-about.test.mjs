import assert from "node:assert/strict";
import test from "node:test";
import { aboutTheText, askWhatAbout } from "../ui/write-about.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";
import { withCarried } from "../ui/carried.mjs";
import { withEverydayHelp, withFixTalk } from "../ui/everyday-help.mjs";
import { withWriteHint } from "../ui/write-it.mjs";

const WRITTEN = "Hi, the heater in the apartment is broken. Could you please take a look?";
/** What each line becomes: her question, the order for her model, or null. */
const talk = (...lines) => { const messages = []; return lines.map(line => {
  const back = askWhatAbout(line), now = back ? { reply: back } : aboutTheText(line, messages);
  messages.push({ role: "user", content: line }, { role: "assistant", content: now?.reply ?? WRITTEN }); return now;
}); };

test("An order that says nothing about the text gets a question back", () => {
  assert.match(askWhatAbout("can you help me write a text to my landlord"), /^Sure\. What should the text to your landlord say\?/);
  assert.match(askWhatAbout("help me write an email to my sons teacher"), /email to your son's teacher say/); assert.match(askWhatAbout("help me text my ex"), /text to your ex say/); assert.match(askWhatAbout("write a letter"), /^Sure\. Who is the letter for/);
  for (const line of ["write a text to my landlord about the heater", "write an email to my boss that im sick", "write a text to mom saying hi", "write a thank you note to my teacher", "write a poem", "write a letter to santa", "write a note to self", "text my wife", "write a cover letter", "how do i write a letter", "write a text to my landlord heater broken", "write a love letter to my wife"]) assert.equal(askWhatAbout(line), "", line);
});

test("The next line is what it says, and a detail after that goes into the same text", () => {
  const [, first, since, ask, shorter, weather] = talk("can you help me write a text to my landlord", "the heater is broken", "since monday", "and ask him when he can come", "make it shorter", "whats the weather");
  assert.equal(first.order, "Write a text message from me to my landlord. I want to tell them this: the heater is broken"); assert.equal(since.order, "Write that text again, whole, with this in it too: since monday");
  assert.match(ask.order, /said to him directly: when you can come$/); assert.equal(shorter, null, "say-again.mjs knows this one"); assert.equal(weather, null);
  assert.match(talk("help me write a message to my sister", "im sorry i missed her birthday", "tell her ill take her to dinner, her mom too")[2].order, /: ill take you to dinner, her mom too$/);
  assert.match(talk("write an email to my boss that im sick", "also say ill be online in the morning")[1].order, /^Write that email again/);
  const letter = talk("write a letter", "to my landlord", "i dont know", "i move out in may"); assert.match(letter[1].reply, /letter to your landlord say/); assert.match(letter[2].reply, /^Just tell me what happened/); assert.match(letter[3].order, /^Write a letter from me to my landlord\. I want to tell them this: i move out in may$/);
});

test("Another wish is another wish", () => {
  for (const line of ["never mind", "whats the weather", "play some music", "forget it", "what time is it", "remind me at 5 to call mom", "write a poem about rain"]) assert.equal(talk("write a text to my landlord", line)[1], null, line);
  assert.match(talk("write a text to my landlord", "when can he come and fix it")[1].order, /: when can you come and fix it$/);
  assert.match(talk("help me text my ex", "he can pick up the kids at 5 instead of 4")[1].order, /: you can pick up the kids at 5/); assert.match(talk("write a letter to my sons teacher", "he has been sick since tuesday")[1].order, /: he has been sick/);
  for (const line of ["since when", "and i need a timer for 5 minutes", "say that again", "thanks", "and what about tomorrow"]) assert.equal(talk("write a text to my boss that im late", line)[1], null, line);
  assert.equal(talk("the heater is broken", "since monday")[1], null); assert.equal(talk("write a text to my boss that im late", "how tall is the eiffel tower", "since monday")[2], null);
});

test("Words for a text bring no list of repairs, and no long date", () => {
  const order = "Write a text message from me to my landlord. I want to tell them this: the heater is broken", before = [{ role: "user", content: "write a text to my landlord" }, { role: "assistant", content: askWhatAbout("write a text to my landlord") }], at = (now, more = []) => [...before, ...more, { role: "user", content: now }];
  assert.equal(withEverydayHelp(at(order), order).at(-1).content, order); const later = [{ role: "user", content: "the heater is broken" }, { role: "assistant", content: WRITTEN }];
  assert.equal(withFixTalk(at("make it shorter", later), "make it shorter").at(-1).content, "make it shorter");
  const noisy = "Write a text message from me to my neighbor. I want to tell them this: your dog keeps barking and the music is loud at night"; assert.equal(withCarried(at(noisy), noisy, "en-US", false).at(-1).content, noisy);
  const again = "Write that text again, whole, with this in it too: since monday", hinted = withWriteHint(at(again, later), again).at(-1).content; assert.match(hinted, /Write the whole text now/); assert.doesNotMatch(hinted, /December|January|is Monday,/);
  assert.match(withWriteHint(at("write a letter to my landlord, heater broken since monday"), "write a letter to my landlord, heater broken since monday").at(-1).content, /"since monday" is Monday,/);
  assert.match(withWriteHint(at("Write a text message from me to my super. I want to tell them this: what are the steps and the code for the door"), "Write a text message from me to my super. I want to tell them this: what are the steps and the code for the door").at(-1).content, /Write the whole text now/);
  for (const line of [order, again, hinted]) assert.equal(screenInput(line).length, 0, line);
});
