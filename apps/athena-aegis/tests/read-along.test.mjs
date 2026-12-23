// READ-ALONG-1, READ-ON-1: where her spoken words stand in the written answer,
// which sentence she is in, and going on after a stop.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lettersBefore, locatePassage, plainWord, sentencesOf, wordsOf } from "../ui/read-along.mjs";
import { speechBargeIn, speechChunkPlan, speechListenLabel, speechPlace } from "../ui/speech-stream.mjs";
import { speechText } from "../ui/voice.mjs";

const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8");
const range = (page, found) => page.slice(found.first, found.last + 1).join(" ");

test("words are compared by their letters and figures alone", () => {
  assert.equal(plainWord("“Well-known,”"), "wellknown");
  assert.equal(plainWord("3.5"), "35");
  assert.equal(plainWord("—"), "");
  assert.deepEqual(wordsOf("It's 4 pm — time."), ["its", "4", "pm", "time"]);
});

test("a passage is found where the one before it ended", () => {
  const page = wordsOf("The cat sat. The cat ran. The cat slept on the mat.");
  const first = locatePassage(page, 0, wordsOf("The cat sat."));
  assert.equal(range(page, first), "the cat sat");
  const second = locatePassage(page, first.last + 1, wordsOf("The cat ran."));
  assert.equal(second.first, 3, "the same words further on are the next sentence, not the first again");
  const third = locatePassage(page, second.last + 1, wordsOf("The cat slept on the mat."));
  assert.deepEqual([third.first, third.last], [6, 11]);
});

test("what she says and does not stand there is passed over", () => {
  // A list is said with its numbers, a box with "done", a table with the names of its columns.
  const page = wordsOf("Do this Boil the water Pour it over call mum Green warm two");
  const list = locatePassage(page, 2, wordsOf("1. Boil the water. 2. Pour it over."));
  assert.equal(range(page, list), "boil the water pour it over");
  assert.deepEqual(list.where, [-1, 2, 3, 4, -1, 5, 6, 7]);
  const box = locatePassage(page, 8, wordsOf("not done: call mum."));
  assert.equal(range(page, box), "call mum");
  const row = locatePassage(page, 10, wordsOf("Green. Water: warm. Minutes: two."));
  assert.equal(range(page, row), "green warm two");
});

test("what stands there and is not said is passed over, and a common word does not jump ahead", () => {
  // The site under a link is on the page and not in her words.
  const page = wordsOf("Read the guide here and then the rest of the page is the same");
  const found = locatePassage(page, 0, wordsOf("Read the guide and then the rest."));
  assert.equal(range(page, found), "read the guide here and then the rest");
  // "the" stands three words on; alone it is no reason to skip them.
  const none = locatePassage(wordsOf("alpha beta gamma the delta"), 0, wordsOf("The rest is on the screen."));
  assert.equal(none, null, "words that are not on the page were lit");
});

test("a passage before it that was not found does not lose the next one", () => {
  const page = wordsOf("Intro words here. " + "filler ".repeat(60) + "Then drink it while it is warm.");
  const found = locatePassage(page, 3, wordsOf("Then drink it while it is warm."));
  assert.equal(range(page, found), "then drink it while it is warm");
  assert.equal(locatePassage(page, 3, wordsOf("code block omitted.")), null);
  assert.equal(locatePassage(page, 0, []), null);
});

test("a passage is taken sentence by sentence, and a number alone belongs to what follows", () => {
  const { words, parts } = sentencesOf("That is all. 1. Boil the water. 2. Pour it! Is it warm? Yes.");
  assert.deepEqual(parts.map(part => words.slice(part.from, part.to + 1).map(word => word.plain).join(" ")),
    ["that is all", "1 boil the water", "2 pour it", "is it warm", "yes"]);
  // `raw` counts every word of the text, also one with no letters.
  const dash = sentencesOf("Wait — then go.");
  assert.deepEqual(dash.words.map(word => word.raw), [0, 2, 3]);
  assert.deepEqual(sentencesOf("").parts, []);
  assert.equal(sentencesOf("no full stop at its end").parts.length, 1);
});

test("stopped in a passage, she goes on with the sentence she was in", () => {
  const text = "That is the whole difference. Green. Water: warm. 1. Boil the water. 2. Pour it over the leaves.";
  // A steady tone: her words are spread over it by their length.
  const rate = 8000, samples = new Float32Array(rate * 6).fill(.5), sound = { samples, rate };
  assert.equal(lettersBefore(text, sound, 0), 0);
  assert.equal(text.slice(lettersBefore(text, sound, 1.2)), text.slice(text.indexOf("That")), "still in her first sentence");
  const late = lettersBefore(text, sound, 4.2);
  assert.ok(text.slice(late).startsWith("1. Boil") || text.slice(late).startsWith("2. Pour"), text.slice(late));
  assert.ok(text.slice(lettersBefore(text, sound, 5.9)).startsWith("2. Pour it over the leaves."));
  assert.equal(lettersBefore("", sound, 1), 0);
});

