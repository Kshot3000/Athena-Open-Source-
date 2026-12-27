// VOICE-NOTES-1: what a recording is, what is cut stays out, and only somebody
// who wants to record gets the page.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { peakLevel, LIMITS, PEAKS, RECORDINGS_KEY, clock, fileNameOf, kept, lengthOf, parseRecorderRequest, past, readRecordings, recorderAnswer, tidyCuts, titleOf, wordsOf } from "../ui/recorder-source.mjs";
import { createHeights, createStretches, partsAsPcm, rateFor, wavOf } from "../ui/recorder-sound.mjs";
import { createRecordings } from "../ui/recorder-store.mjs";
import { STAYS_HERE } from "../ui/locked-backup.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { loadNoise, lower, raise } from "../ui/noise.mjs";
import { cleanRate, cleanSound, hasVoice, heightsOf, liftFor, piecesOf, wavAround } from "../ui/recorder-clean.mjs";
import { routeOf } from "./everyday/route.mjs";

test("cuts are put in order and joined, and what is left is counted", () => {
  assert.deepEqual(tidyCuts([[8, 9], [2, 4], [3, 5], [9, 30], [6, 6], ["x", 1], null], 10), [[2, 5], [8, 10]]);
  const cuts = [[2, 5], [8, 10]]; assert.deepEqual(kept(cuts, 0, 10), [[0, 2], [5, 8]]); assert.deepEqual(kept(cuts, 3, 9), [[5, 8]]); assert.deepEqual(kept(cuts, 2, 5), []); assert.deepEqual(kept([], 1, 2), [[1, 2]]);
  assert.equal(lengthOf(cuts, 0, 10), 5); assert.equal(lengthOf(cuts, 0, 6), 3); assert.deepEqual([1, 2, 4.5, 5, 8, 9.9].map(at => past(cuts, at)), [1, 5, 5, 5, 10, 10]);
  assert.deepEqual([0, 75, 3700, 59.99].map(clock), ["0:00", "1:15", "1:01:40", "0:59"]);
});
test("the list survives damage, and nothing in it is trusted", () => {
  assert.deepEqual(readRecordings("{"), []); assert.deepEqual(readRecordings(null), []);
  const got = readRecordings(JSON.stringify({ recordings: [{ id: "a1", at: 5, seconds: 4, name: "  A \n name ", cuts: [[1, 9]] }, { id: "../b", at: 1 }, { id: "a1", at: 6 }, { id: "c", at: "now" }, { id: "d", at: 1, seconds: -4, first: 7, cuts: "no" }] }));
  assert.deepEqual(got, [{ id: "a1", name: "A name", first: "", at: 5, seconds: 4, cuts: [[1, 4]] }, { id: "d", name: "", first: "", at: 1, seconds: 0, cuts: [] }]);
});
test("a recording is called by its name, or by how it begins", () => {
  assert.equal(titleOf({ name: "Ideas", first: "Buy milk" }), "Ideas"); assert.equal(titleOf({ name: "", first: "Buy milk." }), "Buy milk"); assert.equal(titleOf({ name: "", first: "Buy milk and eggs, and call Sam, before the shop closes" }), "Buy milk and eggs, and call Sam…"); assert.equal(titleOf({ name: "", first: "" }), "");
  assert.equal(fileNameOf("Call: Sam / Ana?", "wav"), "Call Sam Ana.wav"); assert.equal(fileNameOf("Buy milk…", "txt"), "Buy milk.txt"); assert.equal(fileNameOf("...", "wav"), "Recording.wav"); assert.equal(fileNameOf("December 26, 3:10 PM", "wav"), "December 26, 3 10 PM.wav");
  assert.equal(wordsOf([{ text: "One." }, { text: null }, { text: "" }, { text: "Two." }]), "One.\nTwo.");
});
test("the list is kept, changed and forgotten", async () => {
  const kept = new Map(), gone = [], storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) }, sounds = { remove: async id => { gone.push(id); }, tidy: async keep => { gone.push([...keep()]); } }, list = createRecordings({ storage, sounds });
  const one = list.add({ name: "One" }), two = list.add({}); assert.deepEqual(list.all().map(({ id }) => id), [two.id, one.id]); assert.equal(list.change(one.id, { seconds: 10, cuts: [[4, 5], [1, 2]] }), true); assert.equal(list.change("nobody", {}), false);
  const again = createRecordings({ storage, sounds }); assert.deepEqual(again.find(one.id).cuts, [[1, 2], [4, 5]]); assert.equal(countKept(KEPT.find(({ id }) => id === "recordings"), storage), 2); await again.remove(two.id); assert.deepEqual(gone, [two.id]); assert.equal(again.all().length, 1);
  again.forget(); assert.equal(kept.has(RECORDINGS_KEY), false); assert.deepEqual(gone.at(-1), []);
  const full = createRecordings({ storage: { getItem: () => null, setItem() { throw new Error("full"); }, removeItem() {} }, sounds }); assert.equal(full.add({}), null); assert.equal(full.all().length, 0);
});
const tone = (seconds, loud) => Float32Array.from({ length: seconds * 16000 }, (_, i) => loud * Math.sin(i / 8));
const inBlocks = (sound, add) => { for (let at = 0; at < sound.length; at += 512) add(sound.subarray(at, at + 512)); };
test("what is said is cut into stretches that know their place", () => {
  const heard = [], cutter = createStretches(part => heard.push(part), 100), sound = new Float32Array(16000 * 9); sound.set(tone(2, .3), 16000); sound.set(tone(1, .3), 16000 * 6); inBlocks(sound, block => cutter.add(block)); cutter.rest();
  assert.equal(heard.length, 2); for (const [nr, from, to] of [[0, 101, 103], [1, 106, 107]]) { assert.ok(heard[nr].t <= from && heard[nr].t > from - .6, `begins ${heard[nr].t}`); assert.ok(heard[nr].end >= to && heard[nr].end < to + .6, `ends ${heard[nr].end}`); assert.equal(heard[nr].audio.length % 2, 0); }
  const long = [], talk = createStretches(part => long.push(part)); inBlocks(tone(70, .3), block => talk.add(block)); talk.rest(); assert.ok(long.length >= 3 && long.every(({ audio }) => audio.length / 32000 <= 29), "never longer than her hearing takes"); for (let nr = 1; nr < long.length; nr++) assert.ok(long[nr].t >= long[nr - 1].end - 1e-9);
  const none = []; const quiet = createStretches(part => none.push(part)); inBlocks(new Float32Array(16000 * 40), block => quiet.add(block)); quiet.rest(); assert.deepEqual(none, []);
});
test("the heights follow the sound, also over a long one", () => {
  const heights = createHeights(); inBlocks(tone(2, .5), block => heights.add(block)); inBlocks(new Float32Array(16000 * 100), block => heights.add(block)); assert.equal(heights.many, 102 * PEAKS); assert.ok(heights.all.slice(0, 2 * PEAKS).every(high => Math.abs(high - 128) < 3)); assert.equal(heights.all.at(-1), 0); assert.equal(heights.last(5).length, 5);
});
test("a saved file holds only the parts that were kept", () => {
  const rate = 1000, sound = Float32Array.from({ length: 10000 }, (_, i) => i >= 3000 && i < 5000 ? .9 : .1), file = wavOf(sound, kept([[3, 5]], 0, 10), rate), view = new DataView(file.buffer), text = at => String.fromCharCode(...file.slice(at, at + 4));
  assert.deepEqual([text(0), text(8), text(36)], ["RIFF", "WAVE", "data"]); assert.equal(view.getUint32(4, true), file.length - 8); assert.equal(view.getUint32(24, true), rate); assert.equal(view.getUint32(40, true), 16000); assert.equal(file.length, 44 + 16000);
  for (let at = 44; at < file.length; at += 2) assert.ok(view.getInt16(at, true) < .11 * 32767, "nothing of what was cut"); assert.ok(view.getInt16(44 + 5998, true) < 800, "the join is soft");
  assert.equal(partsAsPcm(sound, [[0, 1], [5, 6]], rate).length, 4000); assert.deepEqual([60, 28 * 60, 45 * 60, LIMITS.minutes * 60].map(rateFor), [24000, 24000, 11025, 11025]); assert.ok(LIMITS.minutes * 60 * 11025 * 2 < 80 * 1024 * 1024);
});
test("asked for in plain words", () => {
  for (const [ask, wish] of [["record a voice note", { do: "record" }], ["Hey Athena, can you record a voice memo?", { do: "record" }], ["Record a voice memo called Shopping Ideas", { do: "record", name: "Shopping Ideas" }], ["make a new recording", { do: "record" }], ["record my voice", { do: "record" }], ["start recording", { do: "record" }], ["record myself", { do: "record" }], ["I want to record something", { do: "record" }], ["take a quick voice note please", { do: "record" }],
    ["voice recorder", { do: "open" }], ["open the voice recorder", { do: "open" }], ["show me my voice memos", { do: "open" }], ["my recordings", { do: "open" }], ["play my last recording", { do: "last" }], ["play back my latest voice memo", { do: "last" }], ["transcribe this voice message", { do: "file" }], ["turn this audio file into text", { do: "file" }], ["transcribe an audio file for me", { do: "file" }], ["write down this whatsapp voice message", { do: "file" }],
    ["graba una nota de voz", { do: "record" }], ["enregistre une note vocale", { do: "record" }], ["nimm eine Sprachnotiz auf", { do: "record" }], ["registra una nota vocale", { do: "record" }], ["grave uma nota de voz", { do: "record" }], ["öffne den Sprachrekorder", { do: "open" }], ["mes enregistrements", { do: "open" }]]) assert.deepEqual(parseRecorderRequest(ask), wish, ask);
  for (const ask of ["record the meeting", "who invented the voice recorder", "record my screen", "what is the world record for running", "take a note", "make a note to call Sam", "play a recording of rain", "record that I spent 12 dollars", "record my weight as 80", "send a voice message to Sam", "how do I record a voice memo on my iphone", "start recording my spending", "play my music", "record", "recorder sheet music", "transcribe the meeting", "make a video"]) assert.equal(parseRecorderRequest(ask), null, ask);
  for (const [ask, way] of [["record a voice note", "recorder"], ["open the voice recorder", "recorder"], ["take me to my voice memos", "recorder"], ["record the meeting", "meeting"], ["voice settings", null], ["record that I drank 2 glasses of water", "track"]]) if (way) assert.equal(routeOf(ask), way, ask);
});
test("every answer and every text is there in five languages, and a child has none of it", async () => {
  for (const code of ["es", "fr", "de", "it", "pt"]) { const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const wish of ["record", "open", "last", "file"]) assert.notEqual(say(recorderAnswer({ do: wish })), recorderAnswer({ do: wish }), `${code}: ${wish}`); }
  assert.equal(CHILD_SCREENS.includes("nav-recorder"), false); assert.equal(STAYS_HERE.includes(RECORDINGS_KEY), true, "a list without its sounds is no use in a backup");
});
test("the program that draws it is the one that was checked", () => {
  const folder = new URL("../ui/vendor/wavesurfer/", import.meta.url), { project, files } = JSON.parse(readFileSync(new URL("manifest.json", folder), "utf8")); assert.equal(project, "wavesurfer.js 8.1.6"); assert.deepEqual(Object.keys(files), ["wavesurfer.mjs", "regions.mjs", "LICENSE"]);
  for (const [name, wanted] of Object.entries(files)) assert.equal(createHash("sha256").update(readFileSync(new URL(name, folder))).digest("hex"), wanted, name); assert.match(readFileSync(new URL("LICENSE", folder), "utf8"), /^BSD 3-Clause License/);
});

