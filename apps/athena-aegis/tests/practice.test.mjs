// SLOW-SONG-1: the engine keeps pitch, speed and place apart, and the page's words, numbers and store.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PRACTICE_KEY, RATE, clock, createPractices, fileName, fineClock, fits, heights, keyWords, partOf, placeAfter, wavFile } from "../ui/practice-logic.mjs";
import { hearPractice, parsePracticeRequest, practiceAnswer } from "../ui/practice-source.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { held, loadStretch } from "../ui/stretch.mjs";
import { routeOf } from "./everyday/route.mjs";

const vendor = name => readFileSync(new URL(`../ui/vendor/stretch/${name}`, import.meta.url)), program = loadStretch(vendor("stretch.wasm")), LONG = 6;
/** Two channels, two tones, and a loud beginning to every second second. */
const tone = hertz => Float32Array.from({ length: RATE * LONG }, (_, i) => (i % (2 * RATE) < RATE ? .4 : .05) * Math.sin(2 * Math.PI * hertz * i / RATE)), song = { rate: RATE, channels: [tone(440), tone(660)] };
const all = (next, most = Infinity) => { const out = [[], []], at = []; for (let piece; out[0].length < most && (piece = next(4096));) { at.push(piece.at); piece.sound.forEach((row, nr) => out[nr].push(...row)); } return { out, at }; };
const pitch = samples => { let turns = -1, first = 0, last = 0; for (let i = 1; i < samples.length; i++) if (samples[i - 1] < 0 && samples[i] >= 0) { if (turns < 0) first = i; turns++; last = i; } return turns * RATE / (last - first); };
/** Where the sound first grows loud after `from`. */
const loudAt = (samples, from) => { for (let i = from; i < samples.length - 200; i += 40) if (Math.max(...samples.slice(i, i + 200)) > .22) return i; return -1; };

