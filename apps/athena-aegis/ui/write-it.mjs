/**
 * WRITE-IT-1: "write my landlord a letter, the heating is broken" is an order
 * for a letter. The small model likes to answer with tips and an offer to
 * draft it, so a line goes along with such a message, to the model only.
 */
import { dayOf } from "./date-sums.mjs";
import { nextDate } from "./named-days.mjs";

const TEXT = "(?:letter|e-?mail|text(?: message)?|message|note|reply|response|post|caption|speech|toast|poem|story|review|invitation|invite|apology|complaint|thank[- ]you(?: note| card| letter)?|card|cover letter|resignation(?: letter)?|bio|essay|ad|listing|description|excuse|rules|agreement|contract|obituary|eulogy|vows)";
const ORDER = new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|now)[, ]+)*(?:athena[, ]+)?(?:(?:can|could|would|will) you |i (?:need|want|would like|'d like) (?:you to |to )?|please |pls |help me (?:to )?)*(?:write|draft|compose|type up|word)\\b(?! (?:down|a (?:program|script|function)))(?=.{0,80}?\\b${TEXT}\\b)`, "i");
// These are answered with advice, or by something other than a text.
const ADVICE = /^(?:how|what|why|when|where|should|is|are|do|does)\b|\b(?:tips|advice|ideas|steps|outline|template|how to|code|python|javascript|html)\b/i;
// "Make a birthday card for my dad" and "card for my grandpa, he's 80 and loves
// fishing" are orders too. She answered that such a card is a lovely gift.
const KEEPSAKE = "(?:(?:birthday|christmas|holiday|get well|sympathy|thank[- ]?you|anniversary|wedding|graduation|valentine'?s?|love|farewell|retirement|baby|mothers? day|mother's day|father'?s day) )*(?:card|toast|poem|invitation|invite|speech|eulogy|vows|love letter)";
const MAKE = new RegExp(`^(?!.*\\b(?:credit|debit|gift|id|sim|sd|memory|graphics|video|library|report|playing|business|flash|index|score) ?cards?\\b)(?:(?:hey|hi|ok|okay|so|and|now)[, ]+)*(?:athena[, ]+)?(?:(?:can|could|would|will) you |i (?:need|want|would like|'d like) (?:you to |to )?|please |pls |help me (?:to )?|(?:make|create|do|give) (?:me |us )?|come up with )*(?:an? |some |my |the )?(?:\\w+ )?${KEEPSAKE}\\b(?: (?:for|to|about|from)\\b|,|$)(?!.{0,60}\\b(?:game|games|table|trick|store|shop|picture|image|slides?)\\b)`, "i");
// "Write to my landlord, heater broken 3 days" names no letter, and "sorry note to
// teacher, my son hit another kid" has no verb. One got a checklist, the other questions.
const WRITE_TO = /^(?:(?:hey|hi|ok|okay|so|and|now)[, ]+)*(?:athena[, ]+)?(?:(?:can|could|would|will) you |i (?:need|want) (?:you )?to |please |pls |help me )*(?:write|text|e-?mail|message) (?:something )?(?:to )?(?:my|our|the|his|her) (?:\w+ )?(?:landlord|land ?lady|boss|manager|supervisor|teacher|principal|school|coach|doctor|neighbou?rs?|hoa|bank|insurance|company|co-?workers?|team|professor|customer|client|contractor|landlord's office|super)\b.{8,}/i;
const NOTE = /^(?:(?:a|an|my|the|short|quick|nice|polite|little|kind) )*(?:sorry|apology|thank ?-?you|thanks|absence|sick|excuse|get well|sympathy|condolence|good ?bye|farewell|resignation|complaint|cover|reference|invitation|birthday) (?:note|letter|e-?mail|text|message|card) (?:to|for) .{3,}/i;
export const asksForText = text => { const said = String(text ?? "").replace(/[’]/g, "'").trim(); return (ORDER.test(said) || MAKE.test(said) || WRITE_TO.test(said) || NOTE.test(said)) && !ADVICE.test(said) || IN_CARD.test(said); };
const IN_CARD = /^(?:(?:hey|ok|so) )?what (?:do|should|can|could|would) (?:i|we) (?:write|put|say) (?:in|on|inside) (?:an? |my |the |our )?(?:[\w' -]{0,24} )?card\b/i;
// Who tells a story to whom. Her dragon was called Leo, and Leo was the boy.
const STORY = /\b(?:tell|read|write|make up|give|need|want)\b.{0,40}\bstor(?:y|ies)\b|\bbedtime story\b/i, CHILD = /\b(?:my|our|the) (?:\w+ )?(?:son|daughter|boy|girl|kid|child|grandson|granddaughter|nephew|niece|baby|toddler|little one)(?:'s)?(?:,? (?:is |he is |she is |he's |she's )?(?:called|named)|(?:'s)? name(?: is|'s)|,)\s+([A-Z][a-z]+|[a-z]{2,12})\b|\b(?:his|her) name(?: is|'s)\s+([A-Za-z]{2,12})\b/i;
const NO_NAME = /^(?:is|he|she|who|and|the|a|an|it|they|we|i|please|about|loves?|likes?|age|aged|now|not|was|has|but|with|for|to|so|called|named)$/i;
/** What this kind of text needs, besides being written. */
export function textKind(text) {
  const said = String(text ?? "").replace(/[’]/g, "'"), name = CHILD.exec(said)?.slice(1).find(Boolean), out = [];
  if (/\b(?:text|text message|sms|whatsapp|message)\b(?! (?:book|editor))/i.test(said) && !/\be-?mail|letter\b/i.test(said)) out.push("It is a text message on a phone: one to three short sentences the way a person types them, with no subject line and no letter greeting. Leave out what you do not know");
  else if (/\bcard\b/i.test(said)) out.push("These are the words inside a card: one warm line to open, then two to four sentences that use what they told you about the person, then a closing line with [your name], the only thing in brackets. If they told you nothing about the person, stay general and warm and leave no blanks. Nothing about you, and nothing about what a card is");
  else if (/\b(?:rules|agreement|contract)\b/i.test(said)) out.push("Address every line to the same reader, the one who has to keep to it, and keep each line short");
  if (STORY.test(said)) out.push(`Tell the whole story now, about 300 words, with a clear beginning, a small problem and a calm, happy end${/\b(?:bed ?time|sleep|night)\b/i.test(said) ? " that makes sleepy" : ""}`);
  if (STORY.test(said) && name && !NO_NAME.test(name)) out.push(`${name[0].toUpperCase()}${name.slice(1)} is the child and must be in the story as the hero who helps; every other being gets a different name`);
  return out;
}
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
  // "Invite for New Year's Eve": her model put a Wednesday on it, and it is a Thursday.
  if (/\b(?:invit\w+|party|dinner|brunch|lunch|rsvp|schedule|closed|flyer|get ?-?together|potluck)\b/.test(said)) for (const [word] of said.matchAll(/\b(?:new year'?s? (?:eve|day)|christmas(?: eve| day)?|thanksgiving|easter|halloween|valentine'?s day|mother'?s day|father'?s day|memorial day|labor day|(?:the )?(?:4th|fourth) of july)\b/g)) { const date = nextDate(word.replace(/^the /, "").replace(/^(?:4th|fourth) of july$/, "july 4").replace(/^new year (?=eve|day)/, "new year's "), now); if (date) found.set(word, date); }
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
  if (!asksForText(question) && STORY.test(String(question ?? "")) && !/\b(?:news|history|true story|story of my|movie|film|to story)\b/i.test(question)) return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${textKind(question).join(". ")}. Ask nothing first.)` }];
  if (!asksForText(question)) return asksForAgain(question) && messages.slice(-7, -1).some(m => m.role === "assistant" && m.content.length > 200) ? [...messages.slice(0, -1), { ...last, content: last.content + REWRITE_HINT }] : messages;
  const days = daysMeant([...messages.filter(m => m.role === "user").slice(-3).map(m => m.content), question].join(". "), now);
  return [...messages.slice(0, -1), { ...last, content: last.content + (/a text message on a phone/.test(textKind(question)[0]) ? WRITE_HINT.replace(/ Put anything[^.]*\./, "") : WRITE_HINT).replace(/\)$/, `${textKind(question).map(line => ` ${line}.`).join("")}${days.length ? ` In it, ${days.join(", and ")}.` : ""} Work out no other date yourself.)`) }];
}
