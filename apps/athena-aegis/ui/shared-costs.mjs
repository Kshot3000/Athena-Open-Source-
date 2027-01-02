/**
 * SHARED-COSTS-1: sums a family typed in a hurry on the test PC and got wrong.
 * "Gas is 45 each way and 3 of us split it" came to 15 each, 2,400 dollars on a
 * card at 24 percent cost "576 a month", and 14 people with 2 halves each needed
 * 28 eggs. As in bill-split.mjs, every figure must have found its place. Pure sums,
 * so there is nothing to look up.
 */
import { RegExp } from "./kept-pattern.mjs";
import { cashIn, signOf } from "./money-read.mjs";
import { home } from "./money-abroad.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim().replace(/[?!. ]+$/, "");
const NUMBER = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20 }, COUNT = `(\\d{1,3}|${Object.keys(NUMBER).join("|")})`;
const of = word => NUMBER[word] ?? Number(word);
const MONEY = "([$€£])? ?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)(?: ?(?:dollars?|bucks|euros?|pounds?))?(?![\\d%]| ?percent)";
const money = (value, sign = home.sign) => cashIn(sign)(value);
/** A share is rounded up to the cent, so that the shares cover the whole. */
const share = (whole, people) => Math.ceil(Number((whole / people * 100).toFixed(6))) / 100;
/** Takes what matches out of the words, so that what is left can be checked for figures. */
const reader = said => ({ rest: said, take(pattern) { const m = pattern.exec(this.rest); if (m) this.rest = `${this.rest.slice(0, m.index)} ~ ${this.rest.slice(m.index + m[0].length)}`.replace(/\s+/g, " "); return m; } });

// [people, and how many more than the number says]: "me and 2 friends" are three.
const WHO = [
  [new RegExp(`\\b(?:(?:between|among|with|for) )?me and (?:my )?${COUNT}(?: (?:other|of my))?(?: (?:people|friends|others|guys|buddies|coworkers|roommates|cousins|siblings))?(?= |$)`), 1],
  [new RegExp(`\\bwith (?:my )?${COUNT} (?:other )?(?:friends|others|buddies|coworkers|roommates|other people)\\b`), 1],
  [new RegExp(`\\b(?:between|among|amongst|by|for|with|into)(?: the| all)? ${COUNT}(?: of us| people| persons?| ways?| friends| guys| adults)?(?= |$)(?! (?:nights?|days?|hours?|dollars|bucks))`), 0],
  [new RegExp(`\\b(?:the )?${COUNT}[ -](?:of us|people|persons?|ways?|friends|guys)\\b`), 0],
];
/** "Tip on 86.40 for 5 people", "gas is 45 each way and 3 of us split it", "airbnb was 640 for 4 nights split between 6". */
export function sharedCost(text) {
  const said = plain(text); if (said.length > 200) return null;
  const splits = /\b(?:split\w*|shar(?:e|ed|ing)|each (?:pay|owe)s?|per person|a ?piece)\b/.test(said), tips = /\btip\b/.test(said); if (!splits && !tips) return null;
  if (/\b(?:except|didnt|doesnt|only stay\w*|twice|double|kids?|children|owes? me|already paid|i (?:had|got|ordered)|rent|room|recipe|pieces?|inch(?:es)?|feet|cups?|ounces|oz|christmas|holidays?|tips (?:for|on)|save|saving|interest)\b/.test(said)) return null;
  const words = reader(said), percent = words.take(/\b(\d{1,2}(?:\.\d)?) ?(?:%|percent)(?: tip)?/), ways = words.take(/\b(?:each|per|one|a) way\b|\b(?:there and back|both ways|round trip)\b/), a = !!ways && /each|per|one|a way/.test(ways[0]);
  const nights = words.take(new RegExp(`\\b(?:for )?${COUNT} (nights?|days?)\\b`)), rate = nights ? words.take(/\b(?:a|per|each|every) (?:night|day)\b/) : null;
  let who = null, extra = 0; for (const [pattern, more] of WHO) if ((who = words.take(pattern))) { extra = more; break; }
  const total = words.take(new RegExp(`${MONEY}(?= ~|$|[,.;:]| (?:split\\w*|shar\\w+|for|each|with|and|between|among|by|in all|in total|total|bill|check|tab|tip|tax|to|we|how|what|is|was|so|including|incl|plus|if|per|a)\\b)`));
  // Two parts of a file are no bill.
  const paid = /[$€£]|\b(?:dollars?|bucks|euros?|pounds?|tip|bill|check|tab|total|dinner|lunch|brunch|breakfast|pizza|drinks|gas|uber|lyft|taxi|cab|airbnb|hotel|tickets?|gift|groceries|cost\w*|ways?|people|persons?|of us|friends|guys)\b/.test(said);
  if (!paid || !who || !total || /\d/.test(words.rest)) return null;
  const people = of(who[1]) + extra, sign = total[1] ?? signOf(said), one = Number(total[2].replaceAll(",", "")); if (!(people > 1 && people <= 60 && one > 0)) return null;
  const whole = one * (a ? 2 : 1), cash = value => money(value, sign);
  if (tips || percent) {
    const list = percent ? [Number(percent[1])] : [15, 18, 20], line = n => { const tip = Math.round(whole * n) / 100; return [tip, whole + tip, share(whole + tip, people)]; };
    if (percent) { const [tip, all, each] = line(list[0]); return `**${cash(each)} each.** The ${list[0]}% tip on ${cash(whole)} is ${cash(tip)}, so ${cash(all)} in all, split ${people} ways.`; }
    return `Split ${people} ways, with the tip in it:\n\n${list.map(n => { const [tip, all, each] = line(n); return `- ${n}%: tip ${cash(tip)}, ${cash(all)} in all, **${cash(each)} each**`; }).join("\n")}`;
  }
  if (nights && !rate) return `**${cash(share(whole, people))} each** if ${cash(whole)} is the whole stay. If it is the price of one ${nights[2].replace(/s$/, "")}, it is ${cash(whole * of(nights[1]))} in all and ${cash(share(whole * of(nights[1]), people))} each.`;
  if (rate) { const all = whole * of(nights[1]); return `**${cash(share(all, people))} each.** ${of(nights[1])} ${nights[2]} at ${cash(whole)} are ${cash(all)}, split ${people} ways.`; }
  return a ? `**${cash(share(whole, people))} each.** There and back is ${cash(one)} twice, so ${cash(whole)}, split ${people} ways.` : `**${cash(share(whole, people))} each**, ${cash(whole)} split ${people} ways.`;
}

