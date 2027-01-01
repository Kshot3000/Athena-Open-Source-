/**
 * NAME-ONCE-1: the phone's small brain said the owner's name in nearly every answer ("That is a long time, Sam.")
 * and, planning a trip, told them three times to pack snacks for Lily, who loves horses, because a note says so
 * (2026-12-31, the real 2B). People who know each other do neither. The notes stay in front of her model, which
 * needs them; what it says too often is left out here, in short answers only.
 */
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

const sentences = text => text.match(/[^.!?]+(?:[.!?]+["”')]*\s*|$)/g) ?? [];
// A letter, a quotation or a list is no talk: a name in it belongs there.
const WRITTEN = /["“”«»]|^\s*(?:dear|hi|hello) \p{Lu}|\n\s*(?:[-*•\d#|]|```)/iu;

/**
 * Her answer without the owner's name as a call, when one of her last three answers had it already, and without a
 * sentence about somebody from the notes whom she has brought up before and the owner never did.
 * `talk`: the messages of this chat so far. `done` false: while she writes, a beginning that may still go waits.
 */
export function namesOnce(text, notes, talk = [], said = "", { done = true } = {}) {
  const whole = String(text ?? ""); if (!whole || whole.length > 700 || WRITTEN.test(whole.replace(new RegExp(HOW_TO_KEEP.source, "gi"), ""))) return whole;
  const { owner, others, kins } = namesIn(notes), hers = talk.filter(m => m?.role === "assistant" && typeof m.content === "string").map(m => m.content), theirs = [...talk.filter(m => m?.role === "user").map(m => m.content), said].join("\n");
  const known = owner && hers.slice(-3).some(line => holds(line, owner)), invited = INVITED.test(theirs);
  // A neighbor's noise got "explain that your daughter loves horses and needs rest too", a first date "mention Ana's dinner".
  const worn = others.filter(name => !holds(theirs, name) && !(kins[name] && holds(theirs, kins[name])) && (!invited || hers.some(line => holds(line, name))));
  const keeps = !OF_NOTES.test(theirs) && HOW_TO_KEEP.test(whole);
  if (!known && !worn.length && !keeps) return whole;
  let out = whole;
  if (worn.length || keeps) {
    const parts = sentences(out), open = !done && parts.length && !/[.!?]["”')]*\s*$/.test(parts.at(-1)) ? parts.pop() : null;
    const gone = part => worn.some(name => holds(part, name)) || keeps && HOW_TO_KEEP.test(part);
    // "She loves horses", after the sentence that named her went, speaks of nobody.
    const kept = parts.filter((part, at) => !gone(part) && !(at && gone(parts[at - 1]) && /^\s*(?:she|he|they|her|his|their)\b/i.test(part)));
    if (done && !kept.length) return whole;
    out = kept.join(""); if (open !== null && !done) return callsNobody(out, known && owner, false).replace(/^\s+/, "");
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
