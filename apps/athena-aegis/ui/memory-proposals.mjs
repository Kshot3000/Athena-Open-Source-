// ATHENA-ALIVE-1 slice 2 (roadmap item 5): Athena proposes a memory
// note, the owner keeps it with one tap. Pure logic, no DOM.
//
// Memory should grow without the owner having to say "remember that",
// but the ATHENA-ALIVE-1 rule still holds: nothing is stored unless the
// owner asks. So this module only PROPOSES. The rules:
//
// - Detection is local and deterministic (fixed first-person patterns
//   below), not a model guess. The proposed note is the owner's own
//   sentence, lightly trimmed, so it says exactly what they said.
// - A proposal is shown under the owner's message; nothing is stored
//   until they press Remember, and that press runs the same
//   planRemember path (Aegis input screen, secret refusal, size and
//   capacity limits) as a typed "remember that".
// - No proposal for questions, hypotheticals, secrets, text Aegis
//   flags, notes already held, a full memory, or anything the owner
//   already declined in this session. At most one per message.
// - Proposals are never persisted: a declined or ignored one is gone
//   when the app closes.

import { MEMORY_LIMITS, looksSecret, normaliseNote } from "./athena-memory.mjs";

const flatten = text => String(text ?? "").replace(/\s+/g, " ").trim();

// Words after "I'm a" that describe a passing state, not who the owner is.
const PASSING = /^(?:a|an)\s+(?:bit|little|lot|tad|sort|kind|touch|mess|wreck)\b/i;
// Hypotheticals and reported speech are not facts about the owner.
const HEDGED = /\b(?:if|maybe|perhaps|suppose|pretend|imagine|what if|would you|could you|can you)\b/i;

const NAME = String.raw`([\p{L}][\p{L}'-]{0,30}(?:\s[\p{L}][\p{L}'-]{0,30})?)`;

// Each rule: kind, pattern matched against one sentence, and how to
// phrase the note. Patterns anchor at the sentence start (after an
// optional "also"/"btw"/"by the way"/"just so you know").
const LEAD = String.raw`^(?:(?:also|and|oh|btw|fyi|by the way|just so you know|for the record|for context)[,:]?\s+)?`;
const RULES = [
  { kind: "name", re: new RegExp(LEAD + String.raw`(?:my name is|my name's)\s+${NAME}$`, "iu"),
    note: m => `My name is ${capitalise(m[1])}` },
  { kind: "name", re: new RegExp(LEAD + String.raw`(?:please\s+)?call me\s+${NAME}$`, "iu"),
    note: m => `Call me ${capitalise(m[1])}` },
  { kind: "preference", re: new RegExp(LEAD + String.raw`((?:i'd rather|i (?:prefer|would rather|always want|never want|like (?:my|your|it when)|don't like (?:my|your|it when)|do not like (?:my|your|it when)))\s+.{3,})$`, "i") },
  { kind: "preference", re: new RegExp(LEAD + String.raw`(?:please\s+)?((?:always|never|from now on,?)\s+(?:answer|reply|respond|keep|use|write|give|call|speak|talk|explain|show|include|avoid|skip|start|end|ask)\b.{2,})$`, "i") },
  { kind: "about", re: new RegExp(LEAD + String.raw`(i(?: am|'m) (?:a|an)\s+.{3,})$`, "i") },
  { kind: "about", re: new RegExp(LEAD + String.raw`((?:i (?:work as|work at|work for|work in|live in|study|teach|run)|i(?: am|'m) (?:based in|from))\s+.{2,})$`, "i") },
  { kind: "project", re: new RegExp(LEAD + String.raw`(i(?: am|'m) (?:working on|building|writing|making|planning|learning|training for|preparing for)\s+.{3,})$`, "i") },
  { kind: "about", re: new RegExp(LEAD + String.raw`(my (?:pronouns are|time ?zone is|birthday is|partner is|wife is|husband is|dog is|cat is|kids are|son is|daughter is|team is|company is|job is|role is|favou?rite \w+ is)\s+.{2,})$`, "i") },
];

function capitalise(name) {
  return name.split(" ").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
}

// Split into sentences, keeping the terminator so questions can be told apart.
function sentences(text) {
  return flatten(text).match(/[^.!?\n]+[.!?]*/g)?.map(s => s.trim()).filter(Boolean) ?? [];
}

const TRAILING = /[,;]?\s*(?:by the way|btw|thanks|thank you|fyi|just so you know)\s*$/i;

/** The note a sentence would become, or null. Exported for tests. */
export function noteFromSentence(sentence) {
  const s = flatten(sentence);
  if (!s || /\?\s*$/.test(s)) return null; // questions are not facts
  const body = s.replace(/[.!]+$/, "").replace(TRAILING, "").trim();
  if (HEDGED.test(body)) return null;
  if (/\b(?:not|n't)\b/i.test(body) && !/\b(?:don't|do not) like\b/i.test(body)) {
    // "my name is not X", "I'm not a developer": negations are skipped,
    // except a stated dislike, which is a real preference.
    return null;
  }
  for (const rule of RULES) {
    const m = body.match(rule.re);
    if (!m) continue;
    if (rule.kind === "about" && /^i(?: am|'m) /i.test(m[1]) && PASSING.test(m[1].replace(/^i(?: am|'m)\s+/i, ""))) return null;
    const raw = rule.note ? rule.note(m) : m[1];
    const note = normaliseNote(raw.replace(/^i\b/, "I").replace(/^i'm\b/i, "I'm").replace(/^i'd\b/i, "I'd"));
    if (note.length > MEMORY_LIMITS.maxNoteChars) return null;
    return { kind: rule.kind, note };
  }
  return null;
}

const key = note => flatten(note).toLowerCase().replace(/[.!]+$/, "");

/**
 * Decide whether to propose a note for one owner message.
 * Returns {kind, note} or null.
 *
 * @param {string} text the owner's message as sent
 * @param {{text:string}[]} notes notes already held
 * @param {{findings?:unknown[], declined?:Set<string>|string[], mode?:string}} opts
 *   findings: the Aegis input screen's findings for `text`
 *   declined: notes the owner already turned down this session
 */
export function proposeMemory(text, notes = [], { findings = [], declined = [], mode = "athena" } = {}) {
  if (mode !== "athena") return null; // Aegis mode is for verdicts, not small talk
  if (findings.length) return null;
  const flat = flatten(text);
  if (!flat || flat.length > 1200 || looksSecret(flat)) return null;
  if (notes.length >= MEMORY_LIMITS.maxNotes) return null;
  const held = new Set(notes.map(n => key(n.text)));
  const turnedDown = new Set([...declined].map(key));
  for (const sentence of sentences(flat)) {
    const found = noteFromSentence(sentence);
    if (!found) continue;
    if (looksSecret(found.note)) return null;
    if (held.has(key(found.note)) || turnedDown.has(key(found.note))) continue;
    return found;
  }
  return null;
}

/** The words on the proposal row, so tests and the GUI agree. */
export const PROPOSAL_LABELS = Object.freeze({
  ask: "Keep this in memory?",
  keep: "Remember",
  dismiss: "Not now",
  kept: "Kept in memory · on this device",
});
