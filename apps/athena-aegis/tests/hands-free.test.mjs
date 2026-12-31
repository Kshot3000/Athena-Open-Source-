import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { approvalAnswer, createHandsFree, hasName, isStop, judgeOver, saveWakeWord, wakeWordOn, withoutName } from "../ui/hands-free.mjs";
import { createEar, utteranceCollector } from "../ui/voice-capture.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const tick = () => new Promise(done => setTimeout(done, 5));

test("her name is found as the recognizer really writes it, near the start only", () => {
  // The misspellings are Whisper base.en's own, from noisy recordings.
  for (const said of ["Athena.", "Hey Athena, stop", "Asina what is the weather in Chicago?", "Osina", "a fina what is the weather in chicago", "Earthina", "Athina"])
    assert.ok(hasName(said), said);
  for (const said of ["", "Soon as the signal comes we shall push off", "I think so", "What is the weather in China?", "Athens is in Greece", "He has seen it", "Christina is here",
    "I was reading a long book yesterday about Athena"]) assert.ok(!hasName(said), said);
});

test("her name is taken off a request, and nothing else is", () => {
  assert.equal(withoutName("Hey, Athena, what time is it?"), "What time is it?");
  assert.equal(withoutName("Athena."), "");
  assert.equal(withoutName("red tiles on the shed. Athena, stop."), "Stop.");
  for (const kept of ["Tell me about Athena.", "What does Athena mean?", "What time is it, Athena?", "What time is it?"]) assert.equal(withoutName(kept), kept);
});

test("only a plain stop is a stop", () => {
  for (const said of ["Stop.", "Okay, stop!", "Never mind.", "That's enough", "stop talking please", "Be quiet."]) assert.ok(isStop(said), said);
  for (const said of ["Stop the music", "Remind me to stop at the shop", "Cancel the dentist reminder", ""]) assert.ok(!isStop(said), said);
});

test("over her voice: her echo and listening noises pass, real words cut in", () => {
  const saying = "Two things: water the garden and call the dentist.";
  assert.equal(judgeOver("water the garden and call", saying), "echo");
  assert.equal(judgeOver("Mm-hmm.", saying), "aside");
  assert.equal(judgeOver("Yeah, yeah.", saying), "aside");
  assert.equal(judgeOver("Thank you.", saying), "aside", "what the recognizer writes for a cough");
  assert.equal(judgeOver("", saying), "aside");
  assert.equal(judgeOver("a", saying, { ending: true }), "aside", "a scrap of sound, even at the end");
  assert.equal(judgeOver("the stock.", saying), "aside", "two stray words");
  assert.equal(judgeOver("Wait.", saying), "cut");
  assert.equal(judgeOver("Hold on", saying), "cut");
  assert.equal(judgeOver("Actually, when is it due?", saying), "cut");
  assert.equal(judgeOver("Stop", saying), "cut");
  assert.equal(judgeOver("Yes.", "Shall I set a reminder?", { ending: true }), "cut", "a yes to her last question");
  assert.equal(judgeOver("I am Athena", "I am Athena, your counsel."), "echo");
});

function rig({ says = "", hears = [], names = [] } = {}) {
  const log = [], fresh = { n: 0 }, host = {
    restart: async () => { fresh.n++; }, listen: async () => names.shift() ?? null, transcribe: async () => { const next = hears.shift(); if (next instanceof Error) throw next; return next ?? ""; },
    keepLast: ms => log.push(`keep ${ms}`), echo: () => log.push("echo"), saying: () => says, ending: () => false, soften: on => log.push(on ? "soft" : "full"),
    floor: () => log.push("floor"), words: text => log.push(`words:${text}`), lost: text => log.push(`lost:${text}`),
  };
  return { log, fresh, free: createHandsFree(host) };
}

test("a clear name takes the floor at once, and the rest of the sentence follows", async () => {
  const { log, free } = rig({ names: [null, "sure"], hears: ["Athena, what is the weather?"] });
  free.start("name");
  free.sound(1); free.sound(2); await tick();
  assert.deepEqual([log, free.busy], [["keep 2000", "floor"], true]);
  await free.utterance(3);
  assert.deepEqual([log.at(-1), free.busy], ["words:What is the weather?", false]);
});

test("each stretch of speech is listened to afresh", async () => {
  const { free, fresh } = rig();
  free.start("name");
  for (let i = 0; i < 2; i++) { free.speech(); free.sound(1); free.sound(2); await tick(); await free.utterance(3); }
  assert.equal(fresh.n, 2);
});

