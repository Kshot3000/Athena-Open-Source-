/**
 * BILLS-1: what is said about bills. "Add Netflix, 15.49 a month, to my bills",
 * "my rent is 1200, due on the 1st", "what bills are due this week", "I paid the
 * rent". Fixed rules, no model. "I paid the rent" is a bill's only while there is
 * such a bill, and "I paid 1200 for rent" is spending, which Keep track writes down.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { MOST, aMonth, aYear, addUp, cleanName, costOn, dateOf, dayNumber, openOn, rhythmFor, rhythmOf, turnDay, turnsIn } from "./bills-logic.mjs";
import { moneyText } from "./invoice-sums.mjs";
import { home, withSign } from "./money-abroad.mjs";
import { stems } from "./list-words.mjs";
import { DAY_SAID, MONTHS, namedDays } from "./named-days.mjs";
import { PAID, moneyOf } from "./track-words.mjs";

export const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i, END = /(?:[,\s]+(?:please|thanks|thank you|athena))*[.!?\s]*$/i;
export const WISH = /^(?:(?:can|could|would|will) you (?:please )?(?:help me (?:to )?)?|i(?:'d like| would like| want| wanna| need)(?: you)? to |help me (?:to )?|let's |let me |please )+/i;
const OFTEN = "(?:weekly|fortnightly|bi-?weekly|monthly|quarterly|yearly|annual|recurring|regular)", BILLS = `(?:${OFTEN} )?(?:bills?(?: and subscriptions?)?|subscriptions?(?: and bills?)?|memberships?)`, MINE = "(?:my |our |the |all (?:of )?(?:my |our )?)?";
const OPEN = new RegExp(`^(?:(?:open|show(?: me)?|see|bring up|pull up|go to|look at|check|track|keep track of|manage|organi[sz]e|start tracking|list|read(?: me)?|give me|i need|make(?: me)?) )?${MINE}(?:a )?${BILLS}(?: ?(?:tracker|list|page|calendar|manager|organi[sz]er|reminder))?(?: app)?$`, "i");
const NEW = new RegExp(`^(?:(?:add|create|enter|write down|put in|track) (?:an?|another|some|my) (?:new )?|(?:a )?new )${BILLS}$`, "i");
const PUT = "(?:add|put|write down|note|track|keep track of|create|enter|include|save)";
const NAMED = [new RegExp(`^${PUT} (?:me )?(?:an?|another|my|the|our|this) (?:new )?(${BILLS})(?: (?:for|of|called|named|from)|:|,)? (.+)$`, "i"), new RegExp(`^(?:a )?new (${BILLS})(?: (?:for|of|called|named)|:|,)? (.+)$`, "i"),
  new RegExp(`^${PUT} (.+?),? (?:to|on|in|into|as one of) (?:my|our|the)(?: list of)? (${BILLS})(?: list| tracker| page)?(?:[,:]? (.+))?$`, "i"), new RegExp(`^${PUT} (?:my |our |the |an? )?(.+?) (?:as )?(?:a )?(bill|subscription|membership)(?:[,:]? (.+))?$`, "i")];

const COUNT = "two|2|three|3|six|6", EACH = "(?:a|an|per|each|every)";
/** Each way to say how often, the most particular first. */
const RHYTHMS = [["fortnight", new RegExp(`\\b(?:(?:every|each) (?:other|two|2|second) weeks?|fortnightly|bi-?weekly|${EACH} fortnight)\\b`, "i")], ["quarter", new RegExp(`\\b(?:every (?:three|3|third) months?|quarterly|${EACH} quarter|four times a year)\\b`, "i")],
  ["half", /\b(?:every (?:six|6) months?|twice (?:a|per) year|(?:every )?half[- ]year(?:ly)?|semi-?annual(?:ly)?)\b/i], ["week", new RegExp(`\\b(?:${EACH} (?:single )?week|weekly)\\b|/ ?w(?:ee)?k\\b`, "i")], ["month", new RegExp(`\\b(?:of )?(?:${EACH} (?:single )?month|monthly)\\b|/ ?mo(?:nth)?\\b`, "i")], ["year", new RegExp(`\\b(?:${EACH} (?:single )?year|yearly|annual(?:ly)?|once a year)\\b|/ ?y(?:ea)?r\\b`, "i")]];
const MANY = ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], OWN = new RegExp(`\\b(?:once )?(?:every|each) (other|second|third|fourth|\\d{1,3}|${MANY.join("|")})(?:nd|rd|th)? (day|week|month|year)s?\\b`, "i");
/** Takes how often out of a sentence: { rest, every }. "Every 2 months" and "every 10 days" are kept as said (BILLS-REAL-1). */
export function takeRhythm(text) {
  if (kept(`\\b${EACH} day\\b`, "i").test(text)) return { rest: text, every: null, odd: true };
  const two = /\b(?:bi|semi)[- ]?monthly\b/i.exec(text); if (two) return { rest: cut(text, two), every: null, odd: true }; // Every 2 months, or twice in one: she asks.
  const own = OWN.exec(text); if (own) { const said = own[1].toLowerCase(), many = { other: 2, second: 2, third: 3, fourth: 4 }[said] ?? (Number(said) || MANY.indexOf(said) + 2), every = rhythmFor(many, own[2].toLowerCase()); return every ? { rest: cut(text, own), every } : { rest: text, every: null, odd: true }; }
  for (const [every, form] of RHYTHMS) { const hit = form.exec(text); if (hit) return { rest: cut(text, hit), every }; }
  return { rest: text, every: null };
}
const cut = (text, hit) => `${text.slice(0, hit.index)} ${text.slice(hit.index + hit[0].length)}`.replace(/\s+/g, " ").trim();

