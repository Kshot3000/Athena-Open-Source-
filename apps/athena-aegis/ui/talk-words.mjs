// TALK-WORDS-1: what she is saying, on the Talk screen, word by word.
//
// Under the orb stands the passage she is reading now, and each word lights up
// as she says it. Her voice comes without a list of times, so they are worked
// out from the sound that is really playing: long words take longer, and the
// pauses in the recording belong to the commas and full stops in the text.
// That is close, not exact, and nothing here is shown as if it were measured.

const FRAME = .01;          // seconds per step when looking for silence
const PAUSE = .05;          // a shorter silence is part of a word
const SETTLE = .03;         // a word lights up just before it is heard

/** How long a word takes beside the others. Figures are said as whole words. */
export function weightOf(word) {
  const letters = word.match(/\p{L}/gu)?.length ?? 0, figures = word.match(/\p{N}/gu)?.length ?? 0;
  return 1.6 + letters + figures * 4.5;
}
/** A reader rests here: "sun," "home." "then;" but not "3.5" or "it's". */
const rests = word => /[.,;:!?…–—]["'”’)\]]*$/u.test(word);

/** Where sound begins and ends in a recording, and its silences: seconds. */
export function silencesOf(samples, rate) {
  const step = Math.max(1, Math.round(rate * FRAME)), levels = [];
  for (let at = 0; at + step <= samples.length; at += step) {
    let sum = 0;
    for (let i = at; i < at + step; i++) sum += samples[i] * samples[i];
    levels.push(Math.sqrt(sum / step));
  }
  const bar = levels.reduce((most, level) => Math.max(most, level), 0) * .035, seconds = step / rate;
  const first = levels.findIndex(level => level > bar), last = levels.findLastIndex(level => level > bar);
  if (first < 0) return { from: 0, to: samples.length / rate, gaps: [] };
  const gaps = [];
  for (let at = first, quiet = 0; at <= last; at++) {
    if (levels[at] <= bar) { quiet++; continue; }
    if (quiet * seconds >= PAUSE) gaps.push({ from: (at - quiet) * seconds, to: at * seconds });
    quiet = 0;
  }
  return { from: first * seconds, to: (last + 1) * seconds, gaps };
}

/** When each word of `text` begins in the recording that says it. */
export function wordTimes(text, { samples, rate }) {
  const words = text.split(/\s+/).filter(Boolean), { from, to, gaps } = silencesOf(samples, rate);
  // Stretches that end where the text has the reader rest.
  const parts = [[]];
  words.forEach((word, i) => { parts.at(-1).push(word); if (rests(word) && i < words.length - 1) parts.push([]); });
  const heavy = part => part.reduce((sum, word) => sum + weightOf(word), 0), times = [];
  let at = from, left = parts.reduce((sum, part) => sum + heavy(part), 0), free = gaps;
  parts.forEach((part, i) => {
    const weight = heavy(part);
    // What is still to be said, without the rests that are still to come.
    const rest = free.filter(gap => gap.to - gap.from > .12).slice(0, parts.length - 1 - i).reduce((sum, gap) => sum + gap.to - gap.from, 0);
    const pace = Math.max(.01, to - at - rest) / left;
    let end = at + weight * pace, next = end;
    if (i < parts.length - 1) {
      // The silence that fits best: long, and near where this part should end.
      const reach = .35 + weight * pace * .3, close = gap => (gap.to - gap.from) * 2 - Math.abs(gap.from - end);
      const pick = free.filter(gap => Math.abs(gap.from - end) < reach).reduce((best, gap) => !best || close(gap) > close(best) ? gap : best, null);
      if (pick) { end = pick.from; next = pick.to; free = free.filter(gap => gap.from > pick.from); }
    }
    let said = 0;
    for (const word of part) { times.push(at + (end - at) * said / weight); said += weightOf(word); }
    at = next; left -= weight;
  });
  return times;
}

/**
 * Draws them into `box`. `telling()` gives the passage she is reading:
 * `{ text, place }`, or null when she says nothing. `place` is where its
 * recording is by now, `{ sound, seconds }`, and null until it plays.
 */
export function createTalkWords(box, { telling }) {
  let text = "", marks = [], times = [], sound = null, lit = 0, timer = 0, on = false;
  function write(next) {
    text = next; marks = []; times = []; sound = null; lit = 0;
    const line = document.createElement("span");
    line.translate = false;   // an answer is never put into the language of the menus
    for (const word of next.split(/\s+/).filter(Boolean)) {
      const mark = document.createElement("span");
      mark.textContent = word; marks.push(mark);
      line.append(mark, " ");
    }
    box.replaceChildren(...(next ? [line] : []));
  }
  function light(count) {
    for (; lit < count; lit++) marks[lit].className = "said";
  }
  function tick() {
    clearTimeout(timer); timer = 0;
    const now = on ? telling() : null;
    if (!now) { if (text) write(""); if (on) timer = setTimeout(tick, 120); return; }
    if (now.text !== text) write(now.text);
    if (!now.place) { timer = setTimeout(tick, 60); return; }
    if (now.place.sound !== sound) {
      sound = now.place.sound;
      times = wordTimes(text, { samples: sound.getChannelData(0), rate: sound.sampleRate });
    }
    const at = now.place.seconds + SETTLE;
    light(times.filter(time => time <= at).length);
    timer = setTimeout(tick, lit < times.length ? Math.max(16, Math.min(250, (times[lit] - at) * 1000)) : 80);
  }
  return {
    /** Follow her voice while the Talk screen is up. */
    follow(want) {
      if (want === on) return;
      on = want; write(""); tick();
    },
  };
}
