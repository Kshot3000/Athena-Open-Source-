import { test } from "node:test";
import assert from "node:assert/strict";
import { REWRITE_HINT, WRITE_HINT, asksForAgain, asksForText, daysMeant, madeUp, storyInParts, withWriteHint, wordsAsked } from "../ui/write-it.mjs";
import { freshPart, nextPart, partText, storySoFar, tellInParts, toldSoFar } from "../ui/story-parts.mjs";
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
  const phone = text => withWriteHint([{ role: "user", content: text }], text, new Date(), { room: 200 })[0].content.slice(text.length);
  const long = sent("write a very long story of about 1500 words about a lighthouse keeper"), middling = sent("write a 600 word story about a lighthouse keeper");
  assert.match(middling, /about 600 words, and there is room for every one of them\./); assert.match(long, /the rule about short answers is not for it/); assert.match(long, /It is made up, .* and look nothing up\./);
  assert.doesNotMatch(long, /square brackets|300 words|happy end|Work out no other date/); assert.doesNotMatch(middling, /square brackets|300 words|happy end|Work out no other date/);
  // What they asked for is what she is asked for. A story of 700 words or more is written part by part on a PC (LONG-STORY-1), and in one answer on a phone.
  for (const [text, words] of [["write a 1500 word story about a lighthouse keeper", "1,500"], ["write a 2k word story about space", "2,000"], ["tell me a story of a thousand words about a fox", "1,000"], ["write a two page story about a fox", "800"], ["can you tell me a really long story about pirates", "1,200"], ["write a long story about a robot", "800"], ["tell me a short story", "150"], ["tell me a story", "300"], ["write a story about a long journey", "300"]])
    assert.match(phone(text), new RegExp(`write all of it, about ${words} words[,.]`), text);
  for (const [text, words] of [["tell me a short story", "150"], ["tell me a story", "300"], ["write a story about a long journey", "300"], ["write a 600 word story about a fox", "600"]]) assert.match(sent(text), new RegExp(`write all of it, about ${words} words[,.]`), text);
  // More than one answer holds: she is not told that there is room, and "Go on" carries on.
  assert.doesNotMatch(phone("write a 5000 word story about a dragon"), /there is room/); assert.match(phone("write a 5000 word story about a dragon"), /about 5,000 words\./);
  assert.doesNotMatch(withWriteHint([{ role: "user", content: "write a 900 word story" }], "write a 900 word story", new Date(), { room: 200 })[0].content, /there is room/);
  // Told in one breath, a long story went round in circles on her small model, so it is told in parts.
  // On a phone it is still told in parts by her own count; on a PC the app asks for the parts (below).
  assert.match(phone("write a very long story of about 1500 words about a lighthouse keeper"), /Tell it in six parts of about 250 words each, with no headings: every part brings something new and says nothing twice\./);
  assert.match(phone("write a 5000 word story about a dragon"), /Tell it in parts of about 250 words each, with no headings: every part brings something new and says nothing twice\. Begin/); assert.doesNotMatch(sent("tell me a story"), /parts/);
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

