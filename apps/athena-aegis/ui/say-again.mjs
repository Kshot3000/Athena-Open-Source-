/**
 * SAY-AGAIN-1: "can you make that shorter", "simpler please", "make it nicer",
 * "one more like that", typed under an answer.
 *
 * On the real 4B (2026-12-31) a 53-word answer came back "shorter" with 42
 * words, and "nice, one more like that", after words for an interview, brought
 * words for another question of the interview. Buttons for shorter and simpler
 * are in answer-takes.mjs; here it is a turn of the talk, so one line goes
 * beside what they typed, to her model only.
 */
import { RegExp } from "./kept-pattern.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
const LEAD = "(?:(?:ok|okay|nice|great|good|cool|perfect|thanks|thank you|hm+|but|and|now|no|yes|yeah|athena|please|sorry|love it|i like (?:it|that)|thats (?:good|great|nice|too long|a bit long))(?: |$))*";
const ASK = "(?:(?:can|could|would|will) you (?:please )?|i (?:want|need|would like|d like) (?:it |you to )?|id like (?:it |you to )?|lets )?(?:just )?";
const MAKE = "(?:(?:make|write|say|put|explain|tell me|give me|do|phrase|word|describe) )?(?:it|that|this|that one|this one|the (?:note|message|text|email|letter|answer|last one))?(?: again)?(?: sound)?(?: in| but| be| to be| a)? ?(?:(?:a )?(?:bit|little(?: bit)?|lot|much|way|even|more|slightly) )*";
const TAIL = "(?: (?:words|terms|english|version|one|way|please|for me|then|now|again|thanks|athena))*";
const whole = core => new RegExp(`^${LEAD}${ASK}${MAKE}(?:${core})${TAIL}$`);
const KINDS = [
  ["shorter", whole("short(?:er)?|shorten (?:it|that|this)|brief(?:er)?|less (?:long|wordy)|half (?:as long|the length)|cut (?:it|that) down|too long")],
  ["simpler", whole("(?:in )?(?:simpl(?:e|er|y)|plain)(?: terms| words| english)?|simplify|simplify (?:it|that|this)|easier|plain(?:er)?|like im (?:5|10|five|ten|a kid|a child)|for a (?:kid|child|beginner)|dumb (?:it|that) down|less complicated")],
  ["nicer", whole("nice(?:r)?|kind(?:er)?|friendl(?:y|ier)|warm(?:er)?|polite(?:r)?|soft(?:er)?|gentl(?:e|er)|less (?:harsh|rude|cold)")],
  ["formal", whole("formal|professional|serious|businesslike")],
  ["funny", whole("fun(?:ny|nier)?|silly|sillier|playful")],
  ["firm", whole("firm(?:er)?|strong(?:er)?|direct|less (?:soft|nice)|strict(?:er)?")],
  ["another", new RegExp(`^${LEAD}${ASK}(?:(?:give|tell|show|write|say)(?: me)? )?(?:another|another one|one more|one more one|a different one|something else|another (?:version|way|idea|option|example)|(?:one|a few|some) more|two more|three more)(?: (?:like|of) (?:that|this|it|those|these))?${TAIL}$`)],
];
/** "shorter", "simpler", "nicer", "formal", "funny", "firm", "another" or "". */
export function againKind(text) {
  const said = plain(text); if (!said || said.length > 90) return "";
  const kind = KINDS.find(([, sounds]) => sounds.test(said))?.[0] ?? "";
  // "Nice", "kind" and "fun" alone are praise.
  return kind === "another" || /er\b|\b(?:more|less|too|like|plain|simply|terms|half|down|shorten|simplify|make|say|write|put|explain|sound|it|a (?:kid|child|beginner))\b/.test(said) && !(/^(?:its |it is |thats |that is |this is )/.test(said) && !/\btoo (?:long|wordy)\b/.test(said)) ? kind : "";
}
const count = text => (String(text ?? "").match(/[\p{L}\p{N}]+/gu) ?? []).length;
const ONLY = "If that answer holds words for them to say or send, write only those words. Nothing before it and nothing after it.";
const HOW = {
  shorter: n => `Write your last answer again in at most ${Math.max(8, Math.round(n * .45))} words. Keep what matters most, drop the rest. ${ONLY}`,
  simpler: () => "Write your last answer again in everyday words and short sentences, for somebody who has never heard of it. Not longer than it was.",
  nicer: () => `Write your last answer again, warmer and friendlier, about as long as it was. ${ONLY}`,
  formal: () => `Write your last answer again in a formal, professional tone, about as long as it was. ${ONLY}`,
  funny: () => `Write your last answer new, with a joke in it: one wild exaggeration or one silly picture. Same message, other words, about as long as it was. ${ONLY}`,
  firm: () => `Write your last answer again, clear and firm but not rude, about as long as it was. ${ONLY}`,
};
/** The line beside "make it shorter" and its like, when her last answer is one that can be worked on. */
export function withAgain(messages, question) {
  const last = messages.at(-1), kind = againKind(question), answer = messages.at(-2);
  if (!kind || last?.role !== "user" || typeof last.content !== "string" || answer?.role !== "assistant" || typeof answer.content !== "string" || count(answer.content) < 6 || count(answer.content) > 400) return messages;
  let hint = HOW[kind]?.(count(answer.content));
  if (kind === "another") {
    // What they want another one of stands in what they said before, not in "one more like that" itself.
    const asked = messages.slice(0, -2).filter(m => m.role === "user" && typeof m.content === "string" && !againKind(m.content)).slice(-2).map(m => `"${m.content.split("\n\n(")[0].slice(0, 200)}"`);
    if (!asked.length) return messages;
    hint = `They want another one of what your last answer gave them, for the same purpose. It was for: ${asked.join(", then ")}. Same kind, same facts, but a different idea, and begin with a different word. Do not write any sentence of your last answer again. Only the new one.`;
  }
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${hint})` }];
}
