// TONES-1: soft sounds for what is really happening. Owner, 2026-12-22: soft
// tones and a short awakening when she opens, with a mute.
//
// Every tone answers a real event: she forms, she reaches for a tool, an
// answer reaches her, something is remembered, he flies into a view or back.
// A failed step is silent. The notes are made here, so there are no audio
// files, and none of this is ever a voice (hers is Kokoro alone). Nothing
// plays while she speaks or listens.

export const SOUNDS_KEY = "athena.sounds.v1";
const LEVEL = .2, GAP = 180, OWN_GAP = { tick: 45 };   // milliseconds before the same tone can repeat

// One key, so tones that meet always agree: A major without its fourth.
const A2 = 110, E3 = 164.81, A3 = 220, CS4 = 277.18, E4 = 329.63, A4 = 440, B4 = 493.88, CS5 = 554.37, E5 = 659.26, A5 = 880, B5 = 987.77, CS6 = 1108.73, E6 = 1318.51;
/** Each note: when it starts, its pitch, how long it rises and fades (seconds) and how loud. */
export const SCORE = Object.freeze({
  // A glass strike with a quieter upper partial and a short falling tail.
  wake: [{ at: 0, hz: E5, rise: .012, fade: .32, loud: .18 }, { at: .008, hz: E6, rise: .008, fade: .14, loud: .045 }, { at: .065, hz: B5, to: A5, rise: .025, fade: .35, loud: .10 }],
  awaken: [
    { at: 0, hz: A2, rise: 1.7, fade: 2.6, loud: .5 }, { at: .15, hz: E3, rise: 1.7, fade: 2.6, loud: .34 }, { at: .5, hz: A3, rise: 1.5, fade: 2.6, loud: .24 }, { at: .9, hz: CS4, rise: 1.3, fade: 2.6, loud: .16 },
    { at: .7, hz: B4, rise: .02, fade: 1.2, loud: .07 }, { at: 1.05, hz: E5, rise: .02, fade: 1.3, loud: .08 }, { at: 1.4, hz: A5, rise: .02, fade: 1.4, loud: .08 }, { at: 1.75, hz: CS6, rise: .02, fade: 1.6, loud: .08 },
    { at: 2.2, hz: E5, rise: .01, fade: 2.4, loud: .22 }, { at: 2.2, hz: A5, rise: .01, fade: 2.6, loud: .16 }, { at: 2.24, hz: E6, rise: .01, fade: 2.2, loud: .07 }],
  reach: [{ at: 0, hz: E5, rise: .01, fade: .5, loud: .12 }, { at: .08, hz: B5, rise: .01, fade: .7, loud: .09 }],
  answer: [{ at: 0, hz: A5, rise: .01, fade: .9, loud: .13 }, { at: .1, hz: CS6, rise: .01, fade: 1.2, loud: .1 }, { at: .1, hz: A3, rise: .05, fade: 1, loud: .12 }],
  keep: [{ at: 0, hz: CS5, rise: .01, fade: .8, loud: .1 }, { at: .12, hz: E6, rise: .01, fade: 1.3, loud: .08 }],
  // Stone set down on stone, for the chess board: no notes, only a knock.
  place: [{ at: 0, hz: 870, rise: .001, fade: .05, loud: .2 }, { at: 0, hz: 1370, rise: .001, fade: .03, loud: .12 }, { at: 0, hz: 210, to: 120, rise: .002, fade: .09, loud: .3 }],
  // A peg going past the pointer of a wheel.
  tick: [{ at: 0, hz: 1180, to: 700, rise: .001, fade: .03, loud: .13 }, { at: 0, hz: 1390, rise: .001, fade: .014, loud: .06 }],
  take: [{ at: 0, hz: 980, rise: .001, fade: .06, loud: .22 }, { at: 0, hz: 1390, rise: .001, fade: .04, loud: .12 }, { at: 0, hz: 230, to: 110, rise: .002, fade: .12, loud: .36 }, { at: .07, hz: 820, rise: .001, fade: .05, loud: .12 }, { at: .07, hz: 1290, rise: .001, fade: .03, loud: .07 }],
  fly: [{ at: 0, hz: A3, to: E4, rise: .5, fade: .6, loud: .2 }, { at: .1, hz: E4, to: B4, rise: .45, fade: .6, loud: .1 }],
  // A kitchen timer, to be heard over a pan: two strokes on a bell.
  bell: [0, .42].flatMap(at => [{ at, hz: A5, rise: .004, fade: 1.3, loud: 1.5 }, { at, hz: E6, rise: .004, fade: .9, loud: .9 }, { at, hz: A5 * 2.76, rise: .002, fade: .35, loud: .5 }, { at, hz: A4, rise: .006, fade: 1.6, loud: .7 }]),
  land: [{ at: 0, hz: E4, to: A3, rise: .12, fade: .9, loud: .16 }, { at: .3, hz: A5, rise: .01, fade: .9, loud: .05 }],
});

