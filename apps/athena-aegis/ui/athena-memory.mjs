import { RegExp } from "./kept-pattern.mjs";
import { deviceStorage } from "./device-storage.mjs";
import { NEAR } from "./meaning.mjs";
import { parseNoteAsk } from "./note-asks.mjs";
import { parseNoteSay, politely } from "./note-say.mjs";
import { isFirstName } from "./proper.mjs";

// ATHENA-ALIVE-1: Athena's owner-directed memory — pure logic, no DOM.
//
// Continuity is the first thing that makes her feel alive: she knows
// who the owner is and what they asked her to keep. The rules:
//
// - She remembers ONLY what the owner explicitly asks her to
//   ("remember that ...", "remember: ..."). Nothing is inferred or
//   harvested from ordinary chat, so the memory list is exactly what
//   the owner said, and the Memory panel can show all of it. Slice 2
//   (ui/memory-proposals.mjs) may OFFER a note from a first-person
//   sentence, but it is stored only when the owner presses Remember.
// - Every note passes the Aegis input screen (the caller passes its
//   findings) and a credential-shape check. Secrets are refused, not
//   stored and masked.
// - Capacity is a hard limit with an honest refusal ("forget
//   something first"), never a silent eviction.
// - The store is a versioned envelope; malformed data loads as empty
//   and says so, rather than crashing the app or guessing.
// - Notes reach the model framed as data (src-tauri/src/persona.rs
//   re-validates them natively with the same caps).

export const MEMORY_LIMITS = Object.freeze({
  // ATHENA-MEANING-1: 24 until recall could find the right few by meaning.
  // NEVER-FULL-1: 1,000 with every forget record still fit the megabyte two devices exchange (memory_share.rs).
  maxNotes: 1000,
  maxNoteChars: 200,
  promptNotes: 8,
  promptBytes: 900,
  // How many notes "what do you remember?" reads out in chat.
  recitedNotes: 40,
});
export const MEMORY_STORAGE_KEY = "athena.memory.v1";
export const MEMORY_VERSION = 1;

const utf8 = new TextEncoder();
const flatten = text => String(text ?? "").replace(/\s+/g, " ").trim();

