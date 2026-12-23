/**
 * FIRST-HELP-1: everyday trouble where the small model asked first and helped
 * later. A child with a fever got a card that asks to search the web. Someone
 * who wrote "rent is due in 9 days, I have 400 dollars" was asked when it is
 * due. A meal plan for the week came as three weeks in one paragraph. One line
 * goes along with such a message, to the model only.
 */
import { numbersFor } from "./care.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim();
const WHO = "(?:i|im|ive|my|me|he|hes|she|shes|our|we|baby|kid|son|daughter|toddler)";
const UNWELL = /\b(?:fever|temperature of|throwing up|threw up|vomit\w*|diarrh\w+|(?:sore|swollen) throat|(?:throat|stomach|tummy|ear|back|head|belly|tooth|chest|knee|foot) (?:really |still )?hurts|rash|cough(?:ing)?|(?:tummy|stomach|belly|ear|tooth|head|back) ?aches?|headache|migraine|nauseous|dizzy|nose ?bleeds?|sprained|twisted (?:my|his|her) \w+|burn(?:ed|t) (?:my|his|her)|cut (?:my|his|her) \w+|bee sting|got stung|(?:wont|not) (?:drink|drinking|eating|eat)|(?:have|has|got|caught) (?:the |a )?(?:flu|cold|stomach bug|covid))\b/;
const TROUBLE = /\b(?:(?:i |we |just |husband |wife )+(?:lost|losing) (?:my|our|his|her) job|(?:got|was|been|being) (?:fired|laid off|evicted)|(?:cant|cannot|wont be able to|dont know how (?:to|ill|we)) (?:\w+ ){0,2}(?:pay|afford|cover) (?:\w+ ){0,3}(?:rent|mortgage|bills?|electric\w*|power|gas|water|groceries|food|loan)|behind on (?:my |our |the )?(?:rent|mortgage|bills)|eviction notice|no money (?:for|left)|shut(?:ting)? off (?:my|our|the) (?:power|electric\w*|water|gas))\b/;
const MEALS = /\b(?:meal plan|meal prep plan|dinner plan|menu for the week|week of (?:dinners|meals|lunches)|(?:dinners|meals|lunches|dinner ideas|meal ideas) for (?:the|this|next|a) (?:whole )?week)\b/;
// Someone who asks about a text, a film or a word is not unwell.
const NOT = /\b(?:write|letter|essay|poem|story|song|movie|film|lyrics|spell|translate|define|meaning of|word for|dance|saturday night|gold|note to|text to|email|excuse|call in sick)\b/;

/** "unwell", "money", "meals" or "". */
export function firstHelp(text) {
  const said = plain(text);
  if (said.length > 600 || NOT.test(said)) return "";
  if (UNWELL.test(said) && new RegExp(`\\b${WHO}\\b`).test(said)) return "unwell";
  if (TROUBLE.test(said)) return "money";
  return MEALS.test(said) ? "meals" : "";
}
/** Her own knowledge is enough for a first answer, so nobody waits at a card that asks to search. */
export const helpsFirst = text => ["unwell", "money"].includes(firstHelp(text));
export function withFirstHelp(messages, question, tag = globalThis.navigator?.language ?? "") {
  const last = messages.at(-1), kind = last?.role === "user" ? firstHelp(question) : "";
  if (!kind) return messages;
  const [emergency] = numbersFor("urgent", tag), us = /-(?:US|CA)\b/i.test(tag);
  const hint = {
    unwell: `Answer at once with what to do now, in short plain steps. Then name the signs that mean a doctor today, and the signs that mean calling ${emergency}. Count what they already told you: if it is one of those signs, say so in the first sentence. Give no exact doses, the label or a pharmacist has them. Do not say that you have no access to anything.`,
    money: `Begin with one warm sentence. Then give the three steps that help most, today's first: talk to the landlord or the company before the due date and offer a part now, ask for unemployment pay or other support at once${us ? ", and call 211, which is free and finds local help with rent, bills and food" : ", and ask the town or a charity for help with rent, bills and food"}. Use the amounts and dates in the message, and never ask for them again. End with one offer to help, such as writing the message.`,
    meals: "Give one week only, unless they asked for more: one line for each day from Monday to Sunday, as a list, and seven different dinners. Keep to the number of people, the budget and the foods they named.",
  }[kind];
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${hint})` }];
}
