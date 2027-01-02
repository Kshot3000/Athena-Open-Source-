// SUM-CARD-1: an answer about money that is one sentence: what the bills come
// to, a bill that was added or paid, what was spent and what is left of a
// budget, and what was counted in a file of the owner's. The figure stands
// large with a picture of what it is for, and a budget shows how much of it is
// gone. Her words stay letter for letter; what fits no form stays a sentence.
import { RegExp } from "./kept-pattern.mjs";
import { PRICE, worth } from "./money-answer.mjs";
const SUM = `${PRICE}(?: \\+ ${PRICE})*`, NAME = "[^“”]{1,70}?", DATE = "\\p{Lu}\\p{L}+ \\d{1,2}(?:, \\d{4})?", FIGURE = `(?:${SUM}|[-−]?\\d[\\d,.]*\\d%?|\\d%?)`, ROWS = "[\\d,]+ (?:rows?|lines?|times?)";
const KINDS = ["lead", "mark", "most", "mark", "rest"];
// Each form has five groups in the order she says them: what it is about, a joint, the figure, a joint, and the rest.
const line = (source, look = {}) => [new RegExp(`^${source}$`, "su"), look];
const FORMS = {
  bills: [
    line(`(Added to your bills: (?<name>${NAME}))(, )(${SUM})(, )(.+)`, { done: true }), line(`(Paid: (?<name>${NAME}))(, )(${SUM})(, |\\. )(.+)`, { done: true }), line(`(Changed: (?<name>${NAME}))(, )(${SUM})(, |\\. )(.+)`, { done: true }), line(`(Not paid: (?<name>${NAME}))(, )(${SUM})(, )(.+)`),
    line(`(Your (?:bills|subscriptions) come to)( )(${SUM} a month)(, )(.+)`, { thing: "signs/bills" }), line(`(Without (?<name>${NAME}) you pay)( )(${SUM} less a month)(, )(.+)`), line(`((?<name>${NAME}) costs)( )(${SUM} now)(, |\\. )(.+)`),
    line(`((?<name>${NAME}), ${SUM}, is due)( )(today|tomorrow|on ${DATE})(, |\\.)(.*)`), line(`(After your bills)( )(${SUM} a month)( )(is left.+)`, { thing: "track/money" }), line(`(Your bills are)( )(${SUM} a month)( )(more than that.+)`, { thing: "shelves/bill-late" }),
    line(`(Yes, it is marked as paid)(: )(?<name>${NAME})(\\. )(.+)`, { done: true }), line(`(Removed from your bills: (?<name>${NAME})\\. It was)( )(${SUM} a year)(\\. )(.+)`), line(`(Marked as paid)(, )(${SUM})(: )(.+)`, { done: true, thing: "shelves/bill-paid" }), line(`(Due [^:;]{2,40}?)(, )(${SUM})(: )((?<name>${NAME}), .+)`),
  ],
  invoice: [line(`(Here is the invoice for ${NAME})(, )(${SUM} in all)(\\. ?)(.*)`, { thing: "signs/invoice" }), line(`(Here is the estimate for ${NAME})(, )(${SUM} in all)(\\. ?)(.*)`, { thing: "shelves/bill-estimate" }), line(`((?:One invoice is|\\d+ invoices are) unpaid)(: )(${SUM})(\\. ?)(.*)`, { thing: "shelves/bill-open" }), line(`(Invoiced [^:]{2,40})(: )(${SUM})(\\. ?)(.*)`, { thing: "signs/invoice" })],
  track: [
    line(`(Written down)(: )(${SUM})( )(for (?<name>[^.]{1,80}?)[.,].*)`, { done: true }), line(`(Written down)(: )(${SUM})(\\. ?)(.*)`, { done: true, thing: "track/money" }), line(`()()(${PRICE} (?:left|over))( )((?:for (?<name>[^:]{1,40}?) )?this (?:week|month): (?<gone>${PRICE}) of (?<whole>${PRICE}) is spent\\..*)`),
    line(`(Your budget for (?<name>[^.]{1,40}?) is)( )(${PRICE} a (?:week|month))(\\. |, )(.+)`), line(`(Your budget is)( )(${PRICE} a (?:week|month))(\\. |, )(.+)`, { thing: "track/money" }), line(`()()(${SUM})( )((?:today|yesterday|this (?:week|month|year)|last (?:week|month|year)|in \\p{L}+)(?: for (?<name>[^:.]{1,40}?))?[:.,].*)`),
  ],
  table: [
    line(`(You spent)( )(${SUM})(, | )(.+)`), line(`(On average)( )(${FIGURE}(?: a (?:day|week|month|year))?)(, |: | )(.+)`), line(`((?:In|Since|From|On|Over|During|Last|This|For|Between) [^:$€£]{1,60}?:?)( )(${FIGURE})(, | )(.+)`),
    line(`()()(${DATE})(: )(.+)`), line(`(The [^:]{3,90}? is)( )((?<name>${NAME}), ${SUM})(, |\\. ?)(.*)`), line(`(The (?:most|least|best|worst)[^:]{0,80})(: )(.{1,60}?)(, )(with .+)`),
    line(`()()(About [\\d,.]+ times a (?:day|week|month|year))(: | )(.+)`), line(`()()(${ROWS})(, |\\. ?| )(.*)`), line(`()()(${FIGURE})(, | )(.+)`),
  ],
};
const ABOUT = / (?:on|for|from|with) ([^\d\p{Sc},.:][^,.:]{1,60}?)(?= (?:in|on|since|from|over|during|last|this) |[,.:]|$)/u;
/** Her sentence as { parts, name, thing, done, share } or null. Joined its parts are the sentence again. */
export function readSum(text, source) {
  if (!Object.hasOwn(FORMS, source ?? "") || text.length > 420 || text.includes("\n")) return null;
  for (const [form, look] of FORMS[source]) {
    const found = form.exec(text); if (!found) continue;
    const { name = "", gone, whole } = found.groups ?? {}, named = new Set([name, gone, whole].filter(Boolean)); let at = 1, rest = text; const pieces = [];
    // A named group lies inside one of the five or is one of them: what joins to the sentence again is taken.
    for (; at < found.length && pieces.length < 5; at++) { const piece = found[at]; if (piece === undefined) continue; if (!rest.startsWith(piece) || named.has(piece) && pieces.length !== 2) continue; pieces.push(piece); rest = rest.slice(piece.length); }
    if (pieces.length < 5 || rest) continue;
    const parts = KINDS.map((kind, at) => ({ kind, text: pieces[at] })).filter(({ text }) => text);
    return { parts, name: name || (source === "table" ? ABOUT.exec(text)?.[1] ?? "" : ""), ...look, ...(whole && { share: Math.min(1, worth(gone) / (worth(whole) || 1)), over: / over$/.test(pieces[2]) }) };
  }
  return null;
}
/**
 * @param {Element} first the paragraph it stands in  @param {string} source which tool it is from
 * @param {{ thing: (name: string, source: string) => string, say?: (text: string) => string }} by the picture of what it is for, and the owner's language
 * @returns {boolean} whether it is a card now
 */
export function dressSum(first, source, { thing, say = text => text }) {
  if (first?.tagName !== "P" || first.children.length) return false; const text = first.textContent, tail = /\s*$/.exec(text)[0], read = readSum(text.trimEnd(), source); if (!read || say(text) !== text) return false;
  const document = first.ownerDocument, make = (name, words) => { const made = document.createElement("span"); made.className = name; made.textContent = words; made.translate = false; return made; };
  first.classList.add("figure-card", "sum-card"); first.toggleAttribute("data-long", read.parts.find(({ kind }) => kind === "most").text.length > 20); first.toggleAttribute("data-done", Boolean(read.done));
  first.replaceChildren(...read.parts.map(({ kind, text }) => make(kind === "mark" ? "money-mark" : `figure-${kind}`, text)), ...(tail ? [make("money-mark", tail)] : []));
  first.style.setProperty("--thing", `url("${read.thing ? `./assets/${read.thing}.webp` : thing(read.name, source)}")`);
  if (read.share !== undefined) { const bar = make("sum-bar", ""); bar.setAttribute("aria-hidden", "true"); bar.style.setProperty("--part", String(read.share)); if (read.over) bar.dataset.over = "true"; first.append(bar); }
  return true;
}
