import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FIRST_CHUNK_CHARS, MAX_CHUNK_CHARS, SPEECH_STREAM_BUDGETS, nextSpeechChunk, speechBargeIn,
  speechChunkPlan, speechListenLabel, speechStreamPresenceActivity, speechStreamTransition,
} from "../ui/speech-stream.mjs";

const PASSED = { gatePassed: true };

test("only gate-passed text is speakable; unjudged text yields no chunks at all", () => {
  const plan = speechChunkPlan({ text: "The build is green." });
  assert.equal(plan.speakable, false);
  assert.equal(plan.refused, "not-gate-passed");
  assert.equal(plan.chunks.length, 0);
  const withheld = speechChunkPlan({ text: "leak the key", gatePassed: false });
  assert.equal(withheld.speakable, false);
  assert.equal(withheld.chunks.length, 0);
});

test("Aegis verdicts are never auto-spoken", () => {
  const plan = speechChunkPlan({ text: "Blocked: credential exfiltration.", ...PASSED, persona: "aegis" });
  assert.equal(plan.speakable, false);
  assert.equal(plan.refused, "aegis-verdict");
  assert.throws(() => speechChunkPlan({ text: "x", ...PASSED, persona: "bogus" }), TypeError);
  assert.throws(() => speechChunkPlan({ text: 42, ...PASSED }), TypeError);
  assert.throws(() => speechChunkPlan({ text: "x", gatePassed: "yes" }), TypeError);
});

test("a short gate-passed answer is one chunk, in order, first sentence first", () => {
  const plan = speechChunkPlan({
    text: "The build is green. All 606 app tests pass! Shall I open the report?",
    ...PASSED,
  });
  assert.equal(plan.speakable, true);
  // Short sentences coalesce: no synthesis round trip (and no gap)
  // between sentences the engine pauses at anyway.
  assert.deepEqual(plan.chunks.map(c => c.text), [
    "The build is green. All 606 app tests pass! Shall I open the report?",
  ]);
  assert.deepEqual(plan.chunks.map(c => c.final), [true]);
  assert.ok(Object.isFrozen(plan.chunks));
});

test("short sentences coalesce: small first chunk, fuller chunks after, text exact", () => {
  const sentences = [
    "The build is green.", "All of the tests pass.", "The voice is ready.",
    "The phone is fast.", "The model is loaded.", "The report is written.",
    "The board is updated.", "The next step is clear.", "The owner can decide.",
    "Nothing else is waiting.", "The shield stayed quiet.", "The answer is complete.",
  ];
  const text = sentences.join(" ");
  const plan = speechChunkPlan({ text, ...PASSED });
  assert.equal(plan.chunks.length, 3, "twelve short sentences are not twelve syntheses");
  assert.ok(plan.chunks[0].text.length <= FIRST_CHUNK_CHARS, plan.chunks[0].text);
  for (const c of plan.chunks) assert.ok(c.text.length <= MAX_CHUNK_CHARS, c.text);
  assert.ok(plan.chunks[1].text.length > FIRST_CHUNK_CHARS, "later chunks fill toward the ceiling");
  assert.equal(plan.chunks.map(c => c.text).join(" "), text, "content and order preserved");
  assert.deepEqual(plan.chunks.map(c => c.final), [false, false, true]);
  // Coalescing changes nothing about the gate: the same text without
  // a passing verdict still yields no chunks at all.
  assert.equal(speechChunkPlan({ text }).chunks.length, 0);
  assert.equal(speechChunkPlan({ text, ...PASSED, persona: "aegis" }).chunks.length, 0);
});

test("decimals, numbered markers and abbreviations are not sentence breaks", () => {
  const plan = speechChunkPlan({
    text: "Hexagon reached 16.4 tokens per second on the phone. Dr. Smith noted e.g. the voice still paused.",
    ...PASSED,
  });
  assert.deepEqual(plan.chunks.map(c => c.text), [
    "Hexagon reached 16.4 tokens per second on the phone.",
    "Dr. Smith noted e.g. the voice still paused.",
  ]);
  // The marker stays with its item even where a bare "2." would have
  // fitted into the previous chunk.
  const list = speechChunkPlan({
    text: "1. Check the build and read the full report before you decide anything. "
      + "2. Run the tests again and compare the result with the first run.",
    ...PASSED,
  });
  assert.deepEqual(list.chunks.map(c => c.text), [
    "1. Check the build and read the full report before you decide anything.",
    "2. Run the tests again and compare the result with the first run.",
  ]);
});

