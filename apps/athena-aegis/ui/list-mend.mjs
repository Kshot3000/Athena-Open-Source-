/**
 * LIST-MEND-1: putting a list right by asking. What was crossed off too early
 * ("they were out of milk", "I haven't called the plumber yet"), which list a
 * thing is on, what is crossed off already, and things or whole lists that go
 * to another one. Her model has no lists, so whatever is missed here she could
 * only pretend to do.
 *
 * Said in passing, a sentence counts only when a list really holds the thing.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isGrocery } from "./list-aisles.mjs";
import { flat, noAmount, sameThing, splitItems } from "./list-words.mjs";

const SHOPPING = "shopping", LATE = "(?: (?:yet|after all|though|today|yesterday|this time|at the (?:store|shop|supermarket|market)))*", SHOP = "(?:they|(?:the|my|our) (?:store|shop|supermarket|market|grocery store))", SOME = "(?:any(?: more)? |the |some |my |our |more )?", NOT = "(?:didn't|did not|haven't|have not|never|hadn't)(?: actually| really| even| yet)*";
const rule = source => new RegExp(`^(?:${source})$`, "i");

/** Not bought after all, though it may be crossed off. */
const NOT_GOT = rule(`(?:i|we) couldn't (?:get|buy|find) ${SOME}(.+?)${LATE}|(?:i|we)(?: still)? ${NOT} (?:get|got|buy|bought|pick(?:ed)? up|grab(?:bed)?|find|found) ${SOME}(.+?)${LATE}`), FORGOT_TO = rule(`(?:i|we)(?: totally| completely| just)? forgot to (?:buy|get|grab|pick up) ${SOME}(.+?)${LATE}`), FORGOT = rule(`(?:i|we)(?: totally| completely| just)? forgot (?:about )?(?!to |how |what |when |where |why |that )${SOME}(.+?)${LATE}`);
const SOLD_OUT = rule(`${SHOP} (?:were|was|are|is)(?: all| completely)? (?:sold )?out of ${SOME}(.+?)${LATE}|${SHOP} (?:didn't|did not|don't|doesn't) have ${SOME}(.+?)(?: left)?${LATE}|${SHOP} had no (?:more )?(.+?)(?: left)?${LATE}|(?:the )?(.+?) (?:was|were|is|are)(?: all| completely)? (?:sold out|out of stock|not in stock)${LATE}`);
/** Not done after all: only for exactly what a list says. */
const NOT_DID = rule(`(?:i|we)(?: still)? ${NOT} (.+?)${LATE}|(?:i|we)(?: totally| completely| just)? forgot to (.+?)${LATE}|(?:i|we) still (?:need|have|got) to (.+?)${LATE}`);
const NOT_DONE = rule(`(?:the |my |our )?(.+?)(?: (?:isn't|is not|aren't|are not|wasn't|weren't)|'s not)(?: actually| really)? (?:done|finished|bought|crossed off|checked off|ticked off)${LATE}`), BRING_BACK = rule("(?:bring|put|add) back (?:the |my )?(.+?)(?: again)?|(?:bring|put) (?:the |my )?(.+?) back(?: on)?|un-?(?:cross|check|tick)(?: off)? (?:the |my )?(.+?)");
const ALL = /^(?:everything|all|all of (?:it|them)|it all|all (?:the )?(?:things|items|stuff))$/i, ALL_ON = /^(?:everything|all(?: of)?(?: the)?(?: things| items| stuff)?)$/i;

