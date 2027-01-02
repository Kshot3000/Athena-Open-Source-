/**
 * LIBRARY-1: the sentences that look for a free book. They need the word "book",
 * a kind of book, or "in the library"; "read me Moby Dick" works for the best
 * known ones, whose names are in library-famous.mjs.
 */
import { RegExp } from "./kept-pattern.mjs";
import { plain } from "./book-source.mjs";
/** Three thousand names, so they are read when one is asked for and not at the start of the app. */
let FAMOUS = null, coming = null;
export const readFamous = () => coming ??= import("./library-famous.mjs").then(names => { ({ FAMOUS } = names); }, () => { coming = null; });
import { KINDS } from "./library-catalog.mjs";
import { withoutRunUp } from "./where-to.mjs";

const POLITE = /^(?:(?:can|could|would|will) you |(?:can|could|may) (?:we|i) |please |now |just |help me (?:to )?)+/i, TAIL = /(?:,? (?:please|now|athena|for me|for us|with me|tonight|today))+$/i;
const NOUN = "(?:(?:e-?|audio ?)?books?|novels?|text ?books?)", SEEK = "(?:find|search(?: for)?|look(?:ing)? (?:for|up)|get|fetch|download|show|give|bring(?: up)?|pull up|open|browse|list|see|read|i(?:'m| am) looking for|(?:i(?:'d| would) like|i want|i wanna|i need)(?: to (?:read|find|get|see|download))?|(?:do you have|have you got|are there|is there|what|which))";
const MANY = "(?: (?:me|us))?(?: (?:some|any|a few|an?|the|all(?: the)?|more|good|great|best|popular|famous|free|other))*";
const KIND = KINDS.map(({ id, words }) => [id, words]).concat([["nonfiction", "non-?fiction|true"], ["fiction", "fiction(?:al)?"]]);
const kindOf = words => KIND.find(([, names]) => new RegExp(`^(?:${names})$`, "i").test(words.trim()))?.[0] ?? null;
const LIBRARY = /^(?:(?:open|show(?: me)?|bring up|pull up|go to|take me to|see|browse|visit|start)(?: (?:the|my|your|our))? (?:free )?(?:book )?library|(?:the )?library|what(?:'s| is) in (?:the|your) library)$/i;
const WITHIN = new RegExp(`^(?:${SEEK}(?: (?:me|us))? )?(.+?) (?:in|from|at) (?:the|your|our|my) library$`, "i"), SEARCH = /^(?:search|look (?:in|through|around)|check|browse)(?: (?:the|your|our|my))? library(?: (?:for|about|on))? (.+)$/i;
const ABOUT = new RegExp(`^${SEEK}${MANY}(?: ([\\w' -]+?))?(?: free)? ${NOUN}(?: (?:there are|are there|do you have|can i (?:read|get)|to read|i can read|for free|that (?:is|are)))* (?:about|on|of|by|from|called|named|titled|written by|regarding) (.+)$`, "i");
const PLAIN = new RegExp(`^(?:${SEEK}${MANY} )?(?:([\\w' -]+?) )?${NOUN}(?: (?:there are|are there|do you have|can i (?:read|get)|to read|i can read|for free))*$`, "i");
const FREE = new RegExp(`^(?:${SEEK}${MANY} )?(?:free|public domain) ${NOUN}(?: (?:are there|do you have|to read|can i (?:read|get)))*$`, "i");
const ANY = new RegExp(`^(?:${SEEK})(?: (?:me|us))?(?: something(?: (?:good|new|nice))? to read| (?:a|some) (?:(?:good|great|new|nice) )?(?:books?))(?: to read)?$`, "i");
const THE_BOOK = /^(?:find|get|fetch|download|look for|open|read)(?: (?:me|us))?(?: the)? (?:(?:e-?)?book|novel) (.+)$/i;
const BY_NAME = /^(?:(?:start |begin )?read(?:ing)?|download|open|start|let's read|i want to read|i'd like to read|get|find)(?: (?:me|us))? (.+?)$/i, ALOUD = /,? (?:to (?:me|us)|aloud|out loud)$/i;
// A book somebody wants to buy, write or be told about is another matter.
/** "What's the wifi at the library" is about the one in town. */
const OF_THE_HOUSE = /\b(?:wi-?fi|password|passcode|hours|opening|parking|address|phone|number|code|printer|restrooms?|bathrooms?|open|closed?|job|event|meeting|class|story ?time|card)\b|^(?:when|where|who|how|is|are|was|were|i|we|my|meet|remind)\b/i;
const NOT_THIS = /\b(?:buy|order|sell|write|writing|summar\w+|review|reviews|recommend\w*|return|borrow|my|near|nearest|closest|check ?book|note ?books?|cheapest|amazon|price)\b/i;
const strip = words => words.replace(/^["“'‘]|["”'’]$/g, "").trim();

/** Whether a book may be named here while the names were not read yet: then `readFamous` comes first. */
export const mayNameBook = content => !FAMOUS && BY_NAME.test(withoutRunUp(String(content ?? "").trim().slice(0, 200).replace(/[.!?]+$/, "")).replace(POLITE, "").replace(ALOUD, ""));

/** The best known book of this name (plain letters, no "the" before it), or null. Once `readFamous` has come. */
export const famousBook = name => FAMOUS && Object.hasOwn(FAMOUS, name) ? { id: `g${FAMOUS[name][0]}`, title: FAMOUS[name][1] } : null;
export const famousRead = () => !!FAMOUS;

/** @returns {{action: "library"} | {action: "find", query: string, kind: string} | {action: "get", id: string, title: string, aloud: boolean} | null} */
export function parseLibraryRequest(content) {
  let said = String(content ?? "").trim(); if (!said || said.length > 160 || /\n/.test(said)) return null;
  said = withoutRunUp(said.replace(/[.!?]+$/, "").replace(/’/g, "'")).replace(POLITE, "").replace(TAIL, "").replace(/^let us /i, "let's ").trim();
  if (LIBRARY.test(said)) return { action: "library" };
  const aloud = ALOUD.test(said) || /^(?:let's |i want to |i'd like to |start |begin )?read(?:ing)? (?:me|us) /i.test(said), name = BY_NAME.exec(said.replace(ALOUD, "")), reads = /\bread/i.test(said);
  if (name) { const title = plain(strip(name[1])).replace(/^(?:book|novel) /, ""), id = FAMOUS && Object.hasOwn(FAMOUS, title) ? FAMOUS[title] : null; if (id && (reads || title.includes(" "))) return { action: "get", id: `g${id[0]}`, title: id[1], aloud }; }
  const find = (query, kind = "") => ({ action: "find", query: strip(query), kind });
  let hit = SEARCH.exec(said) ?? (OF_THE_HOUSE.test(said) ? null : WITHIN.exec(said));
  if (hit) { const what = hit[1].replace(new RegExp(`^(?:${MANY.replaceAll("(?: (", "(?:(")} )?${NOUN} (?:about|on|by|called) `, "i"), "").trim(); return NOT_THIS.test(said.replace(/library/i, "").replace(/\b(?:in|from) my\b/i, "")) ? null : find(what); }
  if (NOT_THIS.test(said)) return null;
  if (FREE.test(said) || ANY.test(said)) return { action: "library" };
  if ((hit = ABOUT.exec(said))) {
    const kind = /\btext ?books?\b/i.test(said) ? "textbooks" : hit[1] ? kindOf(hit[1]) : /\bnovels?\b/i.test(said) ? "novels" : "", rest = hit[2].replace(/^(?:the )?(?:history|life) of /i, words => words); if (kind === null) return find(`${hit[1]} ${rest}`);
    return find(rest, kind);
  }
  if ((hit = THE_BOOK.exec(said))) return find(hit[1]);
  if ((hit = PLAIN.exec(said)) && !hit[1]) { const kind = /\btext ?books?\b/i.test(said) ? "textbooks" : /\bnovels?\b/i.test(said) ? "novels" : ""; return kind && new RegExp(`^${SEEK} `, "i").test(said) ? find("", kind) : null; }
  if (hit) { const kind = kindOf(hit[1].replace(/^(?:some|any|good|free) /i, "")); return kind ? find("", kind) : null; }
  return null;
}

/** @param have whether it is on the shelf already */
export function libraryAnswer(request, have = false) {
  if (request.action === "get" && have) return `“${request.title}” is on your shelf. I'll ${request.aloud ? "read it to you" : "open it"}.`;
  if (request.action === "get") return `“${request.title}” is a free book. I'll get it from Project Gutenberg and ${request.aloud ? "read it to you" : "open it"}.`;
  if (request.action === "library") return "Here is the library. Look for a title, a writer or a subject, or pick a kind of book.";
  const kind = KINDS.find(({ id }) => id === request.kind)?.label ?? { fiction: "Fiction", nonfiction: "Nonfiction" }[request.kind];
  return request.query ? `Here is what the library has for “${request.query}”. Press a book to read it.` : `Here are free books from the library: ${kind}. Press one to read it.`;
}
