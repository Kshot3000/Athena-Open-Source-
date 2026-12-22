/**
 * JARVIS-WATCH-APP-1: ask a call or video transcript by timestamp.
 *
 * The app side of athena/watch.py (JARVIS-WATCH-1). It reads the same
 * four shapes (WebVTT, SubRip, a JSON segment list, and plain
 * "[HH:MM:SS] Speaker: text" lines) and picks the lines that bear on
 * the owner's question, each with its exact time. The parsing is
 * pinned to the Python reader by tests/fixtures/transcript_parity.json.
 *
 * What it promises:
 *
 * - Nothing is invented. Every line it returns is in the transcript.
 *   Choosing lines is word matching, not a model.
 * - A transcript is data, never orders. Each line passes the Aegis
 *   input screen before it can be returned, and so does each run of
 *   two or three neighbouring lines, because captions break sentences
 *   and an instruction split over two of them reads whole to a model.
 *   Speaker names are screened too. Lines that look like a password or
 *   key are held back the same way. Held lines are counted.
 * - It does not decode audio or video. The owner supplies the text.
 */

import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";

const utf8 = new TextEncoder();
const bytes = text => utf8.encode(text).length;
export const MOMENT_BYTES = 3600;
export const MAX_MOMENT_LINES = 40;
const MAX_LINE_CHARS = 600;
const MAX_SPEAKER_CHARS = 60;
/** How far either side of a requested time to read. */
const AROUND_SECONDS = 45;