// Credential shapes, a renderer-side mirror of the native screen
// (native_aegis.rs) so a refusal happens before anything is stored.
const SECRET_SHAPES = [
  /-----BEGIN (?:[A-Z0-9 ]{1,40} )?PRIVATE KEY-----/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}/,
  /\b(?:password|passwd|passcode|pin|secret|api[_ ]?key|token)\s*(?:is|=|:)\s*(?=\S{4,})\S*[\d@#$%^&*!?]\S*/i,
  /\b(?:\d[ -]?){13,19}\b/, // card-number shaped digit runs
];
// MEMORY-SCREEN-INVISIBLE-1: the shapes above match contiguous text,
// so an invisible/formatting character spelled INSIDE a shape (a
// zero-width space in "pass-word", in a token run, or in a card digit
// run) breaks the match and the secret would be stored. This is a
// refusal-side screen, so the fix is to judge a de-invisibled copy
// alongside the raw text: if either spelling reads as a secret, the
// note is refused. The stored text itself is never rewritten — a
// refusal is the whole action.
const INVISIBLE_CHARS = /[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g;
export function looksSecret(text) {
  const flat = flatten(text);
  if (SECRET_SHAPES.some(rule => rule.test(flat))) return true;
  const plain = flat.replace(INVISIBLE_CHARS, "");
  return plain !== flat && SECRET_SHAPES.some(rule => rule.test(plain));
}

// Explicit commands only, at the start of the message (an optional
// "Athena," and "please" are allowed). "Do you remember when..." is
// a question, not a command, and stays ordinary chat.
const LEAD = String.raw`^(?:athena[,:]?\s+)?(?:please\s+)?`;
const REMEMBER = new RegExp(LEAD + String.raw`remember(?:\s+that|\s*:)?\s+([\s\S]{1,2000})$`, "i");
const FORGET = new RegExp(LEAD + String.raw`forget(?:\s+that|\s+about|\s*:)?\s+([\s\S]{1,400})$`, "i");
const RECALL = new RegExp(LEAD + String.raw`(?:what do you (?:remember|know)(?: about me)?|what have i (?:asked|told) you to remember|what have you (?:remembered|learned) about me|show (?:me )?(?:your|my) memor(?:y|ies))\s*\??$`, "i");
const KEEP = new RegExp(LEAD + String.raw`(?:(?:keep|bear) in mind(?: that)?|make a note(?: that)|note that|(?:don't|do not|never) forget(?: that)?(?=\s+(?:my|i|i'm|we|our|that)\b))\s+([\s\S]{1,2000})$`, "i");
const KEEP_LAST = /^((?:my|i|i'm|we|our)\b[\s\S]{3,400}?)(?:[,.;]| and)? (?<!\byou )(?:please )?(?:remember|don't forget|keep in mind|make a note of) (?:that|this|it)(?: please)?\.?$/i;
const FORGET_ALL = new RegExp(LEAD + String.raw`(?:forget everything(?: (?:i told you|you remember|you know|about me))?(?: about me)?|(?:delete|erase|clear|wipe) everything you (?:know|remember|have)(?: about me)?)\s*\.?$`, "i");

// NOTE-WORDS-1: the everyday ways to ask for a note. Her model has no tool
// for notes, so a wording missed here ends in a promise and nothing kept.
// "Take notes" (no "a") stays the meeting tool, and a sentence with
// "remind me" in it stays a reminder.
const A_NOTE = String.raw`(?:(?:a|another|one more|a new|a quick|this) )?(?:quick )?(?:note|memo)`;
const NOTE_TAIL = String.raw`(?: of this| for me| for myself| saying| that says)?`;
// A note FOR somebody or IN some other place is not hers to keep: "add a
// note to the whiteboard", "make a note in my calendar".
const NOT_FOR = String.raw`(?! (?:(?:on|in|into|to|for|at) (?:my|the|our|a|an|this|that|his|her|their)\b|of (?!this\b|that\b|it\b)))`;
// Heads that need no colon: nothing else in the app starts this way.
const NOTE_OPEN = [
  String.raw`take (?:down )?${A_NOTE}${NOT_FOR}${NOTE_TAIL}`,
  String.raw`take note${NOTE_TAIL}(?= that\b|\s*:)`,
  String.raw`(?:make|add|save|create|store|start)(?: me)? ${A_NOTE}${NOT_FOR}${NOTE_TAIL}`,
  String.raw`(?:note|memo|message) to (?:self|myself)`,
  String.raw`write ${A_NOTE}(?= that (?!says?\b))`,
  String.raw`write (?:this|that|it) down`,
  String.raw`write down(?= that\b)`,
  String.raw`(?:jot|note) (?:(?:this|that|it) )?down`,
  String.raw`for (?:future|later) reference`,
];
// Heads that are ordinary words without a colon after them.
const NOTE_COLON = [
  String.raw`(?:new |quick )?(?:note|memo)`, "take notes(?: for me)?", "notes?", "write down", "save this", "keep this", "keep (?:this )?in mind",
  "remember this", String.raw`(?:don'?t|do not|never) forget(?: this)?`,
];
const NOTE_SAVE = new RegExp(LEAD + String.raw`(?:(?:${NOTE_OPEN.join("|")})\s*[:,–—-]?|(?:${NOTE_COLON.join("|")})\s*:)\s+(?:that\s+)?([\s\S]{1,2000})$`, "i");
// "Remember that." alone points at what the owner said just before.
const NOTE_THAT = new RegExp(LEAD + String.raw`(?:remember (?:that|this|it)(?: for (?:me|later))?|(?:save|keep|note|store) (?:that|this|it)(?: for (?:me|later))?|write (?:that|this|it) down|(?:jot|note) (?:that|this|it) down|keep (?:that|this|it) in mind|(?:make|take) a note of (?:that|this|it)|(?:don'?t|do not) forget (?:that|this|it))(?:,? please)?\s*[.!]?$`, "i");
const NOTE_BARE = new RegExp(LEAD + String.raw`(?:(?:take|make|add|save|create|write|start)(?: me)? ${A_NOTE}|(?:new )?note|(?:note|memo) to (?:self|myself)|(?:write|jot|note) (?:something )?down|take a memo)(?: for me)?(?:,? please)?\s*[.:!]?$`, "i");
const NOT_A_NOTE = /\bremind me\b|\b(?:don'?t|do not) let me forget\b/i;
const NOTES_ASKED = new RegExp(LEAD + String.raw`(?:what did i (?:ask|tell|want) you to (?:remember|keep|note|save)|what have i (?:asked|told) you to (?:keep|note|save)|what have you (?:got )?(?:saved|kept|noted|stored|written down)(?: for me| about me)?|what (?:notes|memories) (?:do you (?:have|hold|keep)|have you (?:got|kept|saved))(?: for me| about me| of mine)?|what (?:are|were) my notes|what(?:'s| is) in your memory|(?:read|list|tell me|give me|recite|go through)(?: me)?(?: back)? (?:all )?(?:of )?(?:my|your|the) (?:saved )?notes(?: to me| out| back(?: to me)?| aloud| out loud)?|how many notes (?:do you (?:have|hold)|do i have|have i (?:got|saved)))(?:,? please)?\s*[?.!]?$`, "i");
const REMOVE = String.raw`(?:forget|delete|remove|erase|drop|get rid of|throw away)`;
const NOTE_LAST = new RegExp(LEAD + String.raw`${REMOVE} (?:(?:the|my|that|your) )?(?:last|latest|newest|most recent) (?:note|memo|memory|one|thing)(?: (?:i|you) [\w' ]{1,40})?(?:,? please)?\s*[.!]?$`, "i");
// Only right after a note was kept; "delete that" alone can mean anything,
// and "forget it" (marked loose) is ordinary talk at any other moment.
const NOTE_JUST = new RegExp(LEAD + String.raw`(?:forget (?:that|it|this)(?: one| note| again)?|forget what i (?:just )?(?:told you|said)|${REMOVE} (?:that|this) (?:note|memo)|(?:never ?mind|scratch) that (?:note|memo))(?:,? please)?\s*[.!]?$`, "i");
const NOTE_ABOUT = new RegExp(LEAD + String.raw`(?:delete|remove|erase|drop|get rid of|throw away) (?:the|my|that|your) (?:note|memo) (?:about|on|that says|saying|with|for)\s+([\s\S]{1,400})$`, "i");

/** NOTE-WORDS-1: what to say when a note was asked for and no words came with it. */
export const NOTHING_TO_KEEP = Object.freeze({ ok: false, reason: "empty", reply: "Tell me what to keep: say “take a note”, then the words. To keep my last answer, say “save your answer as a note”." });
const QUESTION = /\?\s*$|^(?:what|who|whom|whose|when|where|why|how|which|is|are|was|were|am|can|could|do|does|did|will|would|should|shall|may|have|has)\b/i;
// Something asked of her ("write a poem about my cat") is not a fact to keep.
const ASKED_OF_HER = /^(?:athena[,:]? )?(?:please |can you |could you |would you |will you |let'?s |i (?:want|need|would like|'d like) you to )*(?:write|tell|give|show|make|draw|find|open|play|search|look|explain|translate|summari[sz]e|read|create|help|plan|list|set|start|stop|turn|add|put|send|check|call|go|do|say|sing|describe|compare|calculate|convert|define|spell|teach|quiz|take|remind|run|build|fix|pick|flip|roll|count|name|suggest|recommend|generate|imagine|try|keep|save|delete|remove|forget|remember|note|thanks?|hello|hi|hey|ok|okay|yes|no|good)\b/i;
/** The same, for words that can also begin a fact: "change food to 550" is an errand, "print shop opens at 9" is not. */
const ASKED_OF_A_PAGE = /^(?:now |and |then |please |ok(?:ay)?,? )*(?:change|rename|sort|move|rotate|crop|blur|cut|trim|swap|shuffle|mix|undo|merge|join|split|print|copy|share|export|download|zoom|pause|skip|replace|increase|decrease|raise|lower|round|hide|resize|shrink|compress|shorten|brighten|darken|straighten|mute|record|scan|reverse) (?:(?:it|that|this|them|these|those|the|all|every|my|an?|up|down|out|in|everything|back(?= to| again|[.!]?$))\b|[\w'-]+(?: [\w'-]+)? (?:to|by|into|as|and|with|under|after|before)\b)/i;
/** The owner's own last sentence in this chat, when it is something to keep: a statement, not a question or an errand. */
export function noteFromChat(messages, isErrand = () => false) {
  const last = [...(messages ?? [])].reverse().find(m => m.role === "user");
  const said = flatten(last?.content).replace(/’/g, "'");
  if (said.split(" ").length < 3 || /^(?:and |what about |how about )+(?:in|into|to) [\w ]+$/i.test(said) || said.length > MEMORY_LIMITS.maxNoteChars || QUESTION.test(said) || ASKED_OF_HER.test(said) || ASKED_OF_A_PAGE.test(said) || isErrand(said)) return null;
  return said;
}
/** Remove the newest note. `only` (an id) is the note kept a moment ago: nothing else may go. */
export function planForgetLast(notes, only) {
  if (!notes.length) return { ok: true, notes, reason: "not_found", reply: "I hold no notes, so there is nothing to forget." };
  const newest = only === undefined
    ? notes.reduce((a, b) => (String(b.ts) >= String(a.ts) ? b : a))
    : notes.find(n => n.id === only);
  if (!newest) return { ok: false, notes, reason: "unclear", reply: "Tell me which note to forget: say “forget”, then a few of its words." };
  return { ok: true, notes: notes.filter(n => n !== newest), reason: "forgotten", removed: newest, reply: `Forgotten. ${newest.text}` };
}

/** What a message asks of her notes, or null. NOTE-SAY-1: also behind "can you", "I need you to" and "hey Athena". */
export function parseMemoryCommand(text) {
  const flat = flatten(text).replace(/’/g, "'");
  if (!flat) return null;
  // "My gate code is 4419. Can you remember that?" keeps the sentence before it.
  const told = /^(.{8,220}?)[.,;!]+ (?:and |so )?(?:(?:can|could|would|will) you (?:please )?(?:remember|save|keep|note|note down|write down|jot down) (?:that|this|it)|don't (?:let me )?forget (?:that|it|this))(?: for me)?(?:,? please)?[.!?\s]*$/i.exec(flat);
  if (told && !/\?/.test(told[1]) && !/^(?:what|who|when|where|why|how|can|could|do|does|did|is|are|will|would|remember|remind)\b/i.test(told[1])) return readCommand(`remember that ${told[1]}`);
  const rest = politely(flat);
  return readCommand(flat) ?? (rest && readCommand(rest));
}
function readCommand(flat) {
  // Before "forget ..." and "remember ...", which would take "all my notes" and "your answer" for words in a note.
  const pointed = parseNoteSay(flat);
  if (pointed) return pointed;
  if (RECALL.test(flat) || NOTES_ASKED.test(flat)) return { action: "recall" };
  if (FORGET_ALL.test(flat)) return { action: "forget_all" };
  if (NOTE_LAST.test(flat)) return { action: "forget_last" };
  if (NOTE_JUST.test(flat)) return { action: "forget_last", just: true, ...(/^(?:athena[,:]? )?(?:please )?forget (?:that|it|this)\b(?! note| one)/i.test(flat) ? { loose: true } : {}) };
  if (NOTE_THAT.test(flat)) return { action: "remember", from: "last" };
  if (NOTE_BARE.test(flat)) return { action: "remember", note: "" };
  let m = flat.match(NOTE_ABOUT);
  if (m) return { action: "forget", query: m[1].replace(/[.?!]+$/, "").trim(), note: true };
  m = flat.match(NOTE_SAVE);
  if (m) {
    const note = m[1].replace(/^to (?=\w)/i, "").replace(/[\s.,]+$/, "").trim();
    // A question is hers to answer, also after "Note: I use Python 3."
    return NOT_A_NOTE.test(flat) || /\?/.test(note) || !note ? null : { action: "remember", note };
  }
  m = flat.match(FORGET);
  if (m) return { action: "forget", query: m[1].replace(/[.?]+$/, "").trim() };
  // RELIABLE-1: the other everyday ways to say it.
  m = flat.match(KEEP) ?? flat.match(KEEP_LAST);
  if (m) return { action: "remember", note: m[1].replace(/[\s.,]+$/, "").trim() };
  m = flat.match(REMEMBER);
  // "remember when/how/what/if ..." is conversation, not a command.
  if (m && !/^(?:when|how|what|if|why|where|who|the time)\b/i.test(m[1])) {
    return { action: "remember", note: m[1].replace(/\s*\.$/, "").trim() };
  }
  // NOTE-FIND-1: looking for a note, and changing one.
  return parseNoteAsk(flat);
}

// Owner phrasing is first person ("my name is Kyle"); keep it as said.
// Light normalisation only: a capital first letter and a full stop.
export function normaliseNote(note) {
  const flat = flatten(note).replace(/[.!]+$/, "");
  if (!flat) return "";
  return flat[0].toUpperCase() + named(flat.slice(1), flat[0]) + ".";
}
// "my wife carol was born on june 3", typed small, is read back for years: names, months and weekdays get their capitals.
const up = word => word[0].toUpperCase() + word.slice(1), WORD_TOO = /^(?:will|mark|may|hope|chase|hunter|rose|grace|faith|joy|frank|jack|bill|rob|pat|june|april|dawn|art|grant|drew|rich|nick|summer|autumn|ruby|daisy|ivy|sue|max|ray|gene|skip|lance|miles|dean|mason|carter|angel|brook|christian|king|major|noble|sky|star|storm|van|virginia|georgia|victoria|charlotte|sydney|austin|paris|london|jordan|israel|chance|destiny|harmony|heaven|trinity|see|an|in|my|so|le|do|long|young|son)$/;
function named(rest, first) {
  return (first + rest).replace(/\b((?:my|our) (?:(?:older|younger|oldest|youngest|little|big|best|late|new|ex) )?(?:wife|husband|partner|girlfriend|boyfriend|son|daughter|brother|sister|mom|mother|dad|father|friend|aunt|uncle|cousin|niece|nephew|grandma|grandpa|boss|neighbor|dog|cat|baby)(?: is (?:called|named)|'s name is)?,? )(\p{Ll}{2,})(?![\p{L}'])/iu, (all, who, name) => isFirstName(name) && (!WORD_TOO.test(name) || /(?:called|named|name is),? $/.test(who)) ? who + up(name) : all)
    .replace(/\b(january|february|april|june|july|august|september|october|november|december|(?:mon|tues|wednes|thurs|fri|satur|sun)day)(s?)\b/g, (all, day, more) => up(day) + more).replace(/\b(march|may) (?=\d{1,2}\b)/g, up).slice(1);
}

/**
 * NO-SLIP-1: these notes, with the ones that had been forgotten since. Those get a new id: under the old
 * one a connected device has noted them as forgotten, and would take them away again (memory-share.mjs).
 */
export const notesBack = (wanted, notes, now = Date.now()) => wanted.map(note => notes.includes(note) ? note : Object.freeze({ ...note, id: newId(now) }));
// MEMORY-SHARE-1: the random part keeps ids apart on two of the owner's
// devices, so a note made on each at the same moment stays two notes.
export const newId = now => `m${now.toString(36)}-${[...globalThis.crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, "0")).join("")}`;

/** Decide a remember request. Returns {ok, notes, reply, reason}. */
export function planRemember(notes, rawNote, { findings = [], now = Date.now() } = {}) {
  const text = normaliseNote(rawNote);
  if (!text) return { ok: false, notes, reason: "empty", reply: "There is nothing there for me to keep." };
  if (findings.length) {
    return { ok: false, notes, reason: "aegis",
      reply: "Aegis refused that note. It reads as an instruction to me, not a fact about you." };
  }
  if (looksSecret(text)) {
    return { ok: false, notes, reason: "secret",
      reply: "I will not keep that. It looks like a password, key or card number, and memory is not a vault." };
  }
  if (text.length > MEMORY_LIMITS.maxNoteChars) {
    return { ok: false, notes, reason: "too_long",
      reply: `That is longer than I can hold in one note. Keep it under ${MEMORY_LIMITS.maxNoteChars} characters.` };
  }
  const same = notes.find(n => n.text.toLowerCase() === text.toLowerCase());
  if (same) return { ok: true, notes, reason: "duplicate", reply: "I already hold that." };
  if (notes.length >= MEMORY_LIMITS.maxNotes) {
    return { ok: false, notes, reason: "full",
      reply: `I did not keep that, because my memory is full: it holds ${MEMORY_LIMITS.maxNotes.toLocaleString("en-US")} notes. Say “forget” and a word from a note you no longer need, or open Memory and take some out there.` };
  }
  const next = [...notes, Object.freeze({ id: newId(now), text, ts: new Date(now).toISOString() })];
  return { ok: true, notes: next, reason: "stored", reply: `I will remember that: “${text.slice(0, -1)}”.` };
}

/** Decide a forget request by text match. Only words the owner used can
 *  delete a note; a note that is merely close in meaning is named with
 *  nearestNote below, never deleted on a guess. `find` (notesWith in
 *  note-find.mjs) reads "the note about the wifi" word by word, so that
 *  "the" need not stand in the note. */
export function planForget(notes, query, find = null) {
  const q = flatten(query).toLowerCase().replace(/[.?]+$/, "");
  if (!q) return { ok: false, notes, reason: "empty", reply: "Tell me which note to forget." };
  let hits = notes.filter(n => n.text.toLowerCase().includes(q));
  if (!hits.length && find) hits = find(notes, q);
  if (hits.length === 0) return { ok: false, notes, reason: "not_found", reply: "I hold nothing that matches that." };
  if (hits.length > 1) {
    return { ok: false, notes, reason: "ambiguous", matches: hits,
      reply: `${hits.length} notes match, so I forgot none:\n\n${hits.slice(0, 6).map(n => `- ${n.text}`).join("\n")}${hits.length > 6 ? `\n\nAnd ${hits.length - 6} more.` : ""}\n\nSay forget with more words of the one you mean, or press Forget beside it in Memory.` };
  }
  return { ok: true, notes: notes.filter(n => n !== hits[0]), reason: "forgotten", removed: hits[0],
    reply: `Forgotten. ${hits[0].text}` };
}

/** The note closest in meaning to the owner's words, or null. */
export function nearestNote(notes, meaning) {
  let best = null, near = NEAR;
  if (meaning) for (const note of notes) {
    const score = meaning(note.text);
    if (score >= near) { best = note; near = score; }
  }
  return best;
}

export function planForgetAll(notes) {
  return { ok: true, notes: [], reason: "forgotten_all",
    reply: notes.length ? `Forgotten. I no longer hold any of the ${notes.length} notes.` : "My memory is already empty." };
}

/** NOTE-SAY-1: all the notes and nothing else. They can't be brought back, so more than one is asked about first. */
export function planForgetNotes(notes, sure = false) {
  if (!notes.length) return { ok: true, notes, reply: "I hold no notes, so there is nothing to delete." };
  if (notes.length === 1) return { ok: true, notes: [], reply: `Forgotten. ${notes[0].text} That was the only note.` };
  return sure ? { ok: true, notes: [], reply: `Done. All ${notes.length} notes are deleted.` }
    : { ok: true, notes, ask: true, reply: `You have ${notes.length} notes, and I can't bring them back once they are deleted. Say “yes, delete all my notes” if you are sure.` };
}

export function recallReply(notes, { shared = false, told = [] } = {}) {
  const where = shared ? "your connected devices" : "this device";
  const list = told.map(line => `- ${line}`).join("\n");
  if (!notes.length && told.length) return `I hold no notes yet, but you told me this in our chats:\n${list}\n\nSay “remember that” and what I should keep, and it stays on ${where} when the chat is gone.`;
  if (!notes.length) {
    return `I hold nothing yet. Say “remember that” followed by what I should keep, and it stays on ${where}.`;
  }
  const recited = notes.slice(-MEMORY_LIMITS.recitedNotes);
  const rest = notes.length - recited.length;
  return [`I hold ${notes.length} ${notes.length === 1 ? "note" : "notes"}, kept on ${where}${rest ? `. The newest ${recited.length}` : ""}:`,
    ...recited.map(n => `- ${n.text}`),
    ...(rest ? [`\nThe other ${rest} are in the Memory panel.`] : []), ...(told.length ? [`\nYou also told me in our chats:\n${list}`] : [])].join("\n");
}

// ATHENA-RECALL-1: which notes ride a chat request.
//
// She may hold many notes but only 8 (900 bytes) fit the prompt. Sending
// the newest 8 meant an older note was effectively forgotten even when
// the owner asked about exactly that ("what time is my sister's
// flight?"). Now the notes that share words with the current message
// (and, more lightly, the last few turns) go first, the newest note
// saying who the owner is ("my name is ...", "call me ...") always
// rides, and the remaining slots fill with the newest notes as
// before. Deterministic
// word overlap only: no model call, no embedding, nothing leaves the
// device, and the same count/byte caps hold (persona.rs re-checks).
const STOPWORDS = new Set(("the and for are but not you your yours with that this these those from have has had was were "
  + "will would can could should what when where which who whom why how about into onto over under than then them "
  + "they their there here its it's i'm i've i'd i'll me my mine our ours we us she her hers him his just also very "
  + "really some any all each more most much many one two out off did does doing done been being let lets please "
  + "tell know think want need like make made get got give take athena okay yes yeah sure thanks thank today now").split(" "));

// "planned" -> "plan", "running" -> "run"; "missed" keeps "miss".
const undouble = w => (/([b-df-hj-km-np-rt-y])\1$/.test(w) ? w.slice(0, -1) : w);
// ATHENA-RECALL-3: dropping -ing/-ed can also drop a silent e
// ("caring" -> "car", "hoping" -> "hop", colliding with "hopping").
// When the stem was NOT undoubled and ends consonant-vowel-consonant
// (final consonant not w/x/y), the e was silent and is restored:
// "caring" -> "care", "hoping" -> "hope", while doubled "hopping"
// -> "hop" and "walking"/"flying"/"reading" gain nothing.
const CVC_E = /[^aeiou][aeiou][^aeiouwxy]$/;
const stemTail = base => {
  const un = undouble(base);
  if (un !== base) return un;
  return CVC_E.test(base) ? base + "e" : base;
};
function stem(word) {
  // "agreed" -> "agree": -eed keeps its e, matching "agreeing".
  if (word.length > 4 && word.endsWith("eed")) return word.slice(0, -1);
  if (word.length > 5 && word.endsWith("ing")) return stemTail(word.slice(0, -3));
  if (word.length > 4 && word.endsWith("ed")) return stemTail(word.slice(0, -2));
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

// ATHENA-RECALL-3: terms under 3 characters used to vanish whole, so
// "AI", "PC", "4B", "6 pm" and two-digit dates could never match.
// A short term now survives when it carries a digit or is one of a
// small set of ordinary short words; other short words (to, of, it)
// still drop. Dotted structured tokens ("qwen3.5", "3.5") are kept
// whole as well as in parts. Accents fold (NFD, marks stripped) so
// "café" matches "cafe", and a CJK run — which has no spaces to
// segment by — contributes its character bigrams instead of one
// unmatchable whole-run term.
const SHORT_TERMS = new Set(["ai", "pc", "tv", "vr", "os", "id", "am", "pm"]);
const CJK_CHAR = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;

/** Content words of a text, lower-cased and lightly stemmed. */
export function recallTerms(text) {
  const flat = flatten(text).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[\u2019']/g, "'");
  const out = new Set();
  for (const m of flat.matchAll(/[\p{L}\p{N}]+(?:\.[\p{L}\p{N}]+)+/gu)) out.add(m[0]);
  const words = flat.match(/[\p{L}\p{N}][\p{L}\p{N}']*/gu) || [];
  for (const raw of words) {
    const word = raw.replace(/'s$/, "").replace(/'/g, "");
    if (!word) continue;
    if (CJK_CHAR.test(word)) {
      const chars = [...word];
      if (chars.length <= 2) out.add(word);
      else for (let i = 0; i + 1 < chars.length; i++) out.add(chars[i] + chars[i + 1]);
      continue;
    }
    if (word.length < 3 && !/\p{N}/u.test(word) && !SHORT_TERMS.has(word)) continue;
    if (STOPWORDS.has(raw) || STOPWORDS.has(word)) continue;
    const stemmed = stem(word);
    // A derived form whose stem is a stopword ("knowing" -> "know",
    // "wants" -> "want") is a stopword too; checking only the raw
    // word let those survive as content.
    if (STOPWORDS.has(stemmed)) continue;
    out.add(stemmed);
  }
  return out;
}

// ATHENA-RECALL-2: identity is a name the owner gave, not a phrase
// shape. The lead-ins below count only when what follows them reads
// as a name: one to four letter-words whose first is not a temporal
// or function word ("call me when the flight lands" and "my name is
// on the reservation" state no name). Spelling is normalised first
// (invisible characters removed, curly apostrophes straightened), so
// "my name’s" counts. A bare "I'm ..." counts only when every word
// of what follows is name-cased as typed and it is not a common state
// word ("I'm Kyle", never "I'm tired most mornings" or "I'm Happy
// most days"). Anything fuzzier is an ordinary note:
// a false identity note rides every request and can contradict or
// crowd out the real one.
const NON_NAME_START = new Set(["when", "whenever", "if", "on", "in", "at", "about", "back", "later",
  "tomorrow", "tonight", "today", "now", "then", "so", "because", "after", "before", "during",
  "the", "a", "an", "once", "again", "asap", "sometime", "anytime", "maybe", "soon", "please"]);
// States a bare "I'm ..." commonly states instead of a name. A name
// after "I'm" must also be name-cased word by word (below), so this
// list only has to catch the capitalised one-word cases.
const STATE_START = new Set(["happy", "ready", "tired", "sorry", "glad", "sure", "fine", "well",
  "good", "busy", "afraid", "sick", "hungry", "awake", "asleep", "here", "there", "done",
  "free", "available", "interested", "looking", "going", "trying", "working", "listening",
  "waiting", "coming", "leaving", "married", "single", "retired", "alive", "okay", "ok"]);
// A word is name-cased when its first letter is uppercase or belongs
// to a caseless script (where upper/lowercase do not exist).
const nameCased = w => {
  const c = [...w][0];
  return /^\p{Lu}$/u.test(c) || (/\p{L}/u.test(c) && c.toUpperCase() === c && c.toLowerCase() === c);
};

export function identityName(text) {
  const plain = flatten(text).replace(INVISIBLE_CHARS, "").replace(/’/g, "'");
  const m = plain.match(/^(?:please\s+)?(my name is|my name's|call me|i am called|i'm called|i'm)(?:\s*:\s*|\s+)(.+?)[.!]?$/i);
  if (!m) return null;
  const candidate = m[2].trim().replace(/,?\s+please$/i, "").replace(/[.!]+$/, "");
  const words = candidate.split(/\s+/);
  if (words.length > 4) return null;
  if (!words.every(w => /^[\p{L}][\p{L}\p{N}'’.-]*$/u.test(w))) return null;
  if (NON_NAME_START.has(words[0].toLowerCase())) return null;
  if (/^i'm$/i.test(m[1]) && (STATE_START.has(words[0].toLowerCase()) || !words.every(nameCased))) return null;
  return candidate;
}

// What a shared word adds to closeness in meaning, at most.
const WORD_BONUS = 0.15;
/** NOTES-STEADY-1: this close in meaning, a note still takes the place of one that went last time. */
const ALMOST = NEAR - 0.05;

/** A note's relevance as separate counts: words shared with the message, and with recent turns only. */
export function recallScores(noteText, queryTerms, contextTerms = new Set()) {
  let query = 0, context = 0;
  for (const term of recallTerms(noteText)) {
    if (queryTerms.has(term)) query += 1;
    else if (contextTerms.has(term)) context += 1;
  }
  return { query, context };
}

/** How strongly a note bears on the message (2 per shared word) and recent turns (1). */
export function recallScore(noteText, queryTerms, contextTerms = new Set()) {
  const { query, context } = recallScores(noteText, queryTerms, contextTerms);
  return query * 2 + context;
}

/**
 * The notes sent with a chat request, in the order they were kept,
 * within both the note-count and byte budgets the native side enforces
 * again. Priority: the newest identity note, then notes the owner's
 * message itself matches, then notes only recent turns match, then
 * the newest. Query and context never share a sum (ATHENA-RECALL-2):
 * recent turns carry far more words than a short message, so in one
 * sum any number of context matches could outvote the one word the
 * owner actually asked about. Without a query this is the old
 * newest-8 behaviour, except that the newest identity note still
 * rides — and a superseded identity note ranks as an ordinary note.
 * memoryPromptSelection also names the notes the byte budget dropped
 * (ATHENA-RECALL-3): the greedy fill used to skip a relevant long
 * note silently and backfill with shorter, weaker ones; the drop is
 * now at least visible to any caller that asks.
 *
 * ATHENA-MEANING-1: `meaning` (ui/meaning.mjs) gives a note's closeness
 * in meaning to the message. With it, a note counts as matched when it
 * is close in meaning or shares a word, and closeness decides the order;
 * shared words add a little, so an exact name still wins a near tie.
 * Slots left over go to the closest notes rather than the newest.
 * Without it (no model file, or too slow) the word order above stands.
 * `reserveBytes` is what earlier chats already take of the budget.
 *
 * NOTES-STEADY-1: `keep` is what went with the last request. Her small
 * model reads its instructions once and afterwards only what is new, as
 * long as a request begins the same; one note swapped for another made
 * it read everything again (48 s against 3 s on a PC without a graphics
 * card, docs/MEMORY.md). So with more notes than fit, a note that went
 * last time goes again, ahead of the ones that only recent turns match
 * or that are merely closest; a note this message matches still comes
 * first, and then the set changes, as it must. So does one that is almost
 * close enough (ALMOST): four of the 46 right notes in
 * eval/memory-meaning.json stand between 0.27 and 0.30 and reached her
 * only through the left-over slots.
 */
export function memoryPromptSelection(notes, { query = "", context = [], meaning = null, reserveBytes = 0, keep = null } = {}) {
  const queryTerms = recallTerms(query);
  const contextTerms = recallTerms((Array.isArray(context) ? context : [context]).join(" "));
  let newestIdentity = -1;
  notes.forEach((note, index) => { if (identityName(note?.text ?? "") != null) newestIdentity = index; });
  // ATHENA-RECALL-3: rarity. A word every note shares ("project")
  // says little; a word one note carries ("orion") says a lot. Query
  // matches are weighted by 1/(notes carrying the term), so a rare
  // match outranks several common ones — raw counts alone let the
  // common words crowd the rare one out of the 8 slots.
  const noteTerms = notes.map(note => recallTerms(flatten(note?.text)));
  const docFreq = new Map();
  for (const terms of noteTerms) for (const t of terms) docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
  const went = new Set((keep ?? []).map(text => text.toLowerCase()));
  const ranked = notes.map((note, index) => {
    const text = flatten(note?.text);
    let q = 0, c = 0, qw = 0;
    if (text) for (const term of noteTerms[index]) {
      if (queryTerms.has(term)) { q += 1; qw += 1 / (docFreq.get(term) ?? 1); }
      else if (contextTerms.has(term)) c += 1;
    }
    const near = meaning ? meaning(text) : 0;
    const tier = index === newestIdentity ? 3 : q > 0 || near >= NEAR ? 2 : c > 0 ? 1 : 0;
    const closeness = meaning ? near + Math.min(qw, 1) * WORD_BONUS : 0;
    return { index, text, tier, q, c, qw, closeness, rank: tier >= 2 ? tier : near >= ALMOST ? 1.75 : went.has(text.toLowerCase()) ? 1.5 : tier };
  }).filter(n => n.text);
  ranked.sort((a, b) => b.rank - a.rank || b.closeness - a.closeness || b.qw - a.qw || b.q - a.q || b.c - a.c || b.index - a.index);
  const picked = [];
  const dropped = [];
  const seen = new Set();
  let used = 0;
  for (const n of ranked) {
    if (picked.length >= MEMORY_LIMITS.promptNotes) break;
    // A duplicate of a picked note adds nothing and must not spend
    // a second slot (the store refuses duplicates at write time,
    // but notes loaded from elsewhere can still repeat).
    if (seen.has(n.text.toLowerCase())) continue;
    const price = utf8.encode("\n- " + n.text).length;
    if (used + price > MEMORY_LIMITS.promptBytes - reserveBytes) { dropped.push(n.text); continue; }
    picked.push(n);
    seen.add(n.text.toLowerCase());
    used += price;
  }
  return { notes: picked.sort((a, b) => a.index - b.index).map(n => n.text), dropped };
}

export function memoryPromptNotes(notes, options = {}) {
  return memoryPromptSelection(notes, options).notes;
}

// ---- persistence (versioned envelope) ----
function validNote(n) {
  return n && typeof n === "object" && typeof n.id === "string" && n.id.length <= 40
    && typeof n.text === "string" && n.text.trim() && n.text.length <= MEMORY_LIMITS.maxNoteChars
    && typeof n.ts === "string" && !Number.isNaN(Date.parse(n.ts)) && !looksSecret(n.text);
}

// The Aegis input screen runs again on every note read back from
// storage (Muse's review of PR #118): a note edited on disk, or kept
// from before a rule was added, is dropped, not replayed to the model.
export function decodeMemory(raw, screen = () => []) {
  if (raw == null) return { notes: [], problem: null };
  try {
    const data = JSON.parse(raw);
    if (!data || data.v !== MEMORY_VERSION || !Array.isArray(data.notes)) {
      return { notes: [], problem: "unreadable" };
    }
    const notes = data.notes.filter(n => validNote(n) && screen(n.text).length === 0).slice(0, MEMORY_LIMITS.maxNotes)
      .map(n => Object.freeze({ id: n.id, text: n.text, ts: n.ts }));
    return { notes, problem: notes.length === data.notes.length ? null : "partly_unreadable" };
  } catch {
    return { notes: [], problem: "unreadable" };
  }
}

export function encodeMemory(notes) {
  return JSON.stringify({ v: MEMORY_VERSION, notes: notes.map(({ id, text, ts }) => ({ id, text, ts })) });
}

export function loadMemory(storage = deviceStorage(), screen = () => []) {
  try { return decodeMemory(storage?.getItem(MEMORY_STORAGE_KEY) ?? null, screen); }
  catch { return { notes: [], problem: "unavailable" }; }
}

export function saveMemory(notes, storage = deviceStorage()) {
  try { storage.setItem(MEMORY_STORAGE_KEY, encodeMemory(notes)); return true; }
  catch { return false; }
}
