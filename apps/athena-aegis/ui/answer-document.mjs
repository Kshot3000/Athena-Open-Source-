/**
 * ANSWER-DOC-1: "turn that into a Word document". What she just wrote goes
 * into the Studio word for word, where it can be changed and saved. Her model
 * is not asked: it would write another one, or say that it cannot.
 */
import { RegExp } from "./kept-pattern.mjs";
import { LIMITS, plain, readTable } from "./studio-source.mjs";
import { answerBlocks, documentBlocks, markedWords } from "./studio-text.mjs";
import { capital, conversationTitle, properNames } from "./chat-title.mjs";

const LEAD = "(?:(?:ok|okay|great|good|perfect|nice|thanks|thank you|now|and|then|so)[,.!]* )*(?:athena[, ]+)?(?:(?:can|could|would|will) you |please |i (?:want|need|would like|'d like) (?:you to )?)*(?:please )?(?:now |just )?";
const WHAT = "(?:(?:that|this|it|them|these|those)|(?:all (?:of )?)?(?:that|this|the|my|your) (?:whole |last |final )?(?:[\\w'-]+ ){0,3}?(?:answer|text|letter|invitation|invite|e-?mail|message|note|poem|story|recipe|plan|list|essay|report|speech|summary|table|draft|version|one|document|resume|cv|bio|post|ad|agenda|itinerary|menu|schedule|guide|review|toast|script))";
const FILE = "(?:(?:a|an|my) )?(?:new )?(?:microsoft )?(?:word(?: (?:doc(?:ument)?|file))?|docx?(?: file)?|document)(?: (?:file|for me|so i can (?:print|send|save|edit) it))?";
const ASK = new RegExp(`^${LEAD}(?:turn|make|convert|change|put|save|export|copy|download|give me|get me|get|open|have) ${WHAT} (?:(?:in)?to |as |in |on )?${FILE}(?:,? (?:please|thanks|for me))*[.!?]*$`, "i");
// "Save this recipe" names no kind of file. Only for things she writes: a note, a list and a picture are kept elsewhere.
const KEEP = new RegExp(`^${LEAD}(?:save|keep|download|export) (?:that|this|the|your) (?:whole |last )?(?:[\\w'-]+ )?(?:answer|text|letter|invitation|poem|story|recipe|essay|report|speech|itinerary|toast|script)(?: (?:as a file|in a file|to a file|to my (?:computer|pc|documents|files)|for (?:me|later|next time)|somewhere))?(?:,? (?:please|thanks|for me|for later))*[.!?]*$|^${LEAD}(?:save|keep|download|export) (?:that|this|it) (?:as a|in a|to a) file(?:,? (?:please|thanks|for me))*[.!?]*$`, "i");
/** Is the last answer wanted as a Word document? */
export const wantsDocument = text => { const said = String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim(); return ASK.test(said) || KEEP.test(said); };