const NTHS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth"], MONTH = `(?:${MONTHS.map(name => `${name}|${name.slice(0, 3)}`).join("|")}|sept)\\.?`;
const LEAD = "(?:,? ?(?:and )?(?:(?:it|that|which)(?:'s| is)? )?(?:(?:is |are )?(?:next )?(?:due|payable|paid|charged|billed|renewed)|renews|comes(?: out| due)?|goes out|starting|from)(?: next)?)?,? ?(?:on |by |at )?";
const DUE = [["last", new RegExp(`${LEAD}(?:the )?(?:last day|end) of (?:the|each|every) month\\b`, "i")], ["date", new RegExp(`${LEAD}(?:the )?(?:(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?|(?<![\\d.,])(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${MONTH})(?! \\d{1,2}\\b))(?!\\w)`, "i")],
  ["day", new RegExp(`${LEAD}(?:the )?(?:(\\d{1,2})(?:st|nd|rd|th)|(${NTHS.join("|")}))(?: day)?(?: of (?:the|each|every) month)?(?!\\w)`, "i")], ["near", new RegExp(`${LEAD}(today|tomorrow)\\b`, "i")], ["week", new RegExp(`${LEAD}(?:every |each |next |this )?(${DAY_SAID})`, "i")]];
const MOVES = /\b(?:due|payable|charged|billed|renew(?:s|ed)|comes|goes out)\b/i;
/** Takes the day out of a sentence: { rest, first, monthly }. A day that is over is the next one like it. */
export function takeDue(text, now) {
  const today = dayNumber(now), year = now.getFullYear(), month = now.getMonth(), size = (y, m) => new Date(y, m + 1, 0).getDate();
  const nth = want => { for (let add = 0; add < 3; add++) { const day = Math.min(want, size(year, month + add)), at = dayNumber(new Date(year, month + add, day, 12)); if (at >= today && (day === want || want === 31)) return at; } return null; };
  for (const [kind, form] of DUE) {
    const hit = form.exec(text); if (!hit) continue; let first = null;
    if (kind === "last") first = nth(31);
    if (kind === "date") { const at = MONTHS.findIndex(name => name.startsWith((hit[1] ?? hit[4]).toLowerCase().slice(0, 3))), day = Number(hit[2] ?? hit[3]); for (const y of [year, year + 1]) if (first === null && day >= 1 && day <= size(y, at)) { const got = dayNumber(new Date(y, at, day, 12)); if (got >= today) first = got; } }
    if (kind === "day") { const day = Number(hit[1]) || NTHS.indexOf(hit[2].toLowerCase()) + 1; if (day < 1 || day > 31) continue; first = nth(day); }
    if (kind === "near") first = today + (/tomorrow/i.test(hit[1]) ? 1 : 0);
    if (kind === "week") { const [day] = namedDays(hit[1]); if (day === undefined) continue; first = today + (day - now.getDay() + 7) % 7; }
    if (first !== null) return { rest: cut(text, hit), first, kind };
  }
  return { rest: text, first: null, kind: "" };
}
const PRICE = new RegExp(`(?:,? ?(?<!\\w)(?:(?:which|that|it|and it)(?:'s| is)? )?(?:is |are |costs?(?: me| us)? |for |of |at |comes to |about |around |roughly )*)(?<![\\w.])(${PAID})(?![\\w%])`, "i");
const CODES = { "€": "EUR", "£": "GBP" };
/** { cents, money } of what was said; no sign, or a dollar where dollars are used, is the money at home. */
export function centsOf(said, home = "USD") { const got = moneyOf(said); return got && { cents: Math.round(got.value * 100), money: CODES[got.unit] ?? (got.unit === "$" && !/^(?:USD|CAD|AUD|NZD|SGD|HKD|MXN)$/.test(home) ? "USD" : home) }; }

