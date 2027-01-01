// Athena's voice settings, speakable text, and cast-voice clips.
//
// Kyle's rule (2026-12-12): Athena reading text is Kokoro-82M ONLY,
// on PC and phone (ui/neural-voice.mjs + the native core). Which of
// its voices is the owner's choice (HER-VOICES-1), Isabella at first. This module deliberately contains no speech
// engine of its own: if Kokoro is unavailable or fails, the caller
// stays silent and shows the reason — no other voice ever reads
// her answers. Aegis likewise has no text-reading voice; he is
// heard only in the pre-rendered cast verdict clip below.
//
// Safety: only text the UI has already rendered is ever reduced
// for speech here — answers that passed the Aegis output gate and
// were shown to the user. Withheld drafts never reach it, and
// Aegis is never auto-spoken.

export const VOICE_SETTINGS_KEY = "athena.voice.settings.v1";
// About eleven minutes of reading. It was 1,500, and on the test PC
// a 300-word answer broke off after "which dramatical …" with a
// third of it unsaid (READ-TO-THE-END-1).
export const MAX_SPEECH_CHARS = 12000;
const REST_ON_SCREEN = "The rest is on the screen.";

function defaultStorage() {
  return deviceStorage() ?? undefined;
}

// Settings keep their v1 shape (autoSpeak / rate / voiceURI) so a
// stored choice from an older build still loads cleanly. voiceURI
// belonged to the removed engine and can never select a voice again.
// `who` is which of Kokoro's voices she speaks in (HER-VOICES-1).
// PACE-1: rate is how fast she speaks, 1 unless the owner asked for
// something else.
export function defaultVoiceSettings() {
  return { autoSpeak: false, rate: 1, voiceURI: null, who: HERS };
}

function cleanVoiceURI(value) {
  return typeof value === "string" && value.trim() ? value : null;
}

export function loadVoiceSettings(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(VOICE_SETTINGS_KEY);
    if (!raw) return defaultVoiceSettings();
    const parsed = JSON.parse(raw);
    return {
      autoSpeak: parsed?.autoSpeak === true,
      rate: clampRate(parsed?.rate),
      voiceURI: cleanVoiceURI(parsed?.voiceURI),
      who: voiceOf(parsed?.who).id,
    };
  } catch {
    return defaultVoiceSettings();
  }
}

export function saveVoiceSettings(settings, storage = defaultStorage()) {
  const clean = {
    autoSpeak: settings?.autoSpeak === true,
    rate: clampRate(settings?.rate),
    voiceURI: cleanVoiceURI(settings?.voiceURI),
    who: voiceOf(settings?.who).id,
  };
  try { storage?.setItem(VOICE_SETTINGS_KEY, JSON.stringify(clean)); } catch { /* storage unavailable */ }
  return clean;
}

function clampRate(rate) {
  const n = Number(rate);
  if (!Number.isFinite(n)) return 1;
  return Math.min(2, Math.max(0.5, n));
}

// Reduce rendered answer text to something speakable: code fences
// and inline-code/backtick markup are read as words, not symbols;
// whitespace collapses; very long answers are capped so a single
// tap cannot start an unbounded narration.
// APP-CHAT-MD-2 follow-up: speech is generated from the SAME parsed
// blocks the screen renders (ui/markdown.mjs), never from a second,
// looser re-parse of the raw text. A pipe in prose stays prose, an
// empty table cell is spoken as "blank" so later values keep their
// column, a one-column table is a table, task state is spoken
// ("done:" / "not done:"), and struck-through text is marked
// ("struck through:") instead of being read as current. Inline code
// stays literal, tildes and all.
import { HERS, voiceOf } from "./her-voices.mjs";
import { deviceStorage } from "./device-storage.mjs";
import { parseMarkdown } from "./markdown.mjs";
import { inLanguage, language, languageOf } from "./language.mjs";

