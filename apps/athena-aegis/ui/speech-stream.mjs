// Streaming speech decision layer — APP-FACE-2 slice 1 (pure logic).
// No synthesis, no audio, no engine: given an answer the UI has
// already rendered and the events playback produces, this module
// decides the ONE streaming plan both platforms follow. The rules
// pinned here, from the board:
//
// - ONLY POST-GATE TEXT IS SPEAKABLE. The caller passes the Aegis
//   output gate's verdict for the exact text (gatePassed). Text
//   the gate withheld or never judged produces no chunks at all —
//   not a truncated version, not a summary. Aegis verdicts are
//   never auto-spoken: this layer plans Athena's answer speech
//   only, and refuses the aegis persona outright.
// - SENTENCE-CHUNKED, START FAST. The answer is split at sentence
//   boundaries (long sentences at clause boundaries) so synthesis
//   of the first chunk can begin immediately and prosody pauses
//   land where a reader would pause — never word-by-word. Short
//   sentences are then coalesced (a small first chunk, fuller ones
//   after): one synthesis round trip per short sentence left audible
//   gaps between chunks on the phone, and the engine pauses at the
//   sentence punctuation inside a chunk anyway.
// - BARGE-IN IS FINAL. Owner speech (or an owner stop) during
//   playback stops synthesis NOW — the stop-to-silence budget is
//   250 ms, a target the device run in APP-FACE-5 must measure,
//   never a number this module claims. The partial answer is
//   marked interrupted, the unspoken queue is discarded, and
//   NOTHING resumes silently: the only way back to speaking is an
//   explicit owner replay, which starts the answer over.
// - The state machine feeds the goddess presence layer
//   (goddess-presence.mjs): speaking presents as "speaking";
//   interrupted/done/error present as "idle" — the figure never
//   claims to be speaking when playback has stopped.
// - NO ENGINE IS CHOSEN HERE. The caller reads the plan in
//   Athena's Kokoro-82M voice only (Kyle, 2026-12-12)
//   or stays silent with the reason shown; a Kokoro failure or
//   absence ends the stream through playback_error below, never
//   in another voice. This layer stays engine-free.
// - Malformed input throws: a speech plan that guesses would
//   misstate what Athena is about to say.

import { speechText } from "./voice.mjs";

export const SPEECH_STREAM_STATES = Object.freeze([
  "idle", "speaking", "interrupted", "done", "error",
]);

export const SPEECH_STREAM_EVENTS = Object.freeze([
  "start", "barge_in", "owner_stop", "queue_end",
  "playback_error", "owner_replay", "owner_dismiss",
]);

// The board's budgets, recorded as TARGETS for the APP-FACE-5
// device run to measure — this module observes none of them.
export const SPEECH_STREAM_BUDGETS = Object.freeze({
  stopToSilenceMs: 250,
  warmFirstAudioMsDesktop: 500,
  warmFirstAudioMsPhone: 900,
});

// A chunk longer than this is split at a clause boundary so the
// first audio starts fast and no single utterance runs away.
export const MAX_CHUNK_CHARS = 180;

// Coalescing cap for the FIRST chunk only, so first audio still
// starts fast. A single sentence longer than this is kept whole
// (up to MAX_CHUNK_CHARS) rather than cut mid-thought.
export const FIRST_CHUNK_CHARS = 50;
// A sentence still being written: how far into it a breath may come. Waiting for its end takes longer.
const FIRST_BREATH = 80;

const TRANSITIONS = Object.freeze({
  idle: Object.freeze({ start: "speaking" }),
  speaking: Object.freeze({
    barge_in: "interrupted", owner_stop: "idle",
    queue_end: "done", playback_error: "error",
  }),
  interrupted: Object.freeze({
    owner_replay: "speaking", owner_dismiss: "idle",
  }),
  done: Object.freeze({ start: "speaking" }),
  error: Object.freeze({ start: "speaking", owner_dismiss: "idle" }),
});

export function speechStreamTransition(state, event) {
  if (!SPEECH_STREAM_STATES.includes(state))
    throw new TypeError(`speech-stream: unknown state ${String(state)}`);
  if (!SPEECH_STREAM_EVENTS.includes(event))
    throw new TypeError(`speech-stream: unknown event ${String(event)}`);
  const next = TRANSITIONS[state][event];
  if (next === undefined)
    throw new TypeError(`speech-stream: event ${event} is not valid in state ${state}`);
  return next;
}

