/**
 * METRONOME-1: when each click comes. Only arithmetic: the page asks which
 * clicks fall before a moment and hands them to the sound card ahead of time, so
 * a busy app cannot make the beat stumble.
 */
export const SLOWEST = 30, FASTEST = 250, MOST_BEATS = 12;
export const held = bpm => Math.min(FASTEST, Math.max(SLOWEST, Math.round(bpm) || SLOWEST));
/** What musicians call a speed. The same words are used in every language. */
const NAMES = [[40, "Grave"], [60, "Largo"], [76, "Adagio"], [108, "Andante"], [120, "Moderato"], [168, "Allegro"], [200, "Presto"], [Infinity, "Prestissimo"]];
export const speedName = bpm => NAMES.find(([under]) => bpm < under)[1];

/** 2 is a strong beat, 1 a plain one, 0 a silent one. */
export const accentsFor = beats => Array.from({ length: beats }, (_, at) => at === 0 && beats > 1 ? 2 : 1);

/**
 * @param plan {bpm, accents, parts, climb} is read afresh at every beat, so a change is heard at once.
 * `climb` is {by, bars, to} or null, and `reached(bpm)` hears each new speed.
 */
export function createBeat(plan, reached = () => {}) {
  let next = 0, beat = 0, part = 0, bars = 0, count = 0, long = 0;
  return Object.freeze({
    start(at) { next = at; beat = part = bars = count = 0; },
    /** Every click before `until`. One that is already over at `now` is left out, but the beat goes on from it. */
    before(until, now = -Infinity) {
      const clicks = [];
      while (next < until) {
        if (part === 0) {
          if (beat >= plan.accents.length) beat = 0;
          if (beat === 0 && count > 0 && plan.climb && plan.bpm < plan.climb.to && ++bars >= plan.climb.bars) { bars = 0; plan.bpm = Math.min(plan.climb.to, plan.bpm + plan.climb.by); reached(plan.bpm); }
          long = 60 / plan.bpm; const strength = plan.accents[beat];
          if (next >= now) clicks.push({ at: next, long, beat, count, part, strength });
          count++;
        } else if (next >= now && plan.accents[beat]) clicks.push({ at: next, long, beat, count: count - 1, part, strength: 0.5 });
        next += long / plan.parts;
        // More or fewer clicks to a beat were chosen in the middle of one.
        if (++part >= plan.parts) { part = 0; beat = (beat + 1) % plan.accents.length; }
      }
      return clicks;
    },
  });
}

/** The speed of taps, from the time between them in milliseconds. A long pause begins again. */
export function createTaps() {
  let taps = [];
  return Object.freeze({
    /** @returns the speed, or null after the first tap */
    tap(time) {
      const last = taps.at(-1), gap = time - last, usual = taps.length > 2 ? (last - taps[0]) / (taps.length - 1) : 0;
      if (last === undefined || gap > 60_000 / SLOWEST * 1.2 || usual && (gap > usual * 1.7 || gap < usual * .55)) taps = usual && gap < 60_000 / SLOWEST ? [last] : [];
      taps = [...taps, time].slice(-8); if (taps.length < 2) return null;
      return held(60_000 * (taps.length - 1) / (taps.at(-1) - taps[0]));
    },
    clear() { taps = []; },
  });
}
