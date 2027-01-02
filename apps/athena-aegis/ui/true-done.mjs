/**
 * TRUE-DONE-1: she never says something is done when it is not.
 *
 * Reminders, timers, lists, the calendar and email belong to the app. Her
 * model cannot touch them, but it has read the app's own answers in the chat
 * and copies them: "nvm cancel it" got "Cancelled. I will not remind you" from
 * the model while the reminder stayed. So an answer of the model's that says
 * such a thing is done is not shown. The app says what is really there.
 * The other five languages are in true-done-words.mjs.
 */
import { RegExp } from "./kept-pattern.mjs";
import { asksForText } from "./write-it.mjs";
import { TONGUES } from "./true-done-words.mjs";

const I = "\\bI(?:'ll| will|'ve| have| just)?(?: (?:now|just|also|already|gladly))? ";
const MINE = "(?:reminder|timer|alarm)s?";
const DID = "(?:set|added|created|scheduled|cancel?led|deleted|removed|moved|changed|updated|rescheduled|started|stopped|snoozed)";
const IS = "(?:is|are|was|has been|have been|'s been)(?: now| all| already)? ";
const CLAIMS = [
  ["reminder", new RegExp(`\\bI(?:'ll| will)(?: not| also| now)? (?:remind|wake|alert|notify) you (?!that\\b|of (?:the|how|what|why)\\b|why\\b|how\\b|what\\b)(?!.{0,80}\\b(?:if you|once you|when you (?:say|tell|give))\\b)`, "i")],
  ["reminder", new RegExp(`\\bI(?:'ve| have| just|'ve just| have just)? ${DID} (?:(?:a|an|the|your|that|this|both|all|it|you)\\s+)*(?:[\\w':-]+ ){0,5}${MINE}\\b`, "i")],
  ["reminder", new RegExp(`\\b(?:your|the|that|this) (?:[\\w':-]+ ){0,5}${MINE} ${IS}${DID}\\b`, "i")],
  ["reminder", new RegExp(`^(?:okay|ok|done|sure|got it)?[,.! ]*(?:reminder|timer|alarm) (?:${IS})?(?:set|cancel?led|moved|updated|changed|deleted|removed|started)\\b`, "i")],
  ["reminder", /\bI(?:'ve| have) (?:moved|changed|updated|rescheduled|cancell?ed) (?:it|that|this)\b(?=.{0,40}\b(?:[ap]m|\d{1,2}:\d{2}|remind))/i],
  ["list", /\bI(?:'ve| have| just|'ve just| have just)? (?:added|put|saved|removed|crossed off|ticked off|updated|created|made) (?:.{1,160}? )?(?:to|on|from|in|onto) your (?:[\w'-]+ ){0,3}list\b/i],
  ["list", /\bI(?:'ve| have|'ve just| have just) updated your (?:[\w'-]+ ){0,3}list\b|\byour (?:shopping|grocery|to-?do) list (?:is|has been) (?:now )?(?:updated|saved)\b|\b(?:is|are|has been|have been) (?:now )?(?:added to|on) your (?:shopping|grocery|to-?do) list\b/i],
  ["calendar", /\bI(?:'ve| have|'ve just| have just)? (?:added|put|saved|scheduled|booked|moved|cancell?ed|deleted|removed) (?:.{1,120}? )?(?:to|on|in|from) your calendar\b|\b(?:is|has been) (?:now )?(?:added to|on|in) your calendar\b/i],
  ["track", /\bI(?:'ve| have|'ve just| have just| just)? (?:logged|recorded|tracked|noted(?: down)?|written down|wrote down|saved|added|updated) (?:.{1,80}? )?(?:your |the |this |that |an? |to )(?:[$€£\w.'-]+ ){0,3}(?:weight|expenses?|spending|purchase|budget|water intake|blood pressure|blood sugar|journal|diary|(?:journal|diary|expense) entry|log|workout|sleep)\b/i],
  ["mail", /\bI(?:'ve| have|'ve just| have just)? (?:sent|emailed|forwarded) (?:(?:the|your|that|this|an?|it) ?)(?:[\w'-]+ ){0,3}?(?:e-?mail|message|reply|letter|text)?(?= ?(?:to\b|[.!,]|$))|\b(?:your|the) (?:e-?mail|message|reply|text) (?:is|was|has been) sent\b/i],
];
// "If I set a reminder", "should I add it to your list?", "you can say", and
// anything between quotation marks are no claims.
const NOT_CLAIM = /\?\s*$|\b(?:if|unless|whether|would you like|do you want|shall I|should I|can(?:not|'t)|could(?: not|n't)?|un(?:able|til)|have(?: not|n't)|did(?: not|n't)|was(?: not|n't)|not (?:been )?(?:set|added|sent|saved)|once you|as soon as you|for example|e\.g\.|say:?)\b/i;
const bare = text => String(text ?? "").replace(/[’]/g, "'").replace(/[\u00a0\u202f]/g, " ").replace(/```[\s\S]*?(?:```|$)/g, " ").replace(/[“"«„][^”"»“\n]{0,400}[”"»“]/g, " … ").replace(/[*_`#>]/g, "");
// "Ich habe das für dich gespeichert: ruf mich, wenn die Pizza fertig ist." What follows the colon is the owner's matter, not hers.
const head = sentence => sentence.split(/ ?: /)[0];
// A growing answer is read again every tenth of a second while she speaks, so a sentence is judged once.
const judged = new Map();
function inOthers(sentence) {
  if (judged.has(sentence)) return judged.get(sentence);
  const hit = Object.values(TONGUES).map(({ claims, not }) => !not.test(sentence) && claims.find(([, claim]) => claim.test(sentence))).find(Boolean) || null;
  if (judged.size > 500) judged.clear();
  judged.set(sentence, hit);
  return hit;
}
/** One reader for each language, to be practised alone (warm-up.mjs). */
export const claimReaders = () => Object.keys(TONGUES).map(code => sentence => { const { claims, not } = TONGUES[code]; return !not.test(sentence) && claims.some(([, claim]) => claim.test(sentence)); });
const sentences = text => bare(text).split(/(?<=[.!?])\s+|\n+/).map(each => each.trim()).filter(Boolean);

/**
 * What an answer of the model's says is done though nothing did it: "reminder",
 * "list", "calendar", "track", "mail", "note", or "". In any of her six languages.
 * @param {{state:string}[]} calls the tool steps of this turn; a connection the owner linked may really have done it
 * @param {boolean} writing the owner asked for a text, where "I have sent the letter" is part of it
 */
export function untrueDone(answer, calls = [], writing = false) {
  if (writing || calls.some(call => call.state === "done")) return "";
  for (const sentence of sentences(answer)) {
    const hit = !NOT_CLAIM.test(sentence) && CLAIMS.find(([, claim]) => claim.test(sentence))
      || inOthers(head(sentence));
    if (hit) return hit[0];
  }
  return "";
}

/** The one she was told last, which is the one "it" means. */
export const newestReminder = open => [...open].sort((a, b) => Date.parse(b.set ?? 0) - Date.parse(a.set ?? 0))[0];
/**
 * The base prompt tells her model how a note is saved, and it added that to
 * answers about anything: "Write “remember that the 2026 winner is unknown”
 * to save this fact." Such a line stays only where the owner asked about
 * something of their own, or about saving.
 */
const OWN = /\b(?:remember|save|note|notes|forget|memory|remind)\b|^(?:what|whats|when|who|whos|where|which|do you know|how (?:old|tall|many))\b.*\b(?:my|our|i|me)\b/i;
const SAVE_LINE = /["“'‘](?:please )?(?:remember|remind(?: me)?)(?: that)?\b[^\n]{0,200}\b(?:save|saves|store|keep|fact)\b|\b(?:save|store|keep) (?:this|that|it|these|your)\b[^\n]{0,120}["“'‘](?:remember|remind)/i;
// A save line speaks to the owner about saving: outside the words it would
// have them write, it says write, save or store, or calls the thing a fact.
// A sentence of a story only quotes such words — "She whispered “remember
// that the key is under the mat” — keep it safe" — and is not a save line,
// though it trips SAVE_LINE on the quote and the "keep" alone.
const FRAMING = /\b(?:write|writing|save|saves|saved|store|stores|stored|fact|facts)\b/i;
const isSaveLine = sentence => {
  if (!SAVE_LINE.test(sentence)) return false;
  if (FRAMING.test(sentence.replace(/[“"«][^”"»\n]{0,400}[”"»]/g, " … "))) return true;
  const at = sentence.search(/['‘]/);
  return at > 0 && FRAMING.test(sentence.slice(0, at));
};
export function withoutSaveLine(answer, question) {
  if (asksForText(question) || OWN.test(String(question ?? "").replace(/[’]/g, "'").trim()) || !SAVE_LINE.test(answer)) return answer;
  const left = String(answer).split("\n").map(line => line.split(/(?<=[.!?]["”']?)\s+(?=[A-Z"“])/).filter(sentence => !isSaveLine(sentence)).join(" ")).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return left || answer;
}

/**
 * "I have not set any reminder for you." in front of a letter: her prompt
 * talks about reminders, and the line ended up in the saved Word file. It goes
 * unless the owner spoke of one.
 */
const ASIDE = /^\s*(?:I (?:have not|haven't|have|did not|didn't|do not|don't)(?: yet)? (?:set|saved?|added?|created?|made|stored?)(?: up)? (?:any|a|an|the|this|that|it|your)\b(?: new)?(?: (?:reminders?|timers?|alarms?|notes?|facts?|letter|text|message|e-?mail))?(?: (?:or|and) (?:any )?(?:reminders?|timers?|alarms?|notes?|facts?))?(?: (?:for|on|to|in|as) [^.!?\n]{1,60})?(?: yet)?[.!])[ \t]*\n*/i;
export function withoutAside(answer, question) {
  const said = String(answer ?? "").replace(/[’]/g, "'");
  if (/\b(?:remind\w*|timer|alarm|remember|sav(?:e|ed|ing)|notes?|memory|did you|have you|calendar|list)\b/i.test(String(question ?? "")) || !ASIDE.test(said)) return answer;
  const left = String(answer).slice(ASIDE.exec(said)[0].length).trim();
  return left.length > 40 ? left : answer;
}

const NOTHING = "I have not done that yet, so nothing has changed.";
/**
 * What she says in place of it.
 * @param {{text:string, due:string}[]} open the reminders that are really set
 * @param {(due:Date) => string} label "tomorrow at 9:00 am"
 * @param {(text:string) => string} say each sentence in the owner's language. The
 *   words to say stay English, because those are the ones the app reads.
 */
export function whatIsTrue(kind, open = [], label = due => due.toLocaleString(), say = text => text) {
  const all = (...sentences) => sentences.map(say).join(" ");
  if (kind === "list") return all(NOTHING, "Say “add milk and eggs to my shopping list”, and I will.");
  if (kind === "calendar") return all(NOTHING, "Say “add lunch with Sam on Friday at 1pm to my calendar”, and I will.");
  if (kind === "track") return all(NOTHING, "Say “I spent 12 dollars on lunch”, “log my weight 180 pounds” or “write in my journal that we went to the lake”, and I write it down.");
  if (kind === "note") return all(NOTHING, "Say “remember that” followed by what I should keep, and I will.");
  if (kind === "mail") return say("I have not sent anything.");
  const next = newestReminder(open);
  if (!next) return all(NOTHING, "No reminder is set.", "Say “remind me tomorrow at 9 to call the bank”, and I will.");
  // The owner's own words go in after the sentence is translated, so a full stop in them breaks nothing.
  const gaps = [label(new Date(next.due)), next.text];
  return `${say(NOTHING)} ${say("Your reminder is still set for {}: {}.").replace(/\{\}/g, () => gaps.shift())} ${say("Say “cancel it” or “move it to 10:30”, and I will.")}`;
}
