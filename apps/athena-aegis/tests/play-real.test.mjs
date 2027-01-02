// PLAY-REAL-1: instruments, tuner, metronome, beats, practice page, recorder and sheet music, asked about as people really do.
import test from "node:test";
import assert from "node:assert/strict";
import { SHAPED_GUITAR } from "../ui/instrument-source.mjs";
import { SHAPED, musicFacts } from "../ui/music-facts.mjs";
import { playReal } from "../ui/play-real.mjs";
import { metronomeAnswer, parseMetronomeRequest } from "../ui/metronome-source.mjs";

const beat = { bpm: 100, kit: "room", rows: { kick: "x...", cymbal: "x", wood: "x", chords: "x", hat: "x", clap: "x", bass: "x" }, off: [] };
const OPEN = {
  play: { on: "play", near: true, play: { kind: "piano", mode: "listen", tune: "canon", playing: true } },
  metronome: { on: "metronome", near: true, metronome: { bpm: 100, running: true } },
  tuner: { on: "tuner", near: true, tuner: { id: "guitar", listening: true } },
  beats: { on: "beats", near: true, beat: { beat, name: "Rock" } },
  practice: { on: "practice", near: true, practice: { ready: true, now: { speed: 100, steps: 0 } } },
  recorder: { on: "recorder", near: true, recording: { spoken: true, any: true } },
  songbook: { on: "songbook", near: true, songbook: { song: { id: "danny-boy", title: "Danny Boy", kind: "songs" } } },
};
const on = page => words => playReal(words, OPEN[page] ?? { on: "" });

test("every chord shape she gives holds the notes of its chord, and no others", () => {
  const OF = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, KINDS = { major: [0, 4, 7], minor: [0, 3, 7], seventh: [0, 4, 7, 10], "minor seventh": [0, 3, 7, 10], "major seventh": [0, 4, 7, 11] };
  const root = name => OF[name[0]] + ({ "♯": 1, "♭": -1 }[name[1]] ?? 0), GUITAR = [4, 9, 2, 7, 11, 4], UKULELE = [7, 0, 4, 9];
  const check = (name, base, kind, sounds) => {
    const want = new Set(KINDS[kind].map(step => (base + step) % 12 + (base + step < 0 ? 12 : 0))), got = new Set(sounds);
    assert.deepEqual([...got].filter(each => !want.has(each)), [], `${name} sounds a note that is not in it`);
    // The open C seventh of a guitar goes without its fifth everywhere.
    assert.deepEqual([...want].filter(each => !got.has(each)).filter(each => each !== (base + 7) % 12), [], `${name} lacks a note`);
  };
  let many = 0;
  for (const shapes of [SHAPED_GUITAR, SHAPED.EASIER]) for (const [name, frets] of Object.entries(shapes)) { const [base, ...kind] = name.split(" "), marks = frets.split(" "); many++;
    assert.equal(marks.length, 6, name); check(name, root(base), kind.join(" "), marks.map((fret, i) => fret === "x" ? null : (GUITAR[i] + Number(fret)) % 12).filter(each => each !== null)); }
  for (const [name, frets] of Object.entries(SHAPED.UKE)) { const [, base, minor, seventh] = /^([A-G][♯♭]?)(m?)(7?)$/.exec(name); many++; check(`ukulele ${name}`, root(base), seventh ? minor ? "minor seventh" : "seventh" : minor ? "minor" : "major", [...frets].map((fret, i) => (UKULELE[i] + Number(fret)) % 12)); }
  assert.ok(many > 50, `${many} shapes`);
});

test("scales, keys, chords, strings, pitches and signs are answered from rules, not from her model", () => {
  for (const [words, want] of [["what notes are in a D major scale", /D, E, F♯, G, A, B, C♯ and D\. It has 2 sharps/], ["c sharp minor scale", /C♯, D♯, E, F♯, G♯, A, B and C♯/], ["what chords are in the key of g", /G, Am, Bm, C, D, Em and F♯ dim/],
    ["how do i play an f chord on guitar", /\*\*1, 3, 3, 2, 1, 1\*\*/], ["ukulele c chord", /\*\*0, 0, 0, 3\*\*/], ["what are the strings on a violin", /\*\*G D A E\*\*/], ["what frequency is middle c", /261\.63 Hz/], ["what is 3/4 time", /three beats in every bar/], ["what does allegro mean", /fast and lively/]])
    assert.match(musicFacts(words)?.say ?? "", want, words);
  const chord = musicFacts("how do i play an f chord on guitar");
  assert.match(musicFacts("is there an easier one", chord.about).say, /F major seventh|x, x, 3, 2, 1/i, "a hard shape has an easier one");
  assert.match(musicFacts("what about the piano", chord.about).say, /F/, "the same chord on another instrument");
  for (const words of ["make a note", "a flat in the city", "set a timer for 3/4 of an hour", "what is the capital of France", "what is a good lease in C", "note to self"]) assert.equal(musicFacts(words), null, words);
});

