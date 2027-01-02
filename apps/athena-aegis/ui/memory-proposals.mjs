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

import { RegExp } from "./kept-pattern.mjs";
import { MEMORY_LIMITS, looksSecret, normaliseNote } from "./athena-memory.mjs";
import { dayFact, placeNote } from "./told.mjs";
import { dealNote } from "./told-deals.mjs";
import { selfNamed } from "./proper.mjs";
import { lastingNote, placed } from "./lasting-notes.mjs";

const flatten = text => String(text ?? "").replace(/\s+/g, " ").trim();

// Words after "I'm a" that describe a passing state, not who the owner is.
const PASSING = /^(?:a|an)\s+(?:bit|little|lot|tad|sort|kind|touch|mess|wreck|hour|minute|mile|block|inch|idiot|fool)\b/i;
// Hypotheticals and reported speech are not facts about the owner.
const HEDGED = /\b(?:if|maybe|perhaps|suppose|pretend|imagine|what if|would you|could you|can you)\b/i;

const NOT_EATEN = /\b(?:can't|cannot|can not|doesn't|does not|don't|do not) (?:eat|drink|have)\b/i;
// Said of today, not of the person.
const TODAY = /\b(?:today|tonight|tomorrow|yesterday|now|this (?:morning|afternoon|evening|week|weekend|late|early)|so late|any ?more|lately|at the moment|all day|yet|anything|enough|much)\b/i;
const TONIGHT = /\b(?:tonight|today|tomorrow|right now|this (?:morning|afternoon|evening|weekend)|for (?:\w+ )?(?:dinner|lunch|breakfast|brunch|supper|dessert))\b|^i(?: am|'m) making (?:(?:a|an|some|my|the|our) )?(?:\w+ )?(?:dinner|lunch|breakfast|supper|soup|stew|chili|pasta|spaghetti|lasagna|pizza|tacos|cookies|cake|pancakes|bread|coffee|tea|a list|progress|sense)\b/i;
// "My son is allergic to eggs, what can I bake?" and "a cake for my son who is allergic to eggs".
const THEN_ASKS = /^(.{6,}?)(?:[,;]\s*(?:so |and |but )?(?:what|how|can|could|which|where|should|is there|are there|do you|any)|\s+(?:so |and |but )?(?:(?:what|which) (?:\w+ )?(?:can|could|do|does|should|is|are|would)|(?:how|where) (?:can|could|do|does|should|is|are|would)|(?:can|could|should) i|is there|are there))\b.*$/i;
const SAID_OF = /\b((?:my|our) [\p{L}' ]{2,40}?),? (?:who|that|which)(?: (is|are|has|have|can't|cannot|doesn't|does not|don't|do not)|'s) (.{3,}?)(?:[?.!]|,.*)?$/iu;

const NAME = String.raw`([\p{L}][\p{L}'-]{0,30}(?:\s[\p{L}][\p{L}'-]{0,30})?)`;

// Who lives with the owner, or belongs to them.
const KIN = String.raw`(?:(?:older|younger|oldest|youngest|little|big|best|step) ?)?(?:wife|husband|partner|girlfriend|boyfriend|fiancée?|son|daughter|kids?|children|child|baby|boy|girl|twins|mom|mum|mother|dad|father|parents|sister|brother|grandma|grandpa|grandmother|grandfather|grandson|granddaughter|niece|nephew|friend|roommate|dog|cat|puppy|kitten|rabbit|horse|bird)`;
// What stays so: an allergy, a diet, an age, a job. "Sick" and "at school" pass.
const LASTING = String.raw`(?:(?:very |severely |badly |highly |also )?(?:allergic to\s+.{2,}|(?:lactose|gluten)[- ]intolerant.*|intolerant to\s+.{2,}|vegetarian|vegan|pescatarian|diabetic|celiac|coeliac|asthmatic|autistic|colou?r ?blind|deaf|blind|left[- ]handed|pregnant)|\d{1,3}(?:(?:,? (?:and )?\d{1,3})*(?: years? old| months? old)?)|(?:a|an) (?!bit|little|lot|tad|sort|kind|touch|mess|wreck|pain|joy)[\p{L}' -]{3,40})`;
const CONDITION = String.raw`(?:(?:a|an|severe|bad|type \d|mild) )*(?:[\p{L}]+ )?(?:asthma|diabetes|celiac disease|coeliac disease|eczema|epilepsy|adhd|autism|dyslexia|high blood pressure|allerg(?:y|ies)|intolerance)(?: (?:to|against)\s+.{2,})?`;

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
  { kind: "about", re: new RegExp(LEAD + String.raw`(my (?:pronouns are|time ?zone is|birthday is|team is|company is|job is|role is|favou?rite \w+ is)\s+.{2,})$`, "i") },
  // The people and animals at home: what they are called, what they must not
  // eat, their birthdays. What is only so today ("my son is sick") stays out.
  { kind: "home", re: new RegExp(LEAD + String.raw`((?:my|our) ${KIN}(?:'s name is|'s birthday is|'s (?:favou?rite) \w+ is| (?:is|are) (?:called|named)| was born (?:on|in))\s+.{2,})$`, "iu") },
  { kind: "home", re: new RegExp(LEAD + String.raw`((?:my|our) ${KIN}(?:,? ${NAME},?)? (?:(?:is|are|'s) ${LASTING}|(?:has|have) ${CONDITION}|(?:can't|cannot|can not|doesn't|does not|don't|do not|never) (?:eat|drink|have)\s+.{2,}|works? (?:as|at|for|in)\s+.{2,}|lives? in\s+.{2,}))$`, "iu") },
  { kind: "home", re: new RegExp(LEAD + String.raw`(i(?:(?: am|'m) ${LASTING}| have ${CONDITION}|(?: can't| cannot| don't| do not| never) (?:eat|drink)\s+.{2,}))$`, "iu") },
  { kind: "home", re: new RegExp(LEAD + String.raw`((?:i|we) have (?:a|an|one|two|three|four|five|six|\d) (?:\w+ ){0,2}(?:kids?|children|sons?|daughters?|boys?|girls?|dogs?|cats?|puppy|puppies|kittens?|rabbits?|horses?|birds?)(?:,? (?:and|named|called|aged?|in) .{2,})?)$`, "iu") },
  { kind: "home", re: new RegExp(LEAD + String.raw`((?:my|our) (?:wedding )?anniversary is\s+.{2,})$`, "i") },
];

// "My brother mark lives in boston".
const SMALL_NAME = new RegExp(String.raw`(?<=^(?:my|our) ${KIN} )\p{Ll}[\p{L}'-]+(?= (?:is|has|lives?|works?|can't|cannot|doesn't|never)\b)`, "iu");

function capitalise(name) {
  return name.split(" ").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
}

// Split into sentences, keeping the terminator so questions can be told apart.
function sentences(text) {
  return flatten(text).match(/[^.!?\n]+[.!?]*/g)?.map(s => s.trim()).filter(Boolean) ?? [];
}

const TRAILING = /[,;]?\s*(?:by the way|btw|thanks|thank you|fyi|just so you know|though|tho|lol|haha|anyways?|you know)\s*$/i;

/** The note a sentence would become, or null. Exported for tests. */
export function noteFromSentence(sentence) {
  const s = flatten(sentence);
  if (!s) return null;
  // A question is not a fact, but it often brings one along.
  const before = THEN_ASKS.exec(s)?.[1], first = before && noteFromFact(before);
  if (first) return first;
  const [, who, does = "is", what] = SAID_OF.exec(s) ?? [], theirs = who && noteFromFact(`${who} ${does} ${what}`);
  if (theirs?.kind === "home") return theirs;
  return before || /\?\s*$/.test(s) ? null : noteFromFact(s);
}

function noteFromFact(s) {
  const body = s.replace(/[.!]+$/, "").replace(TRAILING, "").trim();
  if (HEDGED.test(body) || /\ballergic to (?:something|it|that|this|everything|work|mornings|mondays|you|them)$/i.test(body)) return null;
  const own = selfNamed(body); if (own) return { kind: "name", note: normaliseNote(`My name is ${own}`) };
  // LASTING-NOTES-1: "we adopted a cat, her name is Olive", "I can't stand cilantro".
  const lasting = normaliseNote(lastingNote(body));
  if (lasting && lasting.length <= MEMORY_LIMITS.maxNoteChars) return { kind: "home", note: lasting };
  if (/\b(?:not|n't)\b|n't\b/i.test(body) && !/\b(?:don't|do not) like\b/i.test(body) && !NOT_EATEN.test(body)) {
    // "my name is not X", "I'm not a developer": negations are skipped,
    // except a stated dislike and what somebody does not eat.
    return null;
  }
  for (const rule of RULES) {
    const m = body.match(rule.re);
    if (!m) continue;
    if (rule.kind === "home" && TODAY.test(m[1])) return null;
    // "I'm making lasagna tonight" is supper, not a project of theirs.
    if (rule.kind === "project" && TONIGHT.test(m[1])) return null;
    if (rule.kind === "about" && /^i(?: am|'m) /i.test(m[1]) && PASSING.test(m[1].replace(/^i(?: am|'m)\s+/i, ""))) return null;
    const raw = rule.note ? rule.note(m) : m[1];
    const note = normaliseNote(raw.replace(/^i\b/, "I").replace(/^i'm\b/i, "I'm").replace(/^i'd\b/i, "I'd"));
    if (note.length > MEMORY_LIMITS.maxNoteChars) return null;
    // "My sister lives in ohio".
    return { kind: rule.kind, note: note.replace(SMALL_NAME, name => /^(?:who|that|also|still|just|now|only|never|really|always|and|in|is|has)$/i.test(name) ? name : capitalise(name)).replace(/(?<=\b(?:lives?|based) in |^I(?:'m| am) from )(\p{Ll}[\p{L} ]+)(?=\.?$)/u, name => placed(name) || name) };
  }
  // TOLD-ME-1: where something was put, and a birthday told without "my"
  // ("mom's birthday is May 3"). "Tomorrow" says nothing next week.
  const kept = placeNote(body) ?? dealNote(body) ?? (dayFact(body) && !TODAY.test(body) && !/day$/i.test(body) ? body.replace(new RegExp(LEAD, "i"), "") : null), note = normaliseNote(kept);
  if (note && note.length <= MEMORY_LIMITS.maxNoteChars) return { kind: "home", note };
  return null;
}

/**
 * "What do you know about me" said "I hold nothing yet", right after a chat about a cat, a friend and a job. What
 * was told in chats and would make a note, the newest first, without what the notes already say.
 */
export function toldBesides(notes, facts, most = 6) {
  const held = new Set(notes.map(note => key(note.text))), out = [];
  for (const fact of [...(typeof facts === "function" ? facts() : facts)].sort((a, b) => new Date(b.ts) - new Date(a.ts))) for (const sentence of sentences(flatten(fact.text))) {
    const found = noteFromSentence(sentence); if (!found || found.kind === "preference" || looksSecret(found.note) || held.has(key(found.note))) continue;
    held.add(key(found.note)); out.push(found.note); if (out.length === most) return out;
  }
  return out;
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
    // "His birthday is May 3" says nothing a month later.
    if (/^(?:he|she|his|her)\b/i.test(found.note)) continue;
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
