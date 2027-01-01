/**
 * BUDGET-1: what somebody says about what they may spend ("set a grocery budget
 * of 400 dollars a month", "how much do I have left for groceries"), about how
 * the spending goes ("did I spend more than last month"), and to take one
 * expense out by its name. Pure logic, read before track-words.mjs.
 *
 * Whole sentences only. "My budget is 800 dollars" may be about a laptop, so
 * what is no order has to name the week or the month.
 */
import { kept } from "./kept-pattern.mjs";
import { PAID, dayStart, fits, moneyOf, pastDay, plain, tidyWhat, withoutDay, withoutPeriod } from "./track-words.mjs";

const rule = (source, flags = "i") => kept(source, flags);
const W = "(.{1,60}?)", MINE = "(?:my|our|the)", BUDGET = "(?:spending |money )?(?:budget|spending limit)";
const EACH = /,? ?\b(?:(?:a|per|each|every) (week|month)|(weekly|monthly)|(?:for |in |of )?(?:the|this) (week|month))\b/i;
/** Takes "a month" or "weekly" out of a sentence, wherever it stands. */
function withoutEach(text) {
  const hit = EACH.exec(text); if (!hit) return { rest: text, per: "" };
  return { rest: text.replace(hit[0], "").replace(/\s+/g, " ").trim(), per: /week/i.test(hit[0]) ? "week" : "month" };
}
// "My household budget" and "my budget for everything" are about all of it.
const ALL = /^(?:whole|total|overall|general|household|family|personal|home|current|everything|all|all of it|spending|money|new|own)$/i;
/** What a budget is for, "" for everything, or null when it is no name. */
function nameOf(...said) {
  const what = tidyWhat(said.find(Boolean) ?? ""); if (!what || ALL.test(what)) return "";
  return !fits(what) || /\d|\bbudget\b/i.test(what) ? null : /^grocery(?: shopping| store)?$/i.test(what) ? "groceries" : what;
}

const SET = [
  // order: may leave the week or the month out. mend: changes one that is there.
  [rule(`^(?:set(?: up)?|make|create|start|add|give me|put)(?: me| us)?(?: an?| my| our| the)?(?: new)?(?: (?!budget)${W})? ?\\b${BUDGET}(?: (?:for|on) (?!(?:${PAID})(?: |$))${W})?(?: of| to| at| for|:)* (${PAID})(?: (?:for|on) ${W})?$`), "order", [1, 2, 4], 3],
  [rule(`^(?:change|raise|lower|increase|decrease|bump|cut|update|adjust|reduce|drop|move) ${MINE}(?: ${W})? ?\\b${BUDGET}(?: (?:for|on) ${W})?(?: up| down)? to (${PAID})$`), "order", [1, 2], 3],
  [rule(`^${MINE}(?: ${W})? ?\\b${BUDGET}(?: (?:for|on) ${W})? (?:is|will be|should be) (${PAID})(?: (?:for|on) ${W})?$`), "", [1, 2, 4], 3],
  [rule(`^budget (${PAID})(?: (?:for|on|to) ${W})?$`), "order", [2], 1],
  [rule(`^(?:keep|limit|cap|hold) (?:my|our)(?: ${W})? ?\\b(?:spending|budget)(?: (?:on|for) ${W})? (?:to|under|below|at|within)(?: a maximum of)? (${PAID})$`), "", [1, 2], 3],
  [rule(`^(?:(?:only )?spend (?:less than|no more than|not more than|at most|under|a maximum of|up to)|(?:don't|do not|never) let me spend (?:more than|over)|(?:i )?(?:don't|do not) want to spend (?:more than|over)) (${PAID})(?: (?:on|for) ${W})?$`), "", [2], 1],
];
function setting(text, asked) {
  const { rest, per } = withoutEach(text);
  for (const [pattern, order, names, paid] of SET) {
    const hit = pattern.exec(rest); if (!hit) continue; if (!order && (!per || asked)) return null;
    const got = moneyOf(hit[paid]), what = nameOf(...names.map(at => hit[at])); if (!got || what === null) return null;
    return { do: "limit", what, ...got, per };
  }
  return null;
}