/** "Credit card 2400 at 24%, how much interest a month". How long a payment takes is worked out with the other money sums. */
export function cardInterest(text) {
  const said = plain(text); if (said.length > 200 || !/\b(?:interest|apr)\b/.test(said) || !/\b(?:how much|what|whats|cost)\b/.test(said)) return null;
  if (/\b(?:sav(?:e|ing|ings)|earn\w*|cd|apy|invest\w*|mortgage|house|compound\w*|bonds?|roth|deposit|simple|pay(?:ing)? (?!it|this|that|off))\b/.test(said)) return null;
  const words = reader(said), rate = words.take(/\b(\d{1,2}(?:\.\d{1,2})?) ?(?:%|percent)(?: (?:apr|interest))?/), debt = words.take(new RegExp(MONEY)); if (!rate || !debt || /\d/.test(words.rest)) return null;
  const owed = Number(debt[2].replaceAll(",", "")), n = Number(rate[1]), cash = value => money(value, debt[1] ?? signOf(said)); if (!(owed >= 20 && n > 0)) return null;
  return `About **${cash(owed * n / 1200)} a month**, or ${cash(owed * n / 100)} a year, for as long as you owe all ${cash(owed)}. That is ${n}% a year, a twelfth of it each month.\n\nEvery dollar you pay off makes the next month cheaper. Tell me what you can pay a month and I'll work out how long it takes.`;
}

/** An egg makes two halves. */
export function devilEggs(text) {
  const said = plain(text); if (said.length > 160 || !/\beggs?\b/.test(said) || !/\bhow many\b/.test(said) || /\b(?:calories|protein|carbs|cost|minutes|long|cups?|dozen|scrambled|omelet\w*)\b/.test(said)) return null;
  const words = reader(said), halves = words.take(new RegExp(`\\b${COUNT} (?:egg )?(?:hal(?:f|ve)s|pieces?)(?: each| per person| a ?piece)?\\b`)), ready = /\bdevil+ed\b/.test(said), made = ready ? words.take(new RegExp(`\\b(?:make|for|get|need) ${COUNT} devil+ed eggs\\b`)) : null;
  if (made) { const n = of(made[1]); return /\d/.test(words.rest) ? null : `**${Math.ceil(n / 2)} eggs**. Each egg makes two halves. Boil one or two more: one often tears when you peel it.`; }
  const who = words.take(new RegExp(`\\b(?:for )?${COUNT}(?: (?:people|persons?|guests?|adults?|of us|friends))?\\b`)); if (!who || /\d/.test(words.rest) || !halves && !ready) return null;
  const people = of(who[1]); if (!(people > 0 && people <= 300)) return null;
  if (halves) { const n = people * of(halves[1]); return `**${Math.ceil(n / 2)} eggs**. ${people} people with ${of(halves[1])} each are ${n} halves, and each egg makes two. Boil one or two more: one often tears when you peel it.`; }
  return `Each egg makes two halves, so for ${people} people:\n\n- 2 halves each: **${people} eggs**\n- 3 halves each: **${Math.ceil(people * 1.5)} eggs**\n\nBoil one or two more: one often tears when you peel it.`;
}
export const sharedSum = text => sharedCost(text) ?? cardInterest(text) ?? devilEggs(text);
