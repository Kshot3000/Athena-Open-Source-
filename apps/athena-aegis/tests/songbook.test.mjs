// SHEET-MUSIC-1: the page opens for a song that is here and says so when it is
// not; every score can be drawn, adds up and has its words; and the drawing
// program is the one its makers published.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { routeOf } from "./everyday/route.mjs";
import { SONGS } from "../ui/songbook-list.mjs";
import { KINDS, barsInLine, barsOf, fieldOf, findSong, hasParts, letterOf, liftInto, parseSongRequest, parseSongbookRequest, reline, searchSongs, shape, songById, songOfDay, songbookAnswer, splitTunes, versesOf, wholesPerSecond } from "../ui/songbook-source.mjs";

const read = file => readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8"), vendor = "vendor/abcjs/";
const abcjs = (() => { const module = { exports: {} }; new Function("module", "exports", read(`${vendor}abcjs-basic-min.js`)).call(globalThis, module, module.exports); return module.exports; })();
const books = Object.fromEntries(["songs", "hymns"].map(file => [file, splitTunes(read(`assets/songbook/${file}.abc`))])), scoreOf = song => books[song.file].find(abc => fieldOf(abc, "X") === String(song.number));
/** Every note of the first voice with its length and its words. */
const notesOf = abc => { const [tune] = abcjs.parseOnly(abc); return { warnings: tune.warnings, tune, notes: tune.lines.flatMap(line => line.staff?.[0]?.voices[0] ?? []).filter(one => one.el_type === "note" && !one.rest).map(one => `${one.pitches.map(pitch => pitch.name)} ${one.duration} ${(one.lyric ?? []).map(word => word.syllable.trim()).join("|").replace(/\|+$/, "")}`) }; };

test("a song is found by its name, as people say it", () => {
  for (const [said, id] of [["show me the sheet music for Amazing Grace", "amazing-grace"], ["sheet music for oh come all ye faithful", "o-come-all-ye-faithful"], ["get me the notes to Ode to Joy", "ode-to-joy"], ["what are the words to Auld Lang Syne?", "auld-lang-syne"], ["lyrics to Silent Night", "silent-night"],
    ["the national anthem sheet music", "the-star-spangled-banner"], ["how does the melody of Greensleeves go", "what-child-is-this"], ["Athena, can you print the sheet music for Canon in D please", "canon-in-d"], ["amazing grace lyrics", "amazing-grace"]]) assert.deepEqual(parseSongbookRequest(said), { song: id }, said);
  for (const said of ["guitar chords for Amazing Grace", "guitar tabs for Amazing Grace", "amazing grace chords"]) assert.deepEqual(parseSongbookRequest(said), { song: "amazing-grace", guitar: true }, said);
  for (const said of ["sing Happy Birthday", "sing me happy birthday", "let's sing happy birthday together"]) assert.deepEqual(parseSongbookRequest(said), { song: "happy-birthday", play: true }, said);
  assert.deepEqual(parseSongbookRequest("christmas sheet music"), { song: "", kind: "christmas" }); assert.deepEqual(parseSongbookRequest("open the hymn book"), { song: "", kind: "hymns" }); assert.deepEqual(parseSongbookRequest("open the sheet music"), { song: "" });
  assert.deepEqual(parseSongRequest("play Joy to the World"), { song: "joy-to-the-world", play: true }); assert.deepEqual(parseSongRequest("play Joy to the World on the flute"), { song: "joy-to-the-world", play: true, instrument: "flute" });
});