test("a false alarm never sends what was said in the room", async () => {
  const { log, free } = rig({ names: ["sure"], hears: ["He detailed the conversation at the Colosseum"] });
  free.start("name"); free.sound(1); await tick(); await free.utterance(2);
  assert.equal(log.at(-1), "words:");
});

test("an unclear name counts only when the words confirm it", async () => {
  const no = rig({ names: ["maybe"], hears: ["Soon as the signal comes"] });
  no.free.start("name"); no.free.sound(1); await tick(); await no.free.utterance(2);
  assert.deepEqual(no.log, ["keep 2000"]);
  const yes = rig({ names: ["maybe"], hears: ["Asina, stop"] });
  yes.free.start("name"); yes.free.sound(1); await tick(); await yes.free.utterance(2);
  assert.deepEqual(yes.log, ["keep 2000", "floor", "words:Stop"]);
});

test("without her name, talk in the room is never even written down", async () => {
  const { log, free } = rig({ hears: ["private words"] });
  free.start("name"); free.speech(); free.sound(1); free.early(2); await free.utterance(3);
  assert.deepEqual(log, []);
});

test("her own voice coming back softens her for a moment and never stops her", async () => {
  const { log, free } = rig({ says: "water the garden", hears: Array(9).fill("water the garden"), names: ["sure"] });
  free.start("over");
  for (let i = 0; i < 2; i++) { free.speech(); free.early(1); await free.utterance(2); }
  assert.deepEqual(log, ["soft", "echo", "full", "echo", "soft", "echo", "full", "echo"]);
  free.speech();
  assert.equal(log.length, 8, "after four echoes she stops reacting to sound");
  free.sound(3); await tick();
  assert.ok(log.includes("floor"), "but her name still works");
});

test("called over her voice, leftovers of her own sentence are not a request", async () => {
  for (const [heard, asked] of [["the", ""], ["water the garden", ""], ["Athena, stop", "Stop"], ["Tina stop", "stop"], ["Athena, when is it due?", "When is it due?"]]) {
    const { log, free } = rig({ says: "water the garden", hears: [heard], names: ["sure"] });
    free.start("over"); free.sound(1); await tick(); await free.utterance(2);
    assert.equal(log.at(-1), `words:${asked}`);
  }
});

test("she does not answer to her own name in her own sentence", async () => {
  const { log, free } = rig({ says: "I am Athena.", names: ["sure"] });
  free.start("over"); free.sound(1); await tick();
  assert.deepEqual(log, []);
});

test("cutting in stops her before the owner has finished the sentence", async () => {
  const { log, free } = rig({ says: "Two things to do", hears: ["Actually when is", "Actually, when is it due?"] });
  free.start("over"); free.speech(); free.early(1); await tick();
  assert.deepEqual(log, ["soft", "floor"]);
  await free.utterance(2);
  assert.equal(log.at(-1), "words:Actually, when is it due?");
});

test("speech that starts while the last is being judged is its own turn", async () => {
  let answer; const log = [];
  const free = createHandsFree({ listen: async pcm => pcm === "name" ? "sure" : "maybe", transcribe: audio => audio === "one" ? new Promise(done => { answer = done; }) : Promise.resolve("Athena, hello there"),
    keepLast() {}, echo() {}, saying: () => "", ending: () => false, soften() {}, floor: () => log.push("floor"), words: text => log.push(text), lost() {} });
  free.start("name"); free.sound("near"); const first = free.utterance("one"); await tick();
  free.sound("name"); await tick();
  answer("Athena, old words"); await first;
  assert.deepEqual(log, ["floor"], "the first one no longer has a say");
  await free.utterance("two");
  assert.deepEqual(log, ["floor", "Hello there"]);
});

test("stopping while words are worked out drops them; a failure is reported", async () => {
  const gone = rig({ names: ["sure"], hears: ["Athena, hello"] });
  gone.free.start("name"); gone.free.sound(1); await tick();
  const pending = gone.free.utterance(2); gone.free.start(null); await pending;
  assert.ok(!gone.log.some(line => line.startsWith("words")));
  const lost = rig({ names: ["sure"], hears: [new Error("broke")] });
  lost.free.start("name"); lost.free.sound(1); await tick(); await lost.free.utterance(2);
  assert.match(lost.log.at(-1), /^lost:.*broke/);
});