const AIMLESS = /^(?:it|this|that|these|those|them|one|new|bill|bills|subscription|subscriptions|list|tracker|page|app|reminder|me|us|everything|stuff|due|calendar|all)$/i, TALK = /[?;"\n]|\b(?:because|but|if|so that|how|why|what|when|should|would|could|can|don't|didn't|isn't|too much|than|from last|about)\b/i;
/** What comes in, or comes once, is no bill, also with a price and a day. */
export const NO_BILL = /\b(?:salary|income(?! tax)|wages?|pay ?check|pension|allowance|bonus|refund|flights?|tickets?|fine|(?<!(?:property|school|estate|car|road|vehicle|estimated|quarterly|city|county|employment|income) )tax(?:es)?|homework|assignment|project|essay|deposit|baby|score|goal|budget)\b/i;
/** Names that are written in one way only, however small they were typed. */
const WRITTEN = new Map(["HOA", "iCloud", "YouTube", "HBO", "ChatGPT", "PlayStation", "Xbox", "TV", "AT&T", "Amazon Prime", "Apple Music", "Apple One", "Google One", "Game Pass", "Disney Plus", "New York Times"].map(name => [name.toLowerCase(), name])), WRITE = kept([...WRITTEN.keys()].map(name => `\\b${name}\\b`).join("|"), "gi");
/** A name somebody would give a bill, not half a sentence. */
export function nameOf(text) {
  const name = text.replace(/^[\s,:;-]+|[\s,:;-]+$/g, "").replace(/^(?:(?:my|our|the|a|an|for|to|i pay|we pay|i'm paying|we're paying)\b ?)+/i, "").replace(/(?:,? (?:is|are|costs?(?: me| us)?|for|of|at|and|bill|payment|due|every|each|on|it's|that's))+$/i, "").replace(/^['"“]|['"”]$/g, "").trim();
  return !name || AIMLESS.test(name) || name.includes(",") || name.length > NAME_MOST || name.split(" ").length > 7 || TALK.test(name) || /\d{3}|[$€£]/.test(name) ? "" : cleanName(/^electric$/i.test(name) ? "Electricity" : name.replace(WRITE, word => WRITTEN.get(word.toLowerCase())));
}
const NAME_MOST = 40;
export const KNOWN = /\b(?:netflix|hulu|disney|spotify|apple (?:music|tv|one)|icloud|youtube|amazon prime|prime(?: video)?|hbo|max|paramount|peacock|audible|kindle unlimited|xbox|game ?pass|playstation|nintendo|dropbox|google one|adobe|canva|office 365|microsoft 365|patreon|crunchyroll|dazn|gym|chatgpt|duolingo|tinder|costco|new york times|times|magazine)\b/i;

/** All of a bill that stands in the words: { name, cents, money, every, first, auto }, with null for what was not said. */
export function readBill(text, { now = new Date(), home = "USD", auto = false } = {}) {
  const rhythm = takeRhythm(text), due = takeDue(rhythm.rest, now), price = PRICE.exec(due.rest), sum = price && centsOf(price[1], home), rest = sum ? cut(due.rest, price) : due.rest;
  const every = rhythm.every ?? (due.kind === "week" && /\b(?:every|each)\b/i.test(text) ? "week" : null);
  return { name: nameOf(rest), cents: sum?.cents ?? null, money: sum?.money ?? null, every, first: due.first, auto: auto || KNOWN.test(rest), kind: due.kind, odd: rhythm.odd === true };
}

const wordsOf = text => stems(String(text).toLowerCase()).filter(word => !/^(?:bill|payment|subscription|membership|due|month|insuranc)$/.test(word)), LIKE = new Map([["electric", "electricity"], ["wifi", "internet"], ["cell", "phone"], ["cellphon", "phone"], ["mobil", "phone"], ["power", "electricity"], ["light", "electricity"]]);
const same = word => LIKE.get(word) ?? word;
/** The bills somebody may mean: the one that says exactly this, or all that hold every word of it. */
export function meant(text, list) {
  const insured = /\binsurance\b/i.test(text), said = [...wordsOf(text).map(same), ...(insured ? ["insuranc"] : [])]; if (!said.length) return [];
  const all = list.map(bill => ({ bill, own: [...wordsOf(bill.name).map(same), ...(/\binsurance\b/i.test(bill.name) ? ["insuranc"] : [])] })), exact = all.filter(({ own }) => own.length === said.length && said.every(word => own.includes(word))); if (exact.length) return exact.slice(0, 1).map(({ bill }) => bill);
  return all.filter(({ own }) => said.every(word => own.includes(word))).map(({ bill }) => bill);
}
/** Whether the words hold any word of a bill's name: without one, `meant` finds nothing in any part of them. */
export function anyNamed(text, list) {
  const said = new Set(wordsOf(text).map(same)); if (/\binsurance\b/i.test(text)) said.add("insuranc");
  return list.some(({ name }) => wordsOf(name).some(word => said.has(same(word))) || said.has("insuranc") && /\binsurance\b/i.test(name));
}

const SPAN = "(today|tomorrow|this week|next week|(?:in )?the next (?:7|seven) days|this month|next month|soon|now|right now|yet)", THING = "(?:bills?|subscriptions?|payments?)";
const DUE_ASK = [new RegExp(`^(?:what|which|how many|are there(?: any)?|(?:is|are) any|do i have(?: any)?|have i(?: got)?(?: any)?|any|show me(?: the| my| all)?|tell me(?: the| my| which)?)(?: of my)? (?:other |more |unpaid |open |late |overdue |upcoming )?${THING}(?: that)?(?: (?:do i (?:still )?have(?: to pay)?|are|is|i have|i still have|have i got))?(?: still| coming)?(?: (?:due|up|left|open|unpaid|late|overdue|to pay|to be paid|not paid|coming|upcoming))*(?:,? (?:for |in )?${SPAN})?$`, "i"),
  new RegExp(`^(?:when (?:are|is)|what(?:'s| is)) (?:my |the )?(?:next |upcoming )?${THING}(?: due| coming up)?(?: (?:for )?${SPAN})?$`, "i"), new RegExp(`^(?:(?:show me |list )?(?:my |the |all )*(?:upcoming|unpaid|open|late|overdue)|${THING} due) ?(?:${THING})?(?: ${SPAN})?$`, "i")], DUE_WORD = /\b(?:due|left|open|unpaid|late|overdue|to pay|to be paid|not paid|coming|upcoming|next|when|today|tomorrow|week|month|soon)\b/i;
const PAY_ASK = new RegExp(`^what (?:do i (?:still )?(?:have to|need to|must)|must i|should i) pay ?${SPAN}?$`, "i");
const SUM = [new RegExp(`^(?:how much|what)(?:'s| is| are| do| does| am i| i)?(?: the)?(?: total(?: cost)?| sum)?(?: i| we)?(?: spend(?:ing)?| pay(?:ing)?)?(?: on| for| of| in)? ${MINE}(${BILLS})(?: together| all)?(?: cost(?: me| us)?| come to| add up to| total| run me| altogether| in total)*(?: ${EACH} (?:month|year|week)| monthly| yearly)?(?: altogether| in total| on average)?$`, "i"), new RegExp(`^(?:total|sum|add up|cost) (?:of )?${MINE}(${BILLS})$`, "i")];
const LIST = new RegExp(`^(?:what|which) (?:${MINE}(${BILLS})(?: do i (?:have|pay(?: for)?)| am i paying(?: for)?| i have)|(?:are|is) (?:my |all my |our )(${BILLS}))$`, "i");
/** "When is rent due", before it is written down: what a household pays by the month. "When is my library book due" is no bill. */
const HOUSEHOLD_DUE = /^when(?:'s| is| are| do i (?:have|need) to pay| do i pay) (?:my |the |our )?(rent|mortgage|(?:electric(?:ity)?|power|water|gas|internet|wi-?fi|phone|cable|credit card|trash|sewer)(?: bill)?|(?:car|home|health|life|renters?'?|pet) insurance|(?:car|student) (?:loan|payment)|netflix|hulu|spotify|disney plus)(?: payment)?(?: due)?(?: again| next)?$/i;
const WHEN = [/^when(?:'s| is| are| do(?:es)?) (?:my |the |our |i have to pay (?:my |the )?|i need to pay (?:my |the )?)?(.+?)(?: bill| payment| subscription)?(?: next)?(?: due| renew| come out| up)?(?: next| again)?$/i], COST = [new RegExp(`^how much do (?:i|we) pay(?: (?:${EACH} (?:month|year|week)|monthly|yearly))? for (?:my |the |our )?(.+?)(?: bill| subscription)?(?: (?:${EACH} (?:month|year|week)|monthly|yearly))?$`, "i"), new RegExp(`^how much(?:'s| is| are| do(?:es)?)(?: i pay for)? (?:my |the |our )?(.+?)(?: bill| subscription)?(?: cost(?: me)?)?(?: ${EACH} (?:month|year|week)| monthly| yearly)?$`, "i"), new RegExp(`^what do(?:es)? (?:my |the |our )?(.+?)(?: bill| subscription)? cost(?: me)?(?: ${EACH} (?:month|year|week))?$`, "i")];
const DID = [/^(?:did|have) (?:i|we) (?:already )?(?:pay|paid|payed) (?:for )?(?:my |the |our )?(.+?)(?: yet| already| this month)*$/i, /^(?:is|are) (?:my |the |our )?(.+?) paid(?: yet| already)?$/i];
/** What a household pays by the month: "rent is 1200 on the 1st" is a bill, also with no "every month" in it. */
const HOUSEHOLD = /^(?:rent|mortgage|electric(?:ity)?|power|water|gas|heating|internet|wi-?fi|phone|cell ?phone|cable|trash|garbage|sewer|hoa|day ?care|(?:car|home|health|life|renters?'?|pet|dental) insurance|(?:car|student|home) (?:loan|payment)|insurance|credit card)(?: bill| payment)?$/i;
const ADDED = /^(?:add|put(?: down| in)?|enter|track|write down|log|new) (?:my |our |the )?/i;
const PAIDS = [/^(?:i|we)(?:'ve| have)? (?:just |already |finally )*(?:paid|payed|settled) (?:off )?(?:my |the |our )?(.+?)(?: today| this morning| just now| already)?$/i, /^(?:mark|check|tick)(?: off)? (?:my |the )?(.+?)(?: off)?(?: as)? paid$/i, /^(?:my |the |our )?(.+?)(?: is|'s| are|:|,) (?:now |already )?paid$/i];
const NOTS = [/^(?:i|we)(?: actually)? (?:did not|didn't|have not|haven't)(?: actually| really)? (?:pay|paid) (?:my |the |our )?(.+?)(?: after all| yet)?$/i, /^(?:mark|set) (?:my |the )?(.+?) (?:as )?(?:not paid|unpaid)$/i];
const GONE = [new RegExp(`^(?:remove|delete|drop|take|get rid of|stop tracking) (?:my |the )?(.+?) (?:from|off|out of) (?:my |the )?(?:list of )?${BILLS}(?: list| tracker)?$`, "i"), new RegExp(`^(?:remove|delete|drop|get rid of|stop tracking) (?:my |the )?(.+?) ${THING}$`, "i"), new RegExp(`^(?:remove|delete|drop|get rid of|stop tracking) (?:my |the )?${THING} (?:for |called |named )?(.+)$`, "i"), /^(?:i|we)(?:'ve| have)? (?:just |finally )?cancell?ed (?:my |the |our )?(.+)$/i];
const RISE = new RegExp(`^(?:change |set |update )?(?:my |the |our )?(.+?)(?: bill| subscription)?(?: price)? (?:(?:just |has |have )*(?:went|gone|goes|going) (?:up|down) to|(?:has |have )?(?:increased|risen|rose|dropped|fell|changed) to|is now|now costs|costs now|is going to be|to) (${PAID})(?: now)?$`, "i");
const first = (forms, text) => { for (const form of forms) { const hit = form.exec(text); if (hit) return hit; } return null; };
const spanOf = said => { const text = (said ?? "").toLowerCase(); return /today|now/.test(text) ? "today" : /tomorrow/.test(text) ? "tomorrow" : /next week/.test(text) ? "nextweek" : /week|7|seven/.test(text) ? "week" : /next month/.test(text) ? "nextmonth" : /month|yet/.test(text) ? "month" : "soon"; };
const subs = said => /subscription|membership/i.test(said) && !/bill/i.test(said);

/** @param bills from createBills(), or null where none are known */
export function parseBillRequest(content, bills = null, now = new Date()) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 200 || /\n/.test(raw)) return null;
  const text = raw.replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(START, "").replace(END, ""), plain = text.replace(WISH, ""), list = bills?.list ?? [], home = bills?.home ?? "USD";
  if (NEW.test(plain)) return { do: "new" };
  if (OPEN.test(plain) && /bills|subscriptions|tracker|manager|organi[sz]er|calendar|page|list$/i.test(plain)) return { do: "open" };
  if (PAY_ASK.test(plain) && list.length) return { do: "due", span: spanOf(PAY_ASK.exec(plain)[1]) };
  const due = first(DUE_ASK, plain); if (due && DUE_WORD.test(plain) && /bill|subscription|payment/i.test(plain)) return { do: "due", span: !due[1] && /\bnext (?:bill|payment|subscription)\b/i.test(plain) ? "next" : spanOf(due[1]) };
  const sum = first(SUM, plain); if (sum) return { do: "sum", subs: subs(sum[1]) };
  const all = LIST.exec(plain); if (all) return { do: "sum", subs: subs(all[1] ?? all[2]), list: true };

  const gone = first(GONE, plain); if (gone) { const found = meant(gone[1], list); if (found.length) return { do: "remove", ids: found.map(({ id }) => id) }; if (new RegExp(`\\b${THING}\\b`, "i").test(plain) && /^(?:remove|delete|drop|take|get rid|stop)/i.test(plain)) return null; }
  if (!/^(?:how|why|what|when|which|who|where|is|are|did|have|do|does|should|can|remind|tell)\b/i.test(plain) && !/\?\s*$/.test(raw)) {
    for (const [nr, form] of NAMED.entries()) {
      const hit = form.exec(plain); if (!hit) continue; const [kind, body] = nr < 2 ? [hit[1], hit[2]] : [hit[2], [hit[1], hit[3]].filter(Boolean).join(", ")], often = takeRhythm(kind).every;
      const wish = readBill(often ? `${body} ${{ week: "weekly", fortnight: "biweekly", month: "monthly", quarter: "quarterly", half: "semiannual", year: "yearly" }[often]}` : body, { now, home, auto: subs(kind) }); return wish.name ? { do: "add", ...wish } : null;
    }
    // Said, not ordered: it has to be a price that comes again, with the day it is due, or somebody who has bills here.
    // BILL-ADDED-1: "add rent 1250 due on the 1st". Of other names only with how often it comes, for "add chicken 12 on the 3rd" is no bill.
    const added = ADDED.test(plain) && !/\b(?:calendar|schedule|agenda|planner|lists?|notes?)\b/i.test(plain) ? readBill(plain.replace(ADDED, ""), { now, home }) : null, [there] = added?.name ? meant(added.name, list) : [];
    if (added?.name && added.cents !== null && added.first !== null && ["day", "last"].includes(added.kind) && !added.odd && !NO_BILL.test(added.name) && (there || added.every !== null || HOUSEHOLD.test(added.name) || KNOWN.test(added.name))) return { do: "add", ...added, ...(there ? { name: there.name } : {}) };
    const told = /^(?:my|our|the|i pay|we pay|i'm paying|\p{L}[\p{L}' ]{1,40}? (?:is|costs?|bill)\b)/iu.test(plain) ? readBill(plain, { now, home }) : null;
    if (told?.name && !NO_BILL.test(told.name) && !told.odd && told.cents !== null) {
      const [known] = meant(told.name, list);
      if (known && (told.every ?? known.every) === known.every && told.first === null && /\b(?:is|costs?|pay)\b/i.test(plain) && (told.every || /\bbill\b/i.test(plain))) return { do: "price", ids: [known.id], cents: told.cents, money: told.money };
      if (known && told.first !== null) return { do: "add", ...told, name: known.name };
      if (!known && (told.first !== null && (told.every !== null || (MOVES.test(plain) || HOUSEHOLD.test(told.name) || KNOWN.test(told.name)) && ["day", "last"].includes(told.kind)) || list.length && told.every !== null)) return { do: "add", ...told };
    }
  }
  if (!list.length) return null;
  const about = (forms, act) => { const hit = first(forms, plain), found = hit ? meant(hit[1], list) : []; return found.length ? { do: act, ids: found.map(({ id }) => id) } : null; };
  const rise = RISE.exec(plain); if (rise) { const found = meant(rise[1], list), sum = centsOf(rise[2], home); if (found.length === 1 && sum) return { do: "price", ids: [found[0].id], ...sum }; }
  if (/\b(?:due|renew|next|pay|payment|bill|again|come out)\b/i.test(plain)) { const when = about(WHEN, "when"); if (when) return when; const hit = /\bbill\b/i.test(plain) && /\bdue$/i.test(plain) && first(WHEN, plain); if (hit && nameOf(hit[1])) return { do: "none", name: nameOf(hit[1]) }; }
  const did = about(DID, "did"); if (did) return did;
  const not = about(NOTS, "not"); if (not) return not;
  if (!/\?\s*$/.test(raw)) { const paid = about(PAIDS, "paid"); if (paid) return paid; }
  const cost = about(COST, "cost"); if (cost) return cost;
  // Asked or told about the rent, and the rent is not among the bills: she says so, and how to put it there.
  for (const forms of [DID, PAIDS]) { const hit = first(forms, plain); if (hit && HOUSEHOLD.test(hit[1])) return { do: "none", name: nameOf(hit[1]), household: true }; }
  return null;
}

/** What she says to "when is rent due" when no bill, reminder, event or note of the owner's knows, or "". Her model named a day. */
export function unknownBill(content) {
  const name = HOUSEHOLD_DUE.exec(String(content ?? "").trim().replace(/[‘’]/g, "'").replace(START, "").replace(END, ""))?.[1]?.toLowerCase(); if (!name) return "";
  return `You have not told me yet. Say the price and the day, such as “${name} 50 dollars on the 1st”, and I keep it in your bills.`;
}

/** "Every month" for one of EVERY. */
export const EVERY_WORDS = Object.freeze({ week: "Every week", fortnight: "Every 2 weeks", month: "Every month", quarter: "Every 3 months", half: "Every 6 months", year: "Every year" });
/** The same for any rhythm: "Every 2 months". */
export function everyWords(every) { if (EVERY_WORDS[every]) return EVERY_WORDS[every]; const [unit, many] = every.split("-"); return unit === "months" && many % 12 === 0 ? `Every ${many / 12} years` : `Every ${many} ${unit}`; }
/** Sums of more than one money stand beside each other: "$120.00 + €9.99". */
export const sumText = (sums, locale = "en-US") => sums.map(({ money, cents }) => priceText(cents, money, locale)).join(" + ");
/** Whole cents as a price. Money without cents, such as yen, is rounded to its own coin. */
export function priceText(cents, money, locale = "en-US") { const digits = new Intl.NumberFormat("en-US", { style: "currency", currency: money }).resolvedOptions().maximumFractionDigits; const text = moneyText(BigInt(Math.round(cents * 10 ** (digits - 2))), money, locale);
  // At home a Canadian writes "$12", not "CA$12", and a screen can show "₹", which a PDF from here cannot.
  return money !== home.code ? text : text.replace(/[A-Z]{2,3}\$|[A-Z]{3}\u00a0?/, withSign(home.sign, "")); }

/** The parts her answers are made of: a price, a day, how often, a list that ends with how many more. */
export function tellers(bills, { words = text => text, listed = names => names.join(", "), locale = "en-US" } = {}) {
  const often = bill => { const said = words(everyWords(bill.every)); return said[0].toLocaleLowerCase(locale) + said.slice(1); };
  // Said and translated in one piece, so a long list ends with how many more there are.
  const some = rows => { const shown = []; for (const row of rows) if (shown.join("; ").length + row.length < 210) shown.push(row); else break; const more = rows.length - shown.length; return [...shown, ...(more ? [words(more === 1 ? "1 more bill" : `${more} more bills`)] : [])].join("; "); };
  /** Up to four stand in the sentence; more are a list, one under the other. */
  const all = (head, rows) => (rows.length < 5 ? `${head} ${rows.join("; ")}.` : `${head}\n\n${rows.map(row => `- ${row}`).join("\n")}`);
  const today = bills.today(), price = (cents, money) => priceText(cents, money, locale), sum = sums => sumText(sums, locale), cost = bill => price(bill.cents, bill.money), costAt = (bill, day) => price(bills.settled(bill, day) ? costOn(bill, day) : openOn(bill, day), bill.money), far = day => dateOf(day).getFullYear() !== dateOf(today).getFullYear() && day - today > 60;
  const date = day => dateOf(day).toLocaleDateString(locale, { month: "long", day: "numeric", ...(far(day) && { year: "numeric" }) }), which = ids => ({ open: true, text: `Which one do you mean: ${listed(ids.map(id => bills.find(id).name))}?` });
  const totals = list => [sum(addUp(list.map(bill => ({ money: bill.money, cents: aMonth(bill) })))), sum(addUp(list.map(bill => ({ money: bill.money, cents: aYear(bill) }))))];
  return { often, some, all, price, sum, cost, costAt, date, which, totals };
}

/** What is to be paid between two moments, for "what's due this week": { at, name, cost, late }. What pays itself is not waiting. */
export function billsDue(bills, { from, to }, now, locale = "en-US") {
  if (!bills?.list.length) return []; const today = dayNumber(now), first = Math.max(today, dayNumber(from)), last = dayNumber(new Date(+to - 1)); if (last < today) return [];
  return bills.between(first, last, { late: first === today }).filter(({ paid, bill }) => !paid && !bill.auto).map(({ bill, day, late }) => ({ at: new Date(dateOf(late ? today : day).setHours(0, 0, 0, 0)), name: bill.name, cost: priceText(openOn(bill, day), bill.money, locale), late: !!late }));
}

const KIN = new RegExp(` (?:\\d{1,2}(?:st|nd|rd|th)|${MONTHS.join("|")})$`, "i");
/** Does what was said. @param words turns a text into the owner's language  @returns {{text, open, form, id, ahead}} `form` is what to fill the page's form with */
export function answerBill(wish, bills, { words = text => text, listed = names => names.join(", "), locale = "en-US" } = {}) {
  const { often, all: every, price, sum, cost, costAt, date, which, totals } = tellers(bills, { words, listed, locale }), today = bills.today();
  if (wish.do === "add") {
    const { name, cents, first, auto, whole, turns } = wish, last = wish.until ?? (turns && first !== null ? turnDay({ first, every: wish.every ?? "month" }, turns - 1) : null), there = bills.list.find(bill => bill.name.toLocaleLowerCase() === name.toLocaleLowerCase()); if (there) return { open: true, form: { ...there, ...(cents && { cents, money: wish.money }), ...(first && { first }), ...(wish.every && { every: wish.every }) }, text: `${there.name} is one of your bills already.` };
    if (bills.full) return { open: true, text: `${MOST} bills fit here. Delete one first.` };
    const form = { name, cents, money: wish.money, first, every: wish.every ?? "month", auto, ...(whole && { whole }), ...(last && { until: last }), ...(turns && { turns }) };
    if (wish.odd || cents === null || first === null) return { open: true, form, text: wish.odd ? `How often does this come: ${name}?` : cents === null ? `How much is it, and when is it due: ${name}?` : `When is it due next: ${name}, ${price(cents, wish.money)}?` };
    const bill = bills.add(form); return bill ? { open: true, id: bill.id, text: `Added to your bills: ${bill.name}, ${cost(bill)}, ${often(bill)}. Next on ${date(bills.current(bill))}.${bill.whole ? ` That is your part of ${price(bill.whole, bill.money)}.` : ""}${bill.until ? ` The last one is on ${date(turnsIn(bill, bill.first, bill.until).at(-1) ?? bill.first)}.` : ""}` } : { open: true, form, text: `How much is it, and when is it due: ${name}?` };
  }
  if (wish.do === "new") return { open: true, form: {}, text: "What do you have to pay?" };
  if (!bills.list.length) return { open: true, form: {}, text: "You have no bills here yet. What do you have to pay?" };
  if (wish.do === "open") return { open: true, text: "Here are your bills." };
  if (wish.do === "sum") {
    const list = wish.subs ? bills.list.filter(({ auto }) => auto) : bills.list; if (!list.length) return { open: true, text: "None of your bills pays itself." };
    const [month, year] = totals(list), rows = [...list].sort((a, b) => aYear(b) - aYear(a));
    const all = rows.map(bill => `${bill.name}, ${cost(bill)}, ${often(bill)}`), top = rows.slice(0, 3).map(bill => `${bill.name} (${price(aMonth(bill), bill.money)})`);
    return { open: false, text: `${wish.subs ? "Your subscriptions come to" : "Your bills come to"} ${month} a month, ${year} a year. ${wish.list || rows.length < 4 ? rows.length < 5 ? every("They are:", all) : every("", all) : `The largest, counted by the month: ${listed(top)}.`}` };
  }
  if (wish.do === "none" && wish.household) return { open: false, text: `${wish.name} is not in your bills yet. Say the price and the day, such as “${wish.name.toLowerCase()} 50 dollars on the 1st”, and I keep it there.` };
  if (wish.do === "none") return { open: false, text: `I have no bill written down with this name: ${wish.name}.` };
  if (wish.do === "due" && wish.span === "next") { const [next] = bills.between(today, today + 400, { late: true }).filter(({ paid }) => !paid); return next ? answerBill({ do: "when", ids: [next.bill.id] }, bills, { words, listed, locale }) : { open: true, text: "Here are your bills." }; }
  if (wish.do === "due") {
    const { span } = wish, week = today - (dateOf(today).getDay() + 6) % 7, month = bills.month(span === "nextmonth" ? 1 : 0), [from, to] = { today: [today, today], tomorrow: [today + 1, today + 1], week: [today, week + 6], nextweek: [week + 7, week + 13], month: [today, month.to], nextmonth: [month.from, month.to], soon: [today, today + 30] }[span];
    const rows = bills.between(from, to, { late: from === today }).filter(({ paid }) => !paid); if (!rows.length) return { open: false, text: { today: "Nothing is due today.", tomorrow: "Nothing is due tomorrow.", week: "Nothing more is due this week.", nextweek: "Nothing is due next week.", month: "Nothing more is due this month.", nextmonth: "Nothing is due next month.", soon: "Nothing is due in the next 30 days." }[span] };
    const shown = rows.map(({ bill, day, late }) => `${bill.name}, ${costAt(bill, day)}, ${late ? words("late") : date(day)}`);
    return { open: false, text: every(`${{ today: "Due today", tomorrow: "Due tomorrow", week: "Still to pay this week", nextweek: "Due next week", month: "Still to pay this month", nextmonth: "Due next month", soon: "Due in the next 30 days" }[span]}, ${sum(addUp(rows))}:`, shown) };
  }
  if (wish.ids.length > 1) {
    // "Rent 1st" and "Rent 15th" are one thing on two days: the one that comes first is meant.
    const all = wish.ids.map(bills.find), kin = new Set(all.map(({ name }) => name.replace(/ (?:\d{1,2}(?:st|nd|rd|th)|\p{L}+)$/u, ""))).size === 1 && all.every(({ name }) => KIN.test(name)), soon = [...all].sort((a, b) => bills.current(a) - bills.current(b));
    if (kin && ["when", "paid", "did", "not"].includes(wish.do)) return answerBill({ ...wish, ids: [soon[0].id] }, bills, { words, listed, locale });
    return which(wish.ids);
  }
  const bill = bills.find(wish.ids[0]), { name } = bill, day = bills.current(bill), left = day - today;
  if (wish.do === "when") return { open: false, text: left < 0 ? `${name}, ${costAt(bill, day)}, was due on ${date(day)} and is not marked as paid.` : left === 0 ? `${name}, ${costAt(bill, day)}, is due today.` : left === 1 ? `${name}, ${costAt(bill, day)}, is due tomorrow.` : `${name}, ${costAt(bill, day)}, is due on ${date(day)}, in ${left} days.` };
  if (wish.do === "cost") { const now = costOn(bill, day), once = now === bill.cents ? "" : ` This time it is ${price(now, bill.money)}, due on ${date(day)}.`; return { open: false, text: bill.every === "year" ? `${name} costs ${cost(bill)} a year, which is ${price(aMonth(bill), bill.money)} a month.${once}` : bill.every !== "month" ? `${name} costs ${cost(bill)}, ${often(bill)}. That is ${price(aMonth(bill), bill.money)} a month, ${price(aYear(bill), bill.money)} a year.${once}` : `${name} costs ${cost(bill)}, ${often(bill)}. That is ${price(aYear(bill), bill.money)} a year.${once}` }; }
  // Of one that is split, the price that is said is the whole one.
  if (wish.do === "price" && bill.whole) { const whole = wish.cents, many = Math.round(bill.whole / bill.cents), cents = Math.abs(bill.whole / many - bill.cents) < 1 ? Math.round(whole / many) : Math.round(whole * bill.cents / bill.whole); bills.change(bill.id, { cents, whole }); return { open: false, text: `${name} costs ${price(whole, bill.money)} now, and your part is ${cost(bills.find(bill.id))}.` }; }
  if (wish.do === "price") { const was = aYear(bill); if (bill.cents === wish.cents) return { open: false, text: `${name} is written down with ${cost(bill)} already.` }; bills.change(bill.id, { cents: wish.cents, money: wish.money ?? bill.money }); const now = bills.find(bill.id), by = aYear(now) - was; return { open: false, text: `${name} costs ${cost(now)} now. That is ${price(Math.abs(by), now.money)} ${by > 0 ? "more" : "less"} a year.` }; }
  if (wish.do === "remove") { const year = price(aYear(bill), bill.money); bills.remove(bill.id); return { open: true, text: `Removed from your bills: ${name}. It was ${year} a year. Undo brings it back.` }; }
  if (bill.auto) return { open: false, text: `${name} pays itself, next on ${date(day)}.` };
  const last = [...bill.paid].reverse().find(one => one <= today + 31) ?? 0, done = last && last !== day && day > today;
  if (wish.do === "did") return { open: false, text: done ? `Yes, it is marked as paid: ${name}. Next on ${date(day)}.` : `Not marked as paid yet: ${name}, ${cost(bill)}, due on ${date(day)}.` };
  if (wish.do === "not") { if (last) bills.mark(bill.id, last, false); return { open: false, text: `Not paid: ${name}, ${cost(bill)}, due on ${date(bills.current(bill))}.` }; }
  // A second "I paid the rent" on the same day must not mark the next one.
  if (done && left * rhythmOf(bill.every).year > 240) return { open: false, text: `It is marked as paid already: ${name}. Next on ${date(day)}.` };
  const before = bills.markBefore(bill.id); if (before !== null) return { open: false, text: `Paid: ${name}, ${cost(bill)}, for ${date(before)}. Next on ${date(bills.current(bills.find(bill.id)))}.` };
  bills.mark(bill.id, day, true); return { open: false, text: `Paid: ${name}, ${price(costOn(bill, day), bill.money)}. ${bills.over(bill) ? "That was the last one." : `Next on ${date(bills.current(bill))}.`}` };
}