// parseInline is flat, so a span's text can still carry nested
// markup the screen shows nested or literal: a strikethrough
// inside bold is marked here too, and backticks inside a span
// unwrap to their words (a top-level code span stays literal).
// Reductions run over a whole run of adjacent non-code spans, not
// span by span: a link whose text is itself formatted is split by
// parseInline into several spans ("[", strong, "](url)"), and only
// the joined run still shows the link whole — reduced per span, the
// raw [text](url) reached the listener, URL and all. A del span's
// content rides the run behind private-use markers so the same
// reductions apply inside it before it is marked struck-through.
// Underscores and # inside ordinary words are NOT markup (the
// screen shows snake_case and C# literally), so only real emphasis
// pairs unwrap and only line-leading markers strip.
const DEL_OPEN = "\uE000", DEL_CLOSE = "\uE001";
function spokenRun(text) {
  return text
    .replace(/~~(?=\S)([\s\S]+?)(?<=\S)~~/g, "struck through: $1")
    .replace(/`+([^`]*)`+/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    // A bare web address is said by its site alone: "en.wikipedia.org",
    // not every letter of the path after it (6.6 s of spelling on the test PC).
    .replace(/<((?:https?:\/\/|www\.)[^\s<>]+)>/g, "$1")
    .replace(/\b(?:https?:\/\/(?:www\.)?|www\.)([^\s\/?#)]+)[^\s)]*?([.,;:!?]?)(?=\s|\)|$)/g, "$1$2")
    // "3 * 5 = 15" is a sum, not emphasis: its star is said as "times".
    .replace(/(\d)[ \t]*\*[ \t]*(?=\d)/g, "$1 × ")
    // "Dial *67": a star on the keys of a telephone, not markup.
    .replace(/(^|\s)\*(\d)(\d)(?![\d*]|[^\n*]*\*)/g, "$1star $2 $3")
    .replace(/\*(?=\S)([^*]+?)(?<=\S)\*/g, "$1")
    .replace(/(?<!\w)_(?=\S)([^_]+?)(?<=\S)_(?!\w)/g, "$1")
    .replace(/\*/g, "")
    // SCHOOL-MATH-1: in "2x + 3 = 11" the x is a letter, where "2x" alone is "two times"; the long minus and the brackets are said too.
    .replace(/(\d)([abnxyz])(?=[²³⁴-⁹]|[)/]|\s*[+−=<>≤≥]|\s+-\s)/g, "$1 $2")
    .replace(/\)\((?=[^)]*\))/g, ") times (")
    .replace(/(?<![\w/])((?:\d+ )?[abnxyz]|\([^()]*\))\/(?=\d|\()/g, "$1 over ")
    .replace(/\s*−\s*(?=[\w(√π])/g, " minus ")
    // "#1 dad" is number one, not a heading.
    .replace(/^[ \t]*[#>]+(?!\d)[ \t]*/gm, "")
    .split(DEL_OPEN).join("struck through: ")
    .split(DEL_CLOSE).join("");
}
function spokenInline(spans) {
  let out = "", run = "";
  const flush = () => { if (run) { out += spokenRun(run); run = ""; } };
  for (const span of spans) {
    if (span.type === "code") { flush(); out += span.text; continue; }
    run += span.type === "del" ? DEL_OPEN + span.text + DEL_CLOSE : span.text;
  }
  flush();
  return out;
}
// STEPS-ALOUD-1: "one. Boil the water. two. Stir in" is a list read off a page. Somebody who explains it says "First, ... Second, ...".
const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"];
const COUNTS_ITSELF = /^\W*(?:first|second|third|next|then|finally|last|lastly|after that|now|step \d|day \d|number \d|question \d)\b/i;
let steps = false;
const stepWord = (n, words) => !steps || !ORDINALS[n - 1] ? `${n}. ` : COUNTS_ITSELF.test(words) ? "" : `${ORDINALS[n - 1]}, `;
const asSentence = s => (/(?:[.!?]["”’']?|[:;])$/.test(s) ? s : s + ".");
// LINES-ALOUD-1: a poem came out in one breath, "Roses are red Violets are blue Sugar is sweet". A line that ends
// without a mark gets a small pause when the next begins like a new one, and a stanza or a letter's "Sam" ends there.
const ENDED = /[.!?:;,…–—-]["'”’»)\]*_]*$/;
function withPauses(spans) {
  const lines = spans.map(span => span.text ?? "").join("").split("\n"), verse = lines.length > 2 && lines.every(line => line.trim().length < 60);
  if (lines.length < 2) return spans;
  // "**Notes**" on a line of its own, with the text right under it, ends there too: "Notes Too thick: a splash of broth" was one breath.
  // What comes after the line may be a span of its own: "*Ticket 12*", "**Day 2:** Beach" (LETTER-ALOUD-1).
  const after = at => /^\s*$/.test(spans[at].text.split("\n").at(-1)) ? (spans[at + 1]?.text ?? "").slice(0, 1) : "";
  return spans.map((span, at) => {
    const before = spans[at - 1]; if (span.type !== "text" || !before || before.type === "text" || !/^[ \t]*\n\s*[\p{Lu}"“[]/u.test(span.text + after(at)) || ENDED.test(before.text.trim())) return span;
    return { ...span, text: `${before.type === "strong" && (at === 1 || /\n\s*$/.test(spans[at - 2].text)) ? "." : ","}${span.text}` };
  }).map((span, at) => span.type === "text" ? { ...span, text: span.text.replace(/([^\n]*)\n(?=\s*(\S?))/g, (_, line, next) => !line.trim() || ENDED.test(line.trim()) || !(verse || /[\p{Lu}"“]/u.test(next || after(at))) ? `${line}\n` : `${line.trimEnd()},\n`) } : span);
}
const endsHere = (s, block) => block.type === "para" || block.type === "quote" ? s && !ENDED.test(s.trim()) && /[\p{L}\p{N})\]"”’']$/u.test(s.trim()) ? `${s.trimEnd()}.` : s : s;

function spokenBlock(block) {
  switch (block.type) {
    case "para": case "quote": return spokenInline(withPauses(block.inline));
    case "heading": return asSentence(spokenInline(block.inline));
    case "code": return "code block omitted.";
    case "rule": return "";
    case "list": return block.items.map((item, k) => {
      const task = block.tasks?.[k];
      const prefix = task === true ? "done: " : task === false ? "not done: "
        : block.ordered ? stepWord(block.start + k, spokenInline(item)) : "";
      const words = spokenInline(item), under = (block.under?.[k] ?? []).map(spokenBlock);
      return [words ? asSentence(prefix + words) : (prefix && task !== null && task !== undefined ? prefix.replace(/: $/, ".") : ""), ...under].filter(Boolean).join(" ");
    }).filter(Boolean).join(" ");
    case "table": {
      // TABLE-ALOUD-1: a listener has no columns. From three columns on, each value
      // is said with the name of its column ("Price: 4 dollars"), and the names are
      // not read out as a row of their own first. With two columns a row is "name: value".
      const cellText = spans => spokenInline(spans).trim() || "blank";
      const head = block.head.map(cellText), named = head.length > 2;
      const label = at => head[at] && head[at] !== "blank" ? `${head[at].replace(/[.!?:;,]+$/, "")}: ` : "";
      const parts = named ? [] : [asSentence(head.join(", "))];
      for (const row of block.rows) {
        const cells = row.map(cellText);
        if (named) parts.push(cells.map((cell, at) => asSentence(at ? label(at) + cell : cell)).join(" "));
        else if (cells.length === 2) parts.push(asSentence(`${cells[0].replace(/[.!?:;,]+$/, "")}: ${cells[1]}`));
        else parts.push(asSentence(cells.join(", ")));
      }
      if (block.omitted) parts.push(`${block.omitted} more ${block.omitted === 1 ? "row" : "rows"} not shown.`);
      if (block.droppedCells) parts.push(`${block.droppedCells} extra ${block.droppedCells === 1 ? "cell" : "cells"} not shown.`);
      return parts.join(" ");
    }
    default: return "";
  }
}

export function speechText(text) {
  // A fence that starts mid-paragraph is still a code block to a
  // listener: park it behind the spoken marker before parsing, the
  // same reduction the pre-parser speech pass always made. Fenced
  // blocks at line level parse as code blocks and land on the same
  // marker through spokenBlock.
  const parked = String(text ?? "").replace(/```mermaid\b[\s\S]*?```/gi, " There is a diagram here. ").replace(/```[\s\S]*?```/g, " code block omitted. ");
  // TABLE-ALOUD-2: the line that leads into a table ends there. With its colon kept, the name of
  // the first row was said as the end of that sentence ("…in a three-column table: Size.").
  steps = language === "en" && languageOf(parked, "en") === "en";
  const cleaned = parseMarkdown(parked)
    .map((block, at, blocks) => blocks[at + 1]?.type === "table" ? endsHere(spokenBlock(block).replace(/\s*:$/, "."), block) : blocks[at + 1] ? endsHere(spokenBlock(block), block) : spokenBlock(block)).filter(Boolean).join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= MAX_SPEECH_CHARS) return { text: cleaned, truncated: false };
  // Longer than she reads aloud: she stops where a sentence ends and
  // says where the rest is. Never in the middle of a word.
  const window = cleaned.slice(0, MAX_SPEECH_CHARS);
  const ends = [...window.matchAll(/[.!?…]["')\]]*(?=\s)/g)].at(-1);
  const end = ends ? ends.index + ends[0].length : 0;
  if (end > MAX_SPEECH_CHARS / 2) return { text: `${window.slice(0, end)} ${inLanguage(REST_ON_SCREEN)}`, truncated: true };
  // No sentence to end on: the last whole word. The cap counts
  // UTF-16 units, so it can land between the halves of a surrogate
  // pair; drop that half character rather than hand Kokoro's native
  // side a lone surrogate its JSON parser rejects.
  const space = window.lastIndexOf(" ");
  let capped = space > MAX_SPEECH_CHARS / 2 ? window.slice(0, space) : window;
  const last = capped.charCodeAt(capped.length - 1);
  if (last >= 0xD800 && last <= 0xDBFF) capped = capped.slice(0, -1);
  return { text: `${capped.trimEnd()} … ${inLanguage(REST_ON_SCREEN)}`, truncated: true };
}

// Recorded cast-voice clips (APP-VOICE-2): the fixed signature
// lines, rendered with the true cast voices (docs/VOICE.md) and
// bundled with the app, so the lines Athena and Aegis always say
// are spoken by the voices Kyle chose. A clip that cannot play
// stays silent with a visible reason (onError) — it never hands
// the line to another voice. Arbitrary Athena answers are read
// by Kokoro (ui/neural-voice.mjs), never pre-rendered here.
export const VOICE_CLIPS = Object.freeze({
  athenaVoiceOn: "./assets/audio/athena-voice-on.mp3",
  athenaReady: "./assets/audio/athena-ready.mp3",
  aegisBlocked: "./assets/audio/aegis-blocked.mp3",
});

let currentClip = null, observeClip = null;
export function observeAthenaClip(fn){ observeClip=fn; }

export function playClip(key, { makeAudio, onError } = {}) {
  // Own-property lookup (GROK-LOOKUP-AUDIT-1): "constructor" or
  // "__proto__" is an unknown clip, never a Function/Object "src".
  if (typeof key !== "string" || !Object.hasOwn(VOICE_CLIPS, key)) return { ok: false, reason: "unknown_clip" };
  const src = VOICE_CLIPS[key];
  const create = makeAudio || (s => { const a = new Audio(); a.src = s; return a; });
  try {
    stopClip();
    const audio = create(src);
    const release=key.startsWith("athena")?observeClip?.(audio):null;
    const clip = { audio, release };
    currentClip = clip;
    const fail = () => {
      // pause() can reject a still-pending play(). A deliberate Stop or
      // replacement must not report a failure for the new playback.
      if (currentClip !== clip) return;
      stopClip();
      onError?.();
    };
    // Media decoding can fail after play() has already resolved.
    audio.addEventListener?.("error", fail, { once: true });
    const played = audio.play?.();
    if (played && typeof played.catch === "function") played.catch(fail);
    return { ok: true, src };
  } catch {
    stopClip();
    return { ok: false, reason: "playback_failed" };
  }
}

export function stopClip() {
  const clip = currentClip;
  currentClip = null;
  try { clip?.audio.pause?.(); } catch { /* already stopped */ }
  clip?.release?.();
}
