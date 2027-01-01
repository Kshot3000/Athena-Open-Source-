import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FIRST_CHUNK_CHARS, MAX_CHUNK_CHARS, SPEECH_STREAM_BUDGETS, createGrowingPlan, nextSpeechChunk, speechBargeIn, spokenLength,
  speechChunkPlan, speechListenLabel, speechStreamPresenceActivity, speechStreamTransition,
  learnPace, freshPace,
} from "../ui/speech-stream.mjs";
import { speechText } from "../ui/voice.mjs";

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

test("a short gate-passed answer is said in order, and her first sentence is made first", () => {
  const plan = speechChunkPlan({
    text: "The build is green. All 606 app tests pass! Shall I open the report?",
    ...PASSED,
  });
  assert.equal(plan.speakable, true);
  // SOONER-HEARD-1: making all three took twice as long before the first sound.
  assert.deepEqual(plan.chunks.map(c => c.text), ["The build is green.", "All 606 app tests pass!", "Shall I open the report?"]);
  assert.deepEqual(plan.chunks.map(c => c.final), [false, false, true]);
  assert.equal(speechChunkPlan({ text: "All is well. Shall I open the report?", ...PASSED }).chunks.length, 1, "two that are quick to make are one piece");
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

// FIRST-GAP-1
test("after a short beginning the next passage is short enough to be ready in time", () => {
  const chunks = text => speechChunkPlan({ text, ...PASSED }).chunks.map(c => c.text);
  // "No." is said in under half a second, and nothing can be made in that time: the first part of the next sentence comes along (OWN-PACE-1).
  assert.deepEqual(chunks("No. Bleach and ammonia must never be mixed, because together they give off chloramine gas, which burns the eyes and the lungs and can kill in a closed room. Open the windows and leave the room."),
    ["No. Bleach and ammonia must never be mixed,", "because together they give off chloramine gas, which burns the eyes and the lungs and can kill in a closed room.", "Open the windows and leave the room."]);
  assert.deepEqual(chunks("This is very likely a scam. The message wants you to act fast, asks for payment in gift cards, and comes from an address that does not belong to the company it names, which are the three most common signs of fraud."),
    ["This is very likely a scam.", "The message wants you to act fast, asks for payment in gift cards,", "and comes from an address that does not belong to the company it names, which are the three most common signs of fraud."]);
  // A sentence with no place for a breath is said whole: it is never cut inside a thought.
  assert.deepEqual(chunks("Yes. Rice can be reheated once if it was cooled within an hour and kept in the fridge."),
    ["Yes.", "Rice can be reheated once if it was cooled within an hour and kept in the fridge."]);
  // A whole answer with a long first sentence begins with its first part, as a streamed one does.
  assert.deepEqual(chunks("If your dog ate chocolate, call your vet or a pet poison line right away, because the amount that harms a dog depends on its weight and on how dark the chocolate was. Do not wait for signs."),
    ["If your dog ate chocolate, call your vet or a pet poison line right away,", "because the amount that harms a dog depends on its weight and on how dark the chocolate was. Do not wait for signs."]);
  // An ordinary beginning is as it was: a short first passage, then ever longer ones.
  assert.deepEqual(chunks("The sky is blue. Sunlight is scattered by the air. Blue light is scattered most. So we see blue from every side. At sunset the light travels through more air, and the blue is scattered away, which leaves red and orange.").map(c => c.length), [50, 61, 106]);
});
// OWN-PACE-1
test("on a computer that takes longer to make her voice, the passages after a short beginning are shorter", t => {
  t.after(freshPace);
  const text = "That is a good idea for the weekend. Put the beans in cold water tonight, and the rice goes in tomorrow once they are soft, which takes about an hour. Then it is done.";
  const chunks = () => speechChunkPlan({ text, ...PASSED }).chunks.map(c => c.text);
  const quick = chunks();
  for (let i = 0; i < 6; i++) learnPace("a passage of forty letters or there about", 3.5, 2.7);
  const slow = chunks();
  assert.ok(slow[1].length < quick[1].length, JSON.stringify([quick, slow]));
  assert.equal(slow.join(" "), quick.join(" "));
  freshPace();
  // What can't be measured changes nothing: a word alone, no sound, a clock that stands still.
  for (const bad of [["No.", 9, 1], ["a passage of forty letters or there about", 9, NaN], ["a passage of forty letters or there about", 0, 2], [undefined, 1, 1]]) learnPace(...bad);
  assert.deepEqual(chunks(), quick);
});
test("a long list is broken at a comma only when she would be silent for long, and never inside brackets", () => {
  const long = speechChunkPlan({ text: "Is it only the back? Call 911 for weak legs, no feeling between the legs, trouble peeing or holding it, chest pain, or a hard fall from a ladder or a roof.", ...PASSED }).chunks.map(c => c.text);
  assert.ok(long.length > 2 && long[1].endsWith(","), JSON.stringify(long));
});
// STUCK-MARK-1
test("a sign that stays a sign does not keep her silent until the whole answer is written", () => {
  const rest = " It works well for most people who try it at home. You can do it in an evening with a few simple tools.".repeat(3);
  for (const first of ["Cook it for ~20 minutes until it is soft inside.", "C# is a language made by Microsoft for many things.", "Write \"Dear [your name], thank you for the eggs\" on top.",
    "If the number is < 5 you are fine and can stop there.", "The file my_report_final.txt is the one to open first.", "Rule #1 is to keep it simple and to keep it short."]) {
    const growing = createGrowingPlan(), written = first + rest;
    assert.equal(growing.feed(written.slice(0, 160)), 1, first);
    assert.equal(growing.finish(written), true, first);
    assert.equal(growing.plan.chunks.map(c => c.text).join(" "), speechText(written).text, first);
  }
  // What the next words can still change waits: an open link, struck words, a table without its line of dashes.
  for (const open of ["Look at [the page. It has everything you need on it", "This is ~~an old sentence that stands here. It goes on", "Here is the week as I would do it:\n\n| Day | What |\n"])
    assert.equal(createGrowingPlan().feed(open), 0, open);
  const week = "Here is the week as I would do it:\n\n| Day | What |\n| --- | --- |\n| Monday | Rest |\n| Tuesday | A long walk |\n\nThat leaves room for more.";
  for (let step = 1; step < 9; step++) {
    const growing = createGrowingPlan();
    for (let at = 1; at < week.length; at += step) growing.feed(week.slice(0, at));
    assert.equal(growing.finish(week), true, `in steps of ${step}`);
  }
});
// SOONER-HEARD-1
test("a figure counts for as long as it takes to say", () => {
  assert.equal(spokenLength("The sky is blue."), 16);
  assert.ok(spokenLength("About 238,855 miles") > 50);
  assert.ok(spokenLength("in 1969") < 30, "a year is said as two numbers");
  const first = text => speechChunkPlan({ text, ...PASSED }).chunks[0].text;
  assert.equal(first("The moon is about 238,855 miles away, which is some 384,400 kilometers. It moves a little further every year."), "The moon is about 238,855 miles away,");
  assert.equal(first("Bread rises because yeast eats the sugars in the dough, producing a gas that gets trapped in it."), "Bread rises because yeast eats the sugars in the dough,");
  assert.equal(first("You will need flour, baking powder and warm milk before you can begin with the dough."), "You will need flour, baking powder and warm milk before you can begin with the dough.", "a list is no place for a breath");
});
test("every word is said once and in order, whatever the pace", () => {
  const texts = [
    "No. Never. It is not safe, and it is not legal, which is why no shop will sell it to you; ask a pharmacist instead. Yes, really.",
    "Sure! Here is the plan: first we pack, then we drive to the lake, and when we arrive we put up the tent before it gets dark, because the path is hard to find at night. After that we cook. Then we sleep. In the morning we swim, if the water is warm enough, and we come home on Sunday (or on Monday, if it rains).",
    "OK. " + "This sentence has no comma and no other place for a breath and it goes on and on for a very long time without ever stopping to rest until it is far beyond what one passage can hold so it must be cut somewhere. ".repeat(2),
    "Hi. A B C D. 1, 2, 3 and 4 are numbers; 5 is one too: so is 6. The U.S. and the U.K. are countries, etc. (and so on). Done!",
  ];
  for (const text of texts) {
    const plan = speechChunkPlan({ text, ...PASSED });
    assert.equal(plan.chunks.map(c => c.text).join(" "), speechText(text).text);
    for (const chunk of plan.chunks) assert.ok(chunk.text.length <= MAX_CHUNK_CHARS && chunk.text.trim() === chunk.text && chunk.text, chunk.text);
    assert.deepEqual(plan.chunks.map(c => [c.index, c.final]), plan.chunks.map((_, i) => [i, i === plan.chunks.length - 1]));
  }
});

test("a dot inside a name or after a short form is no sentence break", () => {
  const chunks = text => speechChunkPlan({ text, ...PASSED }).chunks.map(c => c.text).join(" | ");
  assert.equal(chunks("Without a TV channel: TimesSquareNYC.org streams the whole evening for free. Then sleep."),
    "Without a TV channel: TimesSquareNYC.org streams the whole evening for free. | Then sleep.");
  assert.equal(chunks("Read consumerfinance.gov and open report.pdf, then tell me what both of them say about it. Thanks."),
    "Read consumerfinance.gov and open report.pdf, | then tell me what both of them say about it. Thanks.");
  assert.equal(chunks("Add 1 tsp. salt and 2 tbsp. sugar to the bowl and stir until it is all smooth and shiny. Done."),
    "Add 1 tsp. salt and 2 tbsp. sugar to the bowl and stir until it is all smooth and shiny. | Done.");
  assert.equal(chunks("Santa comes on Dec. 24 and then the tree stays until some day in Jan. when you take it down. Fine."),
    "Santa comes on Dec. 24 and then the tree stays until some day in Jan. when you take it down. | Fine.");
  // A full stop that ends a sentence still does, also with no space after it.
  assert.equal(chunks("That was the whole of it and there is nothing more to say about it for now.End of it, as far as I can tell."),
    "That was the whole of it and there is nothing more to say about it for now. | End of it, as far as I can tell.");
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
    "First, Check the build and read the full report before you decide anything.",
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
  // The line names Replay only where that button is: under an answer in the chat on the screen.
  assert.equal(plan.reason, "She stopped speaking. Press Replay to hear it from the start.");
  assert.equal(speechBargeIn({ spokenChunks: 1, totalChunks: 4, canReplay: false }).reason, "She stopped speaking.");
  const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(appJs, /const canReplay=event==="barge_in"&&\$\("olympus"\)\.dataset\.view==="chat"&&!!current\(\)\?\.messages\.includes\(m\);/);
  // REPLAY-LINE-2: the line goes when its chat leaves the screen, by a new chat or by the home screen.
  assert.match(appJs, /replayLine=canReplay\?decision\.reason:"";/);
  assert.match(appJs, /function selectConversation\(thread\)\{\n  stopSpeech\(\);\n  if\(state\.editing\)cancelEdit\(false\);\n  leftChat\(\);/);
  assert.match(appJs, /if\(replayLine&&\$\("olympus"\)\.dataset\.view!=="chat"\)leftChat\(\);/);
  // A line that leaves after a moment is known by what was written, not by what the page shows: in another language the page shows its translation.
  assert.match(appJs, /const infoBriefly = message => \{ info\(message\); const line = hintNow; setTimeout\(\(\) => \{ if \(hintNow === line\) info\(""\); \}, 8000\); \};/);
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
  assert.ok(appJs.includes("speechListenLabel({speaking,streamState:state.speechStream,isStreamMessage:state.speechMessage===m,left:state.speechLeft>0})"),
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
  assert.ok(start.includes('speechChunkPlan({text:herWords(m),gatePassed:true,persona:"athena",from})'),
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
  const auto = appJs.slice(appJs.indexOf("}else if(answersAloud(mode)){"));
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

// SPEAK-EARLY-1: she reads while she is still writing.
const LONG_ANSWER = "Birds find their way in **three** ways. First, they watch the sun and the stars. Second, they feel the pull of the [magnetic field](https://example.org), like a compass.\n\n## What young birds do\n\n1. They follow the older ones. They learn the coast.\n2. They remember a smell or two, e.g. the sea.\n\nIt cost 3.5 million dollars to find out, and Dr. Smith wrote it down. ".repeat(3);
/** Feeds the answer a few letters at a time; she is always hungry unless `ahead` says otherwise. */
function written(answer, { step = 7, ahead = () => 0 } = {}) {
  const growing = createGrowingPlan(), at = [];
  for (let end = step; end < answer.length; end += step) if (growing.feed(answer.slice(0, end), ahead(growing.plan))) at.push(end);
  return { growing, at };
}
const spoken = plan => plan.chunks.map(chunk => chunk.text).join(" ");

test("a growing plan says exactly the words of the finished answer, once and in order", () => {
  for (const step of [1, 3, 7, 40, 200]) for (const ahead of [() => 0, () => 1]) {
    const { growing, at } = written(LONG_ANSWER, { step, ahead }), early = growing.plan.chunks.length;
    if (step < 200) assert.ok(early >= 2 && at[0] < 200, `step ${step}: ${early} passages, first after ${at[0]} letters`);
    assert.equal(growing.finish(LONG_ANSWER), true);
    assert.equal(spoken(growing.plan), spoken(speechChunkPlan({ text: LONG_ANSWER, gatePassed: true })), `step ${step}`);
    assert.ok(growing.plan.chunks.every((chunk, i) => chunk.index === i && chunk.text.length <= MAX_CHUNK_CHARS)); assert.equal(growing.plan.open, false);
    assert.doesNotMatch(spoken(growing.plan), /[*#[\]]|https/);
  }
});

test("the newest sentence waits, and so does one whose markup is still open", () => {
  const growing = createGrowingPlan();
  assert.equal(growing.feed("Birds use the sun to find their way home"), 0); assert.equal(growing.feed("Birds use the sun to find their way home."), 0);
  assert.equal(growing.feed("Birds use the sun to find their way home. And"), 1); assert.equal(growing.plan.chunks[0].text, "Birds use the sun to find their way home.");
  const open = createGrowingPlan();
  assert.equal(open.feed("[Watch the sun when you travel. Then the stars. They"), 0); assert.equal(open.feed("[Watch the sun when you travel. Then the stars.](https://example.org) They"), 1);
  assert.equal(createGrowingPlan().feed("Sure! Here"), 0, "one short word would leave a gap after it");
});

test("code is not read out while it is being written", () => {
  const growing = createGrowingPlan(), answer = "Here is a small program for your list. It prints every name.\n\n```js\nfor (const name of names) print(name). Then stop. Now\n```\n\nRun it once. That is all.";
  for (let end = 5; end < answer.length; end += 5) growing.feed(answer.slice(0, end));
  assert.equal(growing.finish(answer), true); assert.equal(spoken(growing.plan), "Here is a small program for your list. It prints every name. code block omitted. Run it once. That is all.");
});

test("with enough to say she waits for a fuller passage", () => {
  const growing = createGrowingPlan(), text = "Birds use the sun to find their way home. They do. It works";
  assert.equal(growing.feed(text), 1); assert.equal(growing.plan.chunks[0].text, "Birds use the sun to find their way home. They do.");
  assert.equal(growing.feed(text + " well. So", 1), 0); assert.equal(growing.feed(text + " well. So", 0), 1); assert.equal(growing.plan.chunks[1].text, "It works well.");
});

test("an answer that begins otherwise than planned is refused, and nothing is added", () => {
  const { growing } = written(LONG_ANSWER), before = growing.plan.chunks.length;
  assert.equal(growing.finish("I have not done that yet, so nothing has changed."), false); assert.equal(growing.plan.chunks.length, before); assert.equal(growing.feed(LONG_ANSWER), 0, "closed");
  const dropped = written(LONG_ANSWER).growing, planned = dropped.plan.chunks.length; dropped.close();
  assert.equal(dropped.feed(LONG_ANSWER), 0); assert.equal(nextSpeechChunk(dropped.plan, planned), null);
});

test("an answer longer than she reads aloud ends where it always did", () => {
  const long = "This sentence is one of very many in a long answer. ".repeat(300), { growing } = written(long, { step: 300 });
  assert.equal(growing.finish(long), true); assert.equal(spoken(growing.plan), spoken(speechChunkPlan({ text: long, gatePassed: true })));
});

// TABLE-ALOUD-1: a table arrives a few letters at a time. The row being written has
// empty places; read early they were "blank", and then she began the answer again.
test("a table that is still being written is never read with empty places", () => {
  const tables = [
    "Here are the two side by side, as you asked.\n\n| Feature | Small car | Van |\n| :--- | :--- | :--- |\n| **Seats** | Four | Seven |\n| **Parking** | Easy in town | Needs a wide space |\n\nPick the van only if you need the seats.",
    "The week looks like this, and it is a light one.\n\nDay | Work | Minutes\n--|--|--\nMonday | Walk | 30\nFriday | Swim | 45\n\nRest on the other days.",
    "These are the prices that I found for you today.\n\n| Item | Price |\n|---|---|\n| Milk | 2 dollars |\n| Eggs | 3 dollars |",
  ];
  for (const table of tables) for (const step of [1, 3, 8]) {
    const growing = createGrowingPlan();
    for (let at = step; at < table.length; at += step) growing.feed(table.slice(0, at), 0);
    const early = growing.plan.chunks.map(chunk => chunk.text).join(" ");
    assert.doesNotMatch(early, /blank/, `read early, ${step} letters at a time: ${early}`);
    assert.ok(early.length > 30, "she does begin before the table is finished");
    assert.equal(growing.finish(table), true, `the finished answer goes on from what she read early: ${early}`);
    assert.equal(growing.plan.chunks.map(chunk => chunk.text).join(" "), speechText(table).text, "every word once");
  }
});

test("a full stop after a bracket or a quote is kept, and a bracket in mid sentence is no sentence end", () => {
  const passages = text => speechChunkPlan({ text, gatePassed: true, persona: "athena" }).chunks.map(chunk => chunk.text);
  for (const text of [
    "It varies by brand (Samsung, Pixel, etc.). If you have a document, share it.",
    "Phones of many makers (Samsung, Pixel, etc.) are good. Pick one that fits your hand.",
    'He said "go." Then he left (quickly). And that was it.',
    'She asked "why?". Nobody knew [not even he].',
  ]) assert.equal(passages(text).join(" "), text, "every sign she was given is in what she says");
  const growing = createGrowingPlan();
  growing.feed("Phones of many makers (Samsung, Pixel, etc.) are good for this and that. Pick one that fits. Then", 0);
  assert.deepEqual(growing.plan.chunks.map(chunk => chunk.text), ["Phones of many makers (Samsung, Pixel, etc.) are good for this and that."]);
});

// SPEAK-SOONER-1: a long first sentence kept her silent until its last word was
// written and all of it was made into sound. She begins with its first part.
test("she begins with the first part of a long sentence, where a speaker takes a breath", () => {
  const first = text => { const growing = createGrowingPlan(); growing.feed(text); return growing.plan.chunks.map(chunk => chunk.text); };
  // Before a joining word, after the opening part of a sentence, at a colon. The sentence is still being written.
  assert.deepEqual(first("The sky appears blue because sunlight scatters off the air, with shorter waves scat"), ["The sky appears blue because sunlight scatters off the air,"]);
  assert.deepEqual(first("If your dog ate chocolate today, call your vet at once or"), ["If your dog ate chocolate today,"]);
  assert.deepEqual(first("Here is how you can think about all of it: if a candy bar co"), ["Here is how you can think about all of it:"]);
  // Not until a few words stand behind the breath, and not after a few words only.
  assert.deepEqual(first("Birds find their way home in three ways, and"), []);
  assert.deepEqual(first("Sure, and here is what I would do if I"), []);
  // Not in a row of things, between two describing words, or before a figure.
  for (const whole of [
    "First, move the car to a flat, safe place away from the traffic and",
    "The flu brings a sudden high fever, body aches, tiredness and a cough that",
    "Lincoln was born on the morning of February 12, 1809 in a small log cabin",
    "In the spring of that long and cold year, 1809 was",
  ]) assert.deepEqual(first(whole), [], whole);
  // A first sentence that is short enough is said whole, as it always was.
  assert.deepEqual(first("Birds use the sun to find their way home, and the stars. And"), ["Birds use the sun to find their way home, and the stars."]);
  // Nor is a sentence cut for its last few words.
  const tail = "Birds find their way home over many thousands of miles of open blue water, and so on.";
  assert.deepEqual(first(`${tail} Next`), [tail]);
});

test("after her first part the rest of the sentence follows on its own, and every word is said once", () => {
  const answer = "Birds find their way home in three ways, and they use all of them together on one long flight over the sea. They watch the sun by day. They watch the stars by night, which is harder than it sounds to us. That is all.";
  for (const step of [1, 2, 5, 11]) for (const ahead of [0, 1]) {
    const growing = createGrowingPlan();
    for (let end = step; end < answer.length; end += step) growing.feed(answer.slice(0, end), growing.plan.chunks.length ? ahead : 0);
    const early = growing.plan.chunks.map(chunk => chunk.text);
    assert.deepEqual(early.slice(0, 2), ["Birds find their way home in three ways,", "and they use all of them together on one long flight over the sea."], `step ${step}`);
    // With more to say she is given whole sentences: no second breath in the middle of one.
    assert.ok(!early.slice(2).some(text => text.endsWith(",")), `step ${step}, ahead ${ahead}: ${early}`);
    assert.equal(growing.finish(answer), true); assert.equal(spoken(growing.plan), answer);
  }
  // Fallen silent because the writing is slow, she takes the next part as soon as it is there.
  const slow = createGrowingPlan();
  slow.feed("Birds find their way home in three ways, and they use all of them. They watch"); slow.feed("Birds find their way home in three ways, and they use all of them. They watch", 0, true);
  const draft = "Birds find their way home in three ways, and they use all of them. They watch the stars by night for many hours, which is harder than";
  assert.equal(slow.feed(draft, 0, false), 0, "while she still speaks, the sentence may end in time");
  assert.equal(slow.feed(draft, 0, true), 1); assert.equal(slow.plan.chunks.at(-1).text, "They watch the stars by night for many hours,");
  // The finished answer goes on differently after her first part: it is read from its start, as before.
  const other = createGrowingPlan(); other.feed("If your dog ate chocolate today, call your vet at once or");
  assert.equal(other.finish("If your dog ate chocolate today or yesterday, do not wait."), false);
});

test("a short form caught half written is no end of a sentence", () => {
  const answer = "Prices rise a little every year, and that is what the word means. Sources: National Bureau of Economic Research, U.S. Bureau of Labor Statistics.";
  for (const step of [1, 2, 3]) {
    const growing = createGrowingPlan();
    for (let end = step; end < answer.length; end += step) growing.feed(answer.slice(0, end));
    assert.ok(growing.plan.chunks.every(chunk => !/U\.$/.test(chunk.text)), growing.plan.chunks.map(chunk => chunk.text).join(" | "));
    assert.equal(growing.finish(answer), true, "the finished answer begins as she read it early"); assert.equal(spoken(growing.plan), answer);
  }
});