test("the meter shows sample peaks without calling silence clipping", () => {
  assert.deepEqual(peakLevel([]), { peak: 0, text: "−∞ dB", full: false });
  assert.equal(peakLevel([3, 128, 1]).text, "-6 dB");
  assert.equal(peakLevel([254]).full, false);
  assert.deepEqual(peakLevel([0, 255, 0]), { peak: 1, text: "0 dB", full: true });
});

test("the sound wave goes on with motion off, as while another window is in front", () => {
  const code = readFileSync(new URL("../ui/recorder-view.mjs", import.meta.url), "utf8"), loop = code.slice(code.indexOf("function loop("), code.indexOf("// ---- one of them"));
  assert.match(loop, /roundRect/); assert.doesNotMatch(loop, /if \(!moving\) return|live\.hidden/);
});

// CLEAN-SOUND-1
const vendor = name => readFileSync(new URL(`../ui/vendor/rnnoise/${name}`, import.meta.url)), { sin, PI, sqrt } = Math;
const program = loadNoise(vendor("rnnoise.wasm"));
/** Something like a voice: a gliding buzz through two resonances, in syllables. */
const voiceLike = (seconds, rate) => { const out = new Float32Array(seconds * rate); let turn = 0; for (let i = 0; i < out.length; i++) { const at = i / rate, pitch = 130 + 25 * sin(at * 3), open = Math.max(0, sin(at * 2 * PI * 2.2)) * (at % 4 < 3 ? 1 : 0); turn += pitch / rate; let sum = 0; for (let k = 1; k < 24; k++) { const f = k * pitch; sum += sin(2 * PI * k * turn) * (1 / (1 + ((f - 600) / 180) ** 2) + .5 / (1 + ((f - 1500 - 300 * sin(at * 5)) / 220) ** 2) + .03); } out[i] = .12 * open * sum; } return out; };
const loud = (sound, from, to) => { let sum = 0; for (let i = from; i < to; i++) sum += sound[i] ** 2; return sqrt(sum / (to - from)); };
const hiss = (() => { let seed = 7; return () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff - 1; })();
/** The worker, without a thread. */
const inline = seen => () => { const own = { terminate() { seen.ended++; }, postMessage({ sound, rate, lead, tail }) { seen.asked++; void program.then(clean => setTimeout(() => own.onmessage({ data: { done: clean(sound, rate, { lead, tail }) } }))); } }; seen.made++; return own; };