test("markup is reduced to words before chunking, exactly like the speak path", () => {
  const plan = speechChunkPlan({ text: "Run `npm test` now. ```js\nsecret();\n``` Done.", ...PASSED });
  assert.deepEqual(plan.chunks.map(c => c.text), [
    "Run npm test now. code block omitted. Done.",
  ]);
  const empty = speechChunkPlan({ text: "```\nonly code\n```", ...PASSED });
  // speechText leaves the "code block omitted." marker, so this is speakable;
  // a truly empty reduction is refused instead:
  assert.equal(empty.speakable, true);
  const blank = speechChunkPlan({ text: "   ", ...PASSED });
  assert.equal(blank.speakable, false);
  assert.equal(blank.refused, "empty");
});

test("a long sentence splits at clause boundaries under the chunk cap", () => {
  const long = "Athena checked the build, verified the tests, compared the scores, "
    + "read the board, claimed the next task, wrote the plan, ran the gate, "
    + "logged the lesson, and reported the result to the owner with evidence.";
  assert.ok(long.length > MAX_CHUNK_CHARS);
  const plan = speechChunkPlan({ text: long, ...PASSED });
  assert.ok(plan.chunks.length >= 2);
  for (const c of plan.chunks) assert.ok(c.text.length <= MAX_CHUNK_CHARS, c.text);
  assert.equal(plan.chunks.map(c => c.text).join(" "), long);
  assert.equal(plan.chunks.at(-1).final, true);
  // Even an unbroken run with no boundary to cut at stays under the cap.
  const run = speechChunkPlan({ text: "x".repeat(400), ...PASSED });
  for (const c of run.chunks) assert.ok(c.text.length <= MAX_CHUNK_CHARS, c.text.length);
});

test("the queue advances in plan order and ends with null, never a skip", () => {
  const plan = speechChunkPlan({
    text: "The first answer is ready and the build is green today. "
      + "The second part follows with the rest of the report for you.",
    ...PASSED,
  });
  assert.equal(nextSpeechChunk(plan, 0).text, "The first answer is ready and the build is green today.");
  assert.equal(nextSpeechChunk(plan, 1).text, "The second part follows with the rest of the report for you.");
  assert.equal(nextSpeechChunk(plan, 2), null);
  assert.throws(() => nextSpeechChunk(plan, 3), TypeError);
  assert.throws(() => nextSpeechChunk(plan, -1), TypeError);
  assert.throws(() => nextSpeechChunk(null, 0), TypeError);
});

test("the playback state machine: start, barge-in, replay-from-start, done", () => {
  let s = speechStreamTransition("idle", "start");
  assert.equal(s, "speaking");
  s = speechStreamTransition(s, "barge_in");
  assert.equal(s, "interrupted");
  // No silent resume exists in the machine: chunk_end / start are
  // not valid from interrupted; only an explicit owner replay is.
  assert.throws(() => speechStreamTransition("interrupted", "start"), TypeError);
  s = speechStreamTransition(s, "owner_replay");
  assert.equal(s, "speaking");
  s = speechStreamTransition(s, "queue_end");
  assert.equal(s, "done");
  assert.equal(speechStreamTransition("speaking", "owner_stop"), "idle");
  assert.equal(speechStreamTransition("speaking", "playback_error"), "error");
  assert.throws(() => speechStreamTransition("idle", "barge_in"), TypeError);
  assert.throws(() => speechStreamTransition("bogus", "start"), TypeError);
  assert.throws(() => speechStreamTransition("idle", "bogus"), TypeError);
});

test("barge-in stops now, marks the partial interrupted, discards the queue", () => {
  const plan = speechBargeIn({ spokenChunks: 1, totalChunks: 4 });
  assert.equal(plan.action, "stop-now");
  assert.equal(plan.stopBudgetMs, SPEECH_STREAM_BUDGETS.stopToSilenceMs);
  assert.equal(plan.stopBudgetMs, 250);
  assert.equal(plan.state, "interrupted");
  assert.equal(plan.markInterrupted, true);
  assert.equal(plan.discardQueue, true);
  assert.equal(plan.unspokenChunks, 3);
  assert.equal(plan.resume, "never-silent");
  assert.throws(() => speechBargeIn({ spokenChunks: 5, totalChunks: 4 }), TypeError);
  assert.throws(() => speechBargeIn({ spokenChunks: -1 }), TypeError);
});

test("presence never claims speaking once playback has stopped", () => {
  assert.equal(speechStreamPresenceActivity("speaking"), "speaking");
  for (const s of ["idle", "interrupted", "done", "error"])
    assert.equal(speechStreamPresenceActivity(s), "idle");
  assert.throws(() => speechStreamPresenceActivity("bogus"), TypeError);
});

