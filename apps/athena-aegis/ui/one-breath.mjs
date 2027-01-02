/**
 * ONE-BREATH-1: "I have a sore throat and I have white spots", "my son is scared of dogs, he's four". Said in two lines both halves had an answer, said in
 * one the second half was lost: of 240 such sentences 7 got the answer to it, 170 only the one to the first half, 60 none (2027-01-02,
 * rig/details/r89/two.mjs). So a line is read as the two lines it holds, but only where the second half means something after the first
 * that it doesn't mean alone. Two questions of their own ("how far is the moon and how old is the sun") stay as they are.
 */
import { keptAll } from "./kept-pattern.mjs";

const JOIN = () => keptAll("\\s*(?:[,;.!?]+\\s+|\\s[-–—]+\\s)(?:(?:and|but|so|because|also|plus|now|then) )?|\\s+(?:and|but|because|cause|cuz|so|plus)\\s+", "gi");
/** An order at her, or words to be written down: those are never parted. */
const ORDER = /^(?:\W*(?:hey|hi|ok|okay|so|please|athena|can you|could you|would you|will you)\b\W*)*(?:add|put|set|remind|remember|note|write|send|text|email|call|play|open|show|make|create|draw|turn|search|look up|google|find|translate|read|save|schedule|start|stop|convert|calculate|tell \w+ that|order|buy|book)\b|["“”„«\n]/i;
const CLAUSE = /^(?:i|im|i'm|i’m|ive|i've|i’ve|my|our|we|were|we're|he|hes|he's|she|shes|she's|they|theyre|they're|it|its|it's|the|theres|there's|there|this|that|now|both|one|nobody|everyone|someone|how|what|whats|what's|when|where|who|why|should|can|could|is|are|am|do|does|did|will|would|any|even|only|mostly|usually|just|always|never|none|nothing|last|especially|no|not|his|her|their|for|since|a|an|at|in|on|two|\d+)\b/i;
/** The same answer, with "she" where the other says "they". */
const bones = text => text.toLowerCase().replace(/\b(?:he|she|they|him|her|them|his|hers|their|theirs|your child|is|are|has|have|does|do|was|were)\b|(?<=\w)e?s\b|[^a-z ]/g, "").replace(/\s+/g, " ").trim().slice(0, 90), alike = (one, other) => one === other || bones(one) === bones(other);
// DETAIL-TOO-1: "my kids are bored in the car", "I have a first date at a coffee shop". The place, the time or the reason hangs on the sentence without a comma or an "and".
const HANGS = () => keptAll("\\s+(?:(?:when|while|whenever|since|if|as|because of|with)\\s+|(?=(?:in|on|at|after|before|during|from|near|without|for (?:the first time|weeks|months|years|a (?:week|month|year|long time)|\\d+))\\b))", "gi");
const WORDS_ASKED = /\b(?:speech|toast|letter|poem|card|story|song|recipe|email|message)\b/i;
const SMALL_FACT = /^(?:(?:he|she|hes|shes|they|theyre|im|its|i)(?:['’]?(?:s|re|m))?|(?:he|she|it) (?:is|has been)) ?(?:only |just |about |almost |nearly |turning |been )*(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|a|for .{2,24})(?: (?:and a half|years?(?: old)?|months?(?: old)?|weeks?(?: old)?|days?|now|already))*[.!]*$/i;
const ASKS = /^(?:how|what|when|where|who|why|which|should|can|could|is|are|am|do|does|did|will|would)\b/i;
/** @param {string} text @returns {[string, string][]} the ways to part it, the first join first */
export function breathParts(text) {
  const whole = String(text ?? "").trim().replace(/[’‘]/g, "'"); if (whole.length < 16 || whole.length > 180 || ORDER.test(whole)) return [];
  const ways = /** @type {[string, string][]} */ ([]);
  for (const join of whole.matchAll(JOIN())) { const first = whole.slice(0, join.index).trim(), next = whole.slice(join.index + join[0].length).trim();
    if (first.split(/\s+/).length > 1 && next.split(/\s+/).length > 1 && CLAUSE.test(next) && !/^(?:i|we) (?:\w+ )?(?:hate|love|like|don't like|can't stand) (?:it|this|that)\W*$/i.test(next)) ways.push([first, next]); }
  return ways.slice(0, 3);
}
/** @param {string} text @returns {[string, string][]} a sentence and what hangs on it, the longest first */
export function hangingParts(text) {
  const whole = String(text ?? "").trim().replace(/[’‘]/g, "'"); if (whole.length < 16 || whole.length > 140 || ORDER.test(whole) || WORDS_ASKED.test(whole)) return [];
  const ways = /** @type {[string, string][]} */ ([]);
  for (const join of whole.matchAll(HANGS())) { const first = whole.slice(0, join.index).trim(), next = whole.slice(join.index + join[0].length).trim();
    if (first.split(/\s+/).length > 2 && next.split(/\s+/).length > 1) ways.push([first, next]); }
  return ways.slice(0, 3).flatMap(([first, next]) => { const bare = next.replace(/(?<=\w\w.*) (?:tomorrow|tonight|today|again|now|right now|this (?:morning|afternoon|evening|weekend)|(?:on|this|next) \w+day)[.!?]*$/i, ""); return bare === next ? [[first, next]] : [[first, next], [first, bare]]; });
}
/**
 * @param {string} text what was said
 * @param {any} found what the whole line got, or null
 * @param {(line: string, asks?: string[], far?: string[]) => any} read one line, with the lines before it
 * @param {string[]} earlier @param {string[]} farther
 */
export function inOneBreath(text, found, read, earlier, farther) {
  if (found?.grumble || found?.aside || found?.tip) found = null;
  for (const [first, next] of breathParts(text)) {
    // "I had a nosebleed this morning, it's gone" is a story that is over.
    if (/\b(?:this morning|yesterday|last night|earlier|ago)\b/i.test(first) && /^(?:it's|its|it is|it|that's) (?:\w+ )?(?:gone|over|stopped|fine|better)(?: now| again)?\W*$/i.test(next)) continue;
    const a = read(first); if (!a || a.source || a.aside || a.grumble) continue;
    // The whole line was understood as something of its own.
    if (found && !alike(found.answer, a.answer)) return null;
    const b = read(next, [...earlier, first], [...farther, first]); if (!b || b.source || b.aside || b.grumble || b.answer === a.answer) continue;
    // "We eat at 5, how long does the turkey take and when do I put it in": the whole line said that, and more.
    if (found?.answer.includes(b.answer)) continue;
    if ((found || ASKS.test(next) || /\?/.test(text)) && read(next, [], [])?.answer === b.answer) continue;
    // Steps for right now stay: what the second half changes comes first.
    // Only an age, or how long it has been: that belongs at the end of the plan, and the plan no longer has to ask for it.
    if (!a.urgent && (SMALL_FACT.test(next) || next.split(/\s+/).length < 4 && !/^(?:i|im|i'm|he|she|they|we|it|its|it's)\b/i.test(next) && !ASKS.test(next) && /,\s*$/.test(text.slice(0, text.length - next.length)))) return { ...(found ?? a), answer: `${(found ?? a).answer.replace(/(?<=[.!\n])\s*[^.!?\n]*\?\s*$/, "")}\n\n${b.answer}` };
    return a.urgent ? { ...a, ...b, urgent: true, answer: b.answer.includes(a.answer.slice(0, 60)) ? b.answer : `${b.answer}\n\n${(found ?? a).answer}` } : b;
  }
  // Inside a talk the talk itself knows what a line adds.
  if (!farther.length) for (const [first, next] of hangingParts(text)) {
    // "A headache from the noise": what it comes from isn't what one has.
    if (/^from (?:the|all|too much) \S+$/i.test(next)) continue;
    const a = read(first); if (!a || a.source || a.aside || a.grumble || a.urgent || found && !alike(found.answer, a.answer)) continue;
    const b = read(next, [...earlier, first], [...farther, first]); if (!b || b.source || b.aside || b.grumble || b.answer === a.answer || read(next, [], [])?.answer === b.answer) continue;
    return b;
  }
  return null;
}

/**
 * The lines before, each as the lines it holds, for a next line that found nothing: "how do I jump it" after "my car won't start, it's making a
 * clicking noise". The same list when none of them holds two.
 * @param {string[]} lines @param {(line: string) => any} read
 */
export function inTwoLines(lines, read) {
  let parted = false;
  const each = lines.flatMap((line, at) => { if (at < lines.length - 4) return [line];
    const way = breathParts(line).find(([first]) => { const a = read(first); return a && !a.source && !a.grumble && !a.aside; }); if (!way) return [line]; parted = true; return way; });
  return parted ? each : lines;
}
