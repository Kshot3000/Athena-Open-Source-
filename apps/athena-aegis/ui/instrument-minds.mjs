/**
 * PLAY-1: two small open music models by Google Magenta, run in plain
 * JavaScript. One goes on from a melody, the other (Piano Genie) turns eight
 * buttons into piano keys that fit what was played before. No sound, no page.
 */
export const LOW = 48, HIGH = 83, REST = 0, OFF = 1;   // what the melody model knows

/** The weights that scripts/build-melody.py packed, as floats. */
export function readWeights(buffer) {
  const view = new DataView(buffer), length = view.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))), from = 4 + length, out = {};
  for (const { name, shape, at, type } of head) {
    const [rows, columns = 0] = shape;
    if (type === "f4") { out[name] = new Float32Array(buffer.slice(from + at, from + at + rows * 4)); continue; }
    const scale = new Float32Array(buffer.slice(from + at, from + at + columns * 4)), bytes = new Int8Array(buffer, from + at + columns * 4, rows * columns), all = new Float32Array(rows * columns);
    for (let i = 0; i < all.length; i++) all[i] = bytes[i] * scale[i % columns]; out[name] = all;
  }
  return out;
}
/** out = in × kernel + bias. Inputs that are 0 cost nothing. */
function through(input, kernel, bias) {
  const n = bias.length, out = Float32Array.from(bias);
  for (let i = 0; i < input.length; i++) { const v = input[i]; if (v === 0) continue; const row = i * n; for (let j = 0; j < n; j++) out[j] += v * kernel[row + j]; }
  return out;
}
const squash = x => 1 / (1 + Math.exp(-x));
/** One step of a layer that remembers. Gates in TensorFlow's order: in, new, forget (+1), out. */
function remember(input, state, kernel, bias) {
  const units = bias.length / 4, both = new Float32Array(input.length + units); both.set(input); both.set(state.h, input.length);
  const gates = through(both, kernel, bias), c = new Float32Array(units), h = new Float32Array(units);
  for (let i = 0; i < units; i++) { c[i] = state.c[i] * squash(gates[units * 2 + i] + 1) + squash(gates[i]) * Math.tanh(gates[units + i]); h[i] = Math.tanh(c[i]) * squash(gates[units * 3 + i]); }
  return { c, h };
}
export function createMind(weights) {
  const units = weights.b0.length / 4, blank = () => ({ c: new Float32Array(units), h: new Float32Array(units) }); let layers = [blank(), blank()];
  return Object.freeze({
    forget() { layers = [blank(), blank()]; },
    /** What it expects next, as a score for each choice. */
    step(input) { if (weights.kIn) input = through(input, weights.kIn, weights.bIn); layers = [remember(input, layers[0], weights.k0, weights.b0), null].map((l, i, all) => i ? remember(all[0].h, layers[1], weights.k1, weights.b1) : l); return through(layers[1].h, weights.kOut, weights.bOut); },
  });
}
/** Pick one of the allowed choices, likelier ones more often. Heat 0 takes the best. */
export function choose(scores, { heat = 1, random = Math.random, allow = () => true } = {}) {
  const open = [...scores.keys()].filter(allow); if (!open.length) return -1; const top = Math.max(...open.map(i => scores[i])); if (!heat) return open.find(i => scores[i] === top);
  const odds = open.map(i => Math.exp((scores[i] - top) / heat)); let left = random() * odds.reduce((a, b) => a + b, 0); for (let i = 0; i < open.length; i++) if ((left -= odds[i]) <= 0) return open[i]; return open.at(-1);
}

/** Notes { pitch, at, long } in sixteenths as the model's events, one voice, the highest first. */
export function toEvents(notes, steps) {
  const events = new Array(steps).fill(REST); let last = -1;
  for (const n of [...notes].sort((a, b) => a.at - b.at || b.pitch - a.pitch)) { if (n.at === last || n.at < 0 || n.at >= steps || n.pitch < LOW || n.pitch > HIGH) continue; events[n.at] = n.pitch - LOW + 2; if (n.at + n.long < steps) events[n.at + n.long] = OFF; last = n.at; }
  return events;
}
export function toNotes(events) {
  const notes = []; let open = null; const end = at => { if (open) notes.push({ ...open, long: at - open.at }); open = null; };
  events.forEach((e, at) => { if (e === OFF) end(at); else if (e > 1) { end(at); open = { pitch: e - 2 + LOW, at }; } }); end(events.length); return notes;
}
/** What she plays after hearing `events`: `steps` more of them, in the owner's key. The page stays free meanwhile. */
export async function goOn(mind, events, steps, { heat = .9, random = Math.random, scale = null, rest = () => new Promise(done => setTimeout(done)) } = {}) {
mind.forget(); const hot = i => { const v = new Float32Array(38); v[i] = 1; return v; }, allow = scale ? i => i < 2 || scale.has((i - 2 + LOW) % 12) : undefined, out = []; let scores = null, turn = 0;
  const step = async e => { if (++turn % 4 === 0) await rest(); scores = mind.step(hot(e)); };
  for (const e of events) await step(e); for (let i = 0; i < steps; i++) { const next = choose(scores, { heat, random, allow }); out.push(next); await step(next); } return out;
}

// The seven notes a major key uses; its relative minor uses the same ones.
const MAJOR = [0, 2, 4, 5, 7, 9, 11], NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
/** The major key that holds most of the notes, as { root, name, scale }. */
export function keyOf(pitches) {
  let best = { root: 0, score: -Infinity }; for (const root of [0, 7, 5, 2, 10, 9, 3, 4, 8, 11, 1, 6]) { const scale = new Set(MAJOR.map(n => (n + root) % 12)); let score = 0; pitches.forEach((p, i) => { score += scale.has(p % 12) ? 1 : -1.5; if (p % 12 === root) score += i === 0 || i === pitches.length - 1 ? .8 : .3; else if ([4, 7].includes((p - root + 12) % 12)) score += .2; }); if (score > best.score) best = { root, score }; }
  return { root: best.root, name: NAMES[best.root], scale: new Set(MAJOR.map(n => (n + best.root) % 12)) };
}

/** Eight buttons, any fingers: each press becomes a piano key (0 is the lowest A). */
export function createGenie(weights) {
  const mind = createMind(weights); let last = -1, when = -Infinity;
  return Object.freeze({
    forget() { mind.forget(); last = -1; when = -Infinity; },
    press(button, now, { heat = .25, random = Math.random, low = 0, high = 87, scale = null } = {}) {
      const input = new Float32Array(1 + 89 + 33); input[0] = 2 * button / 7 - 1; input[1 + last + 1] = 1; input[90 + Math.min(32, Math.round((now - when) * 31.25))] = 1; when = now;
      last = choose(mind.step(input), { heat, random, allow: k => k >= low && k <= high && (!scale || scale.has((k + 21) % 12)) }); return last;
    },
  });
}