test("the instruments: another one, slower, on the guitar, teach me that", () => {
  const say = on("play");
  for (const [words, want] of [["slower", { do: "slower" }], ["too fast", { do: "slower" }], ["start over", { do: "again" }], ["stop", { do: "stop" }], ["back to normal speed", { do: "usual" }]]) assert.equal(say(words)?.do, want.do, words);
  assert.deepEqual(say("on the guitar").play, { mode: "listen", tune: "canon", instrument: "guitar" });
  assert.deepEqual(say("teach me that one").play, { mode: "teach", tune: "canon", instrument: "piano" });
  assert.notEqual(say("another one").play.tune, "canon");
  assert.match(on("")("can you play the violin").say, /^I have no violin to play\..*cello/s);
  for (const words of ["play chess", "the kids are asleep", "what's the weather", "something for my toddler to eat", "close Athena", "well done"]) assert.equal(say(words), null, words);
});

test("the metronome: a number, a bar, and no timer taken for its own", () => {
  const say = on("metronome");
  assert.equal(say("make it 120").beat, "120 bpm"); assert.equal(say("make it 3/4").beat, "in 3/4"); assert.equal(on("")("keep time for me at 88"), "metronome 88");
  assert.equal(say("for 10 minutes").offer, "set a timer for 10 minutes", "a time is offered, not kept by itself");
  for (const words of ["set a timer for 10 minutes", "remind me in an hour", "I ran 5k in 25 minutes", "1/2", "What makes gravity stronger in one place than another?", "right now I am at work"]) assert.equal(say(words)?.say ?? say(words)?.beat ?? null, null, words);
  assert.match(metronomeAnswer(parseMetronomeRequest("metronome at 90 with eighth notes")), /90/);
});

test("the tuner: a string to hear, which one next, and another tuning", () => {
  const say = on("tuner");
  assert.equal(say("play the a string").tone, 45); assert.equal(say("drop d"), "tune my guitar to drop D"); assert.match(say("perfect").say, /^Good\. Pluck the next string/); assert.equal(say("done").do, "close");
  assert.equal(on("")("my guitar sounds off"), "tune my guitar"); assert.match(on("")("tune my piano").say, /piano tuner/);
  for (const words of ["what should i cook", "well done", "is it raining"]) assert.equal(say(words), null, words);
});

test("the beats: more bass, too much, another go", () => {
  const say = on("beats");
  assert.deepEqual(say("add more bass").beatsEach, ["add bass", "deep kit"]); assert.equal(say("i don't like it").beats, "surprise me"); assert.equal(say("stop").beats, "stop");
  // A thing the page does not know is left to the others: off says so.
  for (const words of ["put milk on my list", "get some sleep"]) assert.equal(say(words)?.off ?? true, true, words);
  for (const words of ["call it a day", "what's the weather", "rename this chat"]) assert.equal(say(words), null, words);
});

test("the recorder, the practice page and the sheet music", () => {
  const rec = on("recorder"), book = on("songbook"), song = on("practice");
  assert.equal(rec("again"), "play it"); assert.equal(rec("rename it to beach trip"), "rename it to beach trip"); assert.equal(rec("slower").do, "pace"); assert.equal(rec("delete the last one"), "delete the last recording");
  for (const words of ["call it a day", "rename this chat", "is the store open", "copy that"]) assert.equal(rec(words), null, words);
  assert.equal(playReal("open the second one", { ...OPEN.recorder, recording: { any: true, listed: true } }), null, "a list she just gave has its own second one");
  assert.match(book("can I play it on the violin").say, /^Yes\. .*a violin plays them as they stand\.$/); assert.match(book("can i play this on a trumpet").say, /another key/); assert.deepEqual(book("print it"), { press: "print it" }); assert.deepEqual(book("next one"), { next: 1 }); assert.match(book("that's too hard"), /^sheet music for /); assert.equal(book("play music"), null);
  assert.deepEqual(song("stop"), { song: "stop" }); assert.match(song("what key is it in").say, /100%/); assert.ok(song("and what percent of 7200 is that")?.maybe ?? true);
});

test("with no such page open, ordinary sentences pass by", () => {
  for (const words of ["make a note", "make a youtube video", "something for my toddler", "how do i do this", "i beat my brother at cards", "stop", "slower", "another one", "print it", "what about the beat generation", "she plays for the team", "the record was broken", "strings of lights for the porch", "can you tune in to the game", ""]) assert.equal(playReal(words, { on: "" }), null, words);
});

test("another page asked for right after the recorder is no recording", () => {
  const near = words => playReal(words, { ...OPEN.recorder, recording: { any: false } });
  assert.match(near("open the last one").say, /no recordings yet/);
  for (const words of ["open the teleprompter", "open the metronome", "open my calendar"]) assert.doesNotMatch(JSON.stringify(near(words) ?? ""), /no recordings/, words);
});
