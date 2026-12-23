/**
 * ANSWER-DOC-1: "turn that into a Word document". What she just wrote goes
 * into the Studio word for word, where it can be changed and saved. Her model
 * is not asked: it would write another one, or say that it cannot.
 */
import { LIMITS, plain, readSection } from "./studio-source.mjs";

const LEAD = "(?:(?:ok|okay|great|good|perfect|nice|thanks|thank you|now|and|then|so)[,.!]* )*(?:athena[, ]+)?(?:(?:can|could|would|will) you |please |i (?:want|need|would like|'d like) (?:you to )?)*(?:please )?(?:now |just )?";
const WHAT = "(?:(?:that|this|it|them|these|those)|(?:all (?:of )?)?(?:that|this|the|my|your) (?:whole |last |final )?(?:[\\w'-]+ ){0,3}?(?:answer|text|letter|invitation|invite|e-?mail|message|note|poem|story|recipe|plan|list|essay|report|speech|summary|table|draft|version|one|document|resume|cv|bio|post|ad|agenda|itinerary|menu|schedule|guide|review|toast|script))";
const FILE = "(?:(?:a|an|my) )?(?:new )?(?:microsoft )?(?:word(?: (?:doc(?:ument)?|file))?|docx?(?: file)?|document)(?: (?:file|for me|so i can (?:print|send|save|edit) it))?";
const ASK = new RegExp(`^${LEAD}(?:turn|make|convert|change|put|save|export|copy|download|give me|get me|get|open|have) ${WHAT} (?:(?:in)?to |as |in |on )?${FILE}(?:,? (?:please|thanks|for me))*[.!?]*$`, "i");
/** Is the last answer wanted as a Word document? */
export const wantsDocument = text => ASK.test(String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim());

const OPENING = /^(?:(?:sure|certainly|of course|absolutely|okay|ok|great|done)[,.!]*\s*)?(?:here(?:'s| is| are)|below is|this is)\b[^\n]{0,160}[:.]$/i;
const CLOSING = /^(?:would you like|do you want|shall i|should i|let me know|if you (?:want|would like|'d like|need)|feel free|is there anything|just tell me|you can (?:replace|change|fill))\b/i;
/** Her answer without "Here is your letter:" and "Would you like me to change it?". */
export function onlyTheText(answer) {
  const parts = String(answer ?? "").replace(/[’]/g, "'").trim().split(/\n\s*\n/).filter(part => part.trim());
  if (parts.length > 1 && OPENING.test(plain(parts[0]))) parts.shift();
  // "I have not saved this yet." and "Here is the letter:" on lines of their own.
  else { const lines = parts[0]?.split("\n") ?? [], at = lines.slice(0, 3).findIndex(line => OPENING.test(plain(line))); if (at >= 0 && (at < lines.length - 1 || parts.length > 1) && lines.slice(0, at).every(line => /^I\b/.test(plain(line)))) { lines.splice(0, at + 1); if (lines.length) parts[0] = lines.join("\n"); else parts.shift(); } }
  while (parts.length > 1 && (CLOSING.test(plain(parts.at(-1))) || /^[-*_]{3,}$/.test(parts.at(-1).trim()))) parts.pop();
  while (parts.length > 1 && /^[-*_]{3,}$/.test(parts[0].trim())) parts.shift();
  return parts.join("\n\n");
}
const NOUN = /\b(birthday |thank[- ]you |cover |love |wedding |party |complaint |apology |resignation )?(letter|invitation|e-?mail|message|note|poem|story|recipe|plan|list|essay|report|speech|summary|agenda|itinerary|menu|schedule|guide|review|toast|script|resume|cv|bio|ad|card|checklist)\b((?: (?:to|for|about|on|of) [^,.;!?\n]{2,60})?)/i;
/** "write a letter to Sam about the parcel" is titled "Letter to Sam about the parcel". */
export function titleFrom(ask) {
  const m = NOUN.exec(String(ask ?? "").replace(/\s+/g, " ")); if (!m) return "";
  const words = `${m[1] ?? ""}${m[2]}${m[3].length > 52 ? "" : m[3]}`.trim();
  return words[0].toUpperCase() + words.slice(1);
}
const HEAD = /^(#{1,3})\s+(.+)$/;
/** { title, pieces } for the Studio, or null when there is nothing to put in it. */
export function documentFrom(answer, title = "") {
  const lines = onlyTheText(answer).split("\n"), first = lines.findIndex(line => line.trim());
  if (first < 0) return null;
  const top = HEAD.exec(lines[first].trim())?.[2] ?? /^\*\*([^*]{2,90})\*\*$/.exec(lines[first].trim())?.[1] ?? /^(?:\*\*)?subject:(?:\*\*)?\s*(.{2,90})$/i.exec(lines[first].trim())?.[1];
  if (top) lines.splice(0, first + 1);
  const parts = [{ heading: "", lines: [] }];
  for (const line of lines) { const head = HEAD.exec(line.trim()); if (head) parts.push({ heading: plain(head[2]).slice(0, LIMITS.heading), lines: [] }); else parts.at(-1).lines.push(line); }
  const pieces = parts.flatMap(part => {
    // One line break in a letter or a poem is meant.
    const text = part.lines.join("\n").replace(/([^\n|])\n(?=[^\n|\s])/g, "$1\n\n"), read = readSection(part.heading, text);
    return read ? [{ heading: part.heading, covers: "", state: "done", ...read }] : part.heading ? [{ heading: part.heading, covers: "", state: "done", blocks: [] }] : [];
  });
  return pieces.length ? { title: plain(top ?? title).slice(0, LIMITS.heading) || "Document", pieces } : null;
}
/**
 * "Make it shorter and save it as Word", "write a letter to my landlord and
 * put it in a Word document": she writes first, then the app keeps it. Returns
 * what is hers to write, or "".
 */
export function thenDocument(text) {
  const said = String(text ?? "").trim(); if (said.length > 1200) return "";
  for (const m of [...said.matchAll(/(?:[,.;]\s*(?:and\s+)?(?:then\s+)?|\s+(?:and\s+then|and|then)\s+)(?=(?:save|put|turn|convert|export|make|download|give|copy)\b)/gi)].reverse()) {
    const first = said.slice(0, m.index).trim();
    if (first.split(/\s+/).length > 1 && wantsDocument(said.slice(m.index + m[0].length))) return first;
  }
  return "";
}
