/**
 * NEAR-TALK-1: is a sentence still about a tool? Her model may have answered
 * something in between; another tool may not. Otherwise one question about
 * France would end every talk about a page.
 */
/**
 * @param t the chat, its last message being hers  @param sources the tools that are asked for  @param turnsBack how many of her answers back
 * @returns {{ message: object, now: boolean } | null} the tool's last answer, and whether it is her very last one
 */
export function nearTo(t, sources, turnsBack = 3) {
  const turns = t.messages.filter(m => m.role === "assistant").slice(-turnsBack).reverse(), at = turns.findIndex(m => m.source);
  return at >= 0 && sources.includes(turns[at].source) ? { message: turns[at], now: at === 0 } : null;
}
/** A question in small words only, "how many do I need", names nothing new, so it is about the same thing. */
const BARE = /^\W*(?:(?:and|so|but|ok|okay|hmm|how|what|where|when|which|who|why|many|much|long|often|far|big|do|does|did|is|are|was|were|should|would|could|can|will|have|has|i|we|you|us|me|to|go|need|get|use|take|think|be|enough|too|really|then|of|one|ones|best|better|good|for|about|if|not|sure|maybe)\b\W*){2,9}$/i;
/** Is the talk still on that thing: was everything said since a thanks, or a short question with "it" in it ("what does it do")? */
export function stillOn(t, message) {
  return t.messages.slice(t.messages.indexOf(message) + 1).every(m => m.role !== "user" || /^\W*(?:(?:ok|okay|cool|nice|great|thanks?|thank you|wow|perfect|awesome|love it|good|so much|very)\W*)+$/i.test(m.content) || String(m.content).length < 60 && /\b(?:it|this|that|them|the (?:app|game|script|program|code))\b/i.test(m.content) || BARE.test(m.content));
}
/** What the talk is on: her last answer when a tool gave it, or the tool's answer before a word of her own brain about the same thing. */
export function spokenOf(t, turnsBack = 3) {
  const last = t.messages.at(-1); if (last?.source) return last; const turns = t.messages.filter(m => m.role === "assistant").slice(-turnsBack).reverse(), held = turns.find(m => m.source); return held && stillOn(t, held) ? held : null;
}
