/**
 * BILL-1: "split 86.40 between 3 but i had the wine for 12 so i pay that
 * extra". The small model got this wrong three times out of three, so it is
 * worked out here. Every figure in the message must have found its place;
 * otherwise the message goes on to her.
 */
import { RegExp } from "./kept-pattern.mjs";
const WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const MANY = `(\\d{1,2}|${Object.keys(WORDS).join("|")})`, many = word => WORDS[word] ?? Number(word);
const MONEY = "(?:about |around )?([$€£])? ?(\\d[\\d,]*(?:\\.\\d{1,2})?)(?: ?(?:dollars?|bucks|euros?|pounds?|quid))?(?![\\d%]| ?percent| (?:of us|people|ways?|friends|guys|persons?))";
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|athena|please|pls|now|well)[, ]+)*(?:(?:can|could|would) (?:you|we) |help me |we (?:need|have|want) to |i (?:need|want) to |lets |let's |how (?:do|should|would) we )*/;
const BILL = "(?:the |a |our |my |this |that )?(?:whole |total )?(?:restaurant |dinner |lunch |bar |grocery )?(?:bill|check|cheque|tab|total|dinner|lunch|brunch|breakfast|meal|pizza|groceries|uber|taxi|cab|gas|airbnb|hotel|rent|it)";
const TOTAL = [
  new RegExp(`\\b(?:split|divide|share)(?:ting|ing)? (?:up )?(?:${BILL} )?(?:of |for |is |was )?${MONEY}`),
  new RegExp(`\\b${BILL} (?:is|was|came to|comes to|comes out to|came out to|cost|costs|of|for|=)(?: like| exactly)? ${MONEY}`),
  new RegExp(`^${MONEY} (?:bill|check|tab|dinner|lunch|total)\\b`),
];
// [pattern, people besides the number it names]
const PEOPLE = [
  [new RegExp(`\\b(?:between|among|with) me and ${MANY}(?: (?:other|of my))?(?: (?:people|friends|others|guys|buddies|coworkers|roommates))?\\b(?!%| percent)`), 1],
  [new RegExp(`\\bwith (?:my )?${MANY} (?:other )?(?:friends|others|buddies|coworkers|roommates|other people)\\b`), 1],
  [new RegExp(`\\b(?:between|among|amongst|by|into|for|with)(?: the| all)? ${MANY}(?: of us| people| persons?| ways?| friends| guys| adults)?(?=$|[ ,.?!])(?! ?(?:%|percent|dollars|bucks))`), 0],
  [new RegExp(`\\b${MANY}[ -](?:ways?|people|persons?|of us|friends|guys)\\b`), 0],
  [/\b(?:between|among|with) (?:the )?(both|two) of us\b|\b(?:between|with) me and (?:my )?(?!\d)[a-z]+(?=$|[ ,.?!])(?! and)/, 0, 2],
  [/\b(?:in half|50 ?\/ ?50|fifty fifty)\b/, 0, 2],
];
const THING = "(?:the |a |an |my |some |our |that |two |one )?((?:(?!for\\b|was\\b|were\\b|is\\b|and\\b|but\\b|so\\b|i\\b)[a-z'-]+ ){0,3}(?!for\\b|was\\b|were\\b|is\\b|and\\b|so\\b)[a-z'-]+)";
const MINE = [
  new RegExp(`\\bi(?: also| alone| only| just)? (?:had|got|ordered|drank|ate|took|bought|added) ${THING} ?(?:for|which (?:was|is|cost)|that (?:was|cost)|(?:was|cost)|at|\\(|,)? ?${MONEY}\\)?`, "g"),
  new RegExp(`\\bmy(?: own)? ((?:[a-z'-]+ ){0,2}[a-z'-]+) (?:was|were|is|cost|costs|came to) (?:an? )?(?:extra |just )?${MONEY}`, "g"),
  new RegExp(`${MONEY} (?:of (?:it|that|this|the bill) )?(?:is|was|are|were) (?:just |only |all )?(?:mine|for me|my ((?:[a-z'-]+ ?){1,3}))`, "g"),
];
const TIP = /\b(?:plus|with|and|add|including|incl)?(?: an?)? ?(\d{1,2}(?:\.\d)?) ?(?:%|percent)(?: (?:for )?(?:the )?tip)?|\btip(?: is| of| at)? (\d{1,2}(?:\.\d)?) ?(?:%|percent)/;
const NOT_A_THING = /^(?:it|that|one|share|part|half|budget|limit|idea|bill|total|money)$/;

export function splitBill(text) {
  let rest = String(text ?? "").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").trim().replace(LEAD, "");
  if (rest.length > 300 || !/\b(?:split|splitting|divide|share|each|apiece|per person|do i (?:pay|owe)|i (?:pay|owe)|who pays)\b/.test(rest)) return null;
  const take = found => { if (found) rest = `${rest.slice(0, found.index)} ~ ${rest.slice(found.index + found[0].length)}`; return found; };
  // What is only the owner's comes out first, so its price is never the bill.
  const own = [];
  for (const pattern of MINE) for (const found of [...rest.matchAll(pattern)].reverse()) {
    const cells = found.slice(1).filter(cell => cell && !/^[$€£]$/.test(cell)), price = cells.find(cell => /^\d/.test(cell)), thing = (cells.find(cell => !/^\d/.test(cell)) ?? "").trim();
    if (/\b(?:friends?|people|share|half|part|portion|cut)\b/.test(thing)) continue;
    take(found); own.unshift({ thing: NOT_A_THING.test(thing) ? "" : thing.replace(/ (?:which|that|it)$/, ""), price: Number(price.replaceAll(",", "")) });
  }
  const tip = take(TIP.exec(rest)), percent = Number(tip?.[1] ?? tip?.[2] ?? 0);
  let total = null; for (const pattern of TOTAL) if ((total = take(pattern.exec(rest)))) break;
  if (!total) return null;
  let people = 0;
  for (const [pattern, more, fixed] of PEOPLE) { const found = take(pattern.exec(rest)); if (found) { people = fixed ?? many(found[1]) + more; break; } }
  if (!(people > 1 && people <= 50) || /\d/.test(rest) || !own.length) return null;
  if (/\b(?:except|didn't|did not|doesn't|only stay|nights?|twice|double|half as|kids?|children|owes? me|already paid)\b/.test(rest)) return null;
  const whole = Number(total[2].replaceAll(",", "")), mine = own.reduce((sum, item) => sum + item.price, 0);
  if (!(mine > 0 && mine < whole)) return null;
  const sign = /[$€£]/.exec(text)?.[0] ?? "$", cash = value => sign + value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cents = value => Math.ceil(Number((value * 100).toFixed(4))) / 100, tipped = 1 + percent / 100;
  const share = (whole - mine) / people, each = cents(share * tipped), all = Math.round(whole * tipped * 100) / 100, me = all - each * (people - 1);
  const only = own.length === 1 && own[0].thing ? `the ${own[0].thing.replace(/^(?:the|a|an|my|some) /, "")}` : "what only you had", others = people === 2 ? "the other pays" : `the other ${people - 1} pay ${cash(each)} each`;
  return `You pay ${cash(me)} and ${people === 2 ? `${others} ${cash(each)}` : others}. That is ${cash(mine)} for ${only}, and the other ${cash(whole - mine)} split ${people} ways comes to ${cash(cents(share))} each${percent ? `, plus ${percent}% tip on both` : ""}.`;
}
