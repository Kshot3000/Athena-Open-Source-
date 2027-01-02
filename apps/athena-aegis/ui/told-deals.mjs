/**
 * TOLD-DEALS-1: "who has my ladder?", "how much does Dave owe me?", "who do I
 * owe money?", from what the owner told her. Her small model mixes up who owes
 * whom, and doesn't know that Dave paid last week. Read from her notes and the
 * owner's own sentences, newest first; what was given or paid back since is
 * settled. Nothing is stored here, and what it can't pin down goes to her model.
 */
import { RegExp } from "./kept-pattern.mjs";
import { stems } from "./list-words.mjs";

const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:ok(?:ay)?|so|and|also|oh|btw|fyi|by the way|just so you know|note to self|remember(?: that)?|athena)[,:]? )*/i, TAIL = /(?:[\s,.!]+|,? (?:by the way|btw|thanks|thank you|fyi|now|today|yesterday|still|last (?:week|night|month)|this (?:morning|week)))+$/i;
const NAME = "((?:(?:my|our) )?(?:\\p{L}[\\p{L}'-]*)(?: (?:next door|\\p{Lu}[\\p{L}'-]*))?)", SUM = "((?:about )?[$€£]? ?\\d[\\d,]*(?:\\.\\d{1,2})?(?: ?(?:dollars|bucks|euros|pounds))?)", FOR = "(?: (for (?!(?:sure|now|real|days|weeks|years)\\b).{2,40}))?";
const whole = words => new RegExp(`^(?:${words})$`, "iu");
const NOBODY = /^(?:he|she|it|they|we|you|i|him|her|them|who|nobody|somebody|someone|that|this|everyone|everybody|life|the)$/i, NOT_SAID = /\?\s*$|\b(?:if|maybe|might|never|not|should|could|would|wish)\b|n't\b/i;
const TOLD = [
  [whole(`${NAME} (?:still )?owes (?:me|us) ${SUM}${FOR}`), m => ({ who: m[1], owes: "me", sum: m[2], what: m[3] })], [whole(`i (?:still )?owe ${NAME} ${SUM}${FOR}`), m => ({ who: m[1], owes: "you", sum: m[2], what: m[3] })],
  [whole(`i(?:'ve| have)? (?:just )?(?:lent|loaned|gave) ${NAME} ${SUM}${FOR}`), m => (/gave/i.test(m[0]) ? null : { who: m[1], owes: "me", sum: m[2], what: m[3] })], [whole(`i(?:'ve| have)? (?:just )?(?:lent|loaned) ${SUM} to ${NAME}${FOR}`), m => ({ who: m[2], owes: "me", sum: m[1], what: m[3] })],
  [whole(`i(?:'ve| have)? (?:just )?borrowed ${SUM} from ${NAME}${FOR}`), m => ({ who: m[2], owes: "you", sum: m[1], what: m[3] })],
  [whole(`i(?:'ve| have)? (?:just )?(?:lent|loaned) ((?:my|the|our|a|an|some) .{2,40}) to ${NAME}`), m => ({ who: m[2], thing: m[1] })], [whole(`i(?:'ve| have)? (?:just )?(?:lent|loaned) ${NAME} ((?:my|the|our|a|an|some) .{2,40})`), m => ({ who: m[1], thing: m[2] })],
  [whole(`${NAME} (?:has )?borrowed ((?:my|our) .{2,40})`), m => ({ who: m[1], thing: m[2] })], [whole(`${NAME} (?:still )?has ((?:my|our) .{2,40})`), m => ({ who: m[1], thing: m[2] })],
];
const BACK = [
  [whole(`${NAME} (?:has )?(?:paid|gave) me back.*|${NAME} (?:has )?paid me(?: .*)?`), m => ({ who: m[1] ?? m[2], owes: "me" })], [whole(`i(?:'ve| have)? (?:just |already |finally )*(?:paid|gave) ${NAME.replace("+)?)", "+)?)")} back(?: .*)?`), m => ({ who: m[1], owes: "you" })], [whole(`i(?:'ve| have)? (?:just |already |finally )*(?:paid|settled up with|am even with) ${NAME}(?: .*)?`), m => ({ who: m[1], owes: "you" })],
  [whole(`${NAME} (?:has )?(?:returned|brought back|gave back|gave me back) ((?:my|the|our) .{2,40})`), m => ({ who: m[1], thing: m[2] })], [whole(`${NAME} (?:has )?(?:brought|gave)(?: me)? ((?:my|the|our) .{2,40}?) back`), m => ({ who: m[1], thing: m[2] })],
  [whole(`i(?:'ve| have)? got ((?:my|the|our) .{2,40}?) back(?: from ${NAME})?`), m => ({ who: m[2] ?? "", thing: m[1] })],
];
const person = who => flat(who).toLowerCase().replace(/^(?:my|our) /, ""), thingOf = said => stems(flat(said).replace(/^(?:my|the|our|an?|some) /i, ""));
const read = (forms, said) => { for (const [form, make] of forms) { const m = form.exec(said), got = m && make(m); if (got && !NOBODY.test(person(got.who)) && !(got.thing && /^(?:number|email|address|back|word|attention|vote|support|love|hand|ear|eyes?|nose|hair|smile|heart|money|name|respect|permission|order|time|blood type)$/i.test(got.thing.replace(/^\S+ /, "")))) return got; } return null; };

