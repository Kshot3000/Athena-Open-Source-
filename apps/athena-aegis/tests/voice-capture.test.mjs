import test from "node:test";
import assert from "node:assert/strict";
import { HEAR_RATE, createEar, pcm16, utteranceCollector } from "../ui/voice-capture.mjs";

const BLOCK = 512, MS = BLOCK * 1000 / HEAR_RATE;
const block = level => Float32Array.from({ length: BLOCK }, (_, i) => i % 2 ? level : -level);
const feed = (push, level, ms) => {
  const events = [];
  for (let at = 0; at < ms; at += MS) { const heard = push(block(level)); if (heard.event) events.push(heard); }
  return events;
};

test("samples become clamped 16-bit little-endian PCM", () => {
  const bytes = pcm16([Float32Array.of(0, 2), Float32Array.of(-1)]);
  assert.deepEqual([...new Int16Array(bytes.buffer)], [0, 32767, -32767]);
});

test("one utterance is speech, then a pause, with its start kept", () => {
  const push = utteranceCollector();
  assert.deepEqual(feed(push, .001, 2000), []);
  assert.deepEqual(feed(push, .1, 1500).map(item => item.event), ["speech"]);
  const [end] = feed(push, .001, 1000);
  assert.equal(end.event, "utterance");
  const ms = end.audio.length / 2 / HEAR_RATE * 1000;
  assert.ok(ms > 1500 + 300 + 700 && ms < 1500 + 400 + 900, `${ms} ms: lead-in, speech and pause, not the silence before`);
});

test("a click, a steady hum and silence are never an utterance", () => {
  const push = utteranceCollector();
  assert.deepEqual([...feed(push, .3, 60), ...feed(push, .001, 1500), ...feed(push, .3, 60), ...feed(push, .001, 1500)], []);
  const hum = utteranceCollector();
  for (let level = .001; level < .012; level += .0002) feed(hum, level, 200);
  assert.deepEqual(feed(hum, .012, 5000), []);
});

test("nobody speaking closes the session; a long speech is cut before the recognizer's limit", () => {
  assert.equal(feed(utteranceCollector(), 0, 46000)[0].event, "timeout");
  const long = feed(utteranceCollector(), .1, 29000).find(item => item.event === "utterance");
  assert.ok(long.audio.length / 2 / HEAR_RATE <= 29);
});

function rig() {
  const calls = [], track = { stopped: 0, stop() { this.stopped++; }, addEventListener() {} };
  const node = { connect() {} };
  const ear = createEar({ speech: () => calls.push("speech"), utterance: () => calls.push("utterance"), timeout() {}, failed: text => calls.push(text) }, {
    request: () => rig.answer,
    makeContext: () => ({ resume: async () => {}, close: async () => {}, destination: {}, createScriptProcessor: () => node, createMediaStreamSource: () => ({ connect() {} }) }),
  });
  rig.answer = Promise.resolve({ getTracks: () => [track] });
  return { ear, calls, track, node };
}

test("the microphone is closed before the utterance is handed on", async () => {
  const { ear, calls, track, node } = rig();
  await ear.open();
  assert.equal(ear.active, true);
  const say = (level, ms) => { for (let at = 0; at < ms; at += MS) node.onaudioprocess({ inputBuffer: { getChannelData: () => block(level) } }); };
  say(.1, 600); say(0, 1200);
  assert.deepEqual(calls, ["speech", "utterance"]);
  assert.deepEqual([ear.active, track.stopped, ear.level], [false, 1, 0]);
});

test("permission granted after the owner stopped releases the microphone", async () => {
  const { ear, calls, track } = rig();
  const opening = ear.open();
  ear.close();
  await opening;
  assert.deepEqual([ear.active, track.stopped, calls], [false, 1, []]);
});

test("a refused microphone says how to allow it", async () => {
  const { ear, calls } = rig();
  rig.answer = Promise.reject(Object.assign(new Error("no"), { name: "NotAllowedError" }));
  await ear.open();
  assert.match(calls[0], /privacy settings/);
  assert.equal(ear.active, false);
});