const WHICH = rule("(?:on )?(?:which|what) (?:of my )?lists? (?:is|are|did i (?:put|write|add|have)|do i have|have i got|have i put) (?:the |my )?(.+?) (?:on|in|to)|(?:is|are|do i have|have i got|did i put) (?:the |my |any )?(.+?) (?:on|in) (?:any|one|some)(?: of)?(?: my| the)?(?: other)? lists?|(?:find|look for|search for) (?:the |my )?(.+?) (?:on|in) (?:all )?(?:of )?my lists"), WHICH_HAS = rule("(?:which|what) (?:of my )?lists? (?:has|have|contains?|includes?) (?:the |my )?(.+?)(?: (?:on|in) (?:it|them))?");
const ON = "(?: (?:on|from|off|in) (?:(?:my|the|our) )?(.+? list|list|groceries|shopping|to-dos?))?", CROSSED = rule(`(?:(?:show|tell|read)(?: me)? )?(?:what|which (?:ones|things|items))(?:'s| is| are|'ve| have| did| do)?(?: i| we)?(?:'ve| have)?(?: already| just)* (?:(?:cross|check|tick)(?:ed)?(?: off)?|(?:marked )?(?:as )?done)(?: already| so far)?${ON}(?: already| so far)?|(?:show|read)(?: me)? (?:the |my )?(?:crossed|checked|ticked|done|finished|completed)(?:[ -]off)? (?:things|items|ones|tasks|stuff)${ON}`), BOUGHT = /^what (?:(?:did|do) (?:i|we) already (?:buy|get|have)|(?:have|'ve) (?:i|we) (?:already (?:bought|got|gotten)|(?:bought|got|gotten) (?:already|so far)))(?: (?:at|from) the (?:store|shop|supermarket|market))?$/i;
const DID = /^(?:did|have) (?:i|we)(?: already| ever)? (?!pa(?:y|id)\b)(.+?)(?: already| yet)*$/i;

// The words between "from" and "to" are names of lists, or it is something else.
const LIST = "(?:(?:my|the|our) )?(.+?)(?: list)?", FROM_TO = rule(`(move|shift|transfer|put|bring|copy|add) (?:the |my )?(.+?) (?:from|off|off of|(?:that(?:'s| is| are) )?(?:on|in)) ${LIST} (?:to|on|onto|into|over to) ${LIST}`), WHOLE = rule(`(move|shift|transfer|put|copy|add) (?:my|the|our) (.+?) list (?:to|on|onto|into|in with|over to) ${LIST}`), COPY = rule("copy (?:the |my )?(.+?) (?:to|on|onto|into|over to) (?:my|the|our) (.+?) list"), MERGE = rule(`(?:merge|combine|join) ${LIST} (and|with|into|to) ${LIST.replace("list", "lists?")}(?: together)?(?: (?:in|into) one(?: list)?)?`);
const NAME_OF = rule("change the name of (?:my|the|our) (.+?) list (?:to|into) (.{1,60})|rename (?:my |the |our )?list (.+?) (?:to|into|as) (.{1,60})"), WORDS = rule("(rename|change|correct|fix) (?:the |my )?(.+?) (?:to|into) (?:the )?(.{2,80})");

/**
 * @param {string} text what was said, as lists.mjs reads it
 * @param {{ book: object, last: string|null, those?: string[], pick: Function }} on `pick` finds the things some words name
 */
export function listMend(said, { book, last, those = [], pick }) {
  const text = said.replace(/^(?:(?:oops|whoops|sorry|no|oh no|my bad|my mistake|unfortunately)[,.!]* )+(?=\S)/i, "");
  let m; const first = groups => groups.slice(1).find(Boolean) ?? "", lists = book.names().map(l => l.id), rows = list => book.things(list);
  const clear = got => got.ids.length > 0 && !got.missing.length && !got.unsure.length, isIt = words => /^(?:it|that|this|them|those|these)$/i.test(words);
  /** Exactly what a list says, crossed off or not. */
  const same = (words, among) => among.flatMap(rows).filter(i => sameThing(i.text, words) || i.list === SHOPPING && sameThing(noAmount(i.text), noAmount(words)));
  const justDone = () => rows(last ?? "").filter(i => i.done && those.includes(i.id)).map(i => i.id), undone = got => ({ do: "undone", list: null, ids: got.ids, lost: [], unsure: got.unsure }), still = ids => ({ do: "still", ids });

  // From one list to another.
  const between = (verb, words, from, to) => {
    if (!from || !to || from === to) return null;
    const copy = /^(?:copy|add)$/i.test(verb), what = copy ? "copy" : "move";
    if (!words || ALL_ON.test(words)) { const ids = book.walk(from).map(i => i.id); return ids.length ? { do: what, list: to, ids, lost: [], unsure: [] } : { do: "read", list: from }; }
    const got = pick(words, from); if (got.ids.length || got.unsure.length) return { do: what, list: to, ids: got.ids, lost: got.missing, unsure: got.unsure };
    return /^(?:move|shift|transfer|copy)$/i.test(verb) ? { do: "lost", list: from, lost: got.missing } : null;
  };
  if (m = FROM_TO.exec(text)) { const got = between(m[1], flat(m[2]), book.find(m[3]), book.find(m[4])); if (got) return got; }
  if (m = WHOLE.exec(text)) { const got = between(m[1], "", book.find(m[2]), book.find(m[3])); if (got) return got; }
  // "Copy the batteries to my shopping list": from the one other list that has them.
  if (m = COPY.exec(text)) { const to = book.find(m[2]), from = to && lists.filter(each => each !== to && clear(pick(m[1], each))); if (from?.length === 1) return between("copy", m[1], from[0], to); }
  if (m = MERGE.exec(text)) {
    // "Costco and shopping": into the one that is always there.
    const a = book.find(m[1]), b = book.find(m[3]), one = /^(?:and|with)$/i.test(m[2]) && (a === SHOPPING || b !== SHOPPING && !(b === "todo")), got = one ? between("move", "", b, a) : between("move", "", a, b); if (got) return got;
  }

  // Other words for a list or for a thing on one.
  if (m = NAME_OF.exec(text)) { const list = book.find(m[1] ?? m[3]); if (list) return { do: "rename", list, name: m[2] ?? m[4] }; }
  if ((m = WORDS.exec(text)) && !book.find(m[2])) {
    const held = same(m[2], lists).filter(i => !i.done), plain = /^rename$/i.test(m[1]) || held[0]?.list === SHOPPING && isGrocery(m[3]);
    if (held.length === 1 && plain && /\p{L}/u.test(m[3])) return { do: "change", list: held[0].list, id: held[0].id, text: m[3] };
  }

  // Where it is, and what is crossed off.
  if ((m = WHICH.exec(text)) && !/^(?:it|he|she|they|we|this|that|these|those|them)$/i.test(first(m))) return { do: "where", items: splitItems(first(m), true) };
  if ((m = WHICH_HAS.exec(text)) && [false, true].some(done => pick(m[1], null, done).ids.length)) return { do: "where", items: splitItems(m[1], true) };
  if (BOUGHT.test(text)) return { do: "crossed", list: SHOPPING };
  if (m = CROSSED.exec(text)) { const name = first(m), list = !name || /^list$/i.test(name) ? last : book.find(name); if (list || (!name || /^list$/i.test(name)) && /cross|check|tick/i.test(text)) return { do: "crossed", list }; }
  if (m = DID.exec(text)) { const hits = same(m[1], lists.filter(each => each !== SHOPPING)); if (hits.length) return { do: "did", id: (hits.find(i => !i.done) ?? hits[0]).id }; }

  // Crossed off, but not done after all.
  if (m = NOT_GOT.exec(text) ?? FORGOT_TO.exec(text) ?? SOLD_OUT.exec(text) ?? (last === SHOPPING || /at the (?:store|shop|supermarket|market)$/i.test(text) ? FORGOT.exec(text) : null)) {
    const words = first(m).replace(/ or (?:any |the )?/gi, " and "), it = isIt(words), told = FORGOT_TO.test(text), sure = told || NOT_GOT.test(text) || SOLD_OUT.test(text);
    if (it) { const ids = rows(last ?? SHOPPING).filter(i => those.includes(i.id)); if (ids.length) return ids.some(i => i.done) ? undone({ ids: ids.filter(i => i.done).map(i => i.id), unsure: [] }) : still(ids.map(i => i.id)); return null; }
    const open = splitItems(words, true).map(each => same(each, [SHOPPING]).find(i => !i.done)?.id);
    if (open.every(Boolean)) { if (sure || last === SHOPPING) return still(open); } else {
      const got = pick(words, SHOPPING, true), here = pick(words, SHOPPING); if (clear(got) || got.unsure.length && !got.missing.length) return undone(got);
      if (clear(here) && (sure || last === SHOPPING)) return still(here.ids);
      // Some of it is crossed off, the rest was never on it: both are said.
      if (got.ids.length && !here.ids.length && last === SHOPPING) return { ...undone(got), lost: got.missing };
      if (!here.ids.length && !here.unsure.length && (told || sure && last === SHOPPING) && splitItems(words, true).every(isGrocery)) return { do: "has", list: SHOPPING, item: words };
    }
  }
  if (/^(?:i|we) (?:didn't|haven't|did not|have not)$/i.test(text)) { const ids = justDone(); return ids.length ? undone({ ids, unsure: [] }) : null; }
  if (m = NOT_DID.exec(text)) {
    const words = first(m); if (/^(?:do|did|done|finish|finished) (?:it|that|this|them|those)$/i.test(words)) { const ids = justDone(); return ids.length ? undone({ ids, unsure: [] }) : null; }
    const hits = same(words, lists.filter(each => each !== SHOPPING)); if (hits.length) { const open = hits.find(i => !i.done); return open ? still([open.id]) : undone({ ids: [hits[0].id], unsure: [] }); }
  }
  if (m = NOT_DONE.exec(text)) {
    // "The rice isn't done" is said over a pan, unless the shopping list was just talked about.
    const words = m[1], pan = last !== SHOPPING && /\b(?:done|finished)\b/i.test(text.slice(words.length)), fits = got => clear(got) && !(pan && got.ids.some(id => rows(SHOPPING).some(i => i.id === id)));
    if (isIt(words)) { const ids = justDone(); return ids.length ? undone({ ids, unsure: [] }) : null; }
    const got = pick(words, last, true); if (fits(got)) return undone(got);
    const here = pick(words, last); if (fits(here)) return still(here.ids);
  }
  if (m = BRING_BACK.exec(text)) {
    const words = first(m), uncheck = /^un/i.test(text);
    // Without a name it is the list that has something crossed off, the one just talked about first.
    if (ALL.test(words)) { if (!uncheck) return null; const from = [last, SHOPPING, ...lists].find(each => each && rows(each).some(i => i.done)); return from ? { do: "undone", list: from, ids: rows(from).filter(i => i.done).map(i => i.id), lost: [], unsure: [] } : { do: "crossed", list: last }; }
    if (isIt(words)) { const ids = justDone(); return uncheck && ids.length ? undone({ ids, unsure: [] }) : null; }
    const got = pick(words, null, true); if (clear(got) || uncheck && got.unsure.length && !got.missing.length) return undone(got);
  }
  return null;
}