/** An open sound card costs battery for as long as the app runs, also in silence. Longer than any tone rings. */
export const REST_AFTER = 20_000;

export function createTones({ storage, quiet = () => false, makeContext = () => new AudioContext(), now = () => performance.now() } = {}) {
  const active = new Set();
  let resting = 0, rested = false;
  let on = true, context = null, out = null, cue = null, echo = null, last = new Map();
  try { on = storage?.getItem(SOUNDS_KEY) !== "off"; } catch { /* It stays on. */ }

  /** A room for the notes to ring in: two seconds of fading noise. */
  function room() {
    const length = Math.round(context.sampleRate * 2), buffer = context.createBuffer(2, length, context.sampleRate), hall = context.createConvolver();
    let seed = 7;
    for (let side = 0; side < 2; side++) {
      const data = buffer.getChannelData(side);
      // How loud it still is, worked out a thousandth of a second at a time: for each of 192,000 samples it held the first sound up by a tenth of a second on a slow phone.
      for (let i = 0, loud = 1; i < length; i++) {
        if (i % 48 === 0) loud = (1 - i / length) ** 3.2;
        data[i] = ((seed = seed * 48271 % 2147483647) / 1073741823.5 - 1) * loud;
      }
    }
    hall.buffer = buffer;
    return hall;
  }

  function open() {
    context = makeContext();
    out = context.createGain();
    const wet = context.createGain(), hall = room();
    wet.gain.value = .5;
    // The wake sound comes while she listens, and a timer bell rings over anything:
    // neither may fade with the soft sounds. Only the bell rings in the room, because
    // an open microphone would hear the wake sound's echo.
    cue = context.createGain();
    cue.gain.value = LEVEL;
    cue.connect(context.destination);
    echo = context.createGain();
    echo.gain.value = LEVEL;
    echo.connect(hall);
    out.connect(context.destination);
    out.connect(hall).connect(wet).connect(context.destination);
  }

  /** Returns whether anything will be heard. `asked` is a timer somebody set:
   *  it rings with the sounds off and while she speaks or the window is away. */
  function play(name, { asked = false } = {}) {
    const notes = SCORE[name], time = now();
    if (!notes || !asked && (!on || quiet(name)) || time - (last.get(name) ?? -Infinity) < (OWN_GAP[name] ?? GAP)) return false;
    last.set(name, time);
    try {
      if (!context) open();
      // SOUND-REST-1: she let the sound card go herself, so it comes back at once. The clock stood still.
      if (rested) { rested = false; void context.resume?.()?.catch?.(() => {}); }
      // A device that wants a press first stays silent; a late tone would lie.
      else if (context.state === "suspended") { void context.resume?.().catch?.(() => {}); return false; }
      const start = context.currentTime + .02;
      const separate = asked || name === "wake";
      if (!separate) {
        out.gain.cancelScheduledValues(start);
        out.gain.setValueAtTime(LEVEL, start);
      }
      for (const { at, hz, to, rise, fade, loud } of notes) {
        const voice = context.createOscillator(), level = context.createGain(), begin = start + at, end = begin + rise + fade;
        voice.frequency.setValueAtTime(hz, begin);
        if (to) voice.frequency.exponentialRampToValueAtTime(to, begin + rise + fade * .4);
        level.gain.setValueAtTime(.0001, begin);
        level.gain.exponentialRampToValueAtTime(loud, begin + rise);
        level.gain.exponentialRampToValueAtTime(.0001, end);
        voice.connect(level).connect(separate ? cue : out);
        if (asked) level.connect(echo);
        if (!separate) {
          active.add(voice);
          voice.onended = () => active.delete(voice);
        }
        voice.start(begin);
        voice.stop(end + .05);
      }
      clearTimeout(resting);
      resting = setTimeout(() => { if (context.state === "running" && context.suspend) { rested = true; void context.suspend()?.catch?.(() => {}); } }, REST_AFTER);
      resting.unref?.();
      return true;
    } catch { return false; }
  }

  return {
    get on() { return on; },
    play,
    /** Get out of the way of her voice, or of his. */
    hush() {
      if (!context || !out || !active.size) return;
      const at = context.currentTime;
      out.gain.cancelScheduledValues(at);
      out.gain.setTargetAtTime(0, at, .02);
      // A later cue must never resurrect the delayed notes of an earlier one.
      for (const voice of active) voice.stop(at + .08);
      active.clear();
    },
    set(next) {
      on = next === true;
      try { storage?.setItem(SOUNDS_KEY, on ? "on" : "off"); } catch { /* It lasts until the app closes. */ }
      if (!on) this.hush();
      return on;
    },
  };
}