// LONG-STORY-1. On a real PC a story of 1,500 words, told in one breath, came to 1,085 with 27 sentences
// at its end that all began "He thought of", and the next one stopped at 913 in the middle of a scene.
const words = n => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
test("a long story is written part by part, and the app counts the words", () => {
  const ask = "write a very long story of about 1500 words about a lighthouse keeper", tale = storyInParts(ask);
  assert.deepEqual(tale, { size: 1500, sleepy: false });
  // A short one is told in one breath, a phone writes short ones only, and only a made-up story is told this way.
  for (const text of ["tell me a story", "tell me a bedtime story about a dragon", "write a five minute bedtime story about a horse", "write a long poem about the sea", "tell me the whole story of the titanic, about 1500 words", "write a 1500 word essay about lighthouses"]) assert.equal(storyInParts(text), null, text);
  assert.equal(storyInParts(ask, { room: 200 }), null);
  assert.equal(storyInParts("write a long story about a robot").size, 800); assert.equal(storyInParts("can you tell me a really long story about pirates").size, 1200);
  assert.deepEqual(storyInParts("write a ten minute bedtime story about a horse"), { size: 1300, sleepy: true });
  // More than she can hold in front of her is not promised: a story of 5,000 words is told in 2,000.
  assert.equal(storyInParts("write a 5000 word story about a dragon").size, 2000);

  // The first ask is for the beginning alone, and says that the story goes on.
  const first = withWriteHint([{ role: "user", content: ask }], ask)[0].content.slice(ask.length);
  assert.match(first, /^\n\n\(A story is a long text, so the rule about short answers is not for it\. It is made up, .* and look nothing up\./); assert.match(first, /Write only its first three paragraphs now, about 250 words in all/); assert.match(first, /Stop after the third paragraph, in the middle of things, because the story goes on after it\./);
  assert.doesNotMatch(first, /write all of it|1,500|square brackets|last part is the end/);
  // On a phone the old note stays: one answer, as long as it holds.
  assert.match(withWriteHint([{ role: "user", content: ask }], ask, new Date(), { room: 200 })[0].content, /write all of it, about 1,500 words\./);
  // A caller that asks only once says so, and gets the note for one answer.
  assert.match(withWriteHint([{ role: "user", content: ask }], ask, new Date(), { whole: true })[0].content, /write all of it, about 1,500 words, and there is room for every one of them\./);
  const child = "tell me a very long story about a dragon, my son is called Leo"; assert.match(withWriteHint([{ role: "user", content: child }], child)[0].content, /Leo is the child and must be in the story as the hero who helps/);

  // Things get worse, a try fails, and the end is asked for while there is still room for it: her parts come
  // out longer than asked (275 to 430 words for "about 250", an end half as long again), so the app plans with that.
  const turns = [320, 740, 1160].map((have, i) => nextPart(tale, words(have), i + 1));
  assert.deepEqual(turns.map(turn => turn.last), [false, false, true]);
  assert.match(turns[0].note, /^Write the next three paragraphs of the story now, about 250 words in all\. In them things get worse in a new way\./); assert.match(turns[1].note, /the first try to put it right fails, or something nobody expected happens/);
  for (const turn of turns.slice(0, 2)) assert.match(turn.note, /Stop in the middle of things, because the story goes on after them\./);
  assert.match(turns[2].note, /^Write the last three paragraphs of the story now, about 250 words in all\. In them the hardest moment comes and passes, everything is resolved, and the story closes on a calm last sentence\./); assert.doesNotMatch(turns[2].note, /goes on after/);
  // Her small model copies words of a note into the story ("The trouble was settled, and the story came to its end."), so a note says whose it is.
  for (const turn of turns) { assert.match(turn.note, /This note is for you alone: none of its sentences belong in the story\.$/); assert.match(turn.note, /tell nothing again that is already told, and look nothing up\./); assert.doesNotMatch(turn.note, /trouble|picture/); }
  // Short parts: there is room for the hardest moment before the end, and the end does not ask for it twice.
  const peak = nextPart(tale, words(870), 3); assert.equal(peak.last, false); assert.equal(peak.peak, true); assert.match(peak.note, /In them the hardest moment comes, and then a first sign of a way out\./);
  assert.match(nextPart(tale, words(1145), 4, { peaked: true }).note, /In them everything is resolved, and the story closes on a calm last sentence\./);
  // The end is short when little is left, and a part that ran long brings it at once.
  assert.match(nextPart(tale, words(1340), 4).note, /^Write the last two paragraphs of the story now, about 150 words in all/); assert.equal(nextPart(tale, words(730), 1).last, false); assert.equal(nextPart(tale, words(1254), 2).last, true); assert.equal(nextPart(tale, words(1800), 3).last, true);
  // A long story of 800 words is a beginning and an end.
  assert.equal(nextPart(storyInParts("write a long story about a robot"), words(320), 1).last, true);
  // Parts that stay short do not go on for ever.
  assert.equal(nextPart(tale, words(700), 7).last, false); assert.equal(nextPart(tale, words(800), 8).last, true);
  assert.equal(nextPart(tale, "", 1), null);
  // A bedtime story stays calm.
  const calm = storyInParts("write a ten minute bedtime story about a horse"); assert.match(nextPart(calm, words(250), 1).note, /a small new thing happens on the way/); assert.match(nextPart(calm, words(700), 2).note, /a friend or a good idea helps a little/); assert.match(nextPart(calm, words(1100), 4).note, /In them everything turns out well, and the story closes on a calm last sentence that makes sleepy\./);
});
test("a part joins the story without the lines she put around it", () => {
  assert.equal(partText("**Part 2: The Storm**\n\nThe wind rose."), "The wind rose."); assert.equal(partText("Here is the next part of the story:\n\nThe wind rose."), "The wind rose."); assert.equal(partText("### Chapter Three\nThe wind rose."), "The wind rose.");
  assert.equal(partText("The wind rose.\n\nThe End"), "The wind rose."); assert.equal(partText("The wind rose.\n\n**The End.**", true), "The wind rose."); assert.equal(partText("The wind rose.\n\n*To be continued...*"), "The wind rose."); assert.equal(partText("She walked home. The trouble was settled, and the story came to its end.", true), "She walked home.");
  // Her own sentences stay as they are.
  for (const text of ["Part of him wanted to stay.\n\nHe went.", "Here is where the road ended. He stopped.", "The end of the pier was dark.\n\nShe waited."]) assert.equal(partText(text), text);
  // One message holds 12,000 bytes: of a longer story she reads the opening and the newest part.
  const long = Array.from({ length: 30 }, (_, i) => `Paragraph ${i}. ${"é".repeat(300)}`).join("\n\n"), seen = storySoFar(long);
  assert.ok(new TextEncoder().encode(seen).length <= 11_000); assert.match(seen, /^Paragraph 0\. /); assert.match(seen, /\n\n\[…\]\n\n/); assert.ok(seen.endsWith(long.slice(-400))); assert.equal(storySoFar("Short."), "Short.");
});
// Seen on her real 4B: before the end of a story she told the part before it again, 14 sentences word for word.
test("a part does not tell again what the story already has", () => {
  const story = "The fog rolled in off the sea and swallowed the rocks below the old tower. Elias climbed the iron stairs with the lamp in his hand, counting every step as he always did.\n\nA low hum came through the floor, not from the engine but from the water itself. The creature raised its head, and for a heartbeat the light caught the scales along its back.";
  const told = toldSoFar(story), fresh = "Then the tide went out, and the steps lay dry under the morning sun. He put the lamp down.";
  // Word for word, and with a few words changed: both are left out. What is new stays, letter for letter.
  const again = "A low hum came through the floor, not from the engine but from the water itself. The creature raised its head, and for a moment the light caught the scales along its back.";
  assert.equal(freshPart(`${again}\n\n${fresh}`, told), fresh); assert.equal(freshPart(`${again} ${fresh}`, told), fresh); assert.equal(freshPart(fresh, told), fresh); assert.equal(freshPart(again, told), "");
  assert.equal(freshPart(`The creature turned its head, and for a heartbeat the light caught the scales along its back. ${fresh}`, told), fresh);
  const own = "He climbed.\nHe counted.\n\nElias thought of the sea, and of the fog, and of the tower that had kept him."; assert.equal(freshPart(own, told), own);
  // A short line may come back, as a refrain does.
  assert.equal(freshPart("He put the lamp down. Elias climbed the iron stairs.", toldSoFar(`${story} He put the lamp down.`)), "He put the lamp down. Elias climbed the iron stairs.");
  // While she writes: a sentence told again never shows, a new one shows after its first words, and nothing that stood there goes away.
  const part = `${again}\n\n${fresh}`; let last = "";
  for (let at = 1; at <= part.length; at++) { const now = freshPart(part.slice(0, at), told, false); assert.ok(now.length >= last.length, `it shrank at ${at}`); assert.doesNotMatch(now, /hum|creature|scales/); last = now; }
  assert.equal(last, fresh);
  assert.equal(freshPart("Then the tide", told, false), ""); assert.equal(freshPart("Then the tide wen", told, false), ""); assert.equal(freshPart("Then the tide went ou", told, false), "Then the tide went ou");
  // A new sentence that begins as an old one did shows once it has gone its own way.
  assert.equal(freshPart("The fog rolled in off the", told, false), ""); assert.equal(freshPart("The fog rolled in off the hills that night and brought the smell of rain with i", told, false), "The fog rolled in off the hills that night and brought the smell of rain with i");
});
test("the parts come into one answer, with the story so far in front of her each time", async () => {
  const ask = "write a very long story of about 1500 words about a lighthouse keeper", tale = storyInParts(ask), before = [{ role: "user", content: ask }];
  const part = (n, more = {}) => ({ content: `Part${n} ${words(299).replaceAll("word", `p${n}w`)}`, stats: { output_tokens: 400, tokens_per_second: 80, prompt_tokens: 100 * n, cached_tokens: 900, context_tokens: 16384 }, ...more });
  const asked = [], shown = [];
  const whole = await tellInParts(tale, part(1), before, async messages => { asked.push(messages); return part(asked.length + 1); }, { onStory: text => shown.push(text) });
  // 300 words a part: three carry on, and the fifth part is asked for as the end.
  assert.equal(asked.length, 4); assert.equal(whole.content.split("\n\n").length, 5); assert.match(whole.content, /^Part1 p1w0 .* p1w298\n\nPart2 p2w0 /); assert.equal(whole.cut, undefined);
  for (const [i, messages] of asked.entries()) { assert.deepEqual(messages.slice(0, 1), before); assert.equal(messages.length, 3); assert.equal(messages[1].role, "assistant"); assert.equal(messages[1].content.split("\n\n").length, i + 1); assert.match(messages[2].content, i < 3 ? /^Write the next three paragraphs/ : /^Write the last three paragraphs/); }
  // What is on the screen before each part is the story so far.
  assert.equal(shown.length, 4); assert.ok(shown[1].endsWith("p2w298\n\n")); assert.ok(whole.content.startsWith(shown[3]));
  // One answer's numbers: all its tokens, at the speed of all of them.
  assert.deepEqual(whole.stats, { output_tokens: 2000, tokens_per_second: 80, prompt_tokens: 500, cached_tokens: 900, context_tokens: 16384 });

  // A tool is no part of a story: that part is asked for once more, without her tools. A second time, what is written stays, and "Go on" is offered.
  const call = { content: "", tool_call: { id: "1", name: "wikipedia", arguments: "{}" } }, ways = [];
  const again = await tellInParts(tale, part(1), before, async (messages, plain) => { ways.push(plain); return plain || ways.length !== 3 ? part(ways.length + 1) : call; });
  assert.deepEqual(ways, [false, false, false, true, false]); assert.equal(again.content.split("\n\n").length, 5); assert.equal(again.cut, undefined); assert.match(again.content, /\n\nPart5 /);
  const tool = await tellInParts(tale, part(1), before, async () => call); assert.equal(tool.content, part(1).content); assert.equal(tool.cut, true);
  // A part may reach the limit: the story stops there with "Go on".
  let turn = 0; const limit = await tellInParts(tale, part(1), before, async () => part(++turn + 1, { cut: true })); assert.equal(turn, 1); assert.equal(limit.cut, true); assert.equal(limit.content.split("\n\n").length, 2);
  // She tells the second part again before the third: the story has every sentence once, and what is shown while she writes has it once too.
  const told = n => `Part${n} begins here with words of its own. ${words(280).replaceAll("word", `p${n}w`)}. ${words(12).replaceAll("word", `p${n}z`)}.`, seen = [];
  const twice = await tellInParts(tale, { content: told(1) }, before, async (messages, plain, onPart) => { const n = messages.at(-2).content.split("\n\n").length + 1, text = n === 3 ? `${told(2)}\n\n${told(3)}` : told(n); for (let at = 40; at < text.length; at += 40) onPart(text.slice(0, at)); return { content: text }; }, { onStory: text => seen.push(text) });
  assert.equal(twice.content, [1, 2, 3, 4, 5].map(told).join("\n\n")); assert.ok(seen.length > 100);
  for (const [i, text] of seen.entries()) { assert.equal(text.split("Part2 begins").length, 2 - (i === 0), "the second part stands there once"); if (i) assert.ok(text.length >= seen[i - 1].length - 2, "and nothing went away"); }
  // A part that fails keeps the parts before it.
  const failed = await tellInParts(tale, part(1), before, async () => { throw new Error("Qwen returned no readable response"); }); assert.equal(failed.content, part(1).content); assert.equal(failed.cut, true);
  // Her beginning already reached the limit: nothing is asked after it.
  assert.equal((await tellInParts(tale, part(1, { cut: true }), before, async () => assert.fail("asked again"))).cut, true);
  // Stopped by the owner, or another question came: nothing more is asked.
  await assert.rejects(tellInParts(tale, part(1), before, async () => part(2), { stopped: () => true }), /Generation cancelled/);
  assert.equal(await tellInParts(tale, part(1), before, async () => null), null);
});
