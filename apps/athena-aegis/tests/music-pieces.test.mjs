import test from "node:test";
import assert from "node:assert/strict";
import { CANON_GROUND, CANON_TURNS, PIECES, PRELUDE_BARS, compose, instrumentsOf, notesOf } from "../ui/music-pieces.mjs";
import { RATE, mix } from "../ui/music-mixer.mjs";
import { instrumentById } from "../ui/instrument-source.mjs";

/** A plain tone for every recording, so the mixer can be tested without files. */
const tones = notes => Object.fromEntries(instrumentsOf(notes).map(id => [id, new Map(instrumentById(id).notes.map(note => { const hz = 440 * 2 ** ((note - 69) / 12), row = Float32Array.from({ length: RATE }, (_, i) => 0.4 * Math.sin(2 * Math.PI * hz * i / RATE) * Math.exp(-3 * i / RATE)); return [note, [row, row]]; }))]));

test("every piece is music its instruments can play", () => {
  assert.equal(new Set(PIECES.map(p => p.id)).size, PIECES.length);
  for (const piece of PIECES) for (const seed of piece.own ? [1, 2, 3, 20261223] : [1]) {
    const notes = notesOf(piece, seed); assert.ok(notes.length > 60, `${piece.id} ${notes.length}`); const end = Math.max(...notes.map(n => n.at + n.long)); assert.ok(end > 50 && end < 240, `${piece.id} lasts ${end}`);
    for (const n of notes) { assert.ok(n.at >= 0 && n.long > 0 && n.force > 0 && n.force <= 1 && Math.abs(n.side) <= 1, JSON.stringify(n)); assert.ok(Number.isInteger(n.pitch)); const { notes: held } = instrumentById(n.on); assert.ok(n.pitch >= Math.min(...held) - 7 && n.pitch <= Math.max(...held) + 7, `${piece.id}: ${n.on} ${n.pitch}`); }
  }
});

test("a mood is made up anew each time, and the same seed gives the same piece", () => {
  for (const { id } of PIECES.filter(p => p.own)) { assert.deepEqual(compose(id, 7), compose(id, 7)); assert.notDeepEqual(compose(id, 7).map(n => n.pitch), compose(id, 8).map(n => n.pitch), id); }
});

test("the classics begin as they were written", () => {
  assert.deepEqual(PRELUDE_BARS[0], [60, 64, 67, 72, 76]); assert.deepEqual(PRELUDE_BARS[1], [60, 62, 69, 74, 77]); assert.equal(PRELUDE_BARS.length, 32);
  // Pachelbel's ground: D A B F♯ G D G A.
  assert.deepEqual(CANON_GROUND.map(n => (n.pitch ?? n) % 12), [2, 9, 11, 6, 7, 2, 7, 9]); assert.ok(CANON_TURNS.length >= 6);
});

test("the mix never clips, keeps its length, ends quietly and puts sides where they belong", () => {
  const notes = [{ at: 0, long: 1, pitch: 60, force: 0.9, on: "piano", side: -0.9 }, { at: 0.5, long: 1, pitch: 67, force: 0.5, on: "piano", side: -0.9 }], { left, right, rate } = mix(notes, tones(notes)); let top = 0, a = 0, b = 0, end = 0;
  for (let i = 0; i < left.length; i++) { assert.ok(Number.isFinite(left[i]) && Number.isFinite(right[i])); top = Math.max(top, Math.abs(left[i]), Math.abs(right[i])); a += left[i] ** 2; b += right[i] ** 2; if (i > left.length - 400) end = Math.max(end, Math.abs(left[i])); }
  assert.equal(rate, RATE); assert.ok(top > 0.8 && top <= 0.87, String(top)); assert.ok(a > b * 1.5, "from the left"); assert.ok(end < 0.02, "fades out"); assert.ok(left.length / rate > 1.5 && left.length / rate < 12);
  // It sounds at the pitch that was asked for, also between two recordings.
  for (const pitch of [60, 61, 62]) { const one = [{ at: 0, long: 1, pitch, force: 0.8, on: "piano", side: 0 }], { left: row } = mix(one, tones(one)), hz = 440 * 2 ** ((pitch - 69) / 12), from = Math.round(RATE * 0.05); const power = f => { let c = 0, s = 0; for (let i = 0; i < 16384; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / 16384); c += w * row[from + i] * Math.cos(2 * Math.PI * f * i / RATE); s += w * row[from + i] * Math.sin(2 * Math.PI * f * i / RATE); } return c * c + s * s; }; assert.ok(power(hz) > 4 * Math.max(power(hz * 2 ** (1 / 12)), power(hz / 2 ** (1 / 12))), String(pitch)); }
});
