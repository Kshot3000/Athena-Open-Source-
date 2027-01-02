/**
 * INVOICE-TALK-1: what is said about invoices that are there already. "Bob paid
 * me", "how much does Bob owe me?", "add $30 for supplies to Bob's invoice",
 * "add 8% tax", "take 10% off", "delete invoice 3", "undo that". Fixed rules, no
 * model, no DOM. A name counts only when an invoice is made out to it, and "it",
 * "he" or a bare "add 8% tax" only right after she spoke of an invoice.
 */
import { RegExp } from "./kept-pattern.mjs";
import { LIMITS, dueDay, isDays, isOpen, lineWritten } from "./invoice-store.mjs";
import { dayText } from "./invoice-layout.mjs";
import { centsOf, gotOf, hasPrice, leftOf, moneyText, numberText, paymentsOf, priceText, sumsOf } from "./invoice-sums.mjs";
import { dayNumber } from "./bills-logic.mjs";
import { takeDue } from "./bills-source.mjs";
import { isFirstName } from "./proper.mjs";
import { NUMBER, capital, numberOf, withoutPeriod } from "./track-words.mjs";

const PAPER = "(?:invoice|bill|estimate|quote|quotation)", DIGITS = "(?=[\\w-]*\\d)[\\w-]+|one|two|three|four|five|six|seven|eight|nine|ten";
const NAMED = new RegExp(`^(?:(?:the|my|our|this|that) )?(?<last>new|newest|last|latest|current)? ?(?<kind>${PAPER})(?: (?:number |no\\.? ?|#)?(?<number>${DIGITS})| (?:for|to|of|from) (?<who>\\D+))?$`, "i"), OWNED = new RegExp(`^(?<who>(?:(?! (?:from|off|on|to|onto|with|at|in|for) ).)+?)(?:'s|s'|') (?<last>last|latest|newest)? ?(?<kind>${PAPER})$`, "i"), HIS = new RegExp(`^(?:his|her|their|its) (?<kind>${PAPER})$`, "i");
const IT = /^(?:it|this|that|this one|that one)$/i, THEY = /^(?:he|she|they|him|her|them)$/i, NOBODY = /^(?:i|we|you|who|what|has|have|did|does|do|is|are|if|when|everyone|everybody|nobody|someone|the|my|a|an|and|of|for|mr|mrs|ms|dr|inc|llc|ltd|company)$/i;
const TAX = "(?:(?:sales|state|city|local) tax(?:es)?|tax(?:es)?|vat|gst|hst|pst)", PERCENT = `(?<rate>${NUMBER}) ?(?:%|percent)`, AWAY = `(?:(?<percent>${NUMBER}) ?(?:%|percent)|(?<cash>[$€£] ?${NUMBER}|${NUMBER} ?(?:dollars?|bucks|euros?|quid|pounds?)))`;
const ON_PAGE = /^(?:an? |the |my |our |his |her |their |some )?(?:\w+ )?(?:notes?|address|logo|picture|photo|image|phone(?: number)?|e?-?mail(?: address)?|signature|terms|due date|bank(?: details| account)?|payment details)(?: (?:saying|that says|:).*)?$/i;
const BUSINESS = /\b(?:care|company|co|llc|inc|ltd|services?|shop|store|studio|cleaning|cleaners|landscaping|plumbing|electric|painting|repairs?|catering|bakery|design|consulting|photography|construction|roofing|and sons?|& sons?)$/i;
const plain = text => String(text).toLowerCase().replace(/[.,]/g, "").replace(/\s+/g, " ").trim(), bare = number => plain(number).replace(/^0+(?=.)/, ""), kindOf = word => /^(?:invoice|bill)$/i.test(word) ? "invoice" : "estimate";
const kept = value => String(Math.round(value * 1e4) / 1e4), figure = said => numberOf(said.replace(/[$€£]|dollars?|bucks|euros?|quid|pounds?/gi, "").trim());

/** Which invoices are meant. null: nothing of ours. { ids }: newest first. { missing }: a number or a name without one. */
function meant(said, { list, about }) {
  const text = said.trim(); if (IT.test(text)) return about ? { ids: [about.id] } : null;
  const his = HIS.exec(text)?.groups; if (his) return about && kindOf(his.kind) === about.kind ? { ids: [about.id] } : null;
  const got = (NAMED.exec(text) ?? OWNED.exec(text))?.groups; if (!got) return null;
  const kind = kindOf(got.kind), of = list.filter(one => one.kind === kind), cut = ids => ({ ids: (got.last && !/^current$/i.test(got.last) ? ids.slice(0, 1) : ids).map(one => one.id), kind });
  if (got.number) { const number = bare(/\d/.test(got.number) ? got.number : String(numberOf(got.number))), same = of.filter(one => bare(one.number) === number), hits = same.length ? same : of.filter(one => bare(/\d+$/.exec(one.number.trim())?.[0] ?? "") === number); return hits.length ? cut(hits) : { missing: got.number, kind, byNumber: true }; }
  if (got.who) { const hits = ofPerson(got.who, of, about); return hits.length ? cut(hits) : { missing: capital(got.who.trim()), kind }; }
  // "The bill" and "the quote" are other things as well.
  if (!/^(?:invoice|estimate)$/i.test(got.kind) && !about) return null;
  return about?.kind === kind && !got.last ? { ids: [about.id], kind } : of.length ? { ...cut(of), loose: true } : null;
}
/** Everything made out to somebody: "Sarah" and "Mrs. Lee" find "Mrs. Sarah Lee" and "Mrs. Lee". */
function ofPerson(said, list, about) {
  const name = plain(said).replace(/^(?:my|our) (?:client|customer|neighbou?r|friend|tenant|student) (?=\S)/, "").replace(/^the (?=\S)/, "");
  if (THEY.test(name)) return about ? list.filter(one => one.to.trim() && plain(one.to) === plain(about.to) || one.id === about.id) : [];
  if (!name || NOBODY.test(name)) return []; const same = list.filter(one => plain(one.to).replace(/^the /, "") === name); return same.length ? same : list.filter(one => ` ${plain(one.to)} `.includes(` ${name} `));
}

/**
 * @param raw the sentence without "please" and the like  @param readWork from invoice-source.mjs
 * @param here.book the store, here.lately she spoke of invoices last, here.about the id of the one she spoke of
 */
