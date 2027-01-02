import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { INSTRUMENTS, TUNES, chordAnswer, chordName, fitsStrings, nearest, parsePlayRequest, playAnswer, readTune, toPhrase, tuneNotes } from "../ui/instrument-source.mjs";
import { choose, createGenie, createMind, goOn, keyOf, readWeights, toEvents, toNotes } from "../ui/instrument-minds.mjs";
import { plainView } from "../ui/everyday-asks.mjs";

const folder = new URL("../ui/assets/instruments/", import.meta.url), weights = file => { const b = readFileSync(new URL(file, folder)); return readWeights(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, dice = seed => () => (seed = seed * 48271 % 2147483647) / 2147483647;

test("asking for an instrument, a tune or a duet opens the right one", () => {
  for (const [text, mode, instrument, tune] of [["open the piano", "free", "piano", ""], ["Athena, can you show me the instruments?", "free", "", ""], ["I want to play the harp", "free", "harp", ""], ["let's play a duet", "duet", "", ""], ["let's jam on the guitar", "duet", "guitar", ""],
    ["teach me Ode to Joy", "teach", "", "ode"], ["how do I play Happy Birthday on the piano?", "teach", "piano", "birthday"], ["teach me the piano", "teach", "piano", "ode"], ["play Für Elise", "listen", "", "elise"], ["play twinkle twinkle little star on the harp", "listen", "harp", "twinkle"]])
    assert.deepEqual(parsePlayRequest(plainView(text)), { mode, instrument, tune }, text);
  for (const text of ["play some music", "play chess", "teach me Spanish", "who invented the piano", "what is a canon", "write a lullaby", "play a video", "remind me to play the piano at 5", "who wrote Jingle Bells", "sing me a lullaby"]) assert.equal(parsePlayRequest(plainView(text)), null, text);
  for (const { id } of TUNES) for (const mode of ["teach", "listen"]) assert.doesNotMatch(playAnswer({ mode, tune: id, instrument: "piano" }), /undefined|null/);
});

test("keys that sound together get the name a musician gives them", () => {
  for (const [name, ...pitches] of [["C major", 60, 64, 67], ["C major over E", 52, 60, 67], ["A minor", 57, 60, 64, 69], ["G seventh", 55, 59, 62, 65], ["C sixth", 48, 52, 55, 57], ["A minor seventh", 45, 48, 52, 55], ["B diminished", 59, 62, 65], ["F♯ minor", 54, 57, 61]]) assert.equal(chordName(pitches), name);
  for (const pitches of [[], [60], [60, 67], [60, 72, 84], [60, 61, 62]]) assert.equal(chordName(pitches), "", String(pitches));
});

test("every tune has as much under it as in it, and stays in reach", () => {
  assert.equal(TUNES.length, 15); for (const { id } of TUNES) { const { melody, under, long, underLong } = tuneNotes(id), all = melody.map(n => n.pitch); assert.equal(long, underLong, id); assert.ok(Math.min(...all) >= 55 && Math.max(...all) <= 81, id); assert.ok(under.every(n => n.pitch >= 33 && n.pitch <= 62), id); }
  assert.deepEqual(readTune("4c4 e 2g# - b3").notes, [{ pitch: 60, at: 0, long: 4 }, { pitch: 64, at: 4, long: 4 }, { pitch: 68, at: 8, long: 2 }, { pitch: 59, at: 12, long: 2 }]); assert.throws(() => readTune("4h")); assert.equal(fitsStrings("twinkle"), true); assert.equal(fitsStrings("elise"), false);
});

test("every recording an instrument names is there, and none is stretched far", () => {
  for (const { id, notes, low, high } of INSTRUMENTS) { assert.deepEqual(readdirSync(new URL(`${id}/`, folder)).map(f => parseInt(f)).sort((a, b) => a - b), [...notes], id); for (let p = low; p <= high; p++) assert.ok(Math.abs(nearest(notes, p) - p) <= (id === "xylophone" ? 7 : 3), `${id} ${p}`); }
  assert.ok(existsSync(new URL("melody.bin", folder)));
});

test("notes become the model's events and back", () => {
  const notes = [{ pitch: 60, at: 0, long: 2 }, { pitch: 64, at: 4, long: 4 }, { pitch: 67, at: 8, long: 8 }]; assert.deepEqual(toNotes(toEvents(notes, 16)), notes);
  assert.deepEqual(toNotes(toEvents([{ pitch: 60, at: 0, long: 4 }, { pitch: 67, at: 0, long: 4 }, { pitch: 20, at: 4, long: 4 }], 8)), [{ pitch: 67, at: 0, long: 4 }]);
  const phrase = toPhrase([{ pitch: 36, on: 10, off: 10.2 }, { pitch: 40, on: 10.5, off: 10.9 }], .125); assert.equal(phrase.shift, 24); assert.deepEqual(phrase.notes, [{ pitch: 60, at: 0, long: 2 }, { pitch: 64, at: 4, long: 3 }]); assert.equal(phrase.steps, 8); assert.equal(toPhrase([], .125), null);
});

test("she hears the key", () => {
  for (const [pitches, name] of [[[60, 64, 67, 72], "C"], [[67, 71, 74, 78, 79], "G"], [[65, 69, 70, 72, 65], "F"], [[62, 66, 69, 74], "D"]]) assert.equal(keyOf(pitches).name, name);
});

test("the melody model scores as Google's own does", () => {
  // From the float weights with NumPy: the best guess after each event of "Twinkle".
  const mind = createMind(weights("melody.bin")), hot = i => { const v = new Float32Array(38); v[i] = 1; return v; }; let scores; for (const e of [14, 0, 14, 0, 21, 0, 21, 0, 23, 0, 23, 0, 21, 0, 0, 1]) scores = mind.step(hot(e));
  const expected = [0.99, -11.37, -5.37, -9.74, -4.66, -7.74, -3.32, -1.00, -5.18, 0.70, -3.51, 1.59, -2.59, 0.09, 3.09, -2.82, 2.27, -2.04, 2.01, 2.55, -1.65, 2.61, -1.76, 2.28, -2.64, -0.67, 0.86, -5.74, -1.46, -6.33, -2.42, -3.27, -7.60, -3.57, -8.41, -5.06, -10.17, -8.05]; expected.forEach((v, i) => assert.ok(Math.abs(v - scores[i]) < .25, `${i}: ${scores[i]} for ${v}`));
});

test("her answer is new notes in the owner's key", async () => {
  const mind = createMind(weights("melody.bin")), heard = [60, 64, 67, 64, 65, 62].map((pitch, i) => ({ pitch, at: i * 2, long: 2 })), key = keyOf(heard.map(n => n.pitch)); let answers = 0;
  for (let seed = 1; seed <= 4; seed++) { const events = await goOn(mind, toEvents(heard, 16), 32, { scale: key.scale, random: dice(seed), rest: async () => {} }), notes = toNotes(events); assert.equal(events.length, 32); assert.ok(notes.every(n => key.scale.has(n.pitch % 12) && n.pitch >= 48 && n.pitch <= 83)); if (notes.length > 1) answers++; } assert.ok(answers >= 3);
});

test("easy keys go up when the buttons go up, and stay on the keys shown", () => {
  const genie = createGenie(weights("genie.bin")), keys = [0, 1, 2, 3, 4, 5, 6, 7].map((b, i) => genie.press(b, i * .3, { heat: 0, low: 27, high: 63, scale: new Set([0, 2, 4, 5, 7, 9, 11]) })); assert.ok(keys.every(k => k >= 27 && k <= 63 && ![1, 3, 6, 8, 10].includes((k + 21) % 12)), keys.join()); assert.ok(keys[7] > keys[0]); assert.ok(keys.filter((k, i) => i && k < keys[i - 1]).length <= 1, keys.join());
  assert.equal(choose([1, 5, 2], { heat: 0 }), 1); assert.equal(choose([1, 5, 2], { heat: 0, allow: i => i !== 1 }), 2); assert.equal(choose([1], { allow: () => false }), -1);
});
test("the notes of a chord are spelled as a musician spells them", () => {
  for (const [ask, notes] of [["how do I play a C chord", "C|E|G"], ["what notes are in an A flat minor chord", "A♭|C♭|E♭"], ["F sharp major chord", "F♯|A♯|C♯"], ["show me a G7 chord", "G|B|D|F"], ["Cmaj7 chord", "C|E|G|B"], ["B diminished chord", "B|D|F"], ["Bb major chord", "B♭|D|F"], ["how do I play an Em chord on guitar", "E|G|B"]]) {
    const said = chordAnswer(ask); assert.ok(said, ask); assert.equal([...said.split("chord is")[1].split(", played")[0].matchAll(/\*\*(.+?)\*\*/g)].map(hit => hit[1]).join("|"), notes, ask);
  }
  assert.match(chordAnswer("how do I play a C chord on guitar"), /\*\*x, 3, 2, 0, 1, 0\*\*/); assert.doesNotMatch(chordAnswer("C chord on the piano"), /guitar/);
  // Every shape on the neck sounds only notes of its chord.
  const open = [40, 45, 50, 55, 59, 64], names = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  for (const root of "CDEFGAB") for (const kind of ["", " minor", " seventh"]) { const said = chordAnswer(`${root}${kind} chord`), shape = /thinnest: \*\*([x\d ]+)\*\*/.exec(said)?.[1]; if (!shape) continue; const wanted = said.split(", played")[0].split("chord is")[1].replace(/B♭/g, "A♯").replace(/E♭/g, "D♯").replace(/A♭/g, "G♯").replace(/C♭/g, "B"); for (const [string, fret] of shape.split(" ").entries()) if (fret !== "x") assert.ok(wanted.includes(`**${names[(open[string] + Number(fret)) % 12]}**`), `${root}${kind} string ${string}`); }
  for (const text of ["play a song", "what is a chord", "play the chords of Let It Be", "a chord", "how do I play a C chord on the ukulele"]) assert.equal(chordAnswer(text), null, text);
});