test("sound goes up in rate and back and stays the same and in place", () => {
  const sound = Float32Array.from({ length: 2400 }, (_, i) => .5 * sin(i / 5) + .2 * sin(i / 2.1));
  for (const times of [2, 3]) { const back = lower(raise(sound, times), times, 0, sound.length); let off = 0; for (let i = 100; i < 2300; i++) off = Math.max(off, Math.abs(back[i] - sound[i])); assert.ok(off < .004, `${times}: ${off}`); }
});
test("the real RNNoise takes the hiss out, keeps the voice, and answers in place", async () => {
  const clean = await program, rate = 24000, voice = voiceLike(8, rate), noisy = voice.map(value => value + hiss() * .03), { sound, voice: spoken } = clean(noisy, rate);
  assert.equal(sound.length, noisy.length); const pause = [3.4 * rate, 3.9 * rate]; assert.ok(loud(sound, ...pause) < loud(noisy, ...pause) / 20, "the pause is quiet"); assert.ok(hasVoice(spoken.many / 48000, 8), "it hears a voice");
  const alone = clean(noisy.map(() => hiss() * .03), rate).voice.many / 48000; assert.equal(hasVoice(alone, 8), false, `hiss alone is no voice: ${alone}`); assert.deepEqual([[.5, 10], [.1, .4], [0, .4], [36, 3600], [80, 3600]].map(([spoken, all]) => hasVoice(spoken, all)), [true, true, false, false, true]);
  const talk = [4 * rate, 7 * rate], share = loud(sound, ...talk) / loud(voice, ...talk); assert.ok(share > .5 && share < 1.2, `the voice stays: ${share}`);
  const near = shift => { let sum = 0; for (let i = talk[0]; i < talk[1]; i++) sum += Math.abs(voice[i]) * Math.abs(sound[i + shift]); return sum; }; assert.ok(near(0) > near(240) && near(0) > near(-240), "nothing moved");
});
test("a long recording is cleaned in pieces and joined without a trace", async () => {
  assert.deepEqual(piecesOf(100, 24000), [{ at: 0, end: 100, from: 0, to: 100 }]); assert.deepEqual(piecesOf(0, 24000), []);
  for (const seconds of [15, 15.01, 31, 60.5]) { const many = seconds * 24000, all = piecesOf(many, 24000); assert.equal(all.at(-1).end, many); for (const [nr, one] of all.entries()) { assert.equal(one.at, nr * 360000); assert.ok(one.from <= one.at && one.to >= one.end && one.to <= many); if (nr) assert.equal(all[nr - 1].end, one.at + 480); } }
  const rate = 16000, sound = voiceLike(34, rate).map(value => value + hiss() * .02), seen = { made: 0, asked: 0, ended: 0 }, parts = [], { samples, spoken } = await cleanSound(sound, rate, { make: inline(seen), cores: 8, part: at => parts.push(at) }), clean = await program, one = clean(sound, rate);
  assert.deepEqual(seen, { made: 3, asked: 3, ended: 3 }); assert.equal(samples.length, sound.length); assert.equal(parts.at(-1), 1); assert.ok(hasVoice(spoken, 34));
  const lift = liftFor(one.voice); let wrong = 0, sum = 0; for (let i = 0; i < samples.length; i++) { wrong += (samples[i] / 32768 - one.sound[i] * lift) ** 2; sum += (one.sound[i] * lift) ** 2; } assert.ok(wrong < sum / 100, `pieces are as good as one: ${wrong / sum}`);
});
test("cleaning can be stopped, and says so when it fails", async () => {
  const seen = { made: 0, asked: 0, ended: 0 }, stop = new AbortController(), wait = cleanSound(new Float32Array(48000), 24000, { signal: stop.signal, make: () => ({ postMessage() {}, terminate() { seen.ended++; } }) }); stop.abort(); await assert.rejects(wait); assert.equal(seen.ended, 1);
  const bad = () => { const own = { terminate() {}, postMessage() { setTimeout(() => own.onmessage({ data: { failed: "No memory" } })); } }; return own; }; await assert.rejects(cleanSound(new Float32Array(480), 24000, { make: bad }), /No memory/);
});
test("a quiet voice comes up, a loud one stays", async () => {
  assert.equal(liftFor({ sum: 0, many: 0 }), 1); assert.equal(liftFor({ sum: .04 * 100, many: 100 }), 1); assert.ok(Math.abs(liftFor({ sum: .0025 * 100, many: 100 }) - 2) < .001); assert.equal(liftFor({ sum: 1e-8, many: 100 }), 4);
  assert.equal(cleanRate(60), 24000); assert.equal(cleanRate(3600), 16000);
  const samples = Int16Array.from({ length: 24000 }, (_, i) => i < 12000 ? 0 : 16384), heights = heightsOf(samples, 24000); assert.equal(heights.length, PEAKS); assert.deepEqual([heights[0], heights.at(-1)], [0, 128]);
  const file = wavAround(samples, 24000), bytes = new DataView(await file.arrayBuffer()); assert.equal(file.type, "audio/wav"); assert.equal(bytes.byteLength, 44 + 48000); assert.equal(bytes.getUint32(24, true), 24000); assert.equal(bytes.getInt16(44 + 47998, true), 16384);
});
test("asking for the noise to go opens the last recording, or asks for the file", () => {
  for (const ask of ["Take the noise out of my last recording", "remove the background noise from my recording", "clean up my voice memo", "Can you make my recording clearer?", "there's too much wind in my recording", "noise reduction", "quita el ruido de fondo de mi grabación", "enlève le bruit de mon enregistrement", "entferne das Rauschen aus meiner letzten Aufnahme", "togli il rumore dalla mia registrazione", "tira o ruído da minha gravação"]) { assert.deepEqual(parseRecorderRequest(ask), { do: "clean" }, ask); assert.equal(routeOf(ask), "recorder", ask); }
  for (const ask of ["Remove the noise from this voice message", "clean up this mp3", "get rid of the hiss in this audio file", "enhance this audio", "quita el ruido de este audio", "tira o ruído do áudio", "nimm das Rauschen aus der Sprachnachricht"]) assert.deepEqual(parseRecorderRequest(ask), { do: "cleanFile" }, ask);
  for (const ask of ["clean up my photos", "how do I reduce noise from my neighbors", "reduce the noise in the room", "clean the audio jack", "what is white noise", "make my voice louder"]) assert.equal(parseRecorderRequest(ask), null, ask);
  assert.match(recorderAnswer({ do: "clean" }), /last recording/); assert.match(recorderAnswer({ do: "clean" }, false), /no recording yet/);
  assert.equal(readRecordings(JSON.stringify({ recordings: [{ id: "a", at: 1, seconds: 2, clean: true }, { id: "b", at: 1, seconds: 2, clean: "yes" }] })).map(one => one.clean).join(), "true,");
});
test("RNNoise is the pinned one, with its licences, and its worker stays in the app", () => {
  const { files } = JSON.parse(vendor("manifest.json")); assert.deepEqual(Object.keys(files).sort(), ["LICENSE", "LICENSE-build", "rnnoise.wasm"]); for (const [name, sum] of Object.entries(files)) assert.equal(createHash("sha256").update(vendor(name)).digest("hex"), sum, name);
  assert.match(vendor("LICENSE").toString(), /Jean-Marc Valin[\s\S]*Redistribution and use/); assert.match(vendor("LICENSE-build").toString(), /Apache License/);
  const worker = readFileSync(new URL("../ui/noise-worker.mjs", import.meta.url), "utf8"); assert.ok(worker.indexOf("has no network access") < worker.indexOf("rnnoise.wasm")); for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "BroadcastChannel"]) assert.ok(worker.includes(`"${way}"`));
  assert.match(readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"), /## RNNoise /);
});