const PRESENCE_BY_STATE = Object.freeze({
  idle: "idle", speaking: "speaking", interrupted: "idle",
  done: "idle", error: "idle",
});

// The Listen button's label is a voice-state surface, not
// decoration: while this message speaks it must read Stop; after
// a barge-in it must read Replay — an interrupted partial looks
// identical to a never-spoken answer otherwise, and the owner
// cannot tell that tapping restarts the answer from the beginning
// (the owner_replay path) instead of resuming mid-answer. Any
// other message keeps the plain Listen label even while another
// message is interrupted (starting it dismisses that partial).
export function speechListenLabel({ speaking = false, streamState = "idle", isStreamMessage = false, left = false } = {}) {
  if (typeof speaking !== "boolean" || typeof isStreamMessage !== "boolean" || typeof left !== "boolean")
    throw new TypeError("speech-stream label: speaking, isStreamMessage and left must be booleans");
  if (!SPEECH_STREAM_STATES.includes(streamState))
    throw new TypeError(`speech-stream label: unknown state ${String(streamState)}`);
  if (speaking)
    return Object.freeze({ label: "Stop", sign: "stop", ariaLabel: "Stop speaking", interrupted: false });
  // READ-ON-1: stopped after her first passage, the button goes on from where she was.
  // Replay stands beside it (app.js), so hearing it from the start is still one press.
  if (streamState === "interrupted" && isStreamMessage && left)
    return Object.freeze({ label: "Read on", sign: "listen", ariaLabel: "Read on from where she stopped", interrupted: true });
  if (streamState === "interrupted" && isStreamMessage)
    return Object.freeze({
      label: "Replay", sign: "again", interrupted: true,
      ariaLabel: "Replay this message from the start — playback was interrupted",
    });
  return Object.freeze({ label: "Listen", sign: "listen", ariaLabel: "Listen to this message", interrupted: false });
}

export function speechStreamPresenceActivity(state) {
  if (!SPEECH_STREAM_STATES.includes(state))
    throw new TypeError(`speech-stream: unknown state ${String(state)}`);
  return PRESENCE_BY_STATE[state];
}

