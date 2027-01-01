/**
 * BOOKS-1: the sentences that open a book. A title counts only when it is on the
 * shelf, so "read me the news" and "read me Moby Dick" go on as they were said.
 */
import { CLASSICS } from "./book-shelf.mjs";
import { withoutRunUp } from "./where-to.mjs";

const OTHER_NAMES = { "christmas-carol": ["a christmas carol by charles dickens", "charles dickens"], alice: ["alice in wonderland", "alices adventures in wonderland", "alice's adventures"], "wizard-of-oz": ["the wizard of oz", "oz"], "sherlock-holmes": ["sherlock holmes", "sherlock holmes stories", "a sherlock holmes story"] };
const bare = text => /^[\x00-\x7f]*$/.test(text) ? text : text.normalize("NFKD").replace(/\p{M}/gu, "");
const unaccented = text => bare(text.toLowerCase()).replace(/[’'‘]/g, "").replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/^(?:the|a|an) (?=.)/, "");
// Letters without accents, which is nearly every title, take half the time this way. There are 80,000 books.
export const plain = said => {
  const text = String(said ?? ""); if (!/^[\x00-\x7f]*$/.test(text)) return unaccented(text);
  return text.toLowerCase().replaceAll("'", "").replaceAll("&", " and ").replace(/[^a-z\d]+/g, " ").trim().replace(/^(?:the|a|an) (?=.)/, "");
};
const namesOf = book => [book.title, book.title.split(/[:(]| - /)[0], `${book.title} by ${book.author}`, ...OTHER_NAMES[book.id] ?? []].map(plain).filter(Boolean);
const WISH = /^(?:(?:can|could|would|will) you |(?:can|could|may) (?:we|i) |(?:i (?:want|would like|wanna)|i'd like)(?: you)?(?: to)? |let'?s |let us |please |now |just )+/i, TAIL = /(?:,? (?:please|now|athena|for me|for us|together|with me|tonight|again))+$/i;
const ALOUD = /,? (?:to (?:me|us|the kids|my (?:son|daughter|kids?|children))|aloud|out loud|loud)$/i, START = /,? from the (?:start|beginning|top)$/i;
const SHELF = /^(?:(?:open|show|bring up|pull up|go to|see)(?: (?:me|us))?(?: (?:my|the|our|your))? (?:books?|book ?shelf|e-?books?|e-?(?:book )?reader)|(?:what|which) books (?:do you have|do i have|are there|can you read(?: (?:to )?me)?|can i read)|read(?: (?:me|us))?(?: (?:a|an|one of my|one of your|some))? (?:e-?)?books?|add (?:a|an|my) (?:e-?)?book|open (?:an? )?(?:epub|mobi|azw3?|kindle)(?: (?:book|file))?)$/i;
const GO_ON = /^(?:(?:keep|go on|continue|carry on|resume)(?: (?:with|reading))*|read|pick up|open)(?: (me|us))?(?: (?:more|some more|the rest|the next (?:chapter|part)|where we (?:left off|stopped|were)))?(?: (?:of|in|from))? (?:my|the|our|this|that) (?:book|audio ?book|novel)(?: where (?:i|we) (?:left off|stopped|were))?$/i;

/** @param books what is on the shelf  @returns {{action: "shelf"} | {action: "go on", aloud: boolean} | {action: "read", id: string, title: string, aloud: boolean, fresh: boolean} | null} */
export function parseBookRequest(content, books = CLASSICS) {
  let said = String(content ?? "").trim(); if (!said || said.length > 160 || /\n/.test(said)) return null;
  said = withoutRunUp(said.replace(/[.!?]+$/, "").replace(/’/g, "'")).replace(WISH, "").replace(TAIL, "").trim();
  let aloud = false, fresh = false, cut;
  for (let round = 0; round < 3; round++) { cut = said.replace(START, ""); if (cut !== said) { fresh = true; said = cut; } cut = said.replace(ALOUD, ""); if (cut !== said) { aloud = true; said = cut; } said = said.replace(TAIL, ""); }
  if (SHELF.test(said)) return { action: "shelf" };
  const on = GO_ON.exec(said); if (on) return { action: "go on", aloud: aloud || !!on[1] };
  const ask = /^(read|start|begin|continue|keep reading|go on (?:with|reading)|carry on (?:with|reading)|resume|finish|open)(?: (me|us))?(?: (?:the (?:e-?)?book|(?:some|more)(?: of| from)?))? (.+)$/i.exec(said); if (!ask) return null;
  const named = /\bbook\b/i.test(said.slice(0, said.length - ask[3].length)), wanted = plain(ask[3]), verb = ask[1].toLowerCase();
  const book = books.find(book => namesOf(book).includes(wanted)); if (!book) return null;
  // A book called "Calendar" must not take the calendar's own sentence.
  if (book.own && !named && !/read/.test(verb) && wanted.split(" ").length < 2) return null;
  return { action: "read", id: book.id, title: book.title, aloud: aloud || !!ask[2], fresh };
}
/** "What book am I reading", "how far am I in my book": from the shelf, or null when nothing was read here. */
export function askBook(content, last = null) {
  if (!last) return ""; const said = withoutRunUp(String(content ?? "").trim().replace(/[.!?]+$/, "").replace(/’/g, "'")).replace(TAIL, ""), title = `“${last.title}”${last.author ? ` by ${last.author}` : ""}`, far = `${Math.min(100, Math.round(last.done * 100))}%`;
  if (/^(?:what|which) (?:book |e-?book |novel )?(?:am i|are we)(?: currently)? reading(?: (?:now|right now|at the moment|currently))?$|^what(?:'s| is) the (?:book|name of the book) (?:i'm|i am|we're|we are) reading$|^what(?:'s| is) (?:my|our) current book$/i.test(said)) return `${title}. You are ${far} through it. Say “read my book” to go on.`;
  return /^how (?:far|much) (?:am i|are we|have i|have we|did i|did we)(?: (?:gotten|got|read|come|get))?(?: (?:in|into|through|of))* (?:my|the|our|this) (?:book|novel)$|^(?:what|which) (?:page|chapter|part) (?:am i|are we) on(?: in (?:my|the|our) book)?$|^how much (?:is|of (?:my|the|our) book is) left(?: (?:in|of) (?:my|the|our) book)?$/i.test(said) && /book|novel/i.test(said) ? `You are ${far} through ${title}.` : "";
}
/** @param last the book that was read last, or null */
export function bookAnswer(request, last = null) {
  if (request.action === "shelf") return "Here are your books. Press one to read it, or let me read it to you.";
  if (request.action === "go on" && !last) return "You have no book open yet. Here are the ones you can read.";
  const title = request.title ?? last.title;
  return request.aloud ? `Here is “${title}”. I'll read it to you.` : `Here is “${title}”.`;
}