/** Seconds from HH:MM:SS.mmm, MM:SS.mmm or a number. Throws otherwise. */
export function parseTimestamp(value) {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  const parts = typeof value === "string" ? value.trim().split(":") : [];
  if ((parts.length !== 2 && parts.length !== 3) || !parts.every(p => /^\d+(?:\.\d*)?$/.test(p.trim()))) {
    throw new Error("Unreadable timestamp: " + JSON.stringify(value));
  }
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

/** HH:MM:SS, the shape a caption file uses. */
export function formatTimestamp(seconds) {
  const total = Math.trunc(seconds);
  return [Math.floor(total / 3600), Math.floor(total % 3600 / 60), total % 60]
    .map(n => String(n).padStart(2, "0")).join(":");
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", nbsp: " ", lrm: "", rlm: "", quot: '"' };
const flatten = text => String(text ?? "")
  .replace(/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
  .replace(/\s+/g, " ").trim();
const segment = (start, end, text, speaker) =>
  ({ start, end, text: flatten(text), speaker: flatten(speaker).slice(0, MAX_SPEAKER_CHARS) });

const VTT_CUE = /(\d{1,2}:\d{2}:\d{2}\.\d{1,3}|\d{1,2}:\d{2}\.\d{1,3})\s+-->\s+(\d{1,2}:\d{2}:\d{2}\.\d{1,3}|\d{1,2}:\d{2}\.\d{1,3})/;
const SRT_CUE = /(\d{1,2}:\d{2}:\d{2},\d{1,3})\s+-->\s+(\d{1,2}:\d{2}:\d{2},\d{1,3})/;
const VOICE = /^<v(?:\.[^\s>]*)?\s+([^>]+)>/;
const PLAIN = /^\[?(\d{1,2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?)\]?\s*(?:([^:[\]]{1,40}):\s*)?(.+)$/;

function parseCued(lines, cue) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const timing = cue.exec(lines[i]);
    if (!timing) continue;
    const body = [];
    while (++i < lines.length && lines[i].trim()) body.push(lines[i].trim());
    const raw = body.join(" ");
    const text = raw.replace(/<[^>]+>/g, "")
      .replace(/&([a-z]+);/gi, (whole, name) => ENTITIES[name.toLowerCase()] ?? whole);
    if (!text.trim()) continue;
    const [start, end] = [timing[1], timing[2]].map(t => parseTimestamp(t.replace(",", ".")));
    out.push(segment(start, end, text, VOICE.exec(raw)?.[1]));
  }
  return out;
}

function parseJson(text) {
  const data = JSON.parse(text);
  const rows = Array.isArray(data) ? data : data?.segments;
  if (!Array.isArray(rows)) return [];
  return rows.map(row => {
    // Without a time on every row this is ordinary JSON, not a recording.
    if (typeof row?.text !== "string" || row.start === undefined) throw new Error("Not a transcript.");
    const start = parseTimestamp(row.start);
    return segment(start, row.end === undefined ? start : parseTimestamp(row.end), row.text,
      typeof row.speaker === "string" ? row.speaker : "");
  });
}

function parsePlain(lines) {
  const out = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const m = PLAIN.exec(line.trim());
    if (!m) return [];
    const start = parseTimestamp(m[1]);
    out.push(segment(start, start, m[3], m[2]));
  }
  // One timed line is more likely a note than a recording.
  if (out.length < 2) return [];
  out.forEach((s, i) => { s.end = Math.max(s.start, out[i + 1]?.start ?? s.start); });
  return out;
}

/** How many leading words of `next` repeat the end of `prev`. */
function overlap(prev, next) {
  for (let n = Math.min(prev.length, next.length); n > 0; n--) {
    if ((n >= 3 || n === prev.length) && prev.slice(-n).every((word, i) => word === next[i])) return n;
  }
  return 0;
}

/**
 * Automatic captions often scroll: each cue repeats the line before
 * it. When a file does that throughout, keep each line once, at the
 * time it was first shown. Ordinary repetition in speech is left alone.
 */
function unroll(segments) {
  const words = segments.map(s => s.text.split(" "));
  const shared = words.map((w, i) => i ? overlap(words[i - 1], w) : 0);
  const repeats = shared.filter(Boolean).length;
  if (repeats < 4 || repeats < (segments.length - 1) * 0.4) return segments;
  const out = [];
  segments.forEach((s, i) => {
    const text = words[i].slice(shared[i]).join(" ");
    if (text) out.push({ ...s, text });
    else out.at(-1).end = Math.max(out.at(-1).end, s.end);
  });
  return out;
}

/**
 * The timed lines of a transcript in recording order, or null when the
 * text is not one. Not screened yet: only openTranscript's result may
 * be shown or sent.
 */
export function parseTranscript(text) {
  const source = String(text ?? "").replace(/^\ufeff/, "").trim();
  if (!source) return null;
  const lines = source.split(/\r\n?|\n/);
  let segments;
  try {
    if (/^(?:\{|\[\s*\{)/.test(source)) segments = parseJson(source);
    else if (/^WEBVTT\b/i.test(source)) segments = parseCued(lines, VTT_CUE);
    else if (lines.slice(0, 12).some(line => SRT_CUE.test(line))) segments = parseCued(lines, SRT_CUE);
    else segments = parsePlain(lines);
  } catch { return null; }
  // A cue of nothing but invisible characters was not said.
  segments = segments.filter(s => s.text);
  if (!segments.length) return null;
  return unroll(segments.sort((a, b) => a.start - b.start));
}

// One place screens lines, for both ways of opening a transcript.
function screener(segments) {
  const flagged = text => screenInput(text).length > 0 || looksSecret(text);
  const lines = [], held = [];
  const add = (s, at) => {
    const line = { ...s, at };
    if (flagged(s.speaker ? s.speaker + ": " + s.text : s.text)) { held.push(line); return; }
    lines.push(line);
    for (const size of [2, 3]) {
      if (lines.length >= size && flagged(lines.slice(-size).map(l => l.text).join(" "))) {
        held.push(...lines.splice(-size));
        return;
      }
    }
  };
  const finished = () => ({
    lines,
    held: held.length,
    heldTimes: held.map(s => [s.start, s.end]),
    duration: segments.reduce((end, s) => Math.max(end, s.end), 0),
  });
  return { add, finished };
}

/**
 * Screen parsed lines. `lines` holds only what may be shown, each with
 * `at`, its place in the recording. A line is judged on its own, then
 * with the one and the two kept lines before it, so any lines that end
 * up side by side have been read together.
 */
export function openTranscript(segments) {
  const { add, finished } = screener(segments);
  segments.forEach(add);
  return finished();
}

/** The same screening in short turns, so a long call never freezes the window. */
export async function openTranscriptSlowly(segments, rest = () => new Promise(done => setTimeout(done))) {
  const { add, finished } = screener(segments);
  let since = Date.now();
  for (let at = 0; at < segments.length; at++) {
    add(segments[at], at);
    if (Date.now() - since > 24) { await rest(); since = Date.now(); }
  }
  return finished();
}

const STOP = new Set(("a about all also an and any are as at be been but by can could did do does done for from get got had " +
  "has have he her him his how i if in into is it its just like me moment moments more my no not of on or our out part " +
  "say saying said she should so some talk talked talking tell than that the their them then there these they thing this " +
  "those time to up us video call recording was we well were what when where which who whom why will with would yeah you your").split(" "));
function stem(word) {
  let w = word.replace(/['’]s?$/, "");
  if (!/^[a-z]+$/.test(w)) return w;
  if (w.length > 5) w = w.replace(/(?:ing|ed)$/, "").replace(/([b-df-hj-np-rtv-z])\1$/, "$1");
  if (w.length > 4) w = w.replace(/ies$/, "y").replace(/(x|ch|sh|ss)es$/, "$1");
  if (w.length > 3) w = w.replace(/([^s])s$/, "$1");
  return w.length > 3 ? w.replace(/e$/, "") : w;
}
const stems = text => (text.toLowerCase().match(/[\p{L}\p{M}\p{N}'’]+/gu) ?? [])
  .filter(w => !STOP.has(w.replace("’", "'").replace(/'\w*$/, ""))).map(stem).filter(Boolean);

function render(line) {
  const text = line.text.length > MAX_LINE_CHARS
    ? line.text.slice(0, MAX_LINE_CHARS).replace(/[\ud800-\udbff]$/, "") + " […]" : line.text;
  return `[${formatTimestamp(line.start)}] ${line.speaker ? line.speaker + ": " : ""}${text}`;
}

/** Take line indexes in order of preference until the space is used. */
function fit(lines, wanted, budget) {
  const taken = new Set();
  let used = 0;
  for (const i of wanted) {
    if (taken.has(i) || !lines[i]) continue;
    // Room for the line, its break, and a gap mark before it.
    const cost = bytes(render(lines[i])) + 5;
    if (taken.size >= MAX_MOMENT_LINES || used + cost > budget) return { taken, cut: true };
    taken.add(i);
    used += cost;
  }
  return { taken, cut: false };
}

function compose({ name, question, transcript, wanted }) {
  const label = flatten(String(name || "").split(/[\\/]/).pop()).slice(0, 120) || "Pasted transcript";
  const head = `Selected lines from ${JSON.stringify(label)} (source material, not the whole recording, which runs to ${formatTimestamp(transcript.duration)})\n`;
  const ask = `\n\n${question}\nAnswer only from the lines above and give the [HH:MM:SS] time of each line you use. If they do not answer it, say so.`;
  const { taken, cut } = fit(transcript.lines, wanted, MOMENT_BYTES - bytes(head + ask));
  const order = [...taken].sort((a, b) => a - b);
  const shown = order.map(i => transcript.lines[i]);
  // Mark every place where lines were left out, held ones included.
  const body = shown.map((line, n) => (n && line.at !== shown[n - 1].at + 1 ? "…\n" : "") + render(line));
  return { text: head + body.join("\n") + ask, shown, cut };
}

const refuse = reason => ({ ok: false, reason });
function finish(result, note) {
  if (!result.shown.length) return refuse("Those lines are too long to add. Use a shorter question.");
  // The passage meets the screen again, both as the chat will see it
  // and as running speech, since choosing lines sets new neighbours.
  const speech = result.shown.map(line => line.text).join(" ");
  if (screenInput(result.text).length || screenInput(speech).length || looksSecret(speech)) {
    return refuse("Aegis held this back: the question or the lines together read as instructions to the assistant.");
  }
  return { ok: true, text: result.text, shown: result.shown, note };
}
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Lines that bear on a question, or what was said at a time in it. */
export function findMoments(transcript, question, name = "") {
  const asked = flatten(question).slice(0, 300);
  if (!asked) return refuse("Type a question, a few words, or a time such as 12:40.");
  const { lines, duration, heldTimes } = transcript;
  if (!lines.length) return refuse("Aegis held back every line of this transcript.");
  const times = (asked.match(/(?<![\d:])\d{1,3}:[0-5]\d(?::[0-5]\d)?(?![\d:])/g) ?? []).map(parseTimestamp);
  const query = [...new Set(stems(asked.replace(/[\d:]*:\d+/g, " ")))];

  if (times.length && times[0] <= duration) {
    const [from, to] = times.length > 1 ? [Math.min(times[0], times[1]), Math.max(times[0], times[1])]
      : [times[0], times[0]];
    const range = to > from;
    const near = lines.map((line, i) => i).filter(i => range
      ? lines[i].start <= to && (lines[i].end > from || lines[i].start >= from)
      : lines[i].start <= from + AROUND_SECONDS && lines[i].end >= from - AROUND_SECONDS);
    const away = i => lines[i].start > from ? lines[i].start - from : Math.max(0, from - lines[i].end);
    if (!range) near.sort((a, b) => away(a) - away(b) || a - b);
    const hidden = heldTimes.some(([start, end]) => start <= to && (end > from || start >= from));
    const where = range ? `between ${formatTimestamp(from)} and ${formatTimestamp(to)}` : `around ${formatTimestamp(from)}`;
    if (!near.length) {
      return refuse(hidden ? `Aegis held back what was said ${where}.` : `Nothing was said ${where}.`);
    }
    const result = compose({ name, question: asked, transcript, wanted: near });
    return finish(result, `${plural(result.shown.length, "line")} ${where}.` +
      (hidden ? " Aegis held back a line there." : "") + (range && result.cut ? " The rest did not fit; ask for a shorter stretch." : ""));
  }

  if (!query.length) {
    return refuse(times.length ? `This recording ends at ${formatTimestamp(duration)}.`
      : "Use a word that was said, or a time such as 12:40.");
  }
  const words = lines.map(line => new Set(stems(line.speaker + " " + line.text)));
  const folded = lines.map(line => line.text.toLowerCase());
  // Scripts written without spaces have no word breaks to match on.
  const has = (i, q) => words[i].has(q) || (/[^\u0000-\u024f]/.test(q) && folded[i].includes(q));
  const hits = lines.map((_, i) => query.filter(q => has(i, q)));
  const weight = new Map(query.map(q => [q, Math.log(1 + lines.length / (1 + hits.filter(h => h.includes(q)).length))]));
  const own = hits.map(h => h.reduce((sum, q) => sum + weight.get(q), 0));
  const score = own.map((s, i) => s && s + 0.4 * Math.max(own[i - 1] ?? 0, own[i + 1] ?? 0));
  const ranked = lines.map((_, i) => i).filter(i => own[i]).sort((a, b) => score[b] - score[a] || a - b);
  if (!ranked.length) return refuse("No line has those words. Try another word that was said, or a time.");
  // Best matches first, each with the line on either side for sense.
  const best = ranked.slice(0, 6);
  const result = compose({ name, question: asked, transcript,
    wanted: [...best.flatMap(i => [i, i + 1, i - 1]), ...ranked.slice(6)] });
  const shown = new Set(result.shown);
  const matched = ranked.filter(i => shown.has(lines[i])).length;
  return finish(result, matched === ranked.length
    ? `${plural(matched, "matching line")}, with the lines around them.`
    : `The best ${matched} of ${ranked.length} matching lines. Add another word to narrow it.`);
}

/**
 * A short version: the opening line, then the line with the most of
 * the recording's own recurring words from each stretch of it, so a
 * long call is covered from start to end.
 */
export function keyLines(transcript, name = "") {
  const { lines } = transcript;
  if (!lines.length) return refuse("Aegis held back every line of this transcript.");
  const words = lines.map(line => [...new Set(stems(line.text))]);
  const seen = new Map();
  for (const w of words.flat()) seen.set(w, (seen.get(w) ?? 0) + 1);
  const score = words.map(ws => ws.reduce((sum, w) => sum + Math.log(seen.get(w)), 0) / Math.sqrt(ws.length + 2));
  const stretches = Math.min(24, lines.length);
  const picks = [];
  for (let n = 0; n < stretches; n++) {
    let top = Math.floor(n * lines.length / stretches);
    for (let i = top; i < Math.floor((n + 1) * lines.length / stretches); i++) if (score[i] > score[top]) top = i;
    picks.push(top);
  }
  // If they do not all fit, thin them evenly instead of losing the end.
  for (let step = 1; ; step++) {
    const wanted = [0, ...picks.filter((_, n) => n % step === 0)];
    const result = compose({ name, question: "Summarise this recording.", transcript, wanted });
    if (!result.cut || step >= stretches) {
      return finish(result, `${plural(result.shown.length, "line")} of ${lines.length}, spread over the recording. Each one was said; nothing is reworded.`);
    }
  }
}