const SHEET = "(?:(?:a|an|my) )?(?:new )?(?:(?:excel |google )?(?:spread ?sheet|worksheet|sheet)|excel(?: (?:file|sheet|spread ?sheet|table|format))?|csv(?: file)?)(?: (?:file|for me))?";
const ASK_SHEET = new RegExp(ASK.source.replace(FILE, SHEET), "i");
/** Is the last answer wanted as a spreadsheet? */
export const wantsSheet = text => ASK_SHEET.test(String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/\b(?:that|this|the|my|these|those) (?:table|numbers|budget|data|figures|schedule) (?=into |to |as |in )/i, "that "));
/** The table she just wrote as a work for the Studio, or null when there is none with something in it. */
export function sheetFrom(answer, title = "") {
  // Of several tables the longest, with every word of its cells.
  const tables = answerBlocks(onlyTheText(answer)).filter(block => block.type === "table").map(block => documentBlocks([block])[0].rows).filter(rows => rows.length > 1 && rows[0].length > 1);
  const rows = tables.length ? tables.reduce((most, one) => one.length > most.length ? one : most) : readTable(onlyTheText(answer)); if (!rows || !rows.slice(1).some(row => row.slice(1).some(Boolean))) return null;
  const head = String(answer).split("\n").map(line => HEAD.exec(line.trim())?.[2] ?? /^\*\*([^*]{2,90}?):?\*\*$/.exec(line.trim())?.[1]).find(Boolean);
  return { kind: "sheet", title: plain(head ?? title).slice(0, LIMITS.heading) || rows[0][0] || "Table", pieces: [{ heading: "", covers: "", state: "done", sheet: { rows: rows.map(row => row.map(cell => plain(cell))), formulas: [] } }] };
}
const ONE_MORE = new RegExp(`^${LEAD}(?:add|make|write|do|put in|include) (?:(?:one|another(?: one)?|one more)(?: (slide|section|page|part|chapter))?|an?(?:nother| new| extra)? (slide|section|page|part|chapter)) (?:about|on|for|with|covering) (.{2,120}?)(?:,? (?:too|as well|at the end|please|thanks))*[.!?]*$`, "i");
/** "Add one about whale sharks", right after she made slides: { about, named }, or null. */
export function oneMore(text) {
  const m = ONE_MORE.exec(String(text ?? "").replace(/\s+/g, " ").trim()); if (!m) return null;
  return { about: m[3].replace(/ (?:to|in) (?:it|that|them|(?:the|my) (?:slides?|deck|presentation|powerpoint|document|report))$/i, "").trim(), named: !!(m[1] ?? m[2]) };
}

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
// "A meal plan", "packing list": the word before says which one. Small words, verbs and sizes do not.
const PLAIN_WORD = "(?:an?|the|my|our|your|his|her|their|me|us|you|him|them|it|this|that|these|those|some|any|every|each|no|and|or|of|for|to|in|on|with|from|as|is|are|do|does|make|write|give|get|need|want|send|print|save|draft|create|show|find|help|start|plan|build|put|one|two|three|another|other|new|old|short|long|quick|quicker|brief|simple|small|little|big|full|whole|single|good|great|best|better|nice|really|very|just|please|pls|can|could|would|will|u|i|we|first|second|next|last)";
const NOUN = new RegExp(`(?:\\b(thank[- ]you|to[- ]do|(?!${PLAIN_WORD}\\b)[a-z]{3,}) |\\b(${PLAIN_WORD}) |(^|[^a-z' -] *))(letter|invitation|e-?mail|message|note|poem|story|recipe|plan|list|essay|report|speech|summary|agenda|itinerary|menu|schedule|guide|review|toast|script|resume|cv|bio|ad|card|checklist)\\b((?: (?:to|for|about|on|of) [^,.;!?\\n]{2,60})?)`, "gi");
const NAMES_ONE = /^(?:an?|the|my|our|your|his|her|their|me|us|him|them|some|any|another|new|short|long|quick|brief|simple|small|little|big|full|good|great|better|nice)$/i;
/** "write a letter to Sam about the parcel" is titled "Letter to Sam about the parcel". */
export function titleFrom(ask) {
  const flat = String(ask ?? "").replace(/\s+/g, " ");
  // "Plan dinners for the week" and "list the planets" want something done; only "a plan" and "plan for" name a thing.
  const m = [...flat.matchAll(NOUN)].find(([, kind, before, , , about]) => kind || about || NAMES_ONE.test(before ?? ""));
  // "Make me a table with my budget of rent 1300 and car 280" is titled "Budget".
  if (!m) { const table = /\b(?:table|chart|grid|spreadsheet) (?:of|with|for|about|showing) (?:(?:my|our|the|all|an?) )*([a-z][a-z' -]{2,40}?)(?= of\b| with\b|[,.:;!?]| \d|$)/i.exec(flat)?.[1] ?? /\b(?:an?|my|our|the) ((?:[a-z]+ )?(?:budget|chart|timetable))\b/i.exec(flat)?.[1]; return table ? capital(properNames(table, true)) : ""; }
  return capital(properNames(`${m[1] ? `${m[1]} ` : ""}${m[4]}${m[5].length > 52 ? "" : m[5]}`.trim(), true));
}
// Words that begin a request of their own, and words that only add to the one before.
const OF_ITS_OWN = /^(?:(?:please|pls|can you|could you|hey|ok|okay|so|now|athena)[, ]+)*(?:what|whats|who|how|why|where|when|which|is|are|do|does|did|should|can|could|tell|explain|write|make|give|show|find|list|compare|plan|create|draft|describe|suggest|recommend|teach|help|i (?:need|want|would|wanna)|i'd|was|wer|wie|warum|wo|wann|erklär|schreib|qué|cómo|quién|cuál|por|escribe|que|quoi|comment|pourquoi|qui|écris|che|cosa|come|perché|chi|scrivi|como|quem|qual|escreva)\b/iu;
const LOOKS_BACK = /\b(?:it|its|that|this|them|these|those|instead|same|shorter|longer|cheaper|simpler|again|above)\b/i;
// "Take out the last sentence" works on the letter before it, and is no name for the letter.
const EDITS = /^(?:(?:please|ok|okay|and|now|but|actually)[, ]+)*(?:take out|cut|drop|delete|leave out|remove|replace|swap|sign|mention|say|don'?t make|my name is|start it|end it|put (?:the|today|my|a|in)|make it|less|more)\b/i;
const ADDS = /^(?:\d+ ?(?:%|[$€£]|people|persons?|adults?|kids|children|guests|of us|days?|weeks?|hours?|minutes?|dollars|bucks|euros?|servings?|pounds?|or|to|[,.]|$)|(?:and|but|or|also|plus|for|with|without|no|not|yes|yeah|yep|only|just|more|less|add|remove|change|und|aber|oder|für|mit|ohne|nur|y|pero|para|con|sin|solo|et|mais|pour|avec|sans|e|ma|per|senza|mas|com|sem)\b)/iu;
const asked = text => { const last = String(text ?? "").trim().split(/\n+/).at(-1) ?? ""; return last.includes("?") && !CLOSING.test(plain(last)); };
/** Does this message say by itself what the answer is about? `before` is what she had said last. */
function saysWhat(text, before) {
  const flat = text.replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
  if (flat.split(" ").length < 3 || LOOKS_BACK.test(flat) || EDITS.test(flat)) return false;
  return OF_ITS_OWN.test(flat) || !asked(before) && !ADDS.test(flat);
}
/** The name for the answer at `at`, as a file, a page or the subject of an email. "4 people, cheap" after "plan dinners for the week" is about the dinners. */
export function answerName(messages, at) {
  const asks = messages.slice(0, at).flatMap((m, i) => m.role === "user" && m.content ? [{ text: m.content, before: messages.slice(0, i).findLast(x => x.role === "assistant")?.content }] : []);
  const about = asks.findLast(({ text, before }) => titleFrom(text) || saysWhat(text, before)) ?? asks[0];
  if (!about) return "";
  return titleFrom(about.text) || conversationTitle(about.text.replace(/[,.]? (?:as|in|into) an? (?:\w+ )?(?:table|chart|grid|spreadsheet|sheet|list)\b/i, "")).replace(/…$/, "");
}
const HEAD = /^(#{1,3})\s+(.+)$/;
/** { title, pieces } for the Studio, or null when there is nothing to put in it. Every word of the answer is in it. */
export function documentFrom(answer, title = "") {
  const lines = onlyTheText(answer).split("\n"), first = lines.findIndex(line => line.trim());
  if (first < 0) return null;
  const top = HEAD.exec(lines[first].trim())?.[2] ?? /^\*\*([^*]{2,90})\*\*$/.exec(lines[first].trim())?.[1] ?? /^(?:\*\*)?subject:(?:\*\*)?\s*(.{2,90})$/i.exec(lines[first].trim())?.[1];
  if (top) lines.splice(0, first + 1);
  const pieces = [], part = heading => pieces.push({ heading, covers: "", state: "done", blocks: [] });
  for (const block of answerBlocks(lines.join("\n"))) {
    const heading = block.type === "heading" && block.level < 4 ? markedWords(block.inline).text : "";
    if (heading && heading.length <= LIMITS.heading) part(heading);
    else { const blocks = documentBlocks([block]); if (blocks.length && !pieces.length) part(""); pieces.at(-1)?.blocks.push(...blocks); }
  }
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
