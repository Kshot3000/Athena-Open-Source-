/**
 * NOTE-TRUTH-1: what she keeps has to be clear and true a month later.
 *
 * Three things from one ordinary chat with the real 4B (2026-12-31):
 *  - "my sister Maria is coming", then "remember that she's allergic to cats" was
 *    kept as "She's allergic to cats". Nobody knows who, once the chat is gone.
 *  - "actually it's her husband Tom" got "I will remember that" from her model,
 *    and nothing was kept.
 *  - "I don't work nights anymore" left the note "I work nights as a nurse" as it was.
 *
 * Plain rules. Nothing here stores anything: the owner says "remember" or presses it.
 */
import { MEMORY_LIMITS, looksSecret, normaliseNote } from "./athena-memory.mjs";
import { stems } from "./list-words.mjs";

const flat = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

// ── Who "she" is ─────────────────────────────────────────────
const SHE = "wife|sister|daughter|mom|mum|mother|grandma|grandmother|granny|aunt|niece|girlfriend|granddaughter|stepmom|stepmother|stepdaughter|girl|mother[- ]in[- ]law|sister[- ]in[- ]law|daughter[- ]in[- ]law";
const HE = "husband|brother|son|dad|father|grandpa|grandfather|uncle|nephew|boyfriend|grandson|stepdad|stepfather|stepson|boy|father[- ]in[- ]law|brother[- ]in[- ]law|son[- ]in[- ]law";
const ANY = "partner|fiancée?|child|baby|kid|cousin|friend|neighbou?r|boss|manager|coworker|co-worker|colleague|roommate|teacher|doctor|dentist|vet|therapist|nurse|landlord|landlady|dog|cat|puppy|kitten|horse|rabbit|bird";
const NAME = "[\\p{Lu}][\\p{L}'-]*[\\p{L}]";
const PERSON = new RegExp(`(?<![\\p{L}'])(?:my|our) (?:(?:older|younger|oldest|youngest|little|big|best|twin|new|old|ex)[ -]){0,2}(${SHE}|${HE}|${ANY})(?![\\p{L}'-])(?:,? (${NAME})(?![\\p{L}]))?`, "giu");
const kindOf = kin => new RegExp(`^(?:${SHE})$`, "i").test(kin) ? "she" : new RegExp(`^(?:${HE})$`, "i").test(kin) ? "he" : "any";
const NOT_A_NAME = /^(?:I|I'm|I've|Is|Was|Has|Will|And|But|Or|So|Who|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/;

/** The people and animals the owner spoke of, the newest last. A name said once goes with them after. */
function people(lines) {
  const found = [];
  for (const line of lines) for (const [whole, kin, name] of flat(line).matchAll(PERSON)) {
    // The flags make "Maria" and "maria" one, so the capital letter is looked at here.
    const named = name && /^\p{Lu}/u.test(name) && !NOT_A_NAME.test(name) ? name : "";
    const text = named ? whole.replace(/,(?= )/, "") : name ? whole.slice(0, whole.length - name.length).replace(/[ ,]+$/, "") : whole;
    const before = found.findIndex(each => each.kin === kin.toLowerCase());
    const old = before < 0 ? null : found.splice(before, 1)[0];
    found.push({ kin: kin.toLowerCase(), kind: kindOf(kin), text: old && !named ? old.text : text });
  }
  return found;
}

const VERB = { "'s": "is", "'ll": "will", "'d": "would" };
/**
 * "She's allergic to cats", with "my sister Maria is coming" said just before,
 * is "My sister Maria is allergic to cats". Only when one person fits.
 * @param {string[]} lines what the owner said in this chat, the newest last
 */
export function namedNote(note, lines = []) {
  const said = flat(note), m = /^(she|he|her|his)('s|'ll|'d)?(?= )/i.exec(said);
  if (!m) return note;
  const she = /^(?:she|her)$/i.test(m[1]), near = people(lines.slice(-6)).filter(each => each.kind === "any" || each.kind === (she ? "she" : "he"));
  // A sister fits "she" for certain, a friend may. Two sisters, or a friend and a neighbor, are a guess.
  const sure = near.filter(each => each.kind !== "any"), who = sure.length ? sure : near;
  if (who.length !== 1) return note;
  const name = who[0].text[0].toUpperCase() + who[0].text.slice(1), rest = said.slice(m[0].length);
  if (/^(?:her|his)$/i.test(m[1])) return `${name}'s${rest}`;
  // "She's been", "she's got": has.
  return `${name}${m[2] ? ` ${m[2].toLowerCase() === "'s" && /^ (?:been|got|had|never|always) /i.test(rest) && !/^ (?:never|always) \w+ing\b/i.test(rest) ? "has" : VERB[m[2].toLowerCase()]}` : ""}${rest}`;
}

// ── "I will remember that" ───────────────────────────────────
const PROMISE = /(?:\b(?:okay|ok|sure|got it|yes|noted|understood)[,.!]? )?\bI(?:'ll| will|'ve| have)(?: now| also| always| just| gladly)? (?:remember(?:ed)?|kept?|keep|noted|saved?|stored?)(?: that (?!(?:time|day|days|night|moment|one|evening|feeling|for|down|in|next|too|as|and|when|if)\b)[a-zà-ÿ'-]+ [^.!?\n]{2,160}| (?:that|this|it)(?: (?:for you|down|in mind|for next time|for later))?(?:\s*:\s*[“"]([^”"\n]{3,200})[”"][^.!?\n]{0,80}|(?=[.!,]|$)))[.!,]*\s*/i;
/** Her model's "I will remember that": what she would keep, if she said it, and the answer without it. */
export function promisedNote(answer) {
  const text = String(answer ?? "").replace(/[’]/g, "'"), m = PROMISE.exec(text);
  if (!m || /\?\s*$/.test(m[0])) return null;
  // "If you tell me, I'll remember it" and "I have kept it in mind that ..." promise nothing yet.
  if (/\b(?:if|when|once|so)\b[^.!?\n]*$/i.test(text.slice(0, m.index))) return null;
  // Nor does "write \"remember that\" and tell me the date, and I will keep it": the app's own line came twice, in the middle of it.
  if (/\b(?:tell me|say|write|type|let me know|share)\b[^.!?\n]*$/i.test(text.slice(0, m.index))) return null;
  // "March 14th sounds lovely, and I'll remember it.": what stands before it is a sentence of its own.
  const head = String(answer).slice(0, m.index).replace(/(\p{L})[,;]?\s+(?:and|so|but)\s*$/iu, "$1. ");
  return { note: m[1]?.trim() ?? "", rest: (head + String(answer).slice(m.index + m[0].length)).replace(/ {2,}/g, " ").trim().replace(/(?:^|(?<=[.!?] ))[^.!?]*\b(?:anything else|(?:can|may|could|shall|should) i (?:help|do)|like me to|want me to)\b[^.!?]*\?\s*/gi, "").replace(/(?:^|(?<=[.!?] ))[^.!?]*\b(?:remember (?:that|this|it)|saved?|(?:my|your) notes?|write it down|keep (?:that|this|it))\b[^.!?]*[.!]+\s*/gi, "").trim() };
}

// ── What is no longer so ─────────────────────────────────────
const OVER = /\b(?:any ?more|any longer|no longer|not a .{2,40} now)\b|\b(?:i|we|he|she|they) (?:quit|stopped|gave up|used to)\b|\bquit (?:my|his|her|their)\b/i;
const EMPTY = new Set(stems("i am my our we you your he she his her they a an the is are was has have had do does did not no any more anymore longer now and but to of in on at as for with that it this before quit stop stopped used"));
const words = text => [...new Set(stems(flat(text).replace(/n't\b/g, " not")))].filter(word => word.length > 1 && !EMPTY.has(word));
/**
 * The note that "I don't work nights anymore" speaks of, and the words that
 * should stand in its place: the owner's own, with the old ones behind them.
 */
export function outdatedNote(said, notes = []) {
  const line = (flat(said).match(/[^.!?]+[.!?]*/g) ?? []).map(each => each.trim()).find(each => OVER.test(each) && !/\?$/.test(each));
  if (!line || looksSecret(line) || /\b(?:if|maybe|might|wish|remind|should)\b/i.test(line)) return null;
  const own = new Set(words(line));
  const near = notes.map(note => { const held = words(note.text), same = held.filter(word => own.has(word)).length; return { note, same, part: held.length ? same / held.length : 0 }; })
    .filter(each => each.same >= 2 || each.same === 1 && each.part >= 0.5).sort((a, b) => b.same - a.same || b.part - a.part);
  if (!near.length || near[1] && near[1].same === near[0].same && near[1].part === near[0].part) return null;
  const old = near[0].note, now = normaliseNote(line.replace(/^(?:actually|well|oh|so|and|but|btw|by the way|hey)[, ]+/i, ""));
  const both = `${now} Before that: ${old.text.replace(/ Before that: .*$/i, "")}`, note = both.length <= MEMORY_LIMITS.maxNoteChars ? both : now;
  return note.length <= MEMORY_LIMITS.maxNoteChars && note !== old.text ? { kind: "changed", note, old: old.id } : null;
}

/**
 * What was told in chats without the lines that a newer one has ended: "I work night shifts at the hospital" still
 * stood in "what do you know about me", right after "I don't work at the hospital anymore" (2027-01-01).
 * @param {{text: string, ts: string|number}[]} facts
 */
export function stillSo(facts) {
  const time = fact => new Date(fact.ts).getTime(), ended = facts.filter(fact => String(fact.text).length < 200 && OVER.test(flat(fact.text)) && !/\?/.test(fact.text) && !/\b(?:if|maybe|might|wish|should|almost)\b/i.test(fact.text)).map(fact => ({ at: time(fact), own: new Set(words(flat(fact.text))) })).filter(each => each.own.size);
  if (!ended.length) return facts;
  return facts.filter(fact => { if (String(fact.text).length > 120) return true; const at = time(fact), held = words(fact.text); return !ended.some(each => each.at > at && held.length && held.filter(word => each.own.has(word)).length >= Math.min(2, held.length) && !OVER.test(flat(fact.text))); });
}