const LEFT = [
  rule(`^(?:how much|what)(?: money)?(?:'s| is| do (?:i|we)(?: still)? have| have (?:i|we) got)?(?: still)? (?:left|remaining)(?: to spend)?(?: (?:in|of|on|from|for) (?:${MINE} )?${W})?(?: to spend)?$`),
  rule(`^how much(?: more| money)* (?:can|may|could) (?:i|we)(?: still)? spend(?: (?:on|for) ${W})?$`),
  rule(`^(?:am|are|was|were|did|have) (?:i|we)(?: still| already| go| gone| going| stay| stayed)* (?:over|under|within|on|above|below|inside)(?: ${MINE})?(?: ${W})? ?\\b${BUDGET}(?: (?:for|on) ${W})?$`),
  rule(`^how(?:'s| is| are|'re| am)? (?:i|we)(?: doing)? (?:on|with|against) ${MINE}(?: ${W})? ?\\b(?:${BUDGET})s?(?: (?:for|on) ${W})?$`),
  rule(`^how(?:'s| is| are) ${MINE}(?: ${W})? ?\\b(?:${BUDGET})s?(?: (?:for|on) ${W})?(?: doing| looking| going)?$`),
  rule(`^(?:what(?:'s| is| are|'re| was)|show(?: me)?|check|see|list|tell me|read(?: me)?)(?: all)? (?:my|our)(?: ${W})? ?\\b(?:${BUDGET})s?(?: (?:for|on) ${W})?$`),
  rule(`^(?:do|did) (?:i|we)(?: have| set)+ (?:an?|any)(?: ${W})? ?\\b(?:${BUDGET})s?(?: (?:for|on) ${W})?$`),
];
function asking(text, now) {
  const { rest: whole, period, said } = withoutPeriod(text, now); if (said && !period) return null;
  const { rest } = withoutEach(whole), named = /\bbudgets?\b|\bspending limit/i.test(rest);
  for (const pattern of LEFT) {
    const hit = pattern.exec(rest); if (!hit) continue;
    // "How much is left in my grocery budget", "what is left of my budget for gas".
    const inside = hit.slice(1).map(part => part?.replace(rule(`^${BUDGET}(?: (?:for|on) )?|(?:^| )${BUDGET}$`), "")), what = nameOf(...inside); if (what === null) return null;
    // "How much is left" alone may be about anything.
    if (!named && !what && !/\bspend\b/i.test(rest)) return null;
    // Not surely about her log: `casual`, as in track-words.mjs.
    return { do: "left", what, named, ...(!named && { casual: true }), ...(period && period.to <= now.getTime() && { when: period.from }), ...(/^(?:am|are|was|were|did|have) /i.test(rest) && { over: true }) };
  }
  return null;
}
const DROP = rule(`^(?:delete|remove|cancel|clear|drop|stop|erase|forget|get rid of|end|take out)(?: all)?(?: of)?(?: (?:my|our|the|that|this))?(?: ${W})? ?\\b${BUDGET}(s?)(?: (?:for|on) ${W})?$`);

// ---- one expense, by its name ----
const OUT = "(?:delete|remove|undo|erase|scratch|take out|take back)", ONE = "(?:expense|purchase|payment)";
function takingOut(text, now, lately, book) {
  if (rule(`^${OUT} (?:that|this|the)(?: last)? ${ONE}$`).test(text)) return { do: "drop", kind: "money", that: true };
  if (!rule(`^${OUT} `).test(text)) return null;
  const { rest: whole, day } = withoutDay(text, now), rest = whole.replace(/ from$/i, ""), more = day ? { on: dayStart(pastDay(day, now)).getTime() } : {};
  const paid = rule(`^${OUT}(?: the| my| that| this)? (${PAID}) (?:for|on) ${W}$`).exec(rest), named = !paid && rule(`^${OUT}(?: the| my| that| this)?(?: (${PAID}))? ${W} (${ONE})$`).exec(rest);
  // "Delete the coffee" is about spending only right after an answer about it.
  const bare = !paid && !named && lately?.kind === "money" && rule(`^${OUT} (?:the|my|that) ${W}(?: one)?$`).exec(rest), hit = paid || named || bare; if (!hit) return null;
  const what = tidyWhat(hit[bare ? 1 : 2]), got = !bare && hit[1] ? moneyOf(hit[1]) : null; if (!fits(what) || /^(?:last|latest|first|budget)$/i.test(what) || paid && !got?.unit && lately?.kind !== "money" && !book?.last("money")) return null;
  return { do: "drop", kind: "money", what, ...(got && { value: got.value }), ...more, ...(!/expense|purchase/i.test(hit[3] ?? "") && { soft: true, casual: true }) };
}

