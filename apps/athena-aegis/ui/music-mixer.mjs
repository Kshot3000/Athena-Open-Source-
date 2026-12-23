/**
 * MUSIC-2: mixes recordings into one piece. Plain arithmetic on rows of
 * numbers, so it can run in a worker while the page stays smooth, and three
 * minutes of music take about a second.
 */
export const RATE = 44100, TAIL = 3.4;
// How loud each one plays among the others, how soon it falls silent when a
// note ends, and how softly it begins: a bow and a breath swell, a string and
// a hammer do not.
const PLACE = Object.freeze({ piano: [1.9, 0.4, 0], harp: [0.46, 1.5, 0], guitar: [0.5, 0.7, 0], flute: [0.62, 0.12, 0.05], cello: [0.4, 0.3, 0.11], xylophone: [0.62, 1.2, 0] });

/** `sets` holds, for each instrument, a Map from pitch to its recording: one
 *  row of samples, or two. Gives { left, right }. */
export function mix(notes, sets, { rate = RATE } = {}) {
  const long = Math.max(...notes.map(n => n.at + n.long)) + TAIL, length = Math.ceil(long * rate), left = new Float32Array(length), right = new Float32Array(length);
  for (const note of notes) {
    const set = sets[note.on], pitches = [...set.keys()], from = pitches.reduce((best, p) => Math.abs(p - note.pitch) < Math.abs(best - note.pitch) ? p : best), rows = set.get(from), [loud, fall, soft] = PLACE[note.on];
    const speed = 2 ** ((note.pitch - from) / 12), top = loud * (0.12 + 0.88 * note.force ** 1.3), turn = (note.side * 0.8 + 1) * Math.PI / 4, start = Math.round(note.at * rate), held = Math.round(note.long * rate), ring = Math.round(fall * 2.2 * rate), swell = Math.round(soft * rate);
    const count = Math.min(length - start, held + ring, Math.floor((rows[0].length - 4) / speed)), drop = Math.exp(-1 / (fall / 3 * rate)), dull = 1 - Math.exp(-2 * Math.PI * Math.min(rate / 2.2, 1100 + 15000 * note.force ** 1.4) / rate);
    for (const [k, out, gain] of [[0, left, Math.cos(turn)], [rows.length - 1, right, Math.sin(turn)]]) {
      const row = rows[k], level = top * gain * 1.2; let where = 0, a = 0, b = 0, fade = 1;
      for (let i = 0; i < count; i++) {
        const j = where | 0, t = where - j, p0 = j ? row[j - 1] : 0, p1 = row[j], p2 = row[j + 1], p3 = row[j + 2];
        const sample = p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
        a += dull * (sample - a); b += dull * (a - b); if (i > held) fade *= drop; out[start + i] += b * level * (i < swell ? i / swell : 1) * fade; where += speed;
      }
    }
  }
  hall(left, right, rate); return finish(left, right, rate);
}

/** A stone hall: eight echoes that feed each other, softer and duller each time. */
function hall(left, right, rate, { wet = 0.17, long = 2.1 } = {}) {
  const sizes = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0613, 0.0671, 0.0749].map(s => Math.round(s * rate)), lines = sizes.map(size => new Float32Array(size)), keep = sizes.map(size => 10 ** (-3 * size / (long * rate))), at = new Int32Array(8), low = new Float32Array(8), out = new Float32Array(8);
  const late = Math.round(0.016 * rate), before = [new Float32Array(late), new Float32Array(late)]; let p = 0;
  for (let i = 0; i < left.length; i++) {
    const inL = before[0][p], inR = before[1][p]; before[0][p] = left[i]; before[1][p] = right[i]; if (++p === late) p = 0;
    let sum = 0; for (let k = 0; k < 8; k++) { low[k] += 0.62 * (lines[k][at[k]] - low[k]); out[k] = low[k] * keep[k]; sum += out[k]; } sum *= 0.25;
    for (let k = 0; k < 8; k++) { lines[k][at[k]] = out[k] - sum + (k & 1 ? inR : inL); if (++at[k] === sizes[k]) at[k] = 0; }
    left[i] += wet * (out[0] - out[2] + out[4] - out[6]); right[i] += wet * (out[1] - out[3] + out[5] - out[7]);
  }
}
/** As loud as a finished recording, never louder than speakers can play, and quiet at the end. */
function finish(left, right, rate) {
  let top = 0; for (const side of [left, right]) for (let i = 0; i < side.length; i++) { const v = side[i] < 0 ? -side[i] : side[i]; if (v > top) top = v; }
  const up = top ? 0.86 / top : 0, end = left.length, fade = Math.min(end, Math.round(rate * 1.6)); for (const side of [left, right]) for (let i = 0; i < end; i++) side[i] *= end - i < fade ? up * (end - i) / fade : up;
  return { left, right, rate };
}
