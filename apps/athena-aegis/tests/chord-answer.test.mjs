// CHORD-CARD-1: what is drawn of a chord is what her sentence says, and no letter of it is lost.
import assert from "node:assert/strict";
import test from "node:test";
import { gripOf, readChord, wholeName } from "../ui/chord-answer.mjs";
import { SHAPED_GUITAR, chordAnswer } from "../ui/instrument-source.mjs";
import { SHAPED, musicFacts } from "../ui/music-facts.mjs";

const said = answer => { const [first, second = ""] = answer.replaceAll("**", "").split("\n\n"), read = readChord(first, second); assert.ok(read, first); assert.equal(read.parts.map(({ text }) => text).join(""), first); return read; };
// What each open string sounds, E A D G B E and G C E A.
const sounds = (frets, strings) => new Set(frets.flatMap((fret, at) => fret === "x" ? [] : [(strings[at] + Number(fret)) % 12])), GUITAR = [4, 9, 2, 7, 11, 4], UKULELE = [7, 0, 4, 9];

test("the golden keys and the golden dots are the same chord", () => {
  for (const ask of ["what notes are in an A minor chord", "how do I play an F chord", "B flat chord", "how do I play a G7 chord", "what is an E major 7 chord"]) { const read = said(chordAnswer(ask)); assert.ok(read.notes.length >= 3, ask); assert.ok(read.frets, ask); for (const note of sounds(read.frets, GUITAR)) assert.ok(read.notes.includes(note), `${ask}: a string sounds ${note}`); }
  assert.deepEqual(said(chordAnswer("what notes are in an A minor chord")).notes, [9, 0, 4]); assert.equal(said(chordAnswer("E flat chord on piano")).frets, undefined);
});
test("every shape stands on the neck it is drawn on", () => {
  for (const [name, shape] of Object.entries({ ...SHAPED_GUITAR, ...SHAPED.EASIER })) { const frets = shape.split(" "), { from, rows, dots, barre } = gripOf(frets); for (const { fret } of dots) assert.ok(fret >= from && fret < from + rows, name); assert.equal(dots.length + (barre ? frets.filter(fret => Number(fret) === barre.fret).length : 0), frets.filter(fret => Number(fret) > 0).length, name); }
  assert.deepEqual(gripOf("1 3 3 2 1 1".split(" ")).barre, { fret: 1, first: 0, last: 5 }); assert.equal(gripOf("x 0 2 2 2 0".split(" ")).barre, null); assert.equal(gripOf("x 3 5 5 4 3".split(" ")).from, 3);
});
test("the chords of a key, a ukulele and an easier shape", () => {
  const key = said(musicFacts("chords in G major").say); assert.deepEqual(key.necks.map(({ name }) => name), ["G", "D", "Em", "C"]); assert.equal(key.necks[2].frets.join(" "), SHAPED_GUITAR["E minor"]); assert.equal(wholeName("F♯ dim"), "F♯ diminished");
  const small = said(musicFacts("how do I play C on the ukulele").say); assert.equal(small.frets.length, 4); assert.deepEqual([...sounds(small.frets, UKULELE)].sort((a, b) => a - b), [0, 4, 7]);
  assert.equal(said(musicFacts("F chord is too hard", { chord: "F major", on: "guitar" }).say).frets.join(" "), SHAPED.EASIER["F major"]);
});
test("a shape the app does not know is not drawn, and other words stay as they are", () => {
  assert.equal(readChord("An A minor chord is A, C and E, played together.", "On a guitar, from the thickest string to the thinnest: x, 1, 2, 3, 4, 5. A number is the fret.").frets, undefined);
  for (const text of ["A chord is three notes at once.", "C on a ukulele: 9, 9, 9, 9, from the string nearest your face to the one nearest the floor (G C E A).", "In C major the chords are easy."]) assert.equal(readChord(text), null, text);
});
