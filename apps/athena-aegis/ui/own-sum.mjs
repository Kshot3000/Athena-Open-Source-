/**
 * OWN-SUM-1: a sum with a story around it: "split 86.40 between 3 but I had
 * the wine for 12", "the damage is 1800 and mine is 500, who pays what". All
 * that is needed is in the message, so her model gets no tools for it. With
 * them it asked to search the web, and the owner's figures went on that card.
 */
const FIGURES = /(?:[$€£]\s?)?\d[\d.,]*(?:\s?%|\s?(?:k|dollars?|euros?|pounds?|bucks|cents))?/gi;
const SUM = /\b(?:split|share[ds]?|divided?|each|apiece|per (?:person|head|hour|mile|km|gallon|piece|unit|pound|kilo|month|week|year|day)|owes?|pays? what|who pays|do i pay|i pay|to pay|tip|left(?: over)?|remain\w*|in total|altogether|total|add(?:s|ed)? up|percent|discount|% off|how much (?:is that|do|does|would|will|should|more|less|did)|how many (?:do|does|would|will|more|are left)|what(?:'s| is) my (?:share|part|half))\b|%/i;
// Something in it has to be looked up, or it is about a file, a page or a chart.
const LOOK_UP = /\b(?:right now|today'?s?|current(?:ly)?|latest|newest|exchange rate|rate of|going rate|average|typical|usually|normal(?:ly)?|worth|stock|shares? of|crypto|bitcoin|population|who (?:is|was|won)|price of|cost of|salary (?:of|for)|near me|online|website|search|look (?:it )?up|google|file|folder|spreadsheet|graph|chart|plot|weather|score)\b|https?:|\bin (?:19|20)\d\d\b/i;
export function isOwnSum(text) {
  const said = String(text ?? "").replace(/[’]/g, "'");
  return said.length <= 600 && (said.match(FIGURES) ?? []).length >= 2 && SUM.test(said) && !LOOK_UP.test(said);
}
/** Without this line the small model says that figures are missing, or skips a step. It goes to the model only. */
export const SUM_HINT = "\n\n(All the numbers needed are in this message, so there is nothing to look up. Work it out in short lines, one step on each line, then give the result in one sentence.)";
const ASKS = /\?|\b(?:how|what|who|which|when|split|divide|calculate|compute|figure|work (?:it |this |that )?out|total|sum|do i|can i|add(?:s|ed)? up|left|share)\b/i;
export function withSumHint(messages, question) {
  const last = messages.at(-1);
  // "I have two cards, one at 24 percent and one at 18" got "add them together, divide by two": nothing was asked.
  return last?.role === "user" && isOwnSum(question) && ASKS.test(question) ? [...messages.slice(0, -1), { ...last, content: last.content + SUM_HINT }] : messages;
}