/** One sentence as { who, owes?, sum?, what?, thing? }, with `back` when it settles something; or null. */
export function dealIn(sentence) {
  const raw = flat(sentence); if (!raw || raw.length > 160 || NOT_SAID.test(raw)) return null; const said = raw.replace(LEAD, "").replace(TAIL, "");
  const back = read(BACK, said); return back ? { ...back, back: true } : read(TOLD, said);
}
/** "I lent my ladder to Steve" as a note she offers to keep, or null. */
export function dealNote(sentence) { const deal = dealIn(sentence); return deal && !deal.back ? upper(flat(sentence).replace(LEAD, "").replace(/[\s,.!]+$/, "")) : null; }
const sentencesOf = text => String(text ?? "").match(/[^.!?\n]+(?:\.(?=\S)[^.!?\n]+)*[.!?]*/g)?.map(each => each.trim()).filter(Boolean) ?? [];
/** "I paid him back 10": a part of it. "Him" is whoever the debt was told of last before it. */
const PART = [[/^i(?:'ve| have)? (?:just |already |finally )*(?:paid|gave) (.{2,30}?)(?: back)? \$?(\d[\d,]*(?:\.\d\d)?)(?: dollars| bucks)?(?: back)?(?: (?:today|yesterday|already|so far|of it))?$/i, "you"], [/^(.{2,30}?) (?:has )?(?:just |already |finally )*(?:paid|gave) me(?: back)? \$?(\d[\d,]*(?:\.\d\d)?)(?: dollars| bucks)?(?: back)?(?: (?:today|yesterday|already|so far|of it))?$/i, "me"]];
const worth = sum => /^(?:\$ ?)?[\d,]+(?:\.\d+)?(?: ?(?:dollars|bucks))?$/i.test(flat(sum)) ? Number(flat(sum).replace(/[^\d.]/g, "")) : NaN, coins = value => `$${Number.isInteger(value) ? value.toLocaleString("en-US") : value.toFixed(2)}`;
/** What still stands, newest first. */
function open(facts) {
  const settled = [], out = [], parts = [];
  for (const fact of facts) for (const sentence of sentencesOf(fact.text).reverse()) {
    const part = PART.map(([form, owes]) => { const m = form.exec(flat(sentence).replace(LEAD, "").replace(/[.!]+$/, "")); return m && { who: /^(?:him|her|them|he|she|they)$/i.test(m[1]) ? "" : person(m[1]), owes, value: Number(m[2].replace(/,/g, "")) }; }).find(Boolean); if (part) { parts.push(part); continue; }
    const deal = dealIn(sentence); if (!deal) continue; const who = person(deal.who), thing = deal.thing ? thingOf(deal.thing) : null;
    const meets = each => (!each.who || each.who === who) && (thing ? each.thing && (each.thing.every(word => thing.includes(word)) || thing.every(word => each.thing.includes(word))) : each.owes === deal.owes);
    if (deal.back) { settled.push({ who, thing, owes: deal.owes }); continue; } if (settled.some(meets)) continue;
    const whole = deal.owes ? worth(deal.sum) : NaN, paid = Number.isNaN(whole) ? [] : parts.filter(each => !each.used && each.owes === deal.owes && (!each.who || each.who === who)); if (paid.length) { for (const each of paid) each.used = true; const back = paid.reduce((sum, each) => sum + each.value, 0); if (back >= whole) { settled.push({ who, thing: null, owes: deal.owes }); continue; } deal.sum = `${coins(Math.round((whole - back) * 100) / 100)} still, ${coins(whole)} less the ${coins(back)} paid back`; }
    // The same debt told twice, as a note and in the chat, counts once.
    if (!out.some(each => each.key === who && (thing ? each.words?.join() === thing.join() : each.owes === deal.owes && each.sum?.replace(/\D/g, "") === deal.sum?.replace(/\D/g, "") && each.what === deal.what))) out.push({ ...deal, key: who, words: thing, ts: fact.ts });
  }
  return out;
}
const yours = said => flat(said).replace(/^(my|our) /i, "your "), upper = said => said.charAt(0).toUpperCase() + said.slice(1);
const ASK = {
  has: whole("who(?:'s| is| has| have)?(?: still)? (?:has|got|borrowed|have|using) (?:my|our|the) (.{2,40})|who(?:'s| has) (?:my|our|the) (.{2,40})|(?:who|whom) did i (?:lend|loan|give) (?:my|our|the) (.{2,40}?)(?: to)?|(?:to )?whom did i lend (?:my|our|the) (.{2,40})"),
  lent: whole(`what (?:did|have) i (?:lend|lent|loan|loaned)(?: out)?(?: (?:to )?${NAME})?|what does ${NAME} have of mine`),
  oweMe: whole(`who (?:all )?(?:still )?owes me(?: any)?(?: money)?|(?:does|do) (?:anyone|anybody) (?:still )?owe me(?: any)?(?: money)?|(?:how much|what) (?:money )?(?:does|do) ${NAME} (?:still )?owe me|does ${NAME} (?:still )?owe me(?: any)?(?: money| anything)?`),
  iOwe: whole(`who (?:all )?do i (?:still )?owe(?: any)?(?: money)?(?: to)?|do i (?:still )?owe (?:anyone|anybody)(?: any)?(?: money| anything)?|(?:how much|what) (?:money )?do i (?:still )?owe(?: (?:to )?${NAME})?|do i (?:still )?owe ${NAME}(?: any)?(?: money| anything)?`),
};
/** Whether a question is of this kind, before anything is looked up. */
export const asksDeal = ask => Object.values(ASK).some(form => form.test(ask));
/** @param facts newest first: {text, ts}  @param saidOn the day in words  @returns the answer, or null */
export function dealReply(ask, facts, now, saidOn) {
  const hit = Object.entries(ASK).map(([kind, form]) => [kind, form.exec(ask)]).find(([, m]) => m); if (!hit) return null;
  const [kind, m] = hit, named = m.slice(1).find(Boolean) ?? "", all = open(facts); let rows;
  if (kind === "has") { const asked = thingOf(named); rows = asked.length ? all.filter(row => row.words && asked.every(word => row.words.includes(word))).slice(0, 1) : []; }
  else if (kind === "lent") rows = all.filter(row => row.thing && (!named || person(row.who) === person(named)));
  else rows = all.filter(row => row.owes === (kind === "oweMe" ? "me" : "you") && (!named || /^(?:they|people)$/i.test(named) || person(row.who) === person(named)));
  // Nobody at all, and she says so, for her model would make somebody up. By name it may stand somewhere else.
  if (!rows.length && !named && (kind === "oweMe" || kind === "iOwe")) return facts.some(fact => /\bow(?:e|es|ed|ing)\b|\bborrow|\blen[dt]\b/i.test(fact.text) && !sentencesOf(fact.text).some(dealIn)) ? null
    : kind === "oweMe" ? "Nobody, going by what you have told me. Say “remember that Dave owes me 20 dollars”, and ask me when you need it." : "Nobody, going by what you have told me. Say “remember that I owe Mike 30 dollars”, and ask me when you need it.";
  // Told of once and paid since: her model would only know the first half.
  if (!rows.length && named && kind !== "has" && kind !== "lent" && facts.some(fact => sentencesOf(fact.text).some(each => { const deal = dealIn(each); return deal && !deal.back && deal.owes === (kind === "oweMe" ? "me" : "you") && person(deal.who) === person(named); }))) return `Nothing any more, going by what you told me. ${kind === "oweMe" ? `${upper(yours(named))} paid you back` : `You paid ${yours(named)} back`}.`;
  if (!rows.length) return null;
  const line = row => row.thing ? `${upper(yours(row.who))} has ${yours(row.thing)}.` : row.owes === "me" ? `${upper(yours(row.who))} owes you ${row.sum}${row.what ? ` ${row.what}` : ""}.` : `You owe ${yours(row.who)} ${row.sum}${row.what ? ` ${row.what}` : ""}.`;
  return rows.length === 1 ? `${line(rows[0])} You told me that ${saidOn(rows[0].ts, now)}.` : rows.slice(0, 8).map(row => `- ${line(row)}`).join("\n");
}