export function splitSentences(clean) {
  // Periods that are not sentence ends are masked before splitting
  // and restored after, so "16.4 tok/s" is never read as "16. 4",
  // a numbered-list marker stays with its item, and "Dr. Smith" /
  // "e.g. this" do not break. A short number ending a sentence
  // ("...was 606. Next") is masked too — the restored period still
  // gives the engine its pause; only the chunk boundary moves.
  const dot = ["\uE000", "\uE001", "\uE002"].find(c => !clean.includes(c)) ?? "\uE003";
  const masked = clean
    .replace(/\b(?:[A-Za-z]\.){2,}/g, m => m.replaceAll(".", dot))
    .replace(/(\d)\.(?=\d)/g, `$1${dot}`)
    // "consumerfinance.gov", "report.pdf": the dot inside a name is
    // said as "dot" and never ends the sentence.
    .replace(/([A-Za-z0-9])\.(?=[a-z0-9])/g, `$1${dot}`)
    // "U.S" caught half written: one capital, a full stop and a capital right
    // behind it. Taken for an end, "…Research, U." was read early, the finished
    // answer did not begin that way, and she read all of it a second time.
    .replace(/\b([A-Z])\.(?=[A-Z])/g, `$1${dot}`)
    // "1 tsp. salt", "Dec. 25", "Mt. Hood": short forms in the
    // middle of a sentence.
    .replace(/\b(tsp|tbsp|Tbsp|oz|lb|lbs|approx|Mt|Ft|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec|Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|vs|No)\.(?=\s[a-z0-9])/g, `$1${dot}`)
    .replace(/\b(Mt|Ft|Jan|Feb|Aug|Sept|Oct|Nov|Dec)\.(?=\s[A-Z0-9])/g, `$1${dot}`)
    .replace(/\b(\d{1,3})\.(?=\s)/g, `$1${dot}`)
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St)\.(?=\s)/g, `$1${dot}`)
    // "(Samsung, Pixel, etc.) are good": a bracket that closes in mid sentence.
    .replace(/\.(?=[)\]]+\s+[a-z])/g, dot);
  const sentences = [];
  // "(Samsung, Pixel, etc.). Next": the full stop after the bracket belongs to
  // this sentence. Left over, it was dropped, and she read on without a pause.
  const re = /[^.!?…]+[.!?…]+(?:["')\]]+[.!?…]*)?|[^.!?…]+$/g;
  for (const match of masked.matchAll(re)) {
    const s = match[0].split(dot).join(".").trim();
    if (s) sentences.push(s);
  }
  return sentences;
}

function splitLong(sentence) {
  if (sentence.length <= MAX_CHUNK_CHARS) return [sentence];
  const parts = [];
  let rest = sentence;
  while (rest.length > MAX_CHUNK_CHARS) {
    const window = rest.slice(0, MAX_CHUNK_CHARS + 1);
    let cut = Math.max(
      window.lastIndexOf(", "), window.lastIndexOf("; "),
      window.lastIndexOf(": "), window.lastIndexOf(" — "),
    );
    if (cut < MAX_CHUNK_CHARS / 3) cut = window.lastIndexOf(" ");
    if (cut <= 0) cut = MAX_CHUNK_CHARS - 1; // unbroken run: slice(cut + 1) must stay under the cap
    // A unit cut can land between the halves of a surrogate pair,
    // leaving both chunks ill-formed for the native JSON parser.
    // Move the cut back one unit so the whole character is spoken
    // in the next chunk instead.
    const last = rest.charCodeAt(cut);
    if (cut > 0 && last >= 0xD800 && last <= 0xDBFF) cut -= 1;
    parts.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

// Merge neighbouring pieces up to the caps: FIRST_CHUNK_CHARS while
// building the first chunk, MAX_CHUNK_CHARS after. Order and text
// are preserved exactly (pieces rejoined with the single space
// speechText collapsed whitespace to); a piece already over the
// first cap stands alone.
function coalesce(pieces, first = FIRST_CHUNK_CHARS) {
  const chunks = [];
  let current = "";
  for (const piece of pieces) {
    const cap = chunks.length === 0 ? first : MAX_CHUNK_CHARS;
    if (!current) current = piece;
    else if (current.length + 1 + piece.length <= cap) current += " " + piece;
    else { chunks.push(current); current = piece; }
  }
  if (current) chunks.push(current);
  return chunks;
}

// FIRST-GAP-1: no long silence after a short beginning. Sound is made one passage
// at a time, while the passage before it is being said. "No." is said in less than
// half a second, and the 180 letters after it took up to three seconds to make: she
// said "No." and fell silent. A passage is therefore only as long as she can make
// while what is already planned is being said, and where a sentence is too long for
// that, she takes a breath in it (`breath` below), as with her first words.
// The figures are estimates from Kokoro on two PCs (docs/VOICE.md, "No long silence
// after a short beginning"); on a slower PC the silence is shorter, not gone.
const SAY_A_LETTER = 0.065;                 // seconds she takes to say a letter
const MAKE_A_PASSAGE = [0.35, 0.02];        // seconds to make a passage: a start, and each letter
const AFTER_SHORT = 60;                     // how far she looks for a breath when there is no time at all
const BREATH_LATEST = 120;                  // and how far at most, when there is none that soon
const ALONE = 20, ALONG = 70, ALONG_LEAST = 12;   // a first sentence shorter than this takes the beginning of the next along
const LONG_WAIT = 2;                        // seconds of silence that are worse than a breath between two things in a list
const IN_A_LIST = /,(?= (?!and\b|or\b)[a-z])/g;
// SOONER-HEARD-1: a figure is short to read and long to say. "238,855" has 7 letters and is said as 58.
const FIGURE = /\d+(?:[,.]\d+)*/g, aYear = /^1[1-9]\d\d$|^20\d\d$/;
/** How many letters it is to the ear. */
export const spokenLength = text => { let more = 0; for (const [figure] of text.matchAll(FIGURE)) more += (aYear.test(figure) ? 20 : figure.replace(/\D/g, "").length * 7) - figure.length; return text.length + Math.max(more, 0); };
// OWN-PACE-1: the estimates above are two good PCs at rest. On an older one, or while
// other programs work, a passage takes two and three times as long, and she fell silent
// after every short beginning. The player says how long each passage really took to make
// and to say; the plan counts with that from then on. `slow` 2: twice the estimate.
let slow = 1, drawl = 1;
const within = (low, x, high) => Math.min(high, Math.max(low, x));
/** A passage was made in `making` seconds and is `lasting` seconds of sound. */
export function learnPace(text, making, lasting) {
  const letters = spokenLength(String(text ?? ""));
  // Too short to tell, or a clock that says nothing.
  if (letters < 12 || !(making > 0) || !(lasting > 0)) return;
  // Worse counts at once, better only bit by bit: one quick passage does not make a fast PC.
  const now = within(.5, making / (MAKE_A_PASSAGE[0] + letters * MAKE_A_PASSAGE[1]), 4);
  slow += (now - slow) * (now > slow ? .7 : .3);
  drawl += (within(.5, lasting / (letters * SAY_A_LETTER), 2) - drawl) * .3;
}
/** Back to the estimates. */
export function freshPace() { slow = drawl = 1; }
const said = letters => letters * SAY_A_LETTER * drawl;
const made = letters => slow * (MAKE_A_PASSAGE[0] + letters * MAKE_A_PASSAGE[1]);
/** How long a passage may be so that it is ready after `lead` seconds of speech. */
const roomFor = lead => Math.max(AFTER_SHORT, Math.min(MAX_CHUNK_CHARS, Math.floor((lead / slow - MAKE_A_PASSAGE[0]) / MAKE_A_PASSAGE[1])));
/** The speech still to come once a passage of `letters` has been made, after `lead` seconds of it before. */
const leadAfter = (lead, letters) => Math.max(lead - made(letters), 0) + said(letters);
/** Where to take a breath in a sentence that is too long for `cap`: as late as fits, else as soon as there is one. */
function breathFor(sentence, cap, begins, lead) {
  for (let reach = cap; reach <= Math.max(cap, BREATH_LATEST); reach += 20) {
    const cut = breath(sentence, reach, false, begins);
    if (cut) return cut;
  }
  // No such place, and the whole of it would leave her silent for longer than a breath in a list does.
  if (made(Math.min(spokenLength(sentence), MAX_CHUNK_CHARS)) - lead < LONG_WAIT) return 0;
  let cut = 0;
  for (const mark of sentence.slice(0, BREATH_LATEST).matchAll(IN_A_LIST)) {
    const end = mark.index + 1;
    if (end >= FIRST_WORDS && sentence.length - end >= FIRST_WORDS && (!cut || end <= cap) && !/\([^)]*$/.test(sentence.slice(0, end))) cut = end;
  }
  return cut && !STILL_MARKUP.test(sentence.slice(0, cut)) ? cut : 0;
}
/**
 * "Got it." is over before anything after it can be made, on any computer. Where the
 * next sentence has an early breath, its first part comes along: "Got it. If it's an
 * apartment," and the rest is ready in time (OWN-PACE-1). 0 where there is none.
 */
const alongWith = (first, next, open = false) => next && spokenLength(first) < ALONE ? breath(next, ALONG - first.length, open, true, ALONG_LEAST) : 0;
/**
 * Sentences into passages, in order and word for word. The first is kept short
 * (`first` letters, or its first part), so that she begins soon. `lead` is the
 * speech already planned and not yet said, in seconds.
 */
function paced(sentences, { first = FIRST_CHUNK_CHARS, lead = 0, goesOn = false } = {}) {
  // `goesOn`: the first of them is the rest of a sentence she has begun.
  const chunks = [], queue = sentences.map((text, i) => ({ text, begins: !goesOn || i > 0 }));
  while (queue.length) {
    const cap = first && !chunks.length ? first : roomFor(lead);
    let { text, begins } = queue.shift();
    if (spokenLength(text) > cap) {
      const cut = breathFor(text, cap, begins, lead), [head, ...tail] = cut ? [text.slice(0, cut), text.slice(cut).trim()] : splitLong(text);
      queue.unshift(...tail.map(text => ({ text, begins: false })));
      text = head;
    } else while (queue.length && spokenLength(text) + 1 + spokenLength(queue[0].text) <= cap) text += " " + queue.shift().text;
    const along = first && !chunks.length && queue.length && queue[0].begins ? alongWith(text, queue[0].text) : 0;
    if (along) { const next = queue.shift().text; text += " " + next.slice(0, along); queue.unshift({ text: next.slice(along).trim(), begins: false }); }
    chunks.push(text);
    lead = leadAfter(lead, spokenLength(text));
  }
  return chunks;
}

// The chunk plan for one answer. `gatePassed` is the Aegis output
// gate's verdict on this exact text (the UI renders only passed
// answers as messages; withheld drafts never become messages and
// must never reach this function as speakable). The text is
// reduced with voice.mjs speechText first (markup read as words,
// the MAX_SPEECH_CHARS cap), so what is chunked is exactly what
// the existing speak path would have said — in pieces.
export function speechChunkPlan({ text, gatePassed = false, persona = "athena", from = 0 } = {}) {
  if (typeof text !== "string")
    throw new TypeError("speech-stream plan: text must be a string");
  if (!Number.isInteger(from) || from < 0)
    throw new TypeError("speech-stream plan: from must be a non-negative integer");
  if (typeof gatePassed !== "boolean")
    throw new TypeError("speech-stream plan: gatePassed must be a boolean");
  if (persona === "aegis")
    return Object.freeze({
      speakable: false, chunks: Object.freeze([]), truncated: false,
      refused: "aegis-verdict",
      reason: "Aegis verdicts are never auto-spoken; they are rendered visually.",
    });
  if (persona !== "athena")
    throw new TypeError(`speech-stream plan: unknown persona ${String(persona)}`);
  if (!gatePassed)
    return Object.freeze({
      speakable: false, chunks: Object.freeze([]), truncated: false,
      refused: "not-gate-passed",
      reason: "Only text that passed the Aegis output gate is speakable; this text has no passing verdict.",
    });
  const { text: clean, truncated } = speechText(text);
  if (!clean)
    return Object.freeze({
      speakable: false, chunks: Object.freeze([]), truncated: false,
      refused: "empty",
      reason: "Nothing speakable remains after markup is reduced to words.",
    });
  // READ-ON-1: `from` letters of what she says were heard before she was stopped.
  // The rest is planned like an answer of its own, so it begins as soon as one does.
  let begin = from < clean.length ? from : 0;
  while (begin > 0 && clean[begin - 1] !== " ") begin--;
  const pieces = paced(splitSentences(clean.slice(begin)));
  const chunks = pieces.map((piece, index) => Object.freeze({
    index, text: piece, final: index === pieces.length - 1,
  }));
  return Object.freeze({
    speakable: true, chunks: Object.freeze(chunks), truncated,
    // What was heard before: not said again, and read-along.mjs knows where she is by it.
    before: clean.slice(0, begin).trimEnd(),
    refused: null,
    reason: "Gate-passed answer, sentence-chunked for streaming synthesis.",
  });
}

// SPEAK-EARLY-1: a plan that grows while she is still writing, so
// she starts to speak after her first sentence instead of her last.
// It is still ONE plan and still only gate-passed text: the draft
// the UI holds is what src-tauri/src/stream_gate.rs released, and
// every word of it was scanned together with all before it.
//
// - Only finished sentences are taken. The newest one never is: its
//   end may still be on its way. Nor is one inside an open link.
//   The one exception is `breath` below: the first part of a sentence,
//   when she would otherwise be silent.
// - What was planned stays. When the finished answer turns out to
//   begin differently (the app corrects some answers), finish() says
//   so and the caller reads that answer from its start instead.
// STUCK-MARK-1: only what the words behind it can still change: an open pair, a link
// whose end is not written, the head of a table. Any other mark is a mark for good:
// "~20 minutes", "C#", "[your name]", "my_file", "5 < 7". Each of those used to keep her
// silent from that sentence on, until the last word of the answer was written.
const STILL_MARKUP = /[*`|]|~~|(?<!\w)_(?=\S)|\[[^\]]*$|\]\(|<(?=[a-z\/]|$)/i;
const FIRST_WORDS = 30;    // "Sure!" alone would leave a gap after it
const FULL_ENOUGH = 90;    // shorter ones wait for company while she has more to say

// SPEAK-SOONER-1: where a speaker takes a breath inside a sentence. A long first
// sentence kept her silent until its last word was written and all of it was
// made into sound; now she begins with its first part, as a person would.
// Never before a figure: "March 3, 1809" and "1, 2 or 3" are said in one go.
// A comma is such a place only where a new part of the sentence begins: before a
// joining word ("…, and they…", "…, which…"), or after the opening part of a
// sentence that begins with one ("If your dog ate chocolate, call…"). The comma
// in "a flat, safe place" or in "fever, body aches and a cough" is not.
// Never before a figure: "March 3, 1809" and "1, 2 or 3" are said in one go.
const BREATH = /[;:](?= \D)| [—–](?= )|,(?= (?:and|but|or|so|yet|nor|because|since|although|though|while|whereas|when|whenever|where|which|who|whose|if|unless|until|once|as|then|with|without|after|before|not|especially|including|such|like|for example|for instance|you|it|they|we|he|she|this|that|these|those|there|mostly|often|usually|mainly|sometimes|even|known|called|named|located|made of|based|thanks|depending|compared|[a-z]{3,}ing (?:the|an?|us|it|them|him|her|its|their|our|your|my|about|around|from|to|in|on|with|for|at|into|through|by|up|down|out|over|along|as|that|how|what|each|every|all|more|some)) )/g;
const OPENER = /^(?:If|When|Whenever|While|Although|Though|Because|Since|As|After|Before|Once|Unless|Until|To|For|In|On|At|With|Without|By|During|From|Whether|Even|Like|Unlike|Given|Based|According|Instead|Despite)\b[^,;:]*,(?= \D)/;
const BREATH_TAIL = 20;    // ", too." is not worth a breath
const BREATH_OPEN = 12;    // letters written after it, in a sentence that is not finished
/**
 * Where to stop for breath in the first `cap` letters of `words`: after the last
 * such place that leaves enough to say on both sides, or 0. `open`: the sentence
 * is still being written. `begins`: `words` are the beginning of their sentence.
 */
function breath(words, cap, open, begins, least = FIRST_WORDS) {
  const ends = [...words.slice(0, cap).matchAll(BREATH)].map(mark => mark.index + mark[0].length);
  if (begins) ends.push(OPENER.exec(words.slice(0, cap))?.[0].length ?? 0);
  let cut = 0;
  for (const end of ends) if (end > cut && end >= least && words.length - end >= (open ? BREATH_OPEN : BREATH_TAIL)) cut = end;
  return cut && !STILL_MARKUP.test(words.slice(0, cut)) ? cut : 0;
}

export function createGrowingPlan() {
  const chunks = [], planned = [];
  // What she has already been given of the sentence after `planned`: its first part.
  // `lead`: the speech planned and not yet said, in seconds, as far as the plan can tell (FIRST-GAP-1).
  let part = "", lead = 0;
  const plan = { speakable: true, chunks, open: true };
  const sentencesOf = text => splitSentences(speechText(text).text);
  const goesOn = sentences => planned.every((sentence, i) => sentence === sentences[i])
    && (!part || (sentences[planned.length] ?? "").startsWith(part));
  const rest = sentence => sentence.slice(part.length).trim();
  const add = texts => { for (const text of texts) { chunks.push(Object.freeze({ index: chunks.length, text, final: false })); lead = leadAfter(lead, spokenLength(text)); } };
  return Object.freeze({
    plan,
    /**
     * Take the next passage from what is written so far. `ahead` is how many
     * planned passages she has not begun, `waiting` that she has said them all
     * and is silent. Says how many were added.
     */
    feed(draft, ahead = 0, waiting = false) {
      if (!plan.open) return 0;
      // An open code block would be read out as words.
      const closed = draft.split("```").length % 2 ? draft : draft.slice(0, draft.lastIndexOf("```"));
      // A row of a table is whole only when its line is. The one still being written
      // has empty places, and they would be read out as "blank" (TABLE-ALOUD-1).
      const lines = closed.split("\n");
      if (lines.at(-1).includes("|")) lines.pop();
      // Nor is the head of a table known as one before the line of dashes under it.
      if (!lines.at(-1)?.trim()) lines.pop();
      if (lines.at(-1)?.includes("|") && !lines.at(-2)?.includes("|")) lines.pop();
      const all = sentencesOf(lines.join("\n")), sentences = all.slice(0, -1);
      if (!goesOn(all)) return 0;
      // She has said all there was: whatever comes next is late already.
      if (waiting) lead = 0;
      const cap = chunks.length ? roomFor(lead) : FIRST_CHUNK_CHARS;
      let text = "", taken = 0, full = false;
      for (const [at, sentence] of sentences.slice(planned.length).entries()) {
        const words = part && !at ? rest(sentence) : sentence;
        if (STILL_MARKUP.test(words)) break;
        if (text && spokenLength(text) + 1 + spokenLength(words) > cap) { full = true; break; }
        text += (text ? " " : "") + words; taken++;
        // The end of a sentence she has begun is said on its own: it is needed soon.
        if (part) { full = true; break; }
      }
      // Her first words, or she has fallen silent because the writing is slow:
      // the first part of a sentence will do, where there is a place to take a breath.
      // The same for a whole sentence that could not be made into sound in time (FIRST-GAP-1).
      const late = taken === 1 && spokenLength(text) > cap;
      if (late || !taken && (waiting || !chunks.length)) {
        const whole = all[planned.length] ?? "", from = whole.length - whole.slice(part.length).trimStart().length;
        const cut = late ? breathFor(whole.slice(from), cap, !part, lead) : breath(whole.slice(from), chunks.length ? FULL_ENOUGH : FIRST_BREATH, planned.length === all.length - 1, !part);
        if (cut) { part = whole.slice(0, from + cut); add([whole.slice(from, from + cut)]); return 1; }
      }
      if (!taken || !full && (chunks.length ? ahead > 0 && text.length < FULL_ENOUGH : text.length < FIRST_WORDS)) return 0;
      planned.push(...sentences.slice(planned.length, planned.length + taken)); part = "";
      if (!chunks.length) {
        const next = all[planned.length] ?? "", along = alongWith(text, next, planned.length === all.length - 1);
        if (along) { part = next.slice(0, along); add([text + " " + part]); return 1; }
      }
      const before = chunks.length;
      add(splitLong(text));
      return chunks.length - before;
    },
    /** The answer is finished: plan the rest. False when it does not begin as planned. */
    finish(text) {
      const sentences = sentencesOf(text), same = goesOn(sentences);
      plan.open = false;
      if (same) {
        const left = sentences.slice(planned.length);
        const goesOn = !!part;
        if (part) left[0] = rest(left[0]);
        add(chunks.length ? paced(left.filter(Boolean), { first: 0, lead, goesOn: goesOn && !!left[0] }) : paced(left));
      }
      return same;
    },
    /** Nothing more belongs to it: she says what is planned and no more. */
    close() { plan.open = false; },
  });
}

// The next chunk to synthesise, or null when the queue is done
// (the caller then fires queue_end). Indexes are the plan's own;
// an out-of-range index throws rather than skipping silently.
export function nextSpeechChunk(plan, index) {
  if (!plan || typeof plan !== "object" || !Array.isArray(plan.chunks))
    throw new TypeError("speech-stream queue: plan must be a speechChunkPlan result");
  if (!Number.isInteger(index) || index < 0)
    throw new TypeError("speech-stream queue: index must be a non-negative integer");
  if (index > plan.chunks.length)
    throw new TypeError("speech-stream queue: index is past the end of the plan");
  return index === plan.chunks.length ? null : plan.chunks[index];
}

// The barge-in decision: the owner spoke (or stopped playback)
// while Athena was speaking. Synthesis stops now, the partial
// answer is marked interrupted, the unspoken queue is discarded,
// and there is no silent resume — an owner replay starts over.
/**
 * READ-ON-1: how many letters of what she says stand before passage `index`
 * of `plan`, counted from the start of the answer. speechChunkPlan's `from`.
 */
export function speechPlace(plan, index) {
  let letters = plan?.before ? plan.before.length + 1 : 0;
  for (const chunk of plan?.chunks.slice(0, Math.max(0, index)) ?? []) letters += chunk.text.length + 1;
  return letters;
}

export function speechBargeIn({ spokenChunks = 0, totalChunks = 0, canReplay = true, canReadOn = false } = {}) {
  for (const [name, value] of [["spokenChunks", spokenChunks], ["totalChunks", totalChunks]])
    if (!Number.isInteger(value) || value < 0)
      throw new TypeError(`speech-stream barge-in: ${name} must be a non-negative integer`);
  if (spokenChunks > totalChunks)
    throw new TypeError("speech-stream barge-in: spokenChunks cannot exceed totalChunks");
  return Object.freeze({
    action: "stop-now",
    stopBudgetMs: SPEECH_STREAM_BUDGETS.stopToSilenceMs,
    state: "interrupted",
    markInterrupted: true,
    discardQueue: true,
    unspokenChunks: totalChunks - spokenChunks,
    resume: "never-silent",
    // Replay is the button under that answer. Where it is not on the screen, the line does not name it.
    // READ-ON-1: past her first passage there is a rest to hear, and a button for it.
    reason: !canReplay ? "She stopped speaking." : canReadOn ? "She stopped speaking. Press Read on to hear the rest."
      : "She stopped speaking. Press Replay to hear it from the start.",
  });
}
