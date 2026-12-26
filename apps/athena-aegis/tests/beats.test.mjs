// BEAT-MAKER-1: the words that start it, what sounds when, what stays in tune, what is kept, and where the sounds come from.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BARS, BEATS_KEY, KITS, MOODS, MOST_BEATS, NOTES, ROWS, STEPS, STYLES, barTime, cleanBeat, forget, isEmpty, keep, load, newBeat, noteName, soundsAt, stepTime, surprise, titleOf } from "../ui/beats-logic.mjs";
import { LENGTHS, layRounds, roundsFor, wavFile } from "../ui/beats-sound.mjs";
import { beatAnswer, hearBeats, parseBeatRequest } from "../ui/beats-source.mjs";
import { parseMetronomeRequest } from "../ui/metronome-source.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";

const read = file => readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8"), box = () => { const all = new Map(); return { getItem: key => all.get(key) ?? null, setItem: (key, value) => all.set(key, String(value)), removeItem: key => all.delete(key) }; };
/** The same "chance" every time. */
const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

test("plain words start it, with the style, the speed and the mood", () => {
  for (const [said, wish] of [["Make me a beat", {}], ["Athena, can you make me a beat?", {}], ["let's make a beat", {}], ["I want to make a trap beat", { style: "trap" }], ["make a lo-fi beat", { style: "lofi" }], ["make me a lofi hip hop beat", { style: "lofi" }], ["Make me a hip-hop beat at 95 bpm", { style: "hiphop", bpm: 95 }], ["create a 140 bpm drill beat", { style: "trap", bpm: 140 }], ["produce a techno track", { style: "house" }], ["make some house music", { style: "house" }], ["make a drum and bass beat", { style: "drumbass" }], ["drop me a funky beat", { style: "funk" }], ["make a sad beat", { mood: "longing" }], ["make a dark trap beat for my video", { style: "trap", mood: "dark" }], ["create a hip hop beat for me to rap to", { style: "hiphop" }], ["make me a beat to sing over", {}], ["make something", null], ["play me a reggaeton beat", { style: "reggaeton" }], ["a rock beat", { style: "rock" }], ["make a chill beat", { style: "lofi" }], ["make a slow lofi beat", { style: "lofi", bpm: 66 }], ["give me a disco beat", { style: "disco" }]]) assert.deepEqual(parseBeatRequest(said), wish && { make: true, ...wish }, said);
  for (const said of ["beat maker", "open the beat maker", "I need a drum machine", "make beats", "/beats"]) assert.deepEqual(parseBeatRequest(said), { look: true }, said);
  assert.deepEqual(parseBeatRequest("make a jazz beat"), { make: true, other: "jazz" }); assert.deepEqual(parseBeatRequest("make a beat at 400 bpm"), { make: true, limits: true });
});
test("in the app's other languages too", () => {
  for (const [said, style] of [["Mach mir einen Lo-Fi-Beat", "lofi"], ["Hazme un beat de trap", "trap"], ["Fais-moi un beat lofi", "lofi"], ["Fammi un beat house", "house"], ["Crie uma batida de funk", "funk"], ["Crea un beat rock", "rock"]]) assert.equal(parseBeatRequest(said)?.style, style, said);
});
test("what is about something else stays what it was", () => {
  for (const said of ["how do I make a beat", "beat the eggs", "can you beat me at chess", "make me a cake", "make a house", "make a rock garden", "make me a song", "write a rap song", "play some music", "play hip hop", "play house with my kids", "make music", "play lofi music", "what is a beat", "my heart skipped a beat", "make a dance", "build a house", "create a club", "make me laugh", "make rock candy", "make a beat up car", "give me a beat", "give me a beat at 90 bpm", "start a track", "play a beat at 90 bpm", "make a study plan", "house", "trap", "beats", "what beats a full house", "make me a playlist", "faire la musique"]) assert.equal(parseBeatRequest(said), null, said);
  assert.equal(parseMetronomeRequest("give me a beat at 90 bpm").bpm, 90); for (const said of ["make me a beat", "make a trap beat at 140 bpm"]) assert.equal(parseMetronomeRequest(said), null, said);
});
test("what is said while the page is open", () => {
  for (const [said, wish] of [["stop", { do: "stop" }], ["stop the beat", { do: "stop" }], ["play it again", { do: "go" }], ["surprise me", { do: "surprise" }], ["another one", { do: "surprise" }], ["undo", { do: "undo" }], ["save it", { do: "save" }], ["faster", { by: 10 }], ["a little slower", { by: -4 }], ["100 bpm", { bpm: 100 }], ["set it to 95", { bpm: 95 }], ["more swing", { swing: 15 }], ["make it sadder", { mood: "longing" }], ["mellow", { mood: "warm" }], ["no hi-hats", { off: ["hat"] }], ["take the bass away", { off: ["bass"] }], ["bring the bass back", { on: ["bass"] }], ["add a clap", { on: ["clap"] }], ["take the clap out", { off: ["clap"] }], ["without the melody", { off: ["tune"] }], ["club kit", { kit: "club" }], ["use the classic drums", { kit: "room" }], ["make it house", { make: true, style: "house" }], ["show the melody", { tab: "tune" }], ["make me a trap beat", { make: true, style: "trap" }]]) assert.deepEqual(hearBeats(said), wish, said);
  assert.equal(hearBeats("no drums").off.length, 6); for (const said of ["what time is it", "add milk to my list", "turn off the light", "no thanks", "take a photo", "remind me at 5", "make it a double"]) assert.equal(hearBeats(said), null, said);
});
test("what she answers is what the page came to", () => {
  assert.equal(beatAnswer({ make: true, style: "lofi" }, newBeat("lofi")), "Here is your beat: Lo-fi, 78 beats a minute. Press the squares to change it."); assert.match(beatAnswer({ make: true, other: "jazz" }, null), /^I have no jazz beat ready\./); assert.match(beatAnswer({ look: true }, null), /Pick a style/); assert.match(beatAnswer({ make: true, limits: true }, newBeat("rock")), /from 50 to 200 .* at 122\.$/);
});

