/**
 * WRITE-IT-1: "write my landlord a letter, the heating is broken" is an order
 * for a letter. The small model likes to answer with tips and an offer to
 * draft it, so a line goes along with such a message, to the model only.
 */
import { dayOf } from "./date-sums.mjs";

const TEXT = "(?:letter|e-?mail|text(?: message)?|message|note|reply|response|post|caption|speech|toast|poem|story|review|invitation|invite|apology|complaint|thank[- ]you(?: note| card| letter)?|card|cover letter|resignation(?: letter)?|bio|essay|ad|listing|description|excuse)";
const ORDER = new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|now)[, ]+)*(?:athena[, ]+)?(?:(?:can|could|would|will) you |i (?:need|want|would like|'d like) (?:you to |to )?|please |pls |help me (?:to )?)*(?:write|draft|compose|type up|word)\\b(?! (?:down|a (?:program|script|function)))(?=.{0,80}?\\b${TEXT}\\b)`, "i");
// These are answered with advice, or by something other than a text.
const ADVICE = /^(?:how|what|why|when|where|should|is|are|do|does)\b|\b(?:tips|advice|ideas|steps|outline|template|how to|code|python|javascript|html)\b/i;
export const asksForText = text => { const said = String(text ?? "").replace(/[’]/g, "'").trim(); return ORDER.test(said) && !ADVICE.test(said); };
export const WRITE_HINT = "\n\n(Write the whole text now, ready to use. Take in what was said above. Put anything you do not know in square brackets, such as [your name]. Give no tips, and do not ask first.)";
// "Make it sound like a kid wrote it", after her own essay. She said that she
// can't edit it and that the owner should open it where they made it.
const AGAIN = new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|now|then|great|thanks|nice|good)[,.!]* )*(?:athena[, ]+)?(?:(?:can|could|would|will) you |please |pls )*(?:now |just )?(?:make|rewrite|re-?write|redo|reword|rephrase|shorten|lengthen|simplify|change|improve|fix|polish|translate|turn) (?:it|that|this|(?:the|your|that|this|my) (?:whole |last )?${TEXT})\\b`, "i"), NOT_TEXT = /\b(?:reminder|timer|alarm|louder|quieter|bigger|smaller|picture|image|photo|graph|chart|map|slides?|dark|light|list|calendar)\b/i;
export const REWRITE_HINT = "\n\n(This is about the text you wrote above. Write the whole text again with that change, ready to use, and nothing before or after it.)";
export const asksForAgain = text => { const said = String(text ?? "").replace(/[’]/g, "'").trim(); return said.length <= 300 && AGAIN.test(said) && !NOT_TEXT.test(said) && !/\b\d{1,2}(?::\d\d)?(?: ?[ap]\.?m\.?)?(?: instead)?[.!]*$/i.test(said); };
const DAY = "(monday|tuesday|wednesday|thursday|friday|saturday|sunday)";
/** Which date "since friday" or "next tuesday" is. The small model works it out wrongly, and it ends up in a letter. */
export function daysMeant(text, now = new Date()) {
  const said = String(text ?? "").toLowerCase(), found = new Map();
  for (const [words, way, name] of said.matchAll(new RegExp(`\\b(since(?: last)?|(?:this )?(?:last|past)|next|by|until|till?|through|before) ${DAY}\\b`, "g"))) found.set(words, dayOf(name, now, /since|last|past/.test(way)));
  for (const [word] of said.matchAll(/\b(?:today|yesterday|tomorrow)\b/g)) found.set(word, dayOf(word, now, word === "yesterday"));
  const long = date => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(date);
  const days = [...found].filter(([, date]) => date).map(([words, date]) => `"${words}" is ${long(date)}`);
  // "Sick until Friday": back on Monday, not on Friday and not on a Saturday.
  const last = [...found].find(([words, date]) => date && /^(?:until|till?|through) /.test(words))?.[1];
  if (last && /\b(?:sick|ill|flu|out|off|away|home|absent|vacation|leave|gone)\b/.test(said)) { const back = new Date(last); do back.setDate(back.getDate() + 1); while (back.getDay() % 6 === 0); days.push(`the first school or work day after that is ${long(back)}`); }
  return days;
}
export function withWriteHint(messages, question, now = new Date()) {
  const last = messages.at(-1);
  if (last?.role !== "user") return messages;
  if (!asksForText(question)) return asksForAgain(question) && messages.slice(-7, -1).some(m => m.role === "assistant" && m.content.length > 200) ? [...messages.slice(0, -1), { ...last, content: last.content + REWRITE_HINT }] : messages;
  const days = daysMeant([...messages.filter(m => m.role === "user").slice(-3).map(m => m.content), question].join(". "), now);
  return [...messages.slice(0, -1), { ...last, content: last.content + WRITE_HINT.replace(/\)$/, `${days.length ? ` In it, ${days.join(", and ")}.` : ""} Work out no other date yourself.)`) }];
}
