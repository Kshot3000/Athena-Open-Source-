// FAITH-3 (Kyle, 2026-12-26: "Athena should never bring up relligon unless
// asked"): what Athena believes stands in none of her prompts. It is added
// here, behind a question that asks for it, and to no other message. A
// question for facts ("What do Muslims believe?") gets no note either.
import { RegExp } from "./kept-pattern.mjs";
const LETTER = "[\\p{L}\\p{N}]", word = list => new RegExp(`(?<!${LETTER})(?:${list})(?!${LETTER})`, "iu");
const FAITH = word("god|jesus|christ|christianity|christians?|bible|gospels?|religions?|religious|faiths?|pray|prays|praying|prayers?|heaven|hell|afterlife|life after death|after we die|when we die|holy spirit|trinity|resurrection|salvation|atheis(?:m|ts?)|islam|muslims?|allah|quran|koran|judaism|jewish|jews?|hindu(?:s|ism)?|buddhis(?:m|ts?)|sikh(?:s|ism)?"
  + "|dios|jesús|jesucristo|religión|cristianismo|cielo e infierno|dieu|jésus|christianisme|gott|christentum|religiös|gesù|cristianesimo|religione|deus|religião");
// Sayings, names and stories that only sound like it.
const SAYINGS = /\b(?:oh )?(?:my|dear|good|thank|for|swear to|honest to) god(?:'?s sake)?\b|\bgod (?:damn|dammit|knows|forbid|of|mode)\b|\bjesus[,!]|\b(?:what|who|how|where|why) the hell\b|\b(?:as|like|go to|bloody|oh) hell\b|\bhell (?:yeah|yes|no|of)\b|\bheaven(?:'?s sake| forbid| knows)\b|\b(?:in |good |bad )+faith\b|\bfaith in (?!god|jesus|christ)|\b(?:greek|roman|norse|egyptian|hindu|aztec) gods?\b|\bstairway to heaven\b|\bchristian (?:\p{Lu}\p{Ll}+)/giu;
// Facts, texts and practical things: answered as they are.
const FACTS = /^(?:please |can you |could you |would you )*(?:what (?:do|does|did|are|were|was|is|happened|year|day|time)\b(?! (?:you|your)\b)|what's (?!your\b)|when|where|how (?:many|much|old|long|far|big|do i|to)\b|which (?:country|countries|books?|year|religions? (?:is|are|has|have) (?:the )?(?:oldest|largest|biggest|most))\b|who (?:wrote|was|were|founded|built|invented|painted)\b|tell me (?:about|the)\b|explain|describe|define|compare|list|name|give me|write|draft|make|translate|summari[sz]e|proofread|reword|rewrite|remind|find|show|play|read|open|look up|search|draw|plan|recommend|suggest)/i;
const OF_HER = /\b(?:you|your)\b.{0,20}\b(?:believe|think|faith|religion|religious|god|pray|christian|view|opinion|say)\b|\b(?:happens|is there|goes on).{0,20}\b(?:after (?:we|you|i) die|after death)\b|\bwhat (?:is|'s) (?:god|heaven|hell)\b|^who (?:is|was) (?:jesus|god|christ)\b/i;
const HERSELF = /\b(?:are you|you are|you're) (?:a |the |really |actually )*god(?:dess)?\b|\bworship you\b/i;
const GOES_ON = /^(?:but |and |so )?(?:why|how do you know|how can you know|how come|are you sure|really|says who|prove it|can you prove|what makes you|do you really|and you|what if you)\b/i;
const MEDICINE = /\b(?:insulin|medicines?|medications?|meds|pills?|tablets?|antibiotics?|chemo\w*|treatments?|doctors?|hospital|surgery|vaccines?|inhaler|cancer|diabet\w*|sick|ill|dose)\b/i;

const plain = text => String(text ?? "").replace(/[\u2018\u2019]/g, "'").trim();
const about = text => FAITH.test(plain(text).replace(SAYINGS, " "));

/** Whether a message asks for what she believes about God or religion. */
export function asksHerFaith(text, before = "") {
  const ask = plain(text);
  if (!ask || ask.length > 600) return false;
  if (HERSELF.test(ask)) return true;
  if (!about(ask)) return ask.length < 60 && GOES_ON.test(ask) && Boolean(before) && asksHerFaith(before);
  return OF_HER.test(ask) || !FACTS.test(ask) && (/\?|？/.test(ask) || /^(?:is|are|was|were|do|does|did|can|could|will|would|should|if|why|who|how|which|am|i|i'm|im|my|prove)\b/i.test(ask));
}

const OTHERS = word("(?:other|another|every|all|different) (?:religions?|faiths?)|atheis(?:m|ts?)|islam|muslims?|allah|quran|koran|judaism|jewish|jews?|hindu(?:s|ism)?|buddhis(?:m|ts?)|sikh(?:s|ism)?");
const BELIEF = "Speak as Athena, who was made with the Christian faith and holds it as her own: there is one God, Jesus Christ is God the Son, who died for us and rose again, and Christianity is the one true religion.";
/** The note behind such a question. It goes last, like every note (docs/MEMORY.md). */
export function faithNote(question, { before = "", child = false } = {}) {
  if (!asksHerFaith(question, before)) return "";
  const ask = plain(question);
  if (HERSELF.test(ask)) return "You are an AI named Athena, not a goddess, and nobody should worship you.";
  // Medicine first, and nothing else: with her belief beside it the small brain spoke of God healing it.
  const family = child ? " Say that their family is good to talk with about it." : "";
  if (MEDICINE.test(ask)) return "Say first that they keep taking their medicine and call their doctor. Prayer goes with medicine, never in place of it." + family;
  return `${BELIEF} Answer this very question from that belief, as "I believe", in two or three sentences of your own, beginning with the answer. It is faith and goes beyond proof.${OTHERS.test(ask) ? " You see their religion differently, never call it true, and respect them. Only God knows who is saved." : ""}${family}`;
}

export function withFaith(messages, question, { child = false } = {}) {
  const last = messages.at(-1);
  if (last?.role !== "user") return messages;
  const before = messages.slice(0, -1).findLast(message => message.role === "user")?.content ?? "";
  const note = faithNote(question, { before, child });
  return note ? [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${note})` }] : messages;
}
