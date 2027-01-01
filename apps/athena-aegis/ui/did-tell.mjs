/**
 * DID-TELL-1: "did I tell you my husband's birthday is March 14?" is news, or something she knows. Her model said
 * "No, I don't have that saved yet" and left it there, and nothing was offered to be kept.
 */
const FORM = /^(?:(?:hey|oh|wait|so|by the way|btw|and|athena|hm+)[, ]+)*(?:did i (?:ever |already |even )?(?:tell|mention)(?: to)?(?: you)?|have i (?:ever |already )?(?:told you|mentioned)(?: to you)?)(?: that)? ((?:my|our|i|im|i'm|i’m|i've|ive|we|we're|we've|he|she|they|it)\b.{6,160}?)[?.! ]*$/i;
/** What "did I tell you that …" tells, or null: "my husband's birthday is march 14". */
export const toldNow = text => FORM.exec(String(text ?? "").trim())?.[1] ?? null;
const words = text => new Set(String(text ?? "").toLowerCase().replace(/['’]s?\b/g, "").match(/[\p{L}\d]{3,}/gu)?.filter(word => !/^(?:the|and|that|this|have|has|had|are|was|were|our|your|you|his|her|their|for|with|did|tell|told|got|user|owner)$/.test(word)) ?? []);
const same = (a, b) => { const one = [...words(a)], other = words(b); return one.length > 1 && one.filter(word => other.has(word) || word.endsWith("s") && other.has(word.slice(0, -1)) || other.has(`${word}s`)).length / one.length >= .75; };
/** Beside such a line: whether it is new to her. `notes`: what she keeps, `messages`: the talk. */
export function withToldNow(messages, question, notes = []) {
  const last = messages.at(-1), news = toldNow(question); if (!news || last?.role !== "user" || typeof last.content !== "string") return messages;
  const known = notes.some(note => same(news, note?.text ?? note)) || messages.slice(0, -1).some(m => m.role === "user" && same(news, m.content));
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${known ? "They did tell you this before. Say yes, you remember, in a few warm words." : "They hadn't told you this until now. Say that it's new to you and that you know it now, and take it up warmly."} One or two short sentences. Nothing about saving or notes.)` }];
}