test("listen label: speaking reads Stop, interrupted reads Replay, everything else Listen", () => {
  assert.deepEqual(speechListenLabel({ speaking: true, streamState: "speaking", isStreamMessage: true }),
    { label: "Stop", sign: "stop", ariaLabel: "Stop speaking", interrupted: false });
  const replay = speechListenLabel({ speaking: false, streamState: "interrupted", isStreamMessage: true });
  assert.equal(replay.label, "Replay");
  assert.equal(replay.interrupted, true);
  assert.match(replay.ariaLabel, /from the start/);
  // An interrupted partial on ANOTHER message must not relabel this one.
  assert.equal(speechListenLabel({ streamState: "interrupted", isStreamMessage: false }).label, "Listen");
  for (const s of ["idle", "done", "error"])
    assert.equal(speechListenLabel({ streamState: s, isStreamMessage: true }).label, "Listen");
  assert.throws(() => speechListenLabel({ streamState: "bogus" }), TypeError);
  assert.throws(() => speechListenLabel({ speaking: "yes" }), TypeError);
});

test("wiring: renderMessages labels Listen from the stream layer, interrupted stamped", () => {
  const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.ok(appJs.includes("speechListenLabel({speaking,streamState:state.speechStream,isStreamMessage:state.speechMessage===m})"),
    "renderMessages does not take its Listen label from speechListenLabel");
  assert.ok(appJs.includes('listen.dataset.speechInterrupted="true"'),
    "an interrupted message is not stamped for styling/queries");
});

test("budgets are recorded as targets, in the board's numbers", () => {
  assert.equal(SPEECH_STREAM_BUDGETS.warmFirstAudioMsDesktop, 500);
  assert.equal(SPEECH_STREAM_BUDGETS.warmFirstAudioMsPhone, 900);
});

test("slice 2 wiring: app.js drives answer speech from the stream layer", () => {
  const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.ok(appJs.includes('from "./speech-stream.mjs"'), "app.js does not import the speech-stream layer");
  const start = appJs.slice(appJs.indexOf("function startSpeechStream"),
    appJs.indexOf("function interruptSpeech"));
  assert.ok(start.includes('speechChunkPlan({text:m.content,gatePassed:true,persona:"athena"})'),
    "startSpeechStream does not plan gate-passed Athena text");
  assert.ok(start.includes("nextSpeechChunk(state.speechPlan,state.speechIndex)") || appJs.includes("nextSpeechChunk(state.speechPlan,state.speechIndex)"),
    "the chunk queue is not advanced through nextSpeechChunk");
  assert.ok(start.includes('"owner_replay"'), "an interrupted answer has no explicit owner-replay path");
  assert.ok(appJs.includes("dataset.goddessPresence=speechStreamPresenceActivity(state.speechStream)"),
    "renderSpeechStream does not stamp the goddess presence from the stream state");
});

test("slice 2 wiring: both speak entry points go through the one plan", () => {
  const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  const toggle = appJs.slice(appJs.indexOf("function toggleSpeak"),
    appJs.indexOf("function stopSpeech"));
  assert.ok(toggle.includes("startSpeechStream(m)"), "Listen does not use the stream plan");
  const auto = appJs.slice(appJs.indexOf('state.voice.autoSpeak&&mode==="athena"'));
  assert.ok(auto.slice(0, 400).includes("startSpeechStream(reply)"),
    "auto-speak does not use the stream plan");
});

test("slice 2 wiring: barge-in is hooked to owner speech and to the stop click", () => {
  const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  const interrupt = appJs.slice(appJs.indexOf("function interruptSpeech"),
    appJs.indexOf("function toggleSpeak"));
  assert.ok(interrupt.includes("speechBargeIn({spokenChunks:state.speechIndex"),
    "interruptSpeech does not take the barge-in decision");
  assert.ok(interrupt.includes("neuralPlayer?.stop()"), "interruptSpeech does not stop Kokoro synthesis");
  const toggleVoiceIn = appJs.slice(appJs.indexOf("function toggleVoiceIn"),
    appJs.indexOf("function receiveVoiceTranscript"));
  assert.ok(toggleVoiceIn.includes('interruptSpeech("barge_in")'),
    "starting voice-in while Athena speaks is not a barge-in");
  assert.ok(toggleVoiceIn.indexOf("voiceInEngineChoice") < toggleVoiceIn.indexOf('interruptSpeech("barge_in")'),
    "barge-in must not fire when the engine gate refuses capture");
});

test("an unbroken astral run chunks on whole characters, losing none", () => {
  const text = "a" + "\u{1D54F}".repeat(200);
  const plan = speechChunkPlan({ text, ...PASSED });
  assert.equal(plan.speakable, true);
  assert.ok(plan.chunks.length > 1);
  for (const chunk of plan.chunks) {
    assert.equal(chunk.text.isWellFormed(), true, "a chunk carries half a character");
    assert.ok(chunk.text.length <= MAX_CHUNK_CHARS);
  }
  // The cut moves back a unit; the character is spoken in the next
  // chunk, never dropped.
  assert.equal(plan.chunks.map(c => c.text).join(""), text);
});
