/**
 * NAME-ONCE-1: the phone's small brain said the owner's name in nearly every answer ("That is a long time, Sam.")
 * and, planning a trip, told them three times to pack snacks for Lily, who loves horses, because a note says so
 * (2026-12-31, the real 2B). People who know each other do neither. The notes stay in front of her model, which
 * needs them; what it says too often is left out here, in short answers only.
 */
import { keptAll as keptFormAll, RegExp } from "./kept-pattern.mjs";
import { ownerNameFromNotes } from "./athena-greeting.mjs";

const flat = text => String(text ?? "").toLowerCase().replace(/[’‘]/g, "'");
const escaped = word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const holds = (text, name) => new RegExp(`(?<![\\p{L}\\p{N}])${escaped(flat(name))}(?![\\p{L}\\p{N}])`, "u").test(flat(text));
const NAME = String.raw`\p{Lu}[\p{L}'’-]{1,20}`;
// Capitals that open a sentence or belong to a date, a place or a habit are nobody's name.
const NO_NAME = new Set("I My Me Our We The This That It He She They Call Please Always Never Prefers Likes Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Christmas English Spanish French German Italian".split(" "));

// Where somebody from the notes may come in unasked: what to cook, where to go, what to give, the family itself.
const INVITED = /\b(?:dinner|lunch|breakfast|cook\w*|bak\w+|recipes?|meals?|food|eat|snacks?|weekend|trip|vacation|holidays?|travel\w*|visit\w*|drive|flying|gifts?|presents?|birthday|christmas|thanksgiving|easter|halloween|party|famil\w+|kids?|children|wife|husband|son|daughter|plans?|ideas|activit\w+|movies?|games? (?:for|to play)|know about me|remember|told you|together)\b/i;
// "Just remember, writing “remember that” saves it for later": nobody had asked about notes.
const HOW_TO_KEEP = /\b(?:say|saying|write|writing|type|typing|use|using)\b[^.!?]{0,12}["“']remember (?:that|this)["”']?/i, OF_NOTES = /\b(?:remember|note|notes|memory|know|told|save|forget|keep)\b/i;

// "My daughter Lily is 6 and loves horses": told that she's nervous before her first soccer game, the PC's model said
// "even the horses in the field don't win every race" (2027-01-01). What somebody likes helps with a gift, a meal, a
// film or a day out. In other talk it stays out, unless the owner speaks of it. An allergy is never left out.
const LIKES = /\b(?:loves?|likes?|hates?|enjoys?|adores?|dislikes?|(?:is|am|im|'m|'s) (?:crazy about|into|afraid of|scared of|a fan of))\s+(?:to\s+)?([^.,;!?]{3,40})/gi;
const PLAIN = new Set("when that this with them they her him his the and for from about very much really playing going doing being having eating watching reading listening taking making getting people things thing stuff time home work life good best food music family kids days talking spending want over under into more most lots".split(" "));
const LIKING_HELPS = /\b(?:gifts?|presents?|birthday|christmas|party|ideas?|dinner|lunch|breakfast|cook\w*|bak\w+|recipes?|meals?|food|eat|snacks?|hungry|restaurants?|movies?|films?|books?|stor(?:y|ies)|poem|song|music|watch|read|trip|vacation|travel\w*|weekend|visit\w*|bored|hobb(?:y|ies)|activit\w+|things to do|what (?:should|can|could) (?:i|we) do|games? (?:for|to play)|costume|craft\w*|theme|names? for|(?:like|love|hate|enjoy)s?|know about|remember|told you)\b/i;
// What the owner likes may help them through a hard evening, so that stays.
const likedIn = notes => { const out = new Set(); for (const note of notes) if (!/^(?:I\b|I'm\b|My favou?rite)/.test(String(note?.text ?? note ?? ""))) for (const [, what] of String(note?.text ?? note ?? "").matchAll(LIKES)) for (const word of flat(what).split(" and ")[0].match(/[\p{L}]{4,}/gu) ?? []) if (!PLAIN.has(word)) out.add(word.replace(/(?:ies|y)$/, "").replace(/s$/, "")); return [...out]; };
const speaksOf = (text, stem) => new RegExp(`(?<![\\p{L}])${escaped(stem)}(?:s|y|ies|es)?(?![\\p{L}])`, "u").test(flat(text));
// "especially since she loves horses but is now playing soccer": the half sentence goes, the rest stays.
const HALF = /,? (?:especially |even |just |and )?(?:since|because|as|though|although|like (?:when|how)|just like|who|which|considering|given that|given how)\b[^.!?]*?(?=[.!?]|$)/gi;

// "My first Christmas without my husband", "the kids are coming": only told, a word for family or a feast invites nobody
// ("make sure to invite Lily and her horses", 2027-01-01). Food, gifts and trips do, and so does anything asked.
const TOLD_TOO = /\b(?:dinner|lunch|breakfast|cook\w*|bak\w+|recipes?|meals?|food|eat|snacks?|gifts?|presents?|trip|vacation|travel\w*|visit\w*|party|plans?|ideas?)\b/i;
const ASKED = /\?|\b(?:what|how|who|where|which|when should|should|could|can (?:you|we|i)|give|tell me|suggest|help|need|want|looking for|know about me|remember|told you|make (?:me|us)|write|plan)\b/i;
/** What the owner is called, and who else is named in the notes about people: { owner, others }. */
export function namesIn(notes = []) {
  const owner = ownerNameFromNotes(notes)?.split(" ")[0] ?? "", others = new Set(), kins = {};
  for (const note of notes) {
    const text = String(note?.text ?? note ?? "");
    const kin = /^(?:My|Our) (?:(?:older|younger|oldest|youngest|little|big|best) )?([\p{Ll}-]+)/u.exec(text)?.[1];
    const other = new RegExp(String.raw`^(?:My|Our) (?!(?:favou?rite|time|birthday|home|address|job|company|team|email|car|phone|city|town|street|doctor)\b)(?:[\p{Ll}-]+ ){1,3}(?:is (?:called|named) |name is |'s name is )?(${NAME})`, "u").exec(text)?.[1] ?? new RegExp(String.raw`^(${NAME}) (?:is|has|loves|likes|hates|lives|works|can't|doesn't)\b`, "u").exec(text)?.[1];
    if (other && !NO_NAME.has(other)) { const name = other.replace(/['’]s$/, ""); others.add(name); if (kin && /^(?:My|Our)/.test(text)) kins[name] = kin; }
  }
  others.delete(owner); delete kins[owner];
  return { owner, others: [...others], kins };
}

/** "Carol eats fish now" as "my wife eats fish now", for whoever reads whether this is talk about one's own people. */
export function asKin(text, notes) {
  const { kins } = namesIn(notes); let out = String(text ?? "");
  for (const [name, kin] of Object.entries(kins)) out = out.replace(new RegExp(`^((?:(?:so|and|but|oh|hey|well),? )*)${escaped(name)}(?=['’ ])`, "iu"), `$1my ${kin}`);
  return out;
}

const sentences = text => text.match(/[^.!?]+(?:[.!?]+["”')]*\s*|$)/g) ?? [];
// A letter, a quotation or a list is no talk: a name in it belongs there.
const WRITTEN = /["“”«»]|^\s*(?:dear|hi|hello) \p{Lu}|\n\s*(?:[-*•\d#|]|```)/iu;

/**
 * Her answer without the owner's name as a call, when one of her last three answers had it already, and without a
 * sentence about somebody from the notes whom she has brought up before and the owner never did.
 * `talk`: the messages of this chat so far. `done` false: while she writes, a beginning that may still go waits.
 */
export function namesOnce(text, notes, talk = [], said = "", { done = true } = {}) {
  const whole = String(text ?? ""); if (!whole || whole.length > 700 || WRITTEN.test(whole.replace(keptFormAll(HOW_TO_KEEP.source, "gi"), ""))) return whole;
  const { owner, others, kins } = namesIn(notes), hers = talk.filter(m => m?.role === "assistant" && typeof m.content === "string").map(m => m.content), theirs = [...talk.filter(m => m?.role === "user").map(m => m.content), said].join("\n");
  const known = owner && hers.slice(-3).some(line => holds(line, owner)), open = TOLD_TOO.test(theirs) || ASKED.test(theirs), invited = open && INVITED.test(theirs);
  // A neighbor's noise got "explain that your daughter loves horses and needs rest too", a first date "mention Ana's dinner".
  const worn = others.filter(name => !holds(theirs, name) && !(kins[name] && holds(theirs, kins[name])) && (!invited || hers.some(line => holds(line, name))));
  const keeps = !OF_NOTES.test(theirs) && HOW_TO_KEEP.test(whole);
  const things = open && LIKING_HELPS.test(theirs) ? [] : likedIn(notes).filter(stem => !speaksOf(theirs, stem)), liked = part => things.some(stem => speaksOf(part, stem));
  if (!known && !worn.length && !keeps && !things.length) return whole;
  let out = whole;
  if (worn.length || keeps || things.length) {
    const parts = sentences(out).map(part => liked(part) ? part.replace(HALF, half => liked(half) ? "" : half) : part), last = !done && parts.length && !/[.!?]["”')]*\s*$/.test(parts.at(-1)) ? parts.pop() : null;
    const gone = part => worn.some(name => holds(part, name)) || liked(part) || keeps && HOW_TO_KEEP.test(part);
    // "She loves horses", after the sentence that named her went, speaks of nobody.
    const kept = parts.filter((part, at) => !gone(part) && !(at && gone(parts[at - 1]) && /^\s*(?:she|he|they|her|his|their)\b/i.test(part)));
    if (done && !kept.length) return whole;
    out = kept.join(""); if (last !== null && !done) return callsNobody(out, known && owner, false).replace(/^\s+/, "");
  }
  out = callsNobody(out, known && owner, done);
  return out === whole ? whole : done ? out.trim() : out.replace(/^\s+/, "");
}
function callsNobody(text, owner, done) {
  if (!owner) return text;
  const name = escaped(owner);
  let out = text.replace(new RegExp(`(?<!\\b(?:thanks|thank you|best|regards|love|sincerely|cheers|yours|truly)), ${name}(?=[.!?,;:])`, "giu"), "").replace(new RegExp(`(^|[.!?]\\s+)${name}, (\\p{L})`, "gu"), (all, before, letter) => before + letter.toUpperCase());
  // ", Sa" may become ", Sam." a moment later.
  if (!done) { const tail = /(?:, ?|(?:^|[.!?]\s+))([\p{L}]*),?\s?$/u.exec(out); if (tail && owner.startsWith(tail[1]) && (tail[1] || tail[0].startsWith(","))) out = out.slice(0, tail.index + (/^[.!?]/.test(tail[0]) ? 1 : 0)); }
  return out;
}
