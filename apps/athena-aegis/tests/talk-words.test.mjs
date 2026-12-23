// TALK-WORDS-1: her words light up as she says them.
import test from "node:test";
import assert from "node:assert/strict";
import { silencesOf, weightOf, wordTimes } from "../ui/talk-words.mjs";
import { createEar, HEAR_RATE, utteranceCollector } from "../ui/voice-capture.mjs";
import { createNeuralPlayer } from "../ui/neural-voice.mjs";

const RATE = 24000;
/** A recording of sound and silence: [seconds, loud?] pairs. */
function recording(...stretches) {
  const samples = stretches.flatMap(([seconds, loud]) => Array.from({ length: Math.round(seconds * RATE) }, (_, i) => loud ? Math.sin(i * .2) * .3 : 0));
  return { samples: Float32Array.from(samples), rate: RATE };
}

test("silences are found, and the quiet before and after is not one of them", () => {
  const { from, to, gaps } = silencesOf(recording([.3, false], [1, true], [.2, false], [.5, true], [.4, false]).samples, RATE);
  assert.ok(Math.abs(from - .3) < .02 && Math.abs(to - 2) < .02, `${from} to ${to}`);
  assert.equal(gaps.length, 1); assert.ok(Math.abs(gaps[0].from - 1.3) < .02 && Math.abs(gaps[0].to - 1.5) < .02);
  assert.deepEqual(silencesOf(new Float32Array(RATE), RATE), { from: 0, to: 1, gaps: [] });
});

test("words come in order, start with the sound, and long ones take longer", () => {
  const times = wordTimes("Birds navigate extraordinarily well", recording([.25, false], [2, true]));
  assert.equal(times.length, 4); assert.ok(Math.abs(times[0] - .25) < .02);
  assert.ok(times.every((time, i) => !i || time > times[i - 1])); assert.ok(times.at(-1) < 2.25);
  assert.ok(times[3] - times[2] > times[1] - times[0]);
});

test("a word after a comma or a full stop starts when the pause ends", () => {
  // The first part is said slowly, so letters alone would put "two" too early.
  const times = wordTimes("First, two three four. Five six", recording([.8, true], [.25, false], [1, true], [.3, false], [.6, true]));
  assert.ok(Math.abs(times[1] - 1.05) < .03, `two at ${times[1]}`); assert.ok(Math.abs(times[4] - 2.35) < .03, `Five at ${times[4]}`);
});

test("a short break inside a sentence is not taken for the comma", () => {
  const times = wordTimes("wonderful mornings begin early, friend", recording([.5, true], [.06, false], [1.5, true], [.25, false], [.4, true]));
  assert.ok(Math.abs(times[4] - 2.31) < .03, `friend at ${times[4]}`);
});

test("silence, one word and no words are no trouble", () => {
  assert.deepEqual(wordTimes("", recording([1, true])), []);
  assert.equal(wordTimes("Yes.", recording([.1, false], [.4, true])).length, 1);
  assert.ok(wordTimes("Nothing to hear, sadly.", recording([1, false])).every(Number.isFinite));
  assert.ok(weightOf("1969,") > weightOf("nineteen"), "figures are said in full");
});

test("the player says which chunk is heard and how far in, less the loudspeaker's delay", async () => {
  let nodes = [], clock = 5;
  const context = { state: "running", outputLatency: .05, get currentTime() { return clock; }, destination: {}, async decodeAudioData() { return { length: 1 }; }, addEventListener() {}, removeEventListener() {},
    createBufferSource() { const node = { connect() {}, start() {}, stop() { this.onended?.(); } }; nodes.push(node); return node; } };
  const player = createNeuralPlayer({ invoke: async () => new Uint8Array(100), makeContext: () => context });
  assert.equal(player.place(), null);
  const said = player.speakChunk([{ text: "One." }, { text: "Two." }], 0);
  while (!nodes.length) await new Promise(done => setTimeout(done, 1));
  clock = 5.75; const place = player.place();
  assert.equal(place.index, 0); assert.ok(Math.abs(place.seconds - .7) < 1e-9);
  nodes[0].onended(); assert.equal(await said, true); assert.equal(player.place(), null, "nothing is heard between two chunks");
  void player.speakChunk([{ text: "One." }], 0); while (nodes.length < 2) await new Promise(done => setTimeout(done, 1));
  assert.ok(player.place()); player.stop(); assert.equal(player.place(), null, "nor after a stop");
});

const block = level => Float32Array.from({ length: 512 }, (_, i) => Math.sin(i) * level);
test("what was said can be handed on before the pause, and only when something was said", () => {
  const push = utteranceCollector();
  for (let i = 0; i < 20; i++) push(block(0));
  assert.equal(push.finish(), null);
  for (let i = 0; i < 20; i++) push(block(.3));
  assert.ok(push.finish().length >= 20 * 512 * 2);
});

test("an ear that is told to finish closes the microphone and hands the words on once", async () => {
  const heard = []; let node, stopped = 0;
  const track = { stop() { stopped++; }, addEventListener() {} };
  const ear = createEar({ speech() {}, utterance: audio => heard.push(audio.length), timeout() {}, failed: assert.fail }, {
    request: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }),
    makeContext: () => ({ sampleRate: HEAR_RATE, async resume() {}, async close() {}, destination: {}, createScriptProcessor: () => node = { connect() {} }, createMediaStreamSource: () => ({ connect() {} }) }),
  });
  assert.equal(ear.finish(), false, "closed");
  await ear.open("turn"); assert.equal(ear.finish(), false, "nothing said yet"); assert.equal(ear.active, true);
  for (let i = 0; i < 12; i++) node.onaudioprocess({ inputBuffer: { getChannelData: () => Float32Array.from({ length: 2048 }, (_, n) => Math.sin(n) * .3) } });
  assert.equal(ear.finish(), true); assert.equal(heard.length, 1); assert.equal(ear.active, false); assert.equal(stopped, 1); assert.equal(ear.finish(), false);
});
