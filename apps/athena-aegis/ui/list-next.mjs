/**
 * LIST-NEXT-1: the short sentence after a list was named. "And mow the lawn",
 * "and napkins" on a list of one's own, "how many is that", "copy it to my
 * shopping list", "delete the list". lists.mjs asks here only while its last
 * answer was about a list, and after everything it already understands.
 */
import { CHORE } from "./list-talk.mjs";
import { flat, splitItems } from "./list-words.mjs";

const SHOPPING = "shopping", TODO = "todo";
const AND = /^(?:and|also|plus|oh and|and also|and then|then|maybe|oh)[,:]? (?:also |then )?(?:some )?(.+)$/i;
/** What makes it a sentence of its own, and no thing. */
export const NO_THING = /^(?:the|a|an|my|our|for|in|on|at|to|by|from|of|with|about|after|before|when|if|because|but|so|or|not|no|yes|now|later|today|tonight|tomorrow|yesterday|next|this|that|these|those|it|they|he|she|i|we|you|what|how|who|why|where|which|is|are|was|were|do|does|did|can|could|would|will|should|tell|show|read|play|open|close|set|remind|give|find|turn|start|stop|search|look|remove|delete|take|move|check|cross|clear|rename|sort|put|add|send|text|call it|undo|\d{1,2}(?::\d\d)? ?(?:am|pm))(?![\p{L}\d_])/iu;
const COUNT = /^(?:so )?how many(?: (?:things|items|tasks|of them))?(?: (?:are|is|do i have|have i got))?(?: (?:that|it|there|left|this|in all|altogether|in total|now))*(?: (?:on|in) (?:it|there|that|(?:the|this|that|my) list))?(?: (?:now|so far|left|altogether|in total|in all))?$/i;
const COPY = /^(copy|add|put|move|send)(?: over)? (?:it|that|this|them|those|these|everything|all(?: of (?:it|them|that))?|it all|(?:the|that|this) (?:whole |entire )?list)(?: all)? (?:to|on|onto|over to|into) (?:my|the|our) (.{2,40}?)(?: list)?(?: (?:too|as well|also))?$/i;
const DROP = /^(?:delete|remove|drop|erase|trash|bin|get rid of|throw (?:away|out)) (?:(?:the|this|that) (?:whole |entire )?list|it)$/i;

/** @param on { book, last, those } as listTalk has them. @returns an ask for answerList, or null */
export function listNext(raw, text, { book, last, those = [] }) {
  if (!last) return null; const said = flat(String(raw ?? "").replace(/[’]/g, "'")).replace(/[.!?\s]+$/, ""); let m;
  if (COUNT.test(text)) return { do: "count", list: last };
  if (m = COPY.exec(text)) { const to = book.find(m[2]), rows = book.open(last).filter(row => !those.length || those.includes(row.id)); if (to && to !== last && rows.length) return { do: /^move$/i.test(m[1]) ? "move" : "copy", list: to, ids: rows.map(row => row.id), lost: [], unsure: [] }; }
  if (last !== SHOPPING && last !== TODO && DROP.test(text) && (!those.length || /list$/i.test(text))) return { do: "drop", list: last };
  if (/\?\s*$/.test(String(raw)) || !(m = AND.exec(said))) return null;
  const words = m[1].replace(/ (?:to|on) (?:it|that|there|the list)$/i, "").replace(/ (?:too|as well|also)$/i, "").trim(); if (words.length > 120) return null;
  // `loose`: an order to another part of the app is none for the list.
  if (last === TODO) return CHORE.test(words) && !/^(?:text|email|call it|send|set|read|play|book|start|make|do) (?:me|it|that|this|them)\b/i.test(words) && words.includes(" ") ? { do: "add", list: last, items: [words], loose: true } : null;
  const items = splitItems(words, true); if (!items.length || NO_THING.test(words) || items.some(one => one.split(" ").length > 3 || NO_THING.test(one) || !/\p{L}{2}/u.test(one))) return null;
  return { do: "add", list: last, items, loose: true };
}