test("a plan can begin where she was stopped, and says where that is", () => {
  const text = "First, the plain facts about tea. Green tea is steamed, and black tea is left to darken before it is dried. That is why they taste so different.\n\n1. Boil the water.\n2. Let it cool for a minute.\n\nThen drink it while it is warm. Some people add honey, which is fine.";
  const whole = speechChunkPlan({ text, gatePassed: true }), said = speechText(text).text;
  assert.equal(whole.before, "");
  assert.equal(speechPlace(whole, 0), 0);
  for (let index = 1; index < whole.chunks.length; index++) {
    const from = speechPlace(whole, index), rest = speechChunkPlan({ text, gatePassed: true, from });
    assert.equal(said.slice(from).startsWith(whole.chunks[index].text), true, "the place of a passage is where it begins in what she says");
    assert.equal([rest.before, ...rest.chunks.map(chunk => chunk.text)].join(" "), said, "what was heard and what is left are the whole answer");
    assert.equal(speechPlace(rest, 0), from, "stopped again at once, she is where she was");
    assert.equal(rest.chunks[0].index, 0);
  }
  // In the middle of a word: from the start of that word.
  const mid = speechChunkPlan({ text, gatePassed: true, from: said.indexOf("steamed") + 3 });
  assert.ok(mid.chunks[0].text.startsWith("steamed"));
  // Past the end (the answer was changed meanwhile): the whole answer.
  assert.equal(speechChunkPlan({ text, gatePassed: true, from: 9999 }).chunks[0].text, whole.chunks[0].text);
  assert.throws(() => speechChunkPlan({ text, gatePassed: true, from: -1 }), TypeError);
  assert.throws(() => speechChunkPlan({ text, gatePassed: true, from: 1.5 }), TypeError);
});

test("after a stop the button says what it will do", () => {
  const on = speechListenLabel({ streamState: "interrupted", isStreamMessage: true, left: true });
  assert.deepEqual({ ...on }, { label: "Read on", sign: "listen", ariaLabel: "Read on from where she stopped", interrupted: true });
  assert.equal(speechListenLabel({ streamState: "interrupted", isStreamMessage: true }).label, "Replay");
  assert.equal(speechListenLabel({ streamState: "interrupted", isStreamMessage: false, left: true }).label, "Listen", "another answer is not read on");
  assert.equal(speechListenLabel({ speaking: true, streamState: "speaking", isStreamMessage: true, left: true }).label, "Stop");
  assert.throws(() => speechListenLabel({ left: 1 }), TypeError);
  assert.equal(speechBargeIn({ spokenChunks: 2, totalChunks: 4, canReadOn: true }).reason, "She stopped speaking. Press Read on to hear the rest.");
  assert.equal(speechBargeIn({ spokenChunks: 2, totalChunks: 4, canReplay: false, canReadOn: true }).reason, "She stopped speaking.", "a button that is not on the screen is not named");
});

test("app wiring: lit where she reads, read on from where she stopped", () => {
  // The mark is a highlight: plain colours, and the answer is not drawn again for it.
  assert.match(css, /::highlight\(read-along\)\{background-color:#[0-9a-f]{8};color:#fff\}/);
  assert.match(appJs, /readAlong=createReadAlong\(\{scroller:el\.workspace,/);
  // Lit when it is heard: the place comes from the sound that plays.
  assert.match(appJs, /place:neuralPlayer\?\.place\(\)\?\?null,grows:!!draft/);
  // What is lit goes with the answer when the chat or the draft is drawn again.
  assert.equal(appJs.split("readAlong?.sync()").length - 1, 4);
  // An answer she began to read while writing is the finished answer afterwards.
  assert.match(appJs, /if\(hers\)\{state\.speechMessage=reply;if\(state\.speaking===e\.message\)state\.speaking=reply;e\.message=reply;renderMessages\(\);\}/);
  // So a passage is known by its plan alone: the message may have become the finished one.
  assert.doesNotMatch(appJs, /state\.speechPlan!==owner\|\|state\.speechMessage!==m/);
  const interrupt = appJs.slice(appJs.indexOf("function interruptSpeech"), appJs.indexOf("function toggleSpeak"));
  assert.match(interrupt, /const left=event==="barge_in"&&state\.speechPlan\?speechPlace\(state\.speechPlan,place\?\.index\?\?state\.speechIndex\)\+within:0;/);
  assert.ok(interrupt.indexOf("neuralPlayer?.place()") < interrupt.indexOf("neuralPlayer?.stop()"), "where she was is asked before she is stopped");
  const toggle = appJs.slice(appJs.indexOf("function toggleSpeak"), appJs.indexOf("function stopSpeech"));
  assert.match(toggle, /if\(state\.speechLeft>0&&state\.speechStream==="interrupted"&&state\.speechMessage===m\)\{startSpeechStream\(m,null,state\.speechLeft\);return;\}/);
  // A message that can be read on is drawn again when that changes.
  assert.match(appJs, /state\.speechStream\+\(state\.speaking===m\)\+\(state\.speechLeft>0\)/);
});
