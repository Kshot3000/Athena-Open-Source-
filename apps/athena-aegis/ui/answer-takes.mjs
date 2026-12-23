/**
 * ANOTHER-WAY-1: another answer to the same question.
 *
 * "Try again" used to throw the first answer away, and it could only roll the
 * dice once more. Now it says what should be different, and every answer stays:
 * the small arrows under it go from one to the next. The one on screen is the
 * one she goes on from, that is copied, printed and kept.
 *
 * All of it lives on the message itself: its own fields are the answer on
 * screen, `takes` holds the others and the place the shown one has among them.
 */
import { LANGUAGES, languageOf } from "./language.mjs";
import { estimateTokens } from "./model-bridge.js";
import { withoutTalk } from "./selected.mjs";

/** What belongs to one answer, and goes with it. */
const PARTS = ["content", "ts", "mode", "web", "stats", "quick", "cut", "steps", "documents", "recordings", "found", "recalled", "did", "skill"];
export const MOST_ANSWERS = 6;
const partsOf = m => Object.fromEntries(PARTS.filter(part => m[part] !== undefined).map(part => [part, m[part]]));

/** Every answer there is to this question, in the order they came. */
export function answersOf(m) {
  const { at = 0, others = [] } = m.takes ?? {};
  return [...others.slice(0, at), partsOf(m), ...others.slice(at)];
}
export const answerPlace = m => ({ at: m.takes?.at ?? 0, of: (m.takes?.others.length ?? 0) + 1 });
function put(m, all, at) {
  for (const part of PARTS) delete m[part];
  Object.assign(m, all[at]);
  if (all.length > 1) m.takes = { at, others: all.filter((_, i) => i !== at) }; else delete m.takes;
  return m;
}
/** The new answer is shown, the ones before it stay behind it. The oldest goes when there are too many. */
export const keepEarlier = (fresh, before) => put(fresh, [...answersOf(before), partsOf(fresh)].slice(-MOST_ANSWERS), Math.min(answersOf(before).length, MOST_ANSWERS - 1));
/** Turns to another one. False when there is none. */
export function turnTo(m, at) {
  const all = answersOf(m); if (!all[at] || at === answerPlace(m).at) return false;
  put(m, all, at); return true;
}

const SAME = "Write only the new answer, and nothing about what you changed.";
// Asked in English for more of a German answer, she went on in English.
const inItsLanguage = answer => { const code = languageOf(answer, ""), name = LANGUAGES.find(each => each.code === code)?.name; return name ? ` Write it in ${name}, like the answer.` : " Keep the language it is in."; };
const HOW = {
  shorter: `Give me that answer again, clearly shorter: about a third as long. Keep the facts that matter most and leave out the rest. ${SAME}`,
  detail: `Give me that answer again with more detail, about twice as long but under 400 words: go deeper into the parts that matter, say why, and add one example. ${SAME}`,
  simpler: `Give me that answer again in simpler words, for someone who has never heard of this. Short sentences and everyday words. Say what a word means when it is not an everyday one. Do not make it longer. ${SAME}`,
};
const wordsIn = text => (String(text ?? "").match(/[\p{L}\p{N}]+/gu) ?? []).length;
/** An answer that takes up half of what she can hold is asked for again, not worked on. */
const fits = (answer, room) => new TextEncoder().encode(answer).length < 9_000 && estimateTokens(answer) < room * .4;

/** What "Try again" offers for this answer. One way only means: ask again at once. */
export function waysAgain(m, { room = 2_000, thinks = false } = {}) {
  const words = wordsIn(m.content), whole = !m.cut && !m.plain && fits(m.content, room);
  return [
    { id: "again", name: "Ask again", line: "A new answer to the same question" },
    ...(thinks ? [{ id: "think", name: "Think longer", line: "Slower, for a hard question" }] : []),
    ...(whole && words > 60 ? [{ id: "shorter", name: "Shorter", line: "Only what matters most" }] : []),
    // Twice a long answer would not fit in one.
    ...(whole && words > 3 && words < 260 ? [{ id: "detail", name: "More detail", line: "Goes deeper, with an example" }] : []),
    ...(whole && words > 25 ? [{ id: "simpler", name: "Simpler words", line: "As if you had never heard of it" }] : []),
  ];
}
/** The question, her answer and what should be different, as her model gets them. */
export const workedOn = (messages, answer, how) => [...messages, { role: "assistant", content: answer }, { role: "user", content: HOW[how] + inItsLanguage(answer) }];
export const roomFor = (answer, how) => estimateTokens(answer) + estimateTokens(HOW[how]) + 16;
/** Her new answer without "Here is a shorter version:" before it and "Let me know" after it. */
export const onlyTheAnswer = (answer, before) => withoutTalk(String(answer ?? "").trim(), before) || answer;

const NTH = { first: 0, original: 0, second: 1, third: 2, fourth: 3, "1st": 0, "2nd": 1, "3rd": 2, last: -1, latest: -1, newest: -1, new: -1 };
const WHICH = "(first|original|second|third|fourth|1st|2nd|3rd|last|latest|newest|new|other|previous|earlier|old|one before)";
const ASKED = [
  new RegExp(`^(?:(?:go|switch|turn|change) back to|(?:show|give|bring)(?: me| back)*(?: again)?|switch to|take|use|keep|return to|(?:can|could) i see|let me see) (?:the |your |that )?${WHICH}(?: (?:answer|version|one|reply|response))?(?: again| back| please)*$`, "i"),
  new RegExp(`^(?:i (?:like|liked|prefer|preferred) )?(?:the |your )${WHICH} (?:answer|version|one|reply|response)(?: (?:is|was) (?:much |way |a lot )?better| (?:better|more|please|again))*$`, "i"),
];
/**
 * "Go back to the first answer", "the other one was better": the place of the
 * answer that is meant, or null. Only while there is more than one.
 */
export function parseTurnBack(text, m) {
  const { at, of } = m ? answerPlace(m) : { at: 0, of: 1 }; if (of < 2) return null;
  const said = String(text).trim().replace(/[.!?]+$/, "").replace(/^(?:(?:ok|okay|no|actually|hm+|athena|please|and),? )+/i, ""), which = ASKED.map(ask => ask.exec(said)?.[1]).find(Boolean)?.toLowerCase();
  if (!which) return null;
  const place = which in NTH ? NTH[which] : null;
  // "The other one" is the one before, or the next when this is the first.
  const to = place === null ? at ? at - 1 : 1 : place < 0 ? of - 1 : place;
  return to < of ? to : null;
}
