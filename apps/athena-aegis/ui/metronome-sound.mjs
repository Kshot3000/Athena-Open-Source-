/**
 * METRONOME-1: the clicks, worked out here and not recorded. Each kind has a
 * strong one, a plain one and a small one for between the beats.
 */
export const SOUNDS = Object.freeze([{ id: "wood", name: "Wood" }, { id: "click", name: "Click" }, { id: "drum", name: "Drum" }].map(Object.freeze));
const STRENGTHS = { strong: 0, plain: 1, small: 2 };
// [hertz, loudness, how fast it is gone per second], for the strong click, then the plain one, then the small one.
const TONES = {
  wood: [[[1180, 1, 62], [2790, .5, 95], [4400, .2, 150]], [[880, 1, 66], [2080, .45, 100], [3300, .15, 160]], [[880, 1, 95], [2080, .3, 140]]],
  click: [[[2000, 1, 75], [4000, .25, 110]], [[1400, 1, 80], [2800, .2, 120]], [[1400, 1, 130]]],
  drum: [[[150, 1, 17], [300, .4, 34], [1700, .22, 150]], [[215, 1, 24], [430, .3, 44], [1700, .12, 170]], [[330, 1, 60], [2400, .2, 170]]],
};
const LOUD = [.95, .62, .26];
export function clickSound(sound, strength, rate) {
  const nr = STRENGTHS[strength], tones = (TONES[sound] ?? TONES.wood)[nr], out = new Float32Array(Math.round(rate * .22)); let loud = 0;
  for (const [hertz, level, fade] of tones) for (let i = 0; i < out.length; i++) { const time = i / rate; out[i] += Math.sin(2 * Math.PI * hertz * time * (sound === "drum" && hertz < 400 ? 1 + .5 * Math.exp(-time * 60) : 1)) * level * Math.exp(-fade * time); }
  // Short, repeatable mallet contact. The timing, accents and synth pitch
  // stay fixed. Keep the electronic click clean.
  if (sound === "wood" || sound === "drum") {
    let seed = 71 + nr, previous = 0;
    for (let i = 0; i < Math.min(out.length, rate * .028); i++) {
      seed = seed * 16807 % 2147483647;
      const noise = seed / 1073741824 - 1;
      out[i] += .11 * (noise - previous) * Math.exp(-i / (rate * .004));
      previous = noise;
    }
  }
  for (const each of out) loud = Math.max(loud, Math.abs(each));
  const rise = rate * .0008, end = rate * .02; for (let i = 0; i < out.length; i++) out[i] *= LOUD[nr] / loud * Math.min(1, i / rise, (out.length - i) / end);
  return out;
}
export const strengthOf = click => click.part ? "small" : click.strength === 2 ? "strong" : "plain";