export function invoiceTalk(raw, { book, lately = false, about: id = "", readWork, hasCash, signIn, more = false }) {
  const list = book.list, about = lately && list.find(one => one.id === id) || null, here = { list, about }, said = raw.replace(/^(?:(?:can|could|would|will) (?:you|we|i)(?: please)? |(?:i|we)(?:'d like| would like| want| need)(?: you)? to |let's |please |also |and |then |now )+/i, "");
  const of = text => meant(text, here), person = text => ofPerson(text, list.filter(one => one.kind === "invoice"), about).map(one => one.id), use = (wish, found) => !found ? null : found.missing ? { ...wish, do: "missing", kind: found.kind, missing: found.missing, byNumber: !!found.byNumber } : { ...wish, ids: found.ids, loose: !!found.loose };
  /** One end of the sentence may name the invoice; without that it is the one just spoken of. */
  const target = (wish, text) => text ? use(wish, of(text)) : about ? { ...wish, ids: [about.id] } : null;
  let hit;
  if (lately && /^(?:undo(?: (?:that|it|this))?|take (?:that|it) back|put (?:it|that) back|bring (?:it|that) back|never ?mind that)$/i.test(said)) return { do: "undo", about: about?.id };

  // ── Asked ──
  if ((hit = /^(?:how much|what) (?:does|do) (.+?) (?:still )?owe(?: me| us)?(?: (?:right )?now)?$/i.exec(said) ?? /^(?:does|do) (.+?) (?:still )?owe (?:me|us)(?: (?:any(?:thing| money)|money))?$/i.exec(said))) { const ids = person(hit[1]); return ids.length ? { do: "owes", ids } : null; }
  if ((hit = /^(?:has|have|did) (.+?) (?:already |ever |finally )?(?:paid|pay|settled?)(?: (?:me|us))?(?: (?:his|her|their|the|its|my) (?:invoice|bill))?(?: yet| already)?$/i.exec(said))) { const ids = person(hit[1]); return ids.length ? { do: "owes", ids, did: true } : /(?:invoice)/i.test(said) && !NOBODY.test(hit[1]) && !THEY.test(hit[1]) ? { do: "missing", kind: "invoice", missing: capital(hit[1]) } : null; }
  if ((hit = /^when (?:did|has) (.+?) last (?:pay|paid)(?: (?:me|us))?$/i.exec(said) ?? /^when was the last time (?:that )?(.+?) paid(?: (?:me|us))?$/i.exec(said))) { const ids = person(hit[1]); return ids.length ? { do: "lastpaid", ids } : null; }
  if (/^(?:who(?:'s| is| are)|which (?:customer|client) is) (?:my |our )?(?:best|biggest|top|largest) (?:paying )?(?:customer|client)s?$/i.test(said) && list.some(one => one.kind === "invoice")) return { do: "best" };
  if (list.some(one => one.kind === "invoice") && (hit = /^(?:what(?:'s| is| was) |how much (?:is|was) )?(?:my |our )(?:total )?(?:income|earnings|revenue|sales)( .+)?$/i.exec(said))) { const { rest, period } = withoutPeriod((hit[1] ?? "").replace(/^ for (?=(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))/i, " in ").replace(/^ for /i, " "), new Date(`${book.today}T12:00:00`)); return rest.trim() ? null : { do: "sum", ids: null, period, paid: true, made: true }; }
  if ((hit = /^when (?:did|have) (?:i|we) last (?:invoiced?|billed?|sent? (?:an )?invoice to|write an invoice (?:for|to)) (.+)$/i.exec(said) ?? /^when was (?:my|the|our) last invoice (?:to|for) (.+)$/i.exec(said))) { const ids = person(hit[1]); return ids.length ? { do: "lastsent", ids } : null; }
  if ((hit = /^what(?:'s| is| was) (?:my|our|the) (?:very )?(first|oldest|latest|newest|last|biggest|largest|smallest) (?:unpaid )?invoice(?: ever)?$/i.exec(said)) && list.some(one => one.kind === "invoice")) { const open = list.filter(one => one.kind === "invoice" && (!/unpaid/i.test(said) || isOpen(one))), big = /^(?:big|larg|small)/i.test(hit[1]), up = /^(?:first|oldest|small)/i.test(hit[1]), pool = big ? open.filter(hasPrice) : open, by = (a, b) => big ? a.money !== b.money ? 0 : sumsOf(a).total < sumsOf(b).total ? -1 : sumsOf(a).total > sumsOf(b).total ? 1 : 0 : a.date.localeCompare(b.date) || a.number.localeCompare(b.number, undefined, { numeric: true }), sorted = [...pool].sort(by); return sorted.length ? { do: "oneof", ids: [(up ? sorted[0] : sorted.at(-1)).id] } : null; }
  if (/^(?:(?:what(?:'s| is)|how much is) )?(?:the )?(?:total|sum) (?:of|for|on) (?:all )?(?:of )?(?:my |our |the )?(?:unpaid|open|outstanding) invoices$|^how much (?:are|is) (?:all )?(?:of )?(?:my |our |the )?(?:unpaid|open|outstanding) invoices(?: worth| in all| in total| together)?$/i.test(said)) return { do: "unpaidsum" };
  if ((hit = /^(?:is|was|has) (.+?) (?:been )?(?:paid|settled)(?: (?:yet|already))?$/i.exec(said))) return use({ do: "owes", did: true }, of(hit[1]));
  if ((hit = /^when (?:is|was) (.+?) due$/i.exec(said))) return use({ do: "owes" }, of(hit[1]));
  if ((hit = /^when (?:does|do) (.+?) (?:have|need) to pay(?: me)?(?: by)?$/i.exec(said))) { const ids = person(hit[1]); return ids.length ? { do: "owes", ids } : null; }
  if (/^(?:is any(?:one|body|thing) late|who(?:'s| is) (?:late|behind|overdue)(?: (?:on|with) (?:their|my) (?:payments?|invoices?))?|(?:which|what) (?:invoices|ones) are (?:late|overdue)|are any (?:of my )?invoices (?:late|overdue)|(?:show(?: me)? )?(?:my |the )?(?:late|overdue) invoices)$/i.test(said) && (lately || /invoice/i.test(said))) return { do: "late" };
  // "How much did I make this month": the invoices know, where there are any.
  if (list.some(one => one.kind === "invoice") && (hit = /^(?:how much|what)(?: money)? (?:have|did) (?:i|we) (?:make|made|earn(?:ed)?|bring in|brought in)( (?:this|last|in|so far).*)?$/i.exec(said))) { const { rest, period } = withoutPeriod(` ${hit[1] ?? ""}`.trim() ? ` ${hit[1].trim()}` : "", new Date(`${book.today}T12:00:00`)); return rest.trim() ? null : { do: "sum", ids: null, period, paid: true, made: true }; }
  if ((hit = /^how many (invoices|estimates|quotes) (?:have|did|do) (?:i|we) (?:made?|make|write|written|wrote|sen[dt]|have|got|done?)(?: open| out there)?( .+)?$/i.exec(said))) { const { rest, period } = withoutPeriod(hit[2] ?? "", new Date(`${book.today}T12:00:00`)); return rest.trim() ? null : { do: "count", kind: /^inv/i.test(hit[1]) ? "invoice" : "estimate", period }; }
  if ((hit = /^(?:what(?:'s| is| was) )?(?:my |the )?(?:invoice total|total (?:of (?:my |all )*invoices|invoiced)|invoices? total)( .+)?$/i.exec(said))) { const { rest, period } = withoutPeriod(hit[1] ?? "", new Date(`${book.today}T12:00:00`)); return rest.trim() ? null : { do: "sum", ids: null, period, paid: false }; }
  if ((hit = /^(?:how much|what)(?: money)? (?:have|has|had|did|do) (?:i|we) (?:invoiced?|bill(?:ed)?|charged?)(?= |$)(.*)$/i.exec(said) ?? /^(?:how much|what)(?: money)? (?:have|did) (?:i|we) (?:make|made|earn(?:ed)?|get|got(?:ten)?|been paid)( .*)?(?: from| with| on) (?:my )?invoices(?<after>.*)$/i.exec(said) ?? /^(?:how much|what)(?: money)? (?:has|have|did) (?<payer>.+?) (?:paid|pay) (?:me|us)(?<paidrest>.*)$/i.exec(said))) {
    const { payer, paidrest = "", after = "" } = hit.groups ?? {}, { rest, period } = withoutPeriod(` ${payer ? "" : hit[1] ?? ""}${paidrest}${after}`.trimEnd(), new Date(`${book.today}T12:00:00`)), who = payer ?? rest.trim().replace(/^(?:to |for )/i, ""); if (payer && rest.trim()) return null;
    const ids = who ? person(who) : null; if (who && !ids.length) return null; return { do: "sum", ids, period, paid: !!payer || hit.groups?.after !== undefined };
  }
  if ((hit = /^(?:how much (?:is|was)|what does|what(?:'s| is) on|what(?:'s| is) the total (?:of|on)) (.+?)(?: (?:come to|for|cost|in all|in total))?$/i.exec(said))) { const found = of(hit[1]); return found?.ids ? { do: "tell", ...found } : null; }

  if (about && /^(?:so |and )?(?:(?:what(?:'s| is) )?(?:the |my )?(?:new |grand |full )?(?:total|sum|balance)|how much (?:is|does|will|would) (?:that|it|this|everything)(?: all)?(?: (?:be|come to|make|cost))?)(?: (?:now|in all|in total|altogether|so far))*$/i.test(said)) return { do: "tell", ids: [about.id] };
  if (about && /^(?:send|e-?mail|text|mail|forward) (?:(?:it|this|that|the (?:invoice|estimate|quote|bill))(?: (?:over|off))?(?: to .+)?|(?:him|her|them) (?:it|this|that|the (?:invoice|estimate|quote|bill)))$/i.test(said)) return { do: "send", ids: [about.id] };
  // "Email my invoice to Ann", with no word about it before: the last one for Ann, or the last one there is.
  if ((hit = /^(?:send|e-?mail|text|mail|forward) (?:me )?(?:my |the |an? )(?:last |latest |new )?(?:invoice|estimate)(?: (?:to|for) (.{2,40}))?$/i.exec(said))) { const ids = hit[1] ? person(hit[1]) : [], one = list.find(each => ids.includes(each.id)) ?? list[0]; if (one) return { do: "send", ids: [one.id] }; }

  // ── Paid or not ──
  if ((hit = /^(.+?) (?:has |have |just |finally |already |now )*paid(?: (?:me|us))?(?: (.+?))?(?: (?:today|now|already|in full|just now))?$/i.exec(said)) && !/^(?:i|we|you)(?:'ve)?$/i.test(hit[1])) {
    const who = hit[1].replace(/'(?:s|ve)$/i, ""), what = (hit[2] ?? "").replace(/^(?:for )?(?:his|her|their|the|its|my) (?:invoice|bill)$|^in full$/i, ""), money = new RegExp(`^(?:the |his |her |their )?([$€£]? ?${NUMBER})(?: (?:dollars?|bucks|euros?|quid|pounds?))?(?: (?:for|on) (?:his|her|their|the) (?:invoice|bill))?$`, "i").exec(what), every = /^(?:everything|it all|all of it|both|both invoices|(?:all|both)(?: of)? (?:his|her|their|the) (?:invoices|bills)|(?:his|her|their) (?:invoices|bills))$/i.test(what), numbered = /invoice/i.test(what) ? of(what) : null;
    if (numbered?.ids && person(who).length) return { do: "paid", ids: numbered.ids }; const ids = person(who); if (ids.length && (!what || money || every)) return { do: "paid", ids, ...(money && { sum: figure(money[1]) }), every };
  }
  if ((hit = /^(.+?)(?:'s| is| was| got| has been| gets)(?: now| already| finally)? (?:paid|settled)(?: (?:now|in full))?$/i.exec(said))) { const found = of(hit[1]); if (found) return use({ do: "paid" }, found); }
  if ((hit = /^(?:mark|set|count) (.+?)(?: as| to)? (paid|unpaid|not paid|open|settled)(?: (?:again|now))?$/i.exec(said))) { const found = of(hit[1].replace(/ as$/i, "")); if (found) return use({ do: /^(?:paid|settled)$/i.test(hit[2]) ? "paid" : "unpaid" }, found); }
  if ((hit = /^(?:i|we) (?:just |finally )?(?:got|received|have|got paid) (?:(?:the |my )?(?:money|payment|check|cheque) |paid )?(?:from|by) (.+)$/i.exec(said))) { const ids = person(hit[1]); if (ids.length) return { do: "paid", ids }; }
  if ((hit = /^(.+?) (?:hasn't|haven't|has not|have not|didn't|did not|never)(?: actually| really)? (?:paid|pay)(?: (?:me|us))?(?: (?:his|her|their|the) (?:invoice|bill))?(?: yet)?$/i.exec(said))) { const ids = person(hit[1]); if (ids.length) return { do: "unpaid", ids }; }

  // ── The whole paper ──
  if ((hit = /^(?:turn|make|change|convert) (.+?) (?:in(?:to)?|to) (?:an? |the )?(?:real |proper )?invoice$/i.exec(said) ?? /^(?:make|create|write)(?: me)? an? invoice (?:from|out of|based on) (.+)$/i.exec(said) ?? /^make (.+?) an invoice$/i.exec(said))) { const found = of(hit[1]); if (found && (found.kind === "estimate" || IT.test(hit[1]))) return use({ do: "bill" }, found); }
  if ((hit = /^(?:delete|remove|cancel|discard|trash|void|throw away|get rid of) (.+)$/i.exec(said))) { const found = of(hit[1]); if (found) return use({ do: "delete" }, found); }
  if ((hit = /^(?:open|show(?: me)?|see|view|pull up|bring up|look at|go to|read(?: me)?) (.+)$/i.exec(said))) { const found = of(hit[1]); if (found) return found.ids ? { do: "open", ...found } : found.byNumber ? use({}, found) : null; const all = new RegExp(`^(?:(.+?)(?:'s|s'|') |(?=(?:the |all )?invoices ))(?:the |all )?invoices(?: (?:for|to) (.+))?$`, "i").exec(hit[1]), ids = all ? person(all[1] ?? all[2] ?? "") : []; if (ids.length) return ids.length > 1 ? { do: "list" } : { do: "open", ids }; }
  if ((hit = /^(?:save|download|export)(?: (?!as )(.+?))?(?: (?:as|to|in) (?:an? )?pdf)?$/i.exec(said)) && (hit[1] || /pdf$/i.test(said))) { const found = target({ do: "save" }, hit[1] && !/^(?:the |a )?pdf$/i.test(hit[1]) ? hit[1] : ""); if (found?.ids) return found; }

  // ── What stands on it ──
  if ((hit = new RegExp(`^(?:add|charge|put|include|use|with|plus|apply|set)(?: on)? (?:an? )?${PERCENT} (?:of )?(?<name>${TAX})(?: (?:to|on|for) (?<on>.+))?$|^(?:(?:add|set|make|change|charge|put|include) )?(?:the |a )?(?<name2>${TAX})(?: rate)?(?: (?:on|of|for|to) (?<on2>(?!\\d).+?))?(?: (?:to|at|of|is))? ${PERCENT.replace("rate", "rate2")}$`, "i").exec(said))) { const { rate, rate2, name, name2, on, on2 } = hit.groups; return target({ do: "tax", rate: kept(numberOf(rate ?? rate2)), name: name ?? name2 }, on ?? on2); }
  if ((hit = new RegExp(`^(?:remove|delete|drop|take off|take out|take|leave out|no) (?:the |any )?${TAX}(?: (?:off|out))?(?: ?(?:from|on|for|of|off) (?<on>.+))?$`, "i").exec(said))) return target({ do: "tax", rate: "" }, hit.groups.on);
  if ((hit = new RegExp(`^(?:add|charge|put|include) (?:the |some )?${TAX}(?: (?:to|on|for) (?<on>.+))?$`, "i").exec(said))) return target({ do: "howtax" }, hit.groups.on);
  if ((hit = new RegExp(`^(?:take|knock)(?: off)? ${AWAY}(?: off)?(?: (?:(?:of|from|for|on) )?(?<on>.+))?$`, "i").exec(said) ?? new RegExp(`^(?:add|apply|put|give)(?: on)? (?:an? )?(?:discount of ${AWAY}|${AWAY.replace("<percent>", "<percent2>").replace("<cash>", "<cash2>")} discount)(?: (?:to|on|for|off) (?<on>.+))?$`, "i").exec(said) ?? new RegExp(`^give (?<who>.+?) (?:an? )?${AWAY} (?:discount|off)$`, "i").exec(said) ?? new RegExp(`^${AWAY} off(?: (?:of |for |on )?(?<on>.+))?$`, "i").exec(said)
    // "Take 20 off", right under an invoice: dollars, as long as there is that much on it.
    ?? (about && sumsOf(about).total > 0 ? new RegExp(`^(?:take|knock|give) (?:(?:him|her|them|off) )?(?<cash>${NUMBER}) off$|^(?:take|knock) off (?<cash2>${NUMBER})$`, "i").exec(said) : null))) {
    const { percent, percent2, cash, cash2, on, who } = hit.groups, wish = { do: "discount", ...(percent ?? percent2 ? { percent: numberOf(percent ?? percent2) } : { cash: figure(cash ?? cash2), sign: signIn(cash ?? cash2) }) }, ids = who ? person(who) : [];
    return who ? ids.length ? { ...wish, ids } : null : target(wish, on);
  }
  if ((hit = /^(?:(?:make|set) (?<on>.+?) due|(?:it|that)(?:'s| is) due|due) (?:(?:in|within|after) (?<days>.+?)|(?<now>on receipt|right away|at once|now|immediately|today))$/i.exec(said) ?? /^give (?<who>.+?) (?<days>\S+(?: \S+)?)(?: to pay(?: (?:it|me))?)$/i.exec(said))) {
    const { on, days, now, who } = hit.groups, long = /^(.+?) (day|week|month)s?$/i.exec(days ?? ""), many = now ? 0 : long ? numberOf(long[1]) * { day: 1, week: 7, month: 30 }[long[2].toLowerCase()] : NaN; if (Number.isNaN(many)) return null;
    const ids = who ? person(who) : []; return who ? ids.length ? { do: "days", days: many, ids } : null : target({ do: "days", days: many }, on);
  }
  if (about && (hit = /^(?:no,? )?(?:make it out to|(?:it|that|this)(?:'s| is) (?:made out )?(?:for|to)|make it for|(?:change|set) the (?:name|client|customer) to) (\p{Lu}[^\d$€£]{0,60}?)(?:,? not .+)?$/u.exec(said))) return { do: "name", ids: [about.id], to: hit[1].trim() };
  // The same typed small: "it's for john smith", "change the name to john smith", "change john to john smith".
  if (about && (hit = /^(?:no,? )?(?:(?<sure>(?:change|set) the (?:name|client|customer) to)|(?:make it out to|(?:it|that|this)(?:'s| is) (?:made out )?(?:for|to)|make it for)|(?:change|correct|fix) (?<old>.+?) to) (?<to>\p{L}[\p{L}.'& -]{1,60}?)$/iu.exec(said)) && (!hit.groups.old || plain(about.to) && plain(about.to).split(" ").includes(plain(hit.groups.old).split(" ")[0]) && !lineAt(about, hit.groups.old).length)) {
    const { sure, old, to } = hit.groups; if ((sure || old || isFirstName(to.split(" ")[0])) && !/^(?:an? |the )?(?:invoice|estimate|quote|bill)$/i.test(to)) return { do: "name", ids: [about.id], to: /\p{Lu}/u.test(to) ? to : to.replace(/(?<![\p{L}'])\p{L}/gu, one => one.toUpperCase()) };
  }
  if (about && (hit = /^(?:add|put|write|include) (?:an? |the |this |my )?note(?: (?:on|to|at the bottom of) (?:it|that|the (?:invoice|estimate|bill)))?(?:(?: saying| that says| to say| which says|:|,)+)? (?!(?:to|on|for) (?:my|the|our)\b|(?:that|about|to) )(.{3,300})$/i.exec(said))) return { do: "note", ids: [about.id], note: hit[1].replace(/^["“]|["”]$/g, "") };
  if (about && (hit = /^(?:add |put |his |her |their |the |client's |customer's |set the )+(?:(phone number|phone|number|email address|e-?mail|address)) (?:is |as |to |: ?)?(.{5,120})$/i.exec(said)) && (/\d/.test(hit[2]) || /@/.test(hit[2])) && !/^(?:the |set the )+number/i.test(said)) return { do: "reach", ids: [about.id], reach: hit[2] };
  if (about && (hit = /^(?:change|set|make) (?:the |its )?(?:invoice |estimate )?number (?:to |as )?(?:no\.? ?|#)?([\w-]*\d[\w-]{0,18})$/i.exec(said))) return { do: "number", ids: [about.id], number: hit[1] };
  if (about && /^(?:make|turn|change|convert) (?:it|that|this|the invoice) (?:in)?(?:to )?(?:an? )?(?:estimate|quote|quotation)(?: instead)?$/i.test(said)) return { do: "quote", ids: [about.id] };
  if (about && (hit = /^(?:(?:change|set|move|make) (?:the |its )?due(?: date)?(?: to| on| for|:)?|(?:it|that)(?:'s| is| should be) due(?: on| by)?|(?:the |its )?due date is|make it due(?: on| by)?) (.{3,30})$/i.exec(said))) { const due = takeDue(hit[1], new Date(`${book.today}T12:00:00`)); if (due.first !== null && !due.rest.replace(/\b(?:on|by|the|next|this)\b|\s/gi, "")) return { do: "days", days: due.first + (/day$/i.test(hit[1]) && !/today$/i.test(hit[1]) && due.first === dayNumber(new Date(`${book.today}T12:00:00`)) ? 7 : 0) - dayNumber(new Date(`${about.date}T12:00:00`)), ids: [about.id], on: true }; }
  // INVOICE-FROM-1: whose invoice it is. The owner's own name goes under a business that stands there already.
  if (about && (hit = /^(?:no,? )?(?:(?:(?:it|this|that)(?:'s| is| comes)|the (?:invoice|estimate|quote|bill) (?:is|comes)|make it|put|say) (?:made out |written )?from|(?:my|our|the) (?:business|company|shop|firm|store) is(?<called> called| named)?|(?:my|our|the) (?:business|company|shop|firm|store)(?:'s)? name is|(?:the )?sender is|(?<own>my (?:full )?name is)) (?<from>\p{L}[^$€£]{1,60}?)$/iu.exec(said))) {
    const { called, own, from } = hit.groups, there = plain(about.from), sure = called || own || /name is /i.test(hit[0]); if ((sure || /^\p{Lu}/u.test(from) || BUSINESS.test(from)) && !/^(?:not|my|me|you|us|very|really)\b/i.test(from) ) return { do: "from", ids: [about.id], under: !!own && !!there && !` ${plain(from)} `.includes(` ${there} `), from: /\p{Lu}/u.test(from) ? from : from.replace(/(?<![\p{L}'])\p{L}/gu, one => one.toUpperCase()) };
  }
  if ((hit = /^(?:add|put|include|charge(?: (?:him|her|them)(?: for)?)?|throw in|plus)(?: on)? (?:(?:a |an )?(?:new |another |extra )?line(?: item)?(?: (?:for|with|of|saying))?:? )?(.+)$/i.exec(said))) {
    // "Add 25 for gas" names a price: a line has one, and nobody counts gas.
    const flat = new RegExp(`^(${NUMBER}) (?:more )?(?:for|in) (?=\\p{L})`, "iu").exec(hit[1]);
    let work = about && flat ? `$${flat[1]} for ${hit[1].slice(flat[0].length)}` : hit[1], found = null, on = /^(?:to|on|onto) (.+?)(?:: ?| (?=[$€£\d]|for ))(.+)$/i.exec(work); if (on && (found = of(on[1]))) work = on[2].replace(/^for /i, "");
    // "to" may stand in the work as well, so the last one that names an invoice counts.
    if (!found) for (const cut of [...work.matchAll(/ (?:to|on|onto|in|for) /gi)].reverse()) { found = of(work.slice(cut.index + cut[0].length)); if (found) { work = work.slice(0, cut.index); break; } }
    if (found?.missing) return use({}, found); if (ON_PAGE.test(work)) return found || about ? { do: "page", ids: found?.ids ?? [about.id] } : null;
    const lines = readWork(work.replace(/,$/, "")), sign = flat ? "" : signIn(work), whole = lines.length && lines.every(line => line.each);
    if (found) return { do: "add", ids: found.ids, loose: !!found.loose, lines, sign }; if (about && whole && (hasCash(work) || /\bat \d+(?:\.\d+)? (?:each|apiece|a ?piece|(?:an?|per) (?:hour|day|week|month|night|foot|pound|yard|box|bag|person|room))\b|\bat \d+\.\d\d\b/i.test(work)) && !/ to (?:my|our|the) /i.test(` ${work} `)) return { do: "add", ids: [about.id], lines, sign };
  }
  if ((hit = /^(?:take|remove|delete|leave|drop) (?:out |off )?(.+?)(?: (?:off|from|out)(?: of)?(?: (.+))?)?$/i.exec(said))) {
    const found = hit[2] ? of(hit[2]) : about ? { ids: [about.id] } : null; if (found?.missing) return use({}, found);
    if (found) { const one = list.find(other => other.id === found.ids[0]), at = lineAt(one, hit[1]); if (hit[2] || at.length === 1) return { do: "less", ids: [one.id], what: hit[1], at }; }
  }
  if (about && (hit = new RegExp(`^(?:no,? )?(?:(?:change|make|set) (?:the )?(?<what>.+?)(?: to| at)?|(?:no|actually),?) (?<cash>[$€£] ?${NUMBER}|${NUMBER} ?(?:dollars?|bucks|euros?|quid|pounds?))(?: (?:each|an hour|per \\w+|a (?:day|week|month|night|piece)|apiece))?$|^(?:no,? )?(?:change|make|set) (?:the )?(?<what2>.+?)(?: to)? (?<many>${NUMBER})(?: (?:hours?|hrs?|days?|weeks?|months?|nights?))?$|^(?:no|actually),? (?<many2>${NUMBER}) (?:hours?|hrs?|days?|weeks?|months?|nights?)$`, "i").exec(said))) {
    const { cash, what, what2, many2, many = many2 } = hit.groups, named = (what ?? what2 ?? "it").replace(/ (?:price|rate|cost|hours|days|quantity|amount)$/i, ""), at = /^(?:it|that|this|price|rate|cost|hours|days|quantity|amount|number)$/i.test(named) ? about.lines.map((line, n) => line.each && !line.each.startsWith("-") ? n : -1).filter(n => n >= 0) : lineAt(about, named);
    if (at.length) return { do: "set", ids: [about.id], at, ...(cash ? { each: kept(figure(cash)), sign: signIn(cash) }
      // "Make it 250", under one thing for $200, is the price: nobody mows a lawn 250 times. "Make it 3" is how many.
      : /(?: |^)(?:price|rate|cost)$/i.test((what2 ?? "").trim()) ? { each: kept(numberOf(many)), sign: "" }
      : /\d$/.test(said) && !/ (?:hours?|days?|weeks?|months?|nights?|quantity|number)$/i.test((what2 ?? "").trim()) && at.length === 1 && /^1?$/.test(about.lines[at[0]].many ?? "") && numberOf(many) >= (/^(?:it|that|this)$/i.test(named) ? 20 : Math.max(2, Math.min(10, numberOf(about.lines[at[0]].each) / 4 || 2))) ? { each: kept(numberOf(many)), sign: "" } : { many: kept(numberOf(many)) }) };
  }
  // "3 hours at 50 dollars", right after an invoice that is still empty: that is what goes on it.
  if (about && (more || !about.lines.some(lineWritten)) && said.length < 160 && hasCash(said) && !/^(?:what|how|why|is|are|if|when|who|can|i|we|remind|log|convert|set)\b/i.test(said)) { const lines = readWork(said.replace(/^(?:it's |it is |that's )?(?:for )?/i, "")); if (lines.length && lines.every(line => line.each)) return { do: "add", ids: [about.id], lines, sign: signIn(said) }; }
  return null;
}
/** The lines of an invoice that hold these words. */
function lineAt(one, said) {
  if (/^(?:the )?last (?:line|one|item|thing)$/i.test(said)) return one.lines.map((line, at) => lineWritten(line) ? at : -1).filter(at => at >= 0).slice(-1);
  const words = plain(said).replace(/^(?:the|my|a|an|some) /, "").split(" "); return one.lines.map((line, at) => words.every(word => ` ${plain(line.what)}`.includes(` ${word}`)) ? at : -1).filter(at => at >= 0);
}

/** Does what was said. @returns { text, way?, made?, still?: no page needed, about?: the id she spoke of, save? } */
export function answerTalk(wish, book, { locale = "en-US", words = text => text, listed = names => names.join(", "), fromName = "", moneyFor, opened, owed, due = owed }) {
  const found = (wish.ids ?? []).map(id => book.find(id)).filter(Boolean), day = when => dayText(when, locale), cash = one => moneyText(sumsOf(one).total, one.money, locale), called = one => one.to.trim() || words(`${one.kind} ${one.number.trim()}`.trim()), numbered = one => one.to.trim() ? `${one.number.trim()} (${one.to.trim()})` : one.number.trim();
  const still = (text, one = null) => ({ text, still: true, about: one?.id ?? "" }), which = list => ({ text: `Which one do you mean: ${listed(list.slice(0, 6).map(numbered))}?`, still: true, about: "" });
  const part = (sum, one) => moneyText(sum, one.money, locale);
  const sum = one => hasPrice(one) ? ` It comes to ${cash(one)} now${sumsOf(one).tax ? ", with tax" : ""}.` : "", status = one => one.kind === "estimate" ? opened(one) : one.paid ? `Yes, marked as paid on ${day(one.paid)}: ${called(one)}, ${cash(one)}.` : gotOf(one) > 0n ? `${capital(called(one))} paid ${part(gotOf(one), one)} of ${cash(one)}. ${part(leftOf(one), one)} is left, ${book.isLate(one) ? "and it was" : ""} due on ${day(dueDay(one))}.`.replace("  ", " ") : !hasPrice(one) ? `${capital(called(one))}: there is no price on it yet. It is due on ${day(dueDay(one))}.` : book.isLate(one) ? `Not paid yet: ${called(one)}, ${cash(one)}. It was due on ${day(dueDay(one))}.` : `Not paid yet: ${called(one)}, ${cash(one)}, due on ${day(dueDay(one))}.`;
  const change = (one, fields) => { book.act(() => { book.pick(one.id); book.change(fields); }); return book.find(one.id); }, open = found.filter(isOpen);
  /** So much came in of it. */
  function partly(one, sum) {
    const made = change(one, { got: [...one.got ?? [], { on: book.today, sum: kept(sum) }] }), all = made.got.length > 1 ? ` In all that is ${part(gotOf(made), made)} of ${cash(made)}.` : ` It is part of ${cash(made)}.`;
    return still(`Written down: ${one.to.trim() ? `${one.to.trim()} paid ` : ""}${part(BigInt(Math.round(sum * 10 ** centsOf(one.money))), one)}${one.to.trim() ? "" : " is paid"}.${all} ${part(leftOf(made), made)} is left, and the page says so.`, one);
  }
  switch (wish.do) {
    case "undo": { const last = book.taken, back = book.undo(); return back === null ? still("There is nothing to take back.", book.find(wish.about)) : back === false ? still("It was changed on the page since then, so I left it as it is.", book.find(wish.about)) : back && last.has(back) ? still(`Taken back. ${status(book.find(back))}`, book.find(back)) : still("Taken back."); }
    case "missing": return still(`There is no ${wish.kind}${wish.byNumber ? "" : " for"} ${wish.missing}.`);
    case "list": return { text: "Here are your invoices.", way: "all" };
    case "best": {
      const sums = new Map(); for (const one of book.list) if (one.kind === "invoice" && one.to.trim() && hasPrice(one)) { const key = `${plain(one.to)} ${one.money}`; sums.set(key, [...sums.get(key) ?? [], one]); }
      const rows = [...sums.values()].map(list => ({ list, sum: list.reduce((all, one) => all + sumsOf(one).total, 0n) })).sort((a, b) => a.sum < b.sum ? 1 : a.sum > b.sum ? -1 : 0); if (!rows.length) return still("No invoice has a name and a price on it yet.");
      const [top, next] = rows, each = ({ list }) => `${list[0].to.trim()}, ${owed(list)} on ${list.length} ${list.length === 1 ? "invoice" : "invoices"}`; return still(`By what you invoiced: ${each(top)}.${next ? ` Then ${each(next)}.` : ""}`);
    }
    case "unpaidsum": { const left = book.unpaid; return still(!left.length ? "Every invoice is paid." : `${left.length} ${left.length === 1 ? "invoice is" : "invoices are"} unpaid: ${due(left)}.`); }
    case "late": { const late = book.unpaid.filter(book.isLate); return !late.length ? still("No invoice is late.") : late.length === 1 ? still(status(late[0]), late[0]) : still(`${late.length} invoices are late: ${due(late)}. ${they(late, { book, cash: one => part(leftOf(one), one), called, words })}`); }
    case "count": {
      const { period } = wish, part = book.list.filter(one => one.kind === wish.kind && (!period || (at => at >= period.from && at < period.to)(new Date(`${one.date}T12:00:00`).getTime()))), over = words(period?.words ?? "in all"), names = wish.kind === "invoice" ? ["invoice", "invoices"] : ["estimate", "estimates"];
      return still(!part.length ? `No ${names[1]} ${over}.` : `${part.length} ${names[part.length === 1 ? 0 : 1]} ${over}: ${owed(part)}.`, part.length === 1 ? part[0] : undefined);
    }
    case "sum": {
      const { period } = wish, inside = when => { const at = new Date(`${when}T12:00:00`).getTime(); return !period || at >= period.from && at < period.to; }, all = (wish.ids ? found : book.list).filter(one => one.kind === "invoice"), came = wish.paid ? all.flatMap(one => paymentsOf(one).filter(({ on }) => inside(on)).map(each => ({ ...each, one }))) : [], part = wish.paid ? [...new Set(came.map(({ one }) => one))] : all.filter(one => inside(one.date)), paidIn = () => owed(part, one => came.filter(each => each.one === one).reduce((total, { sum }) => total + sum, 0n)), halfway = came.some(({ one }) => !one.paid) ? " That counts what was paid of an invoice so far." : "", over = words(period?.words ?? "in all"), who = wish.ids && new Set(all.map(one => plain(one.to))).size === 1 ? all[0].to.trim() : "";
      if (!part.length) return still(wish.paid ? who ? `Nothing is marked as paid for ${who}, ${over}.` : `Nothing is marked as paid ${over}.` : who ? `Nothing was invoiced to ${who}, ${over}.` : `Nothing was invoiced ${over}.`);
      if (wish.paid) return still(who ? `Paid by ${who}, ${over}: ${paidIn()}.${halfway}` : `Marked as paid ${over}: ${paidIn()}.${halfway}`);
      const paid = part.filter(one => one.paid || gotOf(one) > 0n), left = part.filter(isOpen), inHand = () => owed(paid, one => one.paid ? sumsOf(one).total : gotOf(one)); return still(`${who ? `Invoiced to ${who}, ${over}` : `Invoiced ${over}`}: ${owed(part)}.${!left.length ? " All of it is paid." : paid.length ? ` Paid of that: ${inHand()}. Still to come: ${due(left)}.` : " None of it is paid yet."}`);
    }
  }
  const names = new Set(found.map(one => plain(one.to))); let [one] = found; if (!one) return still("There is nothing to take back.");
  if (wish.do === "lastpaid") {
    if (names.size > 1) return which(found); const paid = found.filter(each => each.paid).sort((a, b) => b.paid.localeCompare(a.paid)), [last] = paid;
    return last ? still(`${called(last)} last paid on ${day(last.paid)}: ${cash(last)}, invoice ${last.number.trim()}.${open.length ? ` Still open: ${due(open)}.` : ""}`, last) : still(`No invoice for ${called(one)} is marked as paid.`, one);
  }
  if (wish.do === "oneof") return still(`Invoice ${one.number.trim()} for ${called(one)}, from ${day(one.date)}${hasPrice(one) ? `: ${cash(one)}` : ""}. ${one.paid ? `It was paid on ${day(one.paid)}.` : "It is not paid yet."}`, one);
  if (wish.do === "lastsent") { if (names.size > 1) return which(found); const last = [...found].sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number, undefined, { numeric: true }))[0]; return still(`The last invoice for ${called(last)} is ${last.number.trim()}, from ${day(last.date)}${hasPrice(last) ? `: ${cash(last)}` : ""}.`, last); }
  if (wish.do === "owes") {
    if (one.kind === "estimate") return still("That is an estimate, so nothing is owed on it yet.", one);
    if (wish.loose && found.length > 1 || names.size > 1) return which(open.length ? open : found);
    if (!open.length) return still(status(found.reduce((a, b) => b.paid > a.paid ? b : a)), one);
    return open.length === 1 ? still(status(open[0]), open[0]) : still(`${open.length} invoices for ${called(open[0])} are unpaid: ${due(open)}.`, open.at(-1));
  }
  if (wish.do === "paid") {
    if (one.kind === "estimate") return still("That is an estimate, so nothing is owed on it yet.", one);
    if (!open.length) return still(status(found.reduce((a, b) => b.paid > a.paid ? b : a)), one);
    if (wish.every && names.size === 1) { book.act(() => { for (const each of open) book.change({ paid: book.today }, each.id); }); return { text: open.length === 1 ? marked(open[0]) : `${open.length} invoices for ${called(open[0])} are marked as paid.`, way: "all", about: open.length === 1 ? open[0].id : "" }; }
    const cents = each => wish.sum * 10 ** centsOf(each.money), same = wish.sum === undefined ? open : open.filter(each => Math.abs(Number(leftOf(each)) - cents(each)) < .5 || open.length > 1 && Math.abs(Number(sumsOf(each).total) - cents(each)) < .5);
    // BILL-REAL-1: "Bob paid me 100" of 450: it is kept as a part, and what is left is said.
    if (!same.length) { const larger = open.filter(each => cents(each) < Number(leftOf(each))); return larger.length === 1 ? partly(larger[0], wish.sum) : open.length > 1 ? which(open) : hasPrice(open[0]) ? still(`That is more than what is left on it, ${part(leftOf(open[0]), open[0])}, so I left it as it was. Say “mark it as paid” if that settles it.`, open[0]) : still("There is no price on it yet, so I can't say what is left. Tell me what it costs first.", open[0]); }
    if (same.length > 1) return { text: "More than one of those is unpaid. Press the one that was paid.", way: "all", about: "" };
    book.act(() => book.change({ paid: book.today }, same[0].id)); return { text: marked(same[0]), way: "all", about: same[0].id };
  }
  if (wish.do === "unpaid") { const done = found.filter(each => each.paid); if (!done.length) return open.length > 1 ? which(open) : still(status(open[0] ?? one), open[0] ?? one); if (done.length > 1 && wish.loose || names.size > 1) return which(done); one = done.reduce((a, b) => b.paid > a.paid ? b : a); change(one, { paid: "" }); return still(`Marked as unpaid: ${called(one)}, ${cash(one)}.`, one); }
  if (wish.do === "delete") { if (found.length > 1) return which(found); book.act(() => book.remove(one.id)); return still(`Deleted: ${called(one)}, ${cash(one)}. Say “undo that” to have it back.`); }
  // What is said of a name is about what is still to be paid, the newest first.
  if (names.size > 1 && !wish.loose) return which(found); if (!["open", "tell", "save", "send"].includes(wish.do)) one = found.find(each => !each.paid) ?? one;
  if (wish.do === "send") return { text: "I can't send it from here: save it as a PDF and send that.", way: "write", about: one.id };
  if (wish.do === "tell") return still(opened(one), one);
  if (wish.do === "open") { book.pick(one.id); return { text: `${opened(one)}${found.length > 1 && !wish.loose ? ` It is the newest of ${found.length}.` : ""}`, way: "write", made: one, about: one.id }; }
  if (wish.do === "save") { book.pick(one.id); const lacks = !one.to.trim() ? "Write who it is for first." : !hasPrice(one) ? "Write what it costs first." : !(one.from.trim() || fromName) ? "Write your own name first." : ""; return { text: lacks || "Saving it as a PDF.", way: "write", made: lacks ? null : one, about: one.id, save: true }; }
  if (wish.do === "bill") { if (one.kind === "invoice") return still("That is an invoice already.", one); const from = called(one), made = change(one, { kind: "invoice", number: book.nextNumber("invoice", one.id), paid: "", date: book.today }); return { text: `${one.to.trim() ? `The estimate for ${from}` : capital(from)} is invoice ${made.number} now.${sum(made)}`, way: "write", made, about: one.id }; }
  if (one.paid) return still("That one is paid already, so I left it as it is.", one);
  if (wish.do === "page") { book.pick(one.id); return { text: "You can write that on the page. It is open.", way: "write", about: one.id }; }
  if (wish.do === "note") { const made = change(one, { note: [one.note.trim(), capital(wish.note)].filter(Boolean).join("\n") }); return still(`The note stands at the bottom now: “${made.note.split("\n").at(-1)}”`, one); }
  if (wish.do === "reach") { const made = change(one, { toReach: [one.toReach.trim(), wish.reach].filter(Boolean).join("\n") }); return still(`Written under ${one.to.trim() || "the name"}: ${made.toReach.split("\n").at(-1)}.`, one); }
  if (wish.do === "number") { if (book.list.some(other => other.id !== one.id && other.kind === one.kind && plain(other.number) === plain(wish.number))) return still(`There is one with the number ${wish.number} already.`, one); change(one, { number: wish.number }); return still(`The number is ${wish.number} now: ${called(one)}.`, one); }
  if (wish.do === "quote") { const made = change(one, { kind: "estimate", number: book.nextNumber("estimate", one.id) }); return { text: `It is estimate ${made.number} for ${one.to.trim() || "nobody yet"} now.`, way: "write", made, about: one.id }; }
  if (wish.do === "howtax") return still("How much is the tax? Say it like this: add 8% tax.", one);
  if (wish.do === "tax") { if (Number(wish.rate) > 100) return still("How much is the tax? Say it like this: add 8% tax.", one); const name = /^(?:tax(?:es)?|)$/i.test(wish.name ?? "") ? null : /^(?:vat|gst|hst|pst)$/i.test(wish.name) ? wish.name.toUpperCase() : capital(wish.name.toLowerCase().replace(/es$/, "")), made = change(one, { tax: wish.rate, ...(name && { taxName: name }) }); return still(`${wish.rate ? `The tax for ${called(one)} is ${numberText(wish.rate, locale)}% now.` : `There is no tax for ${called(one)} now.`}${sum(made)}`, one); }
  if (wish.do === "days") { if (!isDays(wish.days)) return still(wish.days < 0 ? "That is before the day on it. Say when it has to be paid, such as “make it due in 14 days”." : "It can be due at once, or within any number of days up to a year.", one); const made = change(one, { days: wish.days }); return still(`Due on ${day(dueDay(made))} now: ${called(one)}.`, one); }
  // Another person has another address, a name spelled better has the same one.
  if (wish.do === "name") { const same = plain(one.to).split(" ").some(word => word.length > 1 && plain(wish.to).split(" ").includes(word)); book.act(() => { book.pick(one.id); book.change({ to: wish.to, toReach: same || !one.to.trim() ? one.toReach : book.lastTo(wish.to)?.toReach ?? "" }); }); return still(`It is made out to ${wish.to} now.`, one); }
  if (wish.do === "from" && wish.under) { if (!plain(one.reach).includes(plain(wish.from))) change(one, { reach: `${wish.from}\n${one.reach}`.trim() }); return still(`${wish.from} stands under ${one.from.trim()} now.`, one); }
  if (wish.do === "from") { change(one, { from: wish.from }); return still(`It is from ${wish.from} now.`, one); }
  const lines = one.lines.filter(lineWritten), told = line => { const price = priceText(line.each || "0", one.money, locale); return [line.what, line.each && (line.many && line.many !== "1" ? `${numberText(line.many, locale)} × ${price}` : price)].filter(Boolean).join(", "); };
  if (wish.sign && moneyFor(wish.sign, one.money) !== one.money) return still("It is in another currency, so I left it as it is.", one);
  if (wish.do === "discount") {
    const { subtotal } = sumsOf(one), digits = centsOf(one.money), off = wish.percent !== undefined ? Math.round(Number(subtotal) * wish.percent / 100) : Math.round(wish.cash * 10 ** digits); if (!(off > 0) || subtotal <= 0n) return still("There is no price to take that off yet.", one); if (off > Number(subtotal)) return still(`That is more than it comes to: ${cash(one)}.`, one);
    if (lines.length >= LIMITS.lines) return still("There is no room for another line on it.", one); const made = change(one, { lines: [...lines, { what: words("Discount"), many: "", each: kept(-off / 10 ** digits) }] }); return still(`A discount of ${moneyText(BigInt(off), one.money, locale)} for ${called(one)}.${sum(made)}`, one);
  }
  if (wish.do === "add") {
    if (lines.length + wish.lines.length > LIMITS.lines) return still("There is no room for another line on it.", one); const made = change(one, { lines: [...lines, ...wish.lines] }), all = wish.lines.map(told).filter(Boolean).join("; ");
    return wish.lines.some(line => !line.each) ? { text: `Added for ${called(one)}: ${all}. Write what it costs.`, way: "write", about: one.id } : still(`Added for ${called(one)}: ${all}.${sum(made)}`, one);
  }
  if (wish.do === "less") { if (wish.at.length !== 1) { book.pick(one.id); return { text: wish.at.length ? "There is more than one line it could be. Change it here." : "There is no line like that on it. Look at it here.", way: "write", about: one.id }; } const line = one.lines[wish.at[0]], made = change(one, { lines: one.lines.filter((_, at) => at !== wish.at[0]) }); return still(`Taken off for ${called(one)}: ${told(line)}.${sum(made)}`, one); }
  if (wish.at.length !== 1) { book.pick(one.id); return { text: "There is more than one line it could be. Change it here.", way: "write", about: one.id }; }
  const [at] = wish.at, made = change(one, { lines: one.lines.map((line, n) => n === at ? { ...line, ...(wish.each !== undefined ? { each: wish.each } : { many: wish.many }) } : line) }); return still(`Changed for ${called(one)}: ${told(made.lines[at])}.${sum(made)}`, one);
}
export const marked = one => one.to ? `Invoice ${one.number} for ${one.to} is marked as paid.` : `Invoice ${one.number} is marked as paid.`;
/** Who has not paid, the oldest first: "They are: Sarah Lee, $120.00, late; Tom, €20.00." */
export function they(open, { book, cash, called, words }) {
  const MOST = 25, rows = [...open].reverse().map(one => `${called(one)}${hasPrice(one) ? `, ${cash(one)}` : ""}${book.isLate(one) ? `, ${words("late")}` : ""}`);
  if (rows.length < 5) return `They are: ${rows.join("; ")}.`;
  return `${rows.length > MOST ? `The oldest ${MOST}:` : ""}\n\n${rows.slice(0, MOST).map(row => `- ${row}`).join("\n")}`;
}
