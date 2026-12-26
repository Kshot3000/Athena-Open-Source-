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