test("every style is a whole beat, and nothing in it can sound wrong", () => {
  const white = new Set([0, 2, 4, 5, 7, 9, 11]);
  for (const id of Object.keys(STYLES)) {
    const beat = newBeat(id); assert.deepEqual(cleanBeat(JSON.parse(JSON.stringify(beat))), beat, `${id} is kept as it is`); for (const row of [...Object.values(beat.rows), ...beat.tune]) assert.match(row, /^[x.]{16}$/, id); assert.ok(beat.rows.kick.startsWith("x") && beat.rows.bass.includes("x") && beat.rows.chords.includes("x"), id);
    for (let bar = 0; bar < BARS; bar++) for (let step = 0; step < STEPS; step++) { const { bass, chord, tune } = soundsAt(beat, bar, step); for (const note of [bass?.note, ...(chord?.notes ?? []), ...tune.map(one => one.note)].filter(Boolean)) assert.ok(white.has(note % 12), `${id}: ${note}`); if (chord) assert.ok(chord.notes[0] >= 55 && chord.notes.at(-1) <= 66 && new Set(chord.notes).size === chord.notes.length, `${id}: ${chord.notes}`); if (bass) assert.ok(bass.note >= 28 && bass.note <= 40, `${id}: ${bass.note}`); }
  }
  for (const { bars } of Object.values(MOODS)) assert.equal(bars.length, BARS); assert.equal(NOTES.length, Object.keys(ROWS).length); assert.deepEqual(NOTES.map((_, nr) => noteName(nr)), ["E", "D", "C", "A", "G", "E", "D", "C"]); assert.equal(noteName(0, 1), "F"); assert.equal(isEmpty(newBeat()), true);
});
test("a surprise stays in the style and in tune, and its rhythm holds", () => {
  const seen = new Set(); for (let seed = 1; seed < 60; seed++) for (const id of Object.keys(STYLES)) { const next = surprise(newBeat(id), dice(seed * 7919)); assert.deepEqual(cleanBeat(next), next); assert.equal(next.style, id); assert.equal(next.rows.kick[0], "x"); assert.equal(next.rows.snare, newBeat(id).rows.snare); assert.ok(next.tune.join("").split("x").length > 2); assert.notEqual(next.mood, newBeat(id).mood); seen.add(JSON.stringify(next)); } assert.ok(seen.size > 500, `${seen.size} different ones`);
});
test("steps fall where they should, and swing only moves every second one", () => {
  const beat = { ...newBeat("house"), bpm: 120, swing: 0 }; assert.equal(barTime(beat), 2); assert.equal(stepTime(beat, 4), .5); beat.swing = 60; assert.equal(stepTime(beat, 4), .5); assert.ok(stepTime(beat, 5) > .625 && stepTime(beat, 5) < stepTime(beat, 6));
  for (const bpm of [50, 200]) for (let step = 1; step < STEPS; step++) assert.ok(stepTime({ bpm, swing: 60 }, step) > stepTime({ bpm, swing: 60 }, step - 1));
  const quiet = { ...newBeat("rock"), off: ["bass", "kick", "tune"] }, first = soundsAt(quiet, 0, 0); assert.equal(first.bass, null); assert.deepEqual(first.drums, ["hat"]); const held = soundsAt(newBeat("trap"), 0, 0); assert.equal(held.chord.steps, 16); assert.equal(held.bass.steps, 4);
});
test("beats are kept on the device, and what is no beat is left out", () => {
  const storage = box(), beats = [newBeat("lofi"), newBeat("trap"), newBeat("lofi"), newBeat()]; assert.equal(keep(storage, { beats, at: 2 }), true); assert.deepEqual(load(storage), { beats, at: 2 }); assert.deepEqual(beats.map(one => titleOf(beats, one)), ["Lo-fi", "Trap", "Lo-fi 2", "My beat"]);
  storage.setItem(BEATS_KEY, JSON.stringify({ at: 9, beats: [null, 3, { rows: { kick: "x<script>" }, bpm: 9000, kit: "constructor", mood: "toString", style: "__proto__", tune: "no", off: ["kick", "nothing"] }, ...Array(40).fill(newBeat("funk"))] })); const got = load(storage); assert.equal(got.beats.length, MOST_BEATS); assert.deepEqual([got.beats[0].bpm, got.beats[0].kit, got.beats[0].mood, got.beats[0].style, got.beats[0].rows.kick, got.beats[0].off], [200, "room", "happy", null, "................", ["kick"]]); storage.setItem(BEATS_KEY, "{"); assert.deepEqual(load(storage).beats, []); forget(storage); assert.equal(storage.getItem(BEATS_KEY), null);
  assert.equal(keep({ setItem() { throw new Error("full"); } }, { beats, at: 0 }), false); assert.match(read("privacy.mjs"), /athena\.beats\.v1/); assert.match(read("app.js"), /beats\(\)\{beatsView\.forget\(\);\}/); assert.ok(CHILD_SCREENS.includes("nav-beats")); assert.equal(Object.keys(KITS).length, 4);
});
test("the file is whole rounds, each ringing into the next, and never too loud", () => {
  const beat = { ...newBeat("house"), bpm: 120 }; assert.deepEqual(LENGTHS.map(({ seconds }) => roundsFor(beat, seconds)), [1, 4, 8, 15]);
  const [out] = layRounds([Float32Array.from([1, 0, 0, 0, .5, .5])], 4, 3); assert.equal(out.length, 14); assert.deepEqual([...out].map(n => Math.round(n / out[4] * 100) / 100), [.67, 0, 0, 0, 1, .33, 0, 0, 1, .33, 0, 0, .33, .33]); assert.ok(Math.abs(Math.max(...out) - .92) < 1e-6);
  const file = wavFile([Float32Array.from([0, 1]), Float32Array.from([-1, 2])], 44100), at = new DataView(file.buffer); assert.equal(String.fromCharCode(...file.slice(0, 4)), "RIFF"); assert.equal(file.length, 52); assert.equal(at.getUint16(22, true), 2); assert.equal(at.getUint32(28, true), 176400); assert.deepEqual([0, 1, 2, 3].map(nr => at.getInt16(44 + nr * 2, true)), [0, -32767, 32767, 32767]);
});
test("Tone.js is the pinned one, comes with its licence, and nothing is fetched or recorded", () => {
  const manifest = JSON.parse(read("vendor/tone/manifest.json")); assert.match(manifest.project, /^tone 15\.1\.22/); for (const [name, sum] of Object.entries(manifest.files)) assert.equal(createHash("sha256").update(readFileSync(new URL(`../ui/vendor/tone/${name}`, import.meta.url))).digest("hex"), sum, name);
  const licence = read("vendor/tone/LICENSE"); for (const holder of ["Yotam Mann", "Christoph Guttandin", "Microsoft", "Sebastian McKenzie"]) assert.match(licence, new RegExp(holder)); assert.match(readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"), /## Tone\.js/);
  for (const file of ["beats-view.mjs", "beats-sound.mjs", "beats-logic.mjs", "beats-source.mjs"]) assert.doesNotMatch(read(file), /https?:\/\/|fetch\(|localStorage|getUserMedia/, file); assert.doesNotMatch(read("index.html") + read("app.js"), /vendor\/tone/, "it loads when something is played");
});