// ---- how the spending goes ----
const SPAN = "(week|month|year)", ON = `(?: (?:on|for) ${W})?`;
function looking(text, now, book) {
  let hit = rule(`^(?:did|do|have|am|are) (?:i|we)(?: been)? (?:spend|spent|spending) (?:more|less)(?: money)?${ON}(?: this ${SPAN})? than(?: i did| we did)?(?: in)? last ${SPAN}${ON}$`).exec(text)
    ?? rule(`^(?:how does|compare) (?:my|our) spending${ON}(?: this ${SPAN})?(?: compare)? (?:to|with|and|against) last ${SPAN}()$`).exec(text);
  if (hit) { const what = nameOf(hit[1], hit[4]); return what === null || hit[2] && hit[2].toLowerCase() !== hit[3].toLowerCase() ? null : { do: "compare", what, span: hit[3].toLowerCase() }; }
  const usual = text.replace(/ (?:on average|usually|normally|typically)\b/i, ""), often = usual !== text;
  hit = rule(`^how much(?: money)? (?:do|did|have) (?:i|we) (?:spend|spent)${ON}(?: (?:a|per|each|every) (day|week|month))?${ON}$`).exec(usual);
  if (hit && (hit[2] || often)) { const what = nameOf(hit[1], hit[3]); return what === null ? null : { do: "usual", what, per: hit[2]?.toLowerCase() ?? "week" }; }
  hit = rule(`^what(?:'s| is) (?:my|our) average (daily|weekly|monthly) spending${ON}$`).exec(text);
  if (hit) { const what = nameOf(hit[2]); return what === null ? null : { do: "usual", what, per: { daily: "day", weekly: "week", monthly: "month" }[hit[1].toLowerCase()] }; }
  const { rest, period, said } = withoutPeriod(text, now);
  if (rule("^(?:what(?:'s| is| was)|show(?: me)?|which was) (?:my|our|the) (?:biggest|largest|highest|most expensive|priciest)(?: single)? (?:expense|purchase|payment|thing (?:(?:that )?(?:i|we) (?:bought|paid for)))$").test(rest) && (!/ the /i.test(rest) || book?.last("money"))) return said && !period && !/(?:ever|all time|so far)$/i.test(text) ? null : { do: "biggest", period };
  return null;
}

/** What is asked about a budget or about spending as a whole, or null. */
export function parseSpending(said, now = new Date(), { lately = null, book = null } = {}) {
  if (typeof said !== "string" || said.length > 200 || /[\n\r]/.test(said)) return null;
  const text = plain(said); if (!text) return null;
  // "Make it 500", right after a budget.
  if (lately?.limit !== undefined) {
    const { rest, per } = withoutEach(text.replace(/^(?:(?:no|sorry|oops|actually)[,.]? )+/i, "")), hit = rule(`^(?:(?:make|change) (?:that|it)(?: to)?|(?:that|it) should be|i meant?) (${PAID})$`).exec(rest), got = hit && moneyOf(hit[1]);
    if (got) return { do: "limit", what: lately.limit, ...got, per };
    const more = rule(`^(raise|increase|lower|reduce|cut|drop) (?:it|that)(?: by)? (${PAID})$`).exec(rest), step = more && moneyOf(more[2]), now = step && book?.limitFor(lately.limit);
    if (now) { const value = now.value + (/^(?:raise|increase)$/i.test(more[1]) ? 1 : -1) * step.value; return value > 0 ? { do: "limit", what: lately.limit, value, unit: now.unit, per: now.per } : null; }
  }
  // Before an expense by its name: "remove my grocery budget".
  const gone = DROP.exec(withoutEach(text).rest);
  if (gone) { const what = nameOf(gone[1], gone[3]); return what === null ? null : { do: "nolimit", what, all: !what && (!!gone[2] || /^\w+ all\b/i.test(text)) }; }
  const out = takingOut(text, now, lately, book); if (out) return out;
  if (!/\b(?:budgets?|spend|spent|spending|left|remaining|expense|purchase|payment)\b/i.test(text)) return null;
  return setting(text, /\?\s*$/.test(said)) ?? asking(text, now) ?? looking(text, now, book);
}
