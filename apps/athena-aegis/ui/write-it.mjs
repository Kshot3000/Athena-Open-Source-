/**
 * WRITE-IT-1: "write my landlord a letter, the heating is broken" is an order
 * for a letter. The small model likes to answer with tips and an offer to
 * draft it, so a line goes along with such a message, to the model only.
 */
const TEXT = "(?:letter|e-?mail|text(?: message)?|message|note|reply|response|post|caption|speech|toast|poem|story|review|invitation|invite|apology|complaint|thank[- ]you(?: note| card| letter)?|card|cover letter|resignation(?: letter)?|bio|essay|ad|listing|description|excuse)";
const ORDER = new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|now)[, ]+)*(?:athena[, ]+)?(?:(?:can|could|would|will) you |i (?:need|want|would like|'d like) (?:you to |to )?|please |pls |help me (?:to )?)*(?:write|draft|compose|type up|word)\\b(?! (?:down|a (?:program|script|function)))(?=.{0,80}?\\b${TEXT}\\b)`, "i");
// These are answered with advice, or by something other than a text.
const ADVICE = /^(?:how|what|why|when|where|should|is|are|do|does)\b|\b(?:tips|advice|ideas|steps|outline|template|how to|code|python|javascript|html)\b/i;
export const asksForText = text => { const said = String(text ?? "").replace(/[’]/g, "'").trim(); return ORDER.test(said) && !ADVICE.test(said); };
export const WRITE_HINT = "\n\n(Write the whole text now, ready to use. Take in what was said above. Put anything you do not know in square brackets, such as [your name]. Give no tips, and do not ask first.)";
export function withWriteHint(messages, question) {
  const last = messages.at(-1);
  if (last?.role !== "user" || !asksForText(question)) return messages;
  return [...messages.slice(0, -1), { ...last, content: last.content + WRITE_HINT }];
}