const block = level => Float32Array.from({ length: 512 }, (_, i) => i % 2 ? level : -level);
test("an endless collector starts over, never times out, and can forget its start", () => {
  const push = utteranceCollector({ endless: true }), seen = [];
  const feed = (level, ms) => { for (let at = 0; at < ms; at += 32) { const heard = push(block(level)); if (heard.event) seen.push([heard.event, heard.audio?.length / 32]); } };
  feed(0, 60000); feed(.1, 3000); push.keepLast(1000); feed(0, 1000); feed(.1, 600); feed(0, 1000);
  assert.deepEqual(seen.map(([event]) => event), ["speech", "early", "utterance", "speech", "utterance"]);
  assert.ok(seen[2][1] < 2000, `${seen[2][1]} ms kept`);
});

test("after an echo only something louder counts, until the owner has the floor", () => {
  const push = utteranceCollector({ endless: true });
  const feed = (level, ms) => { const seen = []; for (let at = 0; at < ms; at += 32) { const heard = push(block(level)); if (heard.event) seen.push(heard.event); } return seen; };
  assert.deepEqual(feed(.03, 600).concat(feed(0, 1000)), ["speech", "utterance"]);
  push.ignoreThisLoud();
  assert.deepEqual(feed(.03, 5000), []);
  assert.deepEqual(feed(.08, 600).concat(feed(0, 1000)), ["speech", "utterance"]);
  push.keepLast(2000);
  assert.deepEqual(feed(.03, 600).concat(feed(0, 1000)), ["utterance"], "her name was heard, so quiet words count again");
});

test("changing how the ear listens keeps the same microphone", async () => {
  const events = [], node = { connect() {} }; let asked = 0;
  const ear = createEar({ speech: () => events.push("speech"), sound: pcm => events.push(pcm.length), utterance: () => events.push(`utterance ${ear.active}`), timeout() {}, failed: text => events.push(text) }, {
    request: async () => { asked++; return { getTracks: () => [{ stop() {}, addEventListener() {} }] }; },
    makeContext: () => ({ resume: async () => {}, close: async () => {}, destination: {}, createScriptProcessor: () => node, createMediaStreamSource: () => ({ connect() {} }) }) });
  const say = (level, ms) => { for (let at = 0; at < ms; at += 32) node.onaudioprocess({ inputBuffer: { getChannelData: () => block(level) } }); };
  await ear.open("name");
  say(0, 2000);
  assert.deepEqual(events, [], "a quiet room is never passed on");
  say(.1, 600); say(0, 1000);
  assert.deepEqual([events[0], events.at(-1)], ["speech", "utterance true"]);
  const heard = events.slice(1, -1);
  assert.ok(heard.length > 5 && heard.every(bytes => bytes > 0));
  await ear.open("turn");
  assert.deepEqual([asked, ear.mode], [1, "turn"]);
  events.length = 0; say(.1, 600); say(0, 1000);
  assert.deepEqual([events, ear.mode], [["speech", "utterance false"], null]);
});

test("the wake word is off until the owner turns it on", () => {
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  assert.equal(wakeWordOn(storage), false);
  assert.equal(wakeWordOn(undefined), false);
  saveWakeWord(true, storage); assert.equal(wakeWordOn(storage), true);
  saveWakeWord(false, storage); assert.equal(wakeWordOn(storage), false);
});

test("a voice never approves, and spoken words still go through Aegis", () => {
  const app = read("../ui/app.js"), taken = app.slice(app.indexOf("async function takeFloorWords"), app.indexOf("function endSpokenTurn"));
  assert.ok(taken.indexOf("if(state.approval)return") > 0 && taken.indexOf("if(state.approval)return") < taken.indexOf("receiveVoiceTranscript(text,true)"));
  assert.ok(!/resolveApproval|sendMessage/.test(taken));
});

test("ANSWER-HER-1: a typed yes or no answers what she asks, a voice never does", () => {
  for (const said of ["yes", "Yes please!", "ok go ahead", "sure", "do it", "Sí", "oui", "ja bitte ja".slice(0, 2)]) assert.equal(approvalAnswer(said), true, said);
  for (const said of ["no", "No thanks.", "don't", "never mind", "not now", "nein danke"]) assert.equal(approvalAnswer(said), false, said);
  for (const said of ["yes but make it blue", "no make it blue", "what is it", "okay then what about lunch", ""]) assert.equal(approvalAnswer(said), null, said);
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /if\(state\.approval\)return again\("Answer the request on the screen first/);
  assert.match(app, /if\(asked\)resolveApproval\(false\);/);
});