test("slower keeps the pitch, higher keeps the length, in both channels", async () => {
  const player = await program;
  for (const [speed, steps] of [[.5, 0], [.75, 0], [1.5, 0], [1, 12], [1, -5], [.6, 2]]) {
    const { out } = all(player(song, { speed, steps })), want = 2 ** (steps / 12), label = `${speed} ${steps}`; assert.ok(Math.abs(out[0].length / RATE - LONG / speed) < .1, label);
    for (const [nr, hertz] of [440, 660].entries()) assert.ok(Math.abs(pitch(out[nr].slice(4000, Math.round(RATE * .9 / speed))) - hertz * want) < hertz * .01, `${label}: ${pitch(out[nr].slice(4000, Math.round(RATE * .9 / speed)))}`);
    const second = loudAt(out[0], Math.round(1.4 * RATE / speed)) * speed / RATE; assert.ok(Math.abs(second - 2) < .06, `${label}: the third second begins at ${second}`);
  }
});
test("as recorded it is the recording, sample for sample", async () => {
  const { out, at } = all((await program)(song, { from: 1000 })); assert.equal(at[0], 1000); for (let i = 0; i < 50_000; i += 997) assert.equal(out[1][i], song.channels[1][1000 + i]);
  const round = all((await program)(song, { from: 500, part: [400, 2400] }), 9000); for (let i = 0; i < 8000; i += 131) assert.equal(round.out[0][i], song.channels[0][400 + (100 + i) % 2000]);
});
test("a part goes round and round and says where it is", async () => {
  const { at } = all((await program)(song, { speed: .5, from: RATE, part: [RATE, 1.5 * RATE] }), RATE * 4); assert.equal(at[0], RATE); assert.ok(at.every(place => place >= RATE && place < 1.5 * RATE)); assert.ok(at.filter((place, nr) => nr && place < at[nr - 1]).length >= 3);
  assert.equal(placeAfter(2, 3, .5, null), 3.5); assert.equal(placeAfter(2, 3, 1, [1, 4]), 2); assert.equal(placeAfter(2, 7, 1, [1, 4]), 3); assert.equal(held(.5), .5); assert.ok(held(3) <= 1 && held(-3) >= -1 && held(.9) < .9);
});
test("the program is the pinned one, with its licence, and cannot reach a network", () => {
  const { files } = JSON.parse(vendor("manifest.json")); assert.deepEqual(Object.keys(files).sort(), ["LICENSE", "stretch.wasm"]); for (const [name, sum] of Object.entries(files)) assert.equal(createHash("sha256").update(vendor(name)).digest("hex"), sum, name);
  assert.match(String(vendor("LICENSE")), /MIT License[\s\S]*Geraint Luff/); const worker = readFileSync(new URL("../ui/stretch-worker.mjs", import.meta.url), "utf8"); assert.ok(worker.indexOf("has no network access") < worker.indexOf("stretch.wasm"));
});
test("times, parts, keys and files", () => {
  assert.deepEqual([0, 59.9, 61, 600].map(clock), ["0:00", "0:59", "1:01", "10:00"]); assert.deepEqual([6.48, 59.96, 125].map(fineClock), ["0:06.5", "1:00.0", "2:05.0"]); assert.deepEqual([0, 1, -1, 5, -12].map(keyWords), ["As recorded", "1 half step higher", "1 half step lower", "5 half steps higher", "12 half steps lower"]);
  assert.deepEqual(partOf(8, 5, 100), [5, 8]); assert.deepEqual(partOf(5, 5.1, 100), [5, 5.5]); assert.deepEqual(partOf(99.9, 100, 100), [99.5, 100]); assert.equal(partOf(0, 100, 100), null); assert.equal(partOf(1, NaN, 9), null); assert.equal(partOf(0, .2, .3), null);
  assert.equal(fileName("AC/DC: Live?", 50, 0), "AC DC Live 50%.wav"); assert.equal(fileName("Song", 100, -2), "Song -2.wav"); assert.equal(fits(200, 2), 2); assert.equal(fits(700, 2), 1); assert.equal(fits(2000, 2), 0);
  const wav = wavFile(Int16Array.of(1, -2, 3, 4), 2, RATE), look = new DataView(wav.buffer); assert.equal(wav.length, 52); assert.deepEqual([look.getUint32(40, true), look.getUint16(22, true), look.getUint32(28, true), look.getInt16(46, true)], [8, 2, RATE * 4, -2]);
  const bars = heights([Float32Array.of(.1, .1, .5, -.5)], 2); assert.ok(Math.abs(bars[0] - .2) < 1e-6 && bars[1] === 1); assert.deepEqual([...heights([new Float32Array(8)], 2)], [0, 0]);
});
test("the settings of a song are kept, never one left as it was, and a broken store does no harm", () => {
  const map = new Map(), storage = { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }, one = createPractices(storage), kept = KEPT.find(({ id }) => id === "practice"); assert.deepEqual(kept.keys, [PRACTICE_KEY]);
  one.keep({ name: "A", length: 60, speed: 50, steps: -2, part: [4, 9] }); one.keep({ name: "B", length: 60, speed: 75, steps: 0, part: null }); assert.equal(countKept(kept, storage), 2); assert.deepEqual(createPractices(storage).find("A", 60.1), { name: "A", length: 60, speed: 50, steps: -2, part: [4, 9] }); assert.equal(one.find("A", 70), null);
  one.keep({ name: "A", length: 60, speed: 100, steps: 0, part: null }); assert.equal(countKept(kept, storage), 1); one.forget(); assert.equal(map.size, 0); for (let nr = 0; nr < 40; nr++) one.keep({ name: `S${nr}`, length: 9, speed: 50 }); assert.equal(one.all.length, 30); assert.equal(one.all[0].name, "S39");
  for (const broken of ["{", "null", '{"songs":[3,{"name":"x"},{"name":"y","length":9,"speed":"q","steps":99,"part":[1]}]}']) { map.set(PRACTICE_KEY, broken); assert.ok(createPractices(storage).all.every(row => row.speed === 100 && row.steps === 12 && row.part === null), broken); }
});
test("which sentences are about it", () => {
  for (const [said, want] of [["Slow down a song so I can learn it", { speed: 75 }], ["slow this song down without changing the pitch", { here: true, speed: 75 }], ["Can you slow down a song to 60%?", { speed: 60 }], ["slow a track down by 30 percent", { speed: 70 }], ["play my song at half speed", { speed: 50 }], ["play a song slower but keep the same pitch", { speed: 75 }], ["speed up a song", { speed: 125 }],
    ["change the key of a song", {}], ["transpose this song down 2 half steps", { here: true, steps: -2 }], ["transpose a song up a whole step", { steps: 2 }], ["raise the pitch of my song by three semitones", { steps: 3 }], ["lower the key of this song", { here: true, steps: -2 }], ["make this song higher", { here: true, steps: 2 }], ["play the song in a lower key", { steps: -2 }], ["shift a song down an octave", { steps: -12 }], ["slow down a song to 5%", null], ["slow down a song to 10%", { speed: 25, limits: true }],
    ["loop a part of a song", {}], ["I want to practice a guitar solo", {}], ["learn a song by ear", {}], ["mach das Lied langsamer", { speed: 75 }], ["pon la canción más lenta", { speed: 75 }], ["ralentis la chanson", { speed: 75 }], ["rallenta la canzone", { speed: 75 }], ["deixa a música mais lenta", { speed: 75 }]]) assert.deepEqual(parsePracticeRequest(said), want, said);
  for (const said of ["slow down", "talk slower", "how do I slow down a song", "play a slow song", "practice Spanish with me", "write a song", "play a song", "what key is this song in", "move this song to my playlist", "slow this down", "play something slower", "make a song", "repeat that", "loop this", "sing a song", "put a song on", ""]) assert.equal(parsePracticeRequest(said), null, said);
  assert.deepEqual(parsePracticeRequest("slow this down", { playing: true }), { here: true, speed: 75 }); assert.deepEqual(parsePracticeRequest("play it a bit slower so I can learn it", { playing: true }), { here: true, speed: 75 }); for (const said of ["slow down a song", "practice a song", "transpose this song up a step"]) assert.equal(routeOf(said), "practice", said);
});
test("what may be said while it plays", () => {
  for (const [said, want] of [["Pause.", { do: "stop" }], ["play", { do: "go" }], ["from the top", { do: "top" }], ["Athena, slower", { by: -10 }], ["a little faster", { by: 5 }], ["slow it down", { by: -10 }], ["half speed", { speed: 50 }], ["play it at 70 percent", { speed: 70 }], ["normal speed", { speed: 100 }], ["original key", { steps: 0 }], ["higher", { shift: 1 }], ["two half steps lower", { shift: -2 }], ["down a whole step", { shift: -2 }], ["start here", { do: "from" }], ["end here", { do: "to" }], ["loop that", { do: "loop" }], ["loop the last five seconds", { do: "loop", last: 5 }], ["whole song", { do: "whole" }], ["go back ten seconds", { jump: -10 }], ["back", { jump: -5 }], ["save it", { do: "save" }]]) assert.deepEqual(hearPractice(said), want, said);
  for (const said of ["what's the weather", "stop the timer", "faster than light", "back to chat", "go back", "turn it up", ""]) assert.equal(hearPractice(said), null, said);
});
test("she says what to do next and nothing she did not do", () => {
  assert.match(practiceAnswer({ speed: 50 }), /^Open your song here, and I play it at half speed/); assert.match(practiceAnswer({ steps: -2 }), /lower/); assert.match(practiceAnswer({ here: true, speed: 75 }, true), /^Here is your song/); assert.match(practiceAnswer({}), /practice page/); assert.match(practiceAnswer({ speed: 25, limits: true }), /25% to 150%/);
});