test("a song that is not here is said to be missing, and only when sheet music was asked for", () => {
  const wish = parseSongbookRequest("sheet music for bohemian rhapsody"); assert.deepEqual(wish, { song: "", missing: "Bohemian Rhapsody" }); assert.match(songbookAnswer(wish), /don't have the sheet music for Bohemian Rhapsody/);
  for (const said of ["lyrics to bohemian rhapsody", "notes for the meeting", "show me my notes", "chords", "open sheets", "make a spreadsheet", "what's the score", "show me the score", "what's the score of the lakers game", "who wrote Amazing Grace", "the words of my father", "sing it", "sing", "write a song about my dog", "what is a melody", "words to live by", "print this sheet"]) assert.equal(parseSongbookRequest(said), null, said);
  for (const said of ["play music", "play chess", "play a song", "play it", "play my playlist"]) assert.equal(parseSongRequest(said), null, said);
});

test("the chat sends these to the right page", () => {
  for (const said of ["show me the sheet music for Amazing Grace", "open the sheet music", "go to sheet music", "open the hymnal"]) assert.equal(routeOf(said), "songbook", said);
  // The instruments and the owner's own music come first, and scores of games stay where they were.
  assert.equal(routeOf("play Joy to the World"), "song"); assert.equal(routeOf("play Silent Night"), "play"); assert.equal(routeOf("teach me Ode to Joy"), "play"); assert.equal(routeOf("play some music"), "music"); assert.equal(routeOf("show me the scores"), "now");
});

test("every answer names its song", () => {
  for (const song of SONGS) for (const wish of [{ song: song.id }, { song: song.id, play: true }, { song: song.id, guitar: true }]) assert.doesNotMatch(songbookAnswer(wish), /undefined|null|\?\./, song.id);
  assert.match(songbookAnswer({ song: "" }), new RegExp(String(SONGS.length)));
  assert.equal(songOfDay(new Date(2026, 11, 25)), "silent-night"); assert.equal(songOfDay(new Date(2026, 11, 31)), "auld-lang-syne"); assert.equal(songOfDay(new Date(2026, 5, 1)), "amazing-grace");
  for (const month of Array(12).keys()) assert.ok(songById(songOfDay(new Date(2026, month, 28))));
});

test("the list and the books are the same songs", () => {
  assert.equal(SONGS.length, books.songs.length + books.hymns.length); assert.equal(new Set(SONGS.map(song => song.id)).size, SONGS.length);
  for (const song of SONGS) { const abc = scoreOf(song); assert.ok(abc && KINDS[song.kind], song.id); assert.equal(findSong(song.title), song, song.title); assert.ok(searchSongs(song.title).includes(song), song.title); assert.ok(fieldOf(abc, "C") || fieldOf(abc, "O"), `${song.title} says who wrote it`); assert.ok(wholesPerSecond(abc) > .1 && wholesPerSecond(abc) < 2, song.title); }
  assert.equal(searchSongs("zzz").length, 0); assert.equal(searchSongs("").length, SONGS.length);
});

test("every score is read without a complaint, and those written here add up", () => {
  for (const song of SONGS) {
    const { warnings, tune, notes } = notesOf(scoreOf(song)); assert.equal(warnings, undefined, song.title); assert.ok(notes.length > 12, song.title);
    if (song.file !== "songs") continue;
    const [above, below] = fieldOf(scoreOf(song), "M").split("/").map(Number), full = above / below, bars = [0];
    for (const line of tune.lines) for (const one of line.staff?.[0]?.voices[0] ?? []) { if (one.el_type === "note") bars[bars.length - 1] += one.duration; else if (one.el_type === "bar" && bars.at(-1)) bars.push(0); }
    const whole = bars.filter(Boolean), short = whole.filter(bar => Math.abs(bar - full) > 1e-6); assert.ok(whole.every(bar => bar < full + 1e-6), `${song.title}: no bar is too long`);
    // Only a song that begins before its first bar has short ones, and two of them make one.
    assert.ok(short.length <= 4 && Math.abs(short.reduce((a, b) => a + b, 0) / full % 1) % 1 < 1e-6 || short.length <= 2, `${song.title}: ${short}`);
    if (/^w:/m.test(scoreOf(song))) assert.ok(notes.every(note => note.split(" ").length > 1), `${song.title}: a word under every note`);
  }
});

test("other lines on the page never change a note or a word", () => {
  for (const song of SONGS) for (const verse of ["all", 1]) for (const each of [1, 3]) { const one = shape(scoreOf(song), { all: false, verse }), again = notesOf(reline(one, each)); assert.equal(again.warnings, undefined, song.title); assert.deepEqual(again.notes, notesOf(one).notes, `${song.title}, ${each} bars in a line`); }
  assert.equal(barsInLine(9, 4), 3); assert.equal(barsInLine(8, 4), 4); assert.equal(barsOf("K:C\nCDEF | GABc |]"), 2);
});

test("verses and parts can be left out", () => {
  const abc = scoreOf(songById("amazing-grace")); assert.ok(hasParts(abc)); const verses = versesOf(abc); assert.ok(verses >= 3);
  const all = shape(abc), one = shape(abc, { all: false, verse: 1 }), none = shape(abc, { verse: "none" }); assert.match(all, /\[V:4\]/); assert.doesNotMatch(all, /^T:/m); assert.doesNotMatch(one, /V:/); assert.equal(versesOf(one), 1); assert.match(one, /maz/); assert.equal(versesOf(none), 0);
  assert.equal(notesOf(one).notes.length, notesOf(shape(abc, { all: false, verse: 2 })).notes.length);
});

test("speed, letters and the reach of an instrument", () => {
  assert.equal(wholesPerSecond("Q:1/4=120\nK:C"), .5); assert.equal(wholesPerSecond("Q:3/8=60\nK:C"), .375); assert.equal(wholesPerSecond("K:C"), 100 / 240);
  assert.equal(letterOf("F", 66), "F♯"); assert.equal(letterOf("B", 70), "B♭"); assert.equal(letterOf("c", 72), "C"); assert.equal(letterOf("C", 59), "C♭"); assert.equal(letterOf("z", 60), "");
  assert.equal(liftInto([40, 52], { low: 48, high: 84 }), 12); assert.equal(liftInto([60, 72], { low: 48, high: 84 }), 0); assert.equal(liftInto([84, 96], { low: 48, high: 84 }), -12);
});

test("the drawing program is the published one, with its licence, and fetches nothing", () => {
  const manifest = JSON.parse(read(`${vendor}manifest.json`)); assert.equal(manifest.project, "abcjs 6.7.3");
  for (const [file, sum] of Object.entries(manifest.files)) assert.equal(createHash("sha256").update(readFileSync(new URL(`../ui/${vendor}${file}`, import.meta.url))).digest("hex"), sum, file);
  assert.match(read(`${vendor}LICENSE.md`), /MIT/); const notices = readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"); assert.match(notices, /## abcjs/); assert.match(notices, /Open Hymnal/);
  // Its own player would load recordings from another site: the page plays with the app's instruments.
  const view = read("songbook-view.mjs"); assert.doesNotMatch(view, /https?:\/\/(?!www\.w3\.org)|CreateSynth|SynthController|loadMidi|localStorage/); assert.doesNotMatch(read("index.html"), /abcjs/); assert.doesNotMatch(read("app.js"), /abcjs/);
});

test("every song has its own thing before its name, and the file is there", async () => {
  const { tuneThing } = await import("../ui/tune-things.mjs"), { existsSync } = await import("node:fs"), { SONGS: songs } = await import("../ui/songbook-list.mjs");
  for (const song of songs) assert.ok(existsSync(new URL(`../ui/assets/${tuneThing(song)}.webp`, import.meta.url)), `${song.title}: ${tuneThing(song)}`);
  assert.equal(new Set(songs.slice(0, 29).map(tuneThing)).size, 29, "a song everyone knows shares its picture with no other");
  assert.equal(tuneThing({ id: "own-0", title: "Silent file", kind: "own" }), "tunes/hymnal");
});
