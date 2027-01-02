/**
 * INVOICE-1: which sentences ask for an invoice or an estimate, what stands in
 * them already ("Invoice Sarah for 3 hours of gardening at $40"), and what she
 * says. Fixed rules, no model, no DOM.
 */
import { keptAll, RegExp } from "./kept-pattern.mjs";
import { DAYS, LIMITS } from "./invoice-store.mjs";
import { hasPrice, moneyText, sumsOf } from "./invoice-sums.mjs";
import { answerTalk, invoiceTalk, marked, they } from "./invoice-talk.mjs";
import { isFirstName, isSomebody, properName } from "./proper.mjs";
import { saidFigures } from "./reminder-times.mjs";
import { numberOf } from "./track-words.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|right now|real quick))*[.?!\s]*$/i;
const WISH = "(?:(?:can|could|would|will) (?:you|we|i)(?: please)?(?: help me)?(?: to)? |(?:i|we)(?:'d like| would like| want| need| have| wanna)(?: you)? to |help me (?:to )?|let's |let me |please )?";
const NOUN = "(?:invoice|bill|estimate|price quote|quote|quotation)", LOOKS = "(?:(?:new|quick|simple|professional|proper|nice|short|another|blank|empty) ){0,2}";
const MAKE = new RegExp(`^(?:${WISH}(?:make|create|write up|draw up|write|draft|prepare|start|do|generate|put together|type up|begin)(?: (?:me|us|up))?|(?:i|we)(?:'d like| would like| want| need)|give me) (?:a |an |my |the |another )?${LOOKS}(?<noun>${NOUN})(?<rest>(?:[ :,]).*)?$`, "i");
/** RECEIPT-1: an invoice that says "Paid on …" is a receipt. */
const RECEIPT = new RegExp(`^(?:${WISH}(?:make|create|write up|write out|write|prepare|do|generate|type up)(?: (?:me|us|up))?|(?:i|we)(?:'d like to (?:make|write)| need to (?:make|write|give)| need)) (?:(?<to>(?!me\\b|us\\b|an? )[^\\d$€£,]{1,40}?) )?(?:a |an |the )?${LOOKS}(?:(?<about>rent|payment|deposit|cash|sales|donation) )?receipt(?<rest>(?:[ :,]).*)?$`, "i");
const SEND = new RegExp(`^${WISH}(?:send|give|write|make) (?<to>(?!me\\b|us\\b|it\\b|this\\b|that\\b|the\\b|up\\b|out\\b|an? )[^\\d$€£,]{1,60}?) (?:a |an |another )${LOOKS}(?<noun>${NOUN})(?<rest>(?:[ :,]).*)?$`, "i");
const VERB = new RegExp(`^${WISH}(?<noun>invoice|bill)(?: to)? (?<to>(?!me\\b|us\\b|it\\b|this\\b|that\\b|them\\b|number\\b|no\\b|for\\b)[^\\d$€£:]{1,60}?)(?<rest>(?: for |, ?(?=\\d|[$€£])|: ?| (?=[$€£\\d])).+)$`, "i");
const PAGE = /^(?:(?:open|show(?: me)?|start|go to|pull up|use)(?: the| your| my| a| an)? )?(?:invoice|estimate|invoicing) (?:maker|builder|page|tool|creator|editor|generator)$|^\/invoice$/i;
const SHOW = new RegExp(`^(?:${WISH}(?:open|see|look at|show(?: me)?|pull up|bring up|list|go to|check)) (?:all )?(?:of )?(?:my |the )?(?<open>unpaid |open |outstanding |overdue |late )?(?:invoices|estimates|bills i sent)$|^(?:(?:my|all my) )?(?<open2>unpaid|outstanding|overdue) invoices$|^(?:what|which) invoices (?:are|is) (?:still )?(?:unpaid|open|outstanding|overdue|late|not paid)(?: yet)?$`, "i");
const OWED = /^who(?: still)? owes me(?: (?:any )?money)?(?: right now)?$|^how much (?:am i (?:still )?owed|(?:money )?do (?:people|they|my (?:clients|customers)) (?:still )?owe me)$|^(?:has|have) (?:everyone|everybody|all my (?:clients|customers)) paid(?: me)?$/i;
const PAID = [
  /^(?:mark|set) (?:the )?invoice (?:number |no\.? ?|#)?(?<number>[\w-]*\d[\w-]*) (?:as |to )?paid$/i, /^invoice (?:number |no\.? ?|#)?(?<number>[\w-]*\d[\w-]*) (?:is|was|has been|got) paid$/i,
  /^(?:mark|set) (?<to>.{1,60}?)(?:'s?)? (?:invoice|bill) (?:as |to )?paid$/i, /^(?:mark|set) the invoice (?:for|to|of) (?<to>.{1,60}?) (?:as |to )?paid$/i, /^(?<to>.{1,60}?) (?:has |have |just |finally )*paid (?:his|her|their|the|its|my) (?:invoice|bill)$/i,
];
const FILE = /^ (?:(?:in|as) )?(?:a |an )?(?:pdf|document)(?: (?:document|file))?$/i, WORK = /^(?:some |the |my )?(?:\p{Ll}+ ){0,2}(?:\p{Ll}+ing\b|(?:repairs?|preparation|prep|installation|delivery|consultation|photography|design|maintenance|removal|childcare|care|labor|labour|work|services?|help|rent|lessons?|photos|translation|transport|inspection|assembly|support|rental|storage|supplies|materials|parts|groceries|flowers|food|music)$)/u, PEOPLE = /^(?:my|our|a|an|the) (?:clients?|customers?|neighbou?rs?|friends?|boss|company|business|records?|job|work|landlord|tenants?|student|students)$/i;

/** "Make an invoice", with or without a name, in the app's other languages. */
const TONGUES = [
  /^(?:bitte )?(?:(?:kannst du |könntest du )?(?:mir )?(?:mach|mache|erstell|erstelle|schreib|schreibe)(?: mir)?|ich (?:brauche|möchte|will)) (?:bitte )?(?:eine|die) (?:neue )?(?<noun>rechnung)(?: (?:für|an) (?<to>.{1,60}?))?(?: (?:erstellen|schreiben|machen))?$|^(?:kannst du |könntest du )?(?:mir )?eine (?<noun2>rechnung) (?:erstellen|schreiben|machen)$/iu,
  /^(?:por favor,? )?(?:(?:puedes |quiero |necesito |ayúdame a )?(?:hacer(?:me)?|haz(?:me)?|crea(?:r|me)?|créame|escribir?|preparar?)|quiero|necesito) una (?:nueva )?(?<noun>factura)(?: (?:para|a) (?<to>.{1,60}))?$/iu,
  /^(?:(?:peux-tu |tu peux |je veux |je voudrais |aide-moi à )?(?:faire|fais(?:-moi)?|cré(?:e|er)(?:-moi)?|écri(?:s|re)(?:-moi)?|prépare(?:r|-moi)?)|je veux|je voudrais|il me faut|j'ai besoin d') ?une (?:nouvelle )?(?<noun>facture)(?: (?:pour|à) (?<to>.{1,60}))?$/iu,
  /^(?:per favore,? )?(?:(?:puoi |voglio |vorrei |aiutami a )?(?:far(?:e|mi)|fa(?:i|mmi)|crea(?:re|mi)?|scriv(?:i|ere|imi)|prepara(?:re|mi)?)|voglio|vorrei|mi serve) una (?:nuova )?(?<noun>fattura)(?: (?:per|a) (?<to>.{1,60}))?$/iu,
  /^(?:por favor,? )?(?:(?:você pode |pode |quero |preciso |me ajude a )?(?:fazer|faça|faz|criar?|crie|escrever|escreva|preparar?|prepare)(?: para mim)?|quero|preciso de) uma (?:nova )?(?<noun>fatura)(?: (?:para|a) (?<to>.{1,60}))?$/iu,
];

// ── What stands in a sentence ────────────────────────────────
const WORDS = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety", SPOKEN = `(?:(?:${WORDS}|an?) hundred(?:(?: and)? (?:${WORDS})(?:[ -](?:${WORDS}))?)?|(?:${WORDS.slice(WORDS.indexOf("twenty"))})[ -](?:one|two|three|four|five|six|seven|eight|nine)|(?:${WORDS})(?! (?:${WORDS})\\b))`;
const FIGURE = `(?:\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,4})?|${SPOKEN})`;
const CASH = `(?:[$€£] ?${FIGURE}|${FIGURE} ?(?:dollars?|bucks|euros?|quid|[€£$]|pounds?(?! of\\b)))`, BARE = `(?:${CASH}|${FIGURE})`;
const PER = "(?: each| apiece| a piece| ?/ ?(?:hour|hr|h|day|week|month|night|visit|yard|room|window|person|piece|each|bag|mile|mi|ft|sq ft)| per (?:square |sq\\.? |cubic |linear )?(?:\\w+)| an (?:hour|item|acre|ounce|order)| a (?:square |cubic |linear )?(?:day|week|month|year|night|visit|session|lesson|class|yard|foot|inch|mile|room|window|door|wall|person|head|guest|plate|table|seat|child|kid|dog|cat|car|load|trip|tree|bag|box|bottle|pound|gallon|dozen|page|photo|print|cake|pair|set|unit|job|meter|metre|kilometer|kilo|walk|ride|haircut|cut|service|delivery|wash|stop|shift|game|song|event|shoot|cord|bale|acre)(?: each| apiece)?)", UNIT = "hours?|hrs?|days?|weeks?|months?|nights?";
const FORMS = [
  ["count", new RegExp(`^(?<many>half an|${FIGURE}|an?) (?<what>.+?) (?<how>at|@|for) (?<cash>${BARE})(?<per>${PER})?$`, "i")],
  ["count", new RegExp(`^(?<cash>${CASH})(?<per>${PER}) (?:for|x|times) (?<many>half an|${FIGURE}|an?) (?<what>.+)$`, "i")],
  ["sum", new RegExp(`^(?<cash>${CASH}) (?:for|of) (?<what>.+)$`, "i")],
  ["count", new RegExp(`^(?<name>\\D+?|\\D*\\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \\d{1,2}(?:st|nd|rd|th)?(?=,))(?:,| for|:)? (?<many>half an|${FIGURE}|an?) (?<what>${UNIT}) (?<how>at|@) (?<cash>${BARE})(?<per>${PER})?$`, "i")],
  ["count", new RegExp(`^(?<name>\\D+?)(?:,|:) (?<many>${FIGURE}) (?<what>\\p{L}+s) (?<how>at|@) (?<cash>${BARE})(?<per>${PER})?$`, "iu")],
  ["count", new RegExp(`^(?<name>\\D+?) (?<many>${FIGURE}) (?<what>\\p{L}+s) (?<how>at|@) (?<cash>${BARE})(?<per>${PER})$`, "iu")],
  // "Lawn mowing 3 times at 45" is three of them, and "3 times for $135" is the price of all.
  ["times", new RegExp(`^(?<name>\\D+?),? (?:(?<many>${FIGURE}) (?:times|x)|(?<twice>twice)),? (?:(?:at|@) (?<cash>${BARE})(?:${PER})?|(?:for |costs? )?(?<dear>${BARE})(?:${PER}))$`, "i")],
  ["sum", new RegExp(`^(?<cash>\\d[\\d.,]*) for (?<what>\\D+)$`, "i")],
  ["sum", new RegExp(`^(?<what>.+?)(?:,|:| -)?(?: (?:for|at|is|was|costs?))? (?<cash>${CASH})(?<per>${PER})?$`, "i")],
  ["sum", /^(?<what>\D*(?<!\b(?:rooms?|numbers?|no\.?|apartments?|apts?|units?|suites?|lots?|models?|buildings?|orders?|jobs?|route|highway|the|in|of|on|for))),? (?<cash>(?!(?:19|20)\d\d$)\d[\d,]*\d(?:\.\d\d)?)$/i],
  ["sum", new RegExp(`^(?:for |at )?(?<cash>${CASH})$`, "i")],
  ["sum", new RegExp(`^(?<cash>${CASH}) (?!(?:each|per|an?|off|in|more|less|deposit)\\b)(?<what>\\D+)$`, "i")],
];
const HAS_CASH = new RegExp(CASH, "i"), capital = text => text.charAt(0).toUpperCase() + text.slice(1), tidy = text => capital(text.replace(/^(?:some|the|of) /i, "").replace(/[\s,;:]+$/, "").trim());
const figure = said => { const bare = said.replace(/[$€£]|dollars?|bucks|euros?|quid|pounds?/gi, "").trim(), value = /^half an$/i.test(bare) ? .5 : /^an?$/i.test(bare) ? 1 : numberOf(bare); return Number.isFinite(value) && value > 0 && value < 1e9 ? String(Math.round(value * 1e4) / 1e4) : ""; };
/** One part of the work as a line of the invoice, or null when it says no price in a way that is known. */
function lineOf(text) {
  const said = text.replace(/^an? (?=[$€£]|\d)/i, ""), down = said !== text && new RegExp(`^(${CASH}) (deposit|down payment)$`, "i").exec(said); if (down) return { what: tidy(down[2]), many: "", each: figure(down[1]) };
  for (const [kind, form] of FORMS) {
    const got = form.exec(said)?.groups; if (!got) continue; const each = figure(got.cash ?? got.dear); if (!each) continue;
    if (kind === "times") return { what: tidy(got.name), many: got.twice ? "2" : figure(got.many), each };
    if (kind === "sum") return { what: tidy(/ of$/i.test(got.what ?? "") ? got.what.replace(/ of$/i, "").replace(/^an? /i, "") : got.what ?? ""), many: "", each };
    // "3 hours of gardening for $120" is a price for all of it.
    if (got.how === "for" && !got.per) return HAS_CASH.test(got.cash) ? { what: tidy(/^an?$/i.test(got.many) ? got.what : `${got.many} ${got.what}`), many: "", each } : null;
    // "Dog walking, 5 walks at $20": what is counted is how it is counted.
    if (got.name && !new RegExp(`^(?:${UNIT})$`, "i").test(got.what)) return { what: `${tidy(got.name)}, per ${got.what.toLowerCase().replace(/(?<=x|ch|sh|ss)es$|s$/, "")}`, many: figure(got.many), each };
    const timed = new RegExp(`^(${UNIT})(?: (?:of )?(.+))?$`, "i").exec(got.what), many = figure(got.many); if (!many) continue;
    return { what: timed ? `${tidy(got.name ?? timed[2] ?? "Work")}, per ${{ h: "hour", d: "day", w: "week", m: "month", n: "night" }[timed[1][0].toLowerCase()]}` : tidy(got.what), many, each };
  }
  return null;
}
/** INVOICE-EACH-1: "mowing 45 dollars, trimming 30 and hauling 120.50": a figure at the end of every job is its price. */
const BARE_PRICE = /^(?<what>.*\p{L}) (?<cash>\d{1,3}(?:,\d{3})+(?:\.\d\d)?|\d+(?:\.\d\d)?)$/u, NO_PRICE = /\b(?:rooms?|numbers?|no|apartments?|apts?|units?|suites?|lots?|models?|buildings?|orders?|jobs?|route|highway|hwy|street|floors?|levels?|size|phases?|sections?|days?|weeks?|months?|visits?|class|grade|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|the|in|of|on|at|for|and|by|from|to|until|since|between|around)$/i, YEAR = /^(?:19|20)\d\d$/;
function pricedLine(text) { const known = lineOf(text); if (known?.each) return known; const { what, cash } = BARE_PRICE.exec(text)?.groups ?? {}; return what && !NO_PRICE.test(what) && !YEAR.test(cash) ? { what: tidy(what), many: "", each: figure(cash) } : null; }
function pricedEach(parts) {
  const lines = []; let open = ""; for (let at = 0; at < parts.length; at += 2) { open += parts[at]; const line = pricedLine(open.trim()); if (line?.each) { lines.push(line); open = ""; } else open += parts[at + 1] ?? ""; }
  return !open.trim() && lines.length > 1 ? lines.slice(0, LIMITS.lines) : null;
}
/** Everything after the name. Nothing said is lost: what is not understood goes in as it was said. */
export function readWork(said) {
  const parts = said.split(/(,? and |, (?:and )?| plus |; ?)/), each = pricedEach(parts), whole = []; if (each) return each; let open = "";
  for (let at = 0; at < parts.length; at += 2) { open += parts[at]; if (HAS_CASH.test(open) || new RegExp(` (?:at|@) ${FIGURE}(?:${PER})?$|^\\d[\\d.,]* for \\D+$`, "i").test(open)) { whole.push(open); open = ""; } else open += parts[at + 1] ?? ""; }
  if (open) { if (whole.length && !/^\S+ing\b/.test(open)) whole[whole.length - 1] += (parts.length > 1 ? parts.at(-2) : " ") + open; else whole.push(open); }
  return whole.map(part => part.trim()).filter(Boolean).slice(0, LIMITS.lines).map(part => lineOf(part) ?? { what: tidy(part).slice(0, LIMITS.line), many: "", each: "" });
}
/** "Two dollars and fifty cents" is $2.50. */
const COINS = new RegExp(`(${FIGURE}) (dollars?|bucks|euros?|pounds?)(?: and)? (${FIGURE}) (?:cents?|pence)`, "gi");
const DOZENS = { a: 12, "half a": 6, two: 24, three: 36, four: 48, five: 60, six: 72 }, OFTEN = { once: 1, twice: 2 };
/**
 * SAID-RIGHT-1: a price for the wrong amount is worse than none. "An hour and a half", "a dozen", "90 minutes at 80 an hour", "50 cents
 * each", "45 a week for 4 weeks" and "5 hours a day for 3 days" are put the way the forms below read them: how many, of what, at what.
 */
function countedOut(text) {
  const num = said => Number(String(said).replace(/[^\d.]/g, "")), tell = value => String(Math.round(value * 1e4) / 1e4), many = said => /^\d/.test(said) ? num(said) : numberOf(said);
  const N = String.raw`(\d[\d,]*(?:\.\d+)?)`, C = String.raw`([$€£]?\d[\d,]*(?:\.\d+)?(?: (?:dollars?|bucks|euros?|pounds?)\b)?)`, EACH = "(?:an?|per|each|every)", FEW = "two|three|four|five|six|seven|eight|nine|ten|twelve";
  let said = saidFigures(text); const put = (form, to) => { said = said.replace(keptAll(form, "giu"), to); };
  put(String.raw`([$€£]) ?${N} ?k\b`, (_, sign, figure) => `${sign}${tell(num(figure) * 1000)}`); put(String.raw`(?<![\p{L}\d$€£.])${N} ?k (?=(?:for|dollars|bucks)\b)`, (_, figure) => `$${tell(num(figure) * 1000)} `);
  put(String.raw`\b(?:a|one) (?:dollar|buck) (fifty|ten|twenty[- ]five|twenty|thirty|forty|sixty|seventy[- ]five|seventy|eighty|ninety|\d\d)\b`, (_, part) => `$1.${String(many(part)).padStart(2, "0")}`);
  put(String.raw`(?<=(?:at|for|@|x) )${N} ?(?:cents?|¢)(?= (?:each|apiece|an?|per)\b|$)`, (_, figure) => `$${(num(figure) / 100).toFixed(2)}`);
  // How long: "an hour and a half", "half a day", "2 hours and 30 minutes", "90 minutes at 80 an hour".
  put(String.raw`\b(?:an|a|one|1) (hour|day|week|month) and a half\b`, "1.5 $1s"); put(String.raw`\b(?:an|a|one|1) (hour|day|week|month) and (?:a|one) quarter\b`, "1.25 $1s");
  put(String.raw`\b(?:(?:a )?half an? |(?<!(?:${FEW}|\d) )(?:a )?half )(hour|day|week|month)\b(?! (?:rate|off|lessons?|sessions?|visits?|class))`, "0.5 $1s");
  put(String.raw`\b${N} hours?,? (?:and )?${N} (?:minutes?|mins?)\b`, (_, hours, minutes) => `${tell(num(hours) + num(minutes) / 60)} hours`);
  put(String.raw`\b${N} (?:minutes?|mins?)( (?:of )?[^\d]*?)?(?= (?:at|@) ${C}(?: an| per|/| ?/ ?) ?(?:hour|hr)\b)`, (_, figure, rest = "") => `${tell(num(figure) / 60)} hours${rest}`);
  // "4 dozen tamales at 18 a dozen": the price is for the dozen.
  put(String.raw`\b(?:${N}|(an?|half an?|${FEW})) dozen (?:of )?(\p{L}[\p{L} ]{1,40}?),? (?:at|for) ${C} (?:an?|per|each|the) dozen\b`, (_, figure, word, what, cash) => `${figure ?? (/^half/i.test(word) ? .5 : many(word))} ${what} by the dozen at ${cash} each`);
  // "2 hours monday and 3 hours tuesday at 50 an hour": the price belongs to both.
  put(String.raw`\b(?:${N}|(${FEW})) hours( (?!at\b)[\p{L}][\p{L} ]{1,40}?)?,? (?:and|plus) (?:${N}|(${FEW})) hours( (?!at\b)[\p{L}][\p{L} ]{1,40}?)? (?:at|for) ${C} (an|per) hour\b`, (_, a, one, first = "", b, two, next = "", cash, per) => `${a ?? many(one)} hours${first} at ${cash} ${per} hour and ${b ?? many(two)} hours${next} at ${cash} ${per} hour`);
  put(String.raw`\b(?:${N}|(half a|a|two|three|four|five|six)) dozen (?:of )?(?=\p{L})`, (_, figure, word = "") => `${figure ? tell(num(figure) * 12) : DOZENS[word.toLowerCase()]} `);
  // So many a day, for so many days.
  put(String.raw`\b${N} (hours?|visits?|walks?|days?|times) ${EACH} (?:day|week|month|visit) for ${N} (?:days|weeks|months|visits)\b`, (_, one, what, times) => `${tell(num(one) * num(times))} ${what}`);
  put(String.raw`\b(once|twice) ${EACH} (?:day|week|month) for (?:${N}|(${FEW})) (?:days|weeks|months)\b`, (_, often, figure, word) => `${tell(OFTEN[often.toLowerCase()] * many(figure ?? word))} times`);
  put(String.raw`\b${N} days( of [\p{L} ]+?)?,? (?:at |for |with )?${N} hours ${EACH} day,?`, (_, days, what = "", hours) => `${tell(num(days) * num(hours))} hours${what}`);
  put(String.raw`\b${N} (\p{L}+s) for ${N} (days|hours|weeks|nights) (?=(?:at|@) ${C} (?:an?|per) (?:day|hour|week|night) (?:each|apiece|per person)\b)`, (_, heads, who, long, unit) => `${who}, ${tell(num(heads) * num(long))} ${unit} `);
  // The price first: "45 a week for 4 weeks", "$20 x 8", "two 40 dollar cakes", "3 rooms, 400 total".
  put(String.raw`,? ?(?:at |for )?${C} ${EACH} (\p{L}+?)(?:,| for|, for| x| times)? ${N} (\2(?:e?s)?)\b`, (_, cash, unit, figure, units) => `, ${figure} ${units} at ${cash} each`);
  put(String.raw`(?<=[ :])([$€£]\d[\d,]*(?:\.\d+)?) ?(?:x|times) ?${N}(?=$|,| and | plus )`, (_, cash, figure) => `${figure} items at ${cash} each`);
  put(String.raw`\b${N} ?(?:x|times) ?([$€£]\d[\d,]*(?:\.\d+)?)`, (_, figure, cash) => `${figure} items at ${cash} each`);
  put(String.raw`\b(\d+ (?!items)\p{L}[\p{L} ]{1,40}?) x ${C}(?=$|,| and | plus | each)`, (_, what, cash) => `${what} at ${cash}`);
  put(String.raw`\b(${FEW}|\d{1,3}) (?:([$€£]\d[\d,]*(?:\.\d+)?)|${N}[- ](?:dollar|euro|pound)) (\p{L}+ )?(\p{L}+s)\b`, (_, figure, cash, bare, kind = "", what) => `${many(figure)} ${kind}${what} at ${cash ?? `$${bare}`} each`);
  put(String.raw`\b((?:\d+|${FEW}) (?!hours|days|weeks|months)\p{L}[\p{L} ]{1,40}?)(?<! (?:at|for|x|and|plus|of)),? ${C} (each|apiece)\b`, (_, what, cash, each) => `${what} at ${cash} ${each}`);
  put(String.raw`(?<=[ :])((?:\p{L}+ ){0,4}\d+ \p{L}+(?: \p{L}+){0,3}?),?(?: for)? [$]?${N}(?: dollars| bucks)? (?:total|in total|altogether|in all|flat)$`, (_, what, figure) => `$${figure} for ${what.replace(/^.* for /i, "")}`);
  put(String.raw` for ${N} for (?=\p{L}+ing\b.*\d)`, (_, figure) => ` for $${figure} for `);
  put(String.raw` with (?:an? )?(?:([$€£]\d[\d,]*(?:\.\d+)?)|${N} dollars?) (tip|fee|delivery(?: fee| charge)?|setup fee|travel fee|trip charge)\b`, (_, cash, bare, what) => ` and ${cash ?? `$${bare}`} for ${what}`);
  return said.replace(/^, /, "").replace(/([:,]) ?, /g, "$1 ").replace(/ for, /g, " for ");
}
const signIn = said => /€|\beuros?\b/i.test(said) ? "€" : /£|\bquid\b|\bpounds\b(?! of)/i.test(said) ? "£" : /\$|\bdollars?\b|\bbucks\b/i.test(said) ? "$" : "";
const nameOf = said => { const name = said.trim().replace(/^(?:my|our) (?:client|customer|neighbou?r|friend|landlord|tenant|student) (?=\S)/i, "").replace(/[,:]$/, ""); return !name || PEOPLE.test(name) || /^(?:him|her|them|someone|somebody|me|myself|us|an?)$/i.test(name) ? "" : capital(properName(name)).slice(0, LIMITS.line); };
const WHERE = new RegExp(`^(?<to>[^\\d$€£:]{1,60}?)(?:(?: for|,|:) | (?=(?:at |of )?${CASH})| (?=\\d))(?<work>.+)$`, "i"), BEGINS = new RegExp(`^(?:(?:an? )?${CASH}|(?:half an|${FIGURE}|an?) \\S+ .*\\b(?:at|for|@) )`, "i");
/** INVOICE-WHO-1: whom it is for may stand anywhere: "for $300 to Bob for mowing", "for painting, $600, for the Millers", "a $200 deposit from Linda". */
const WHO = "(?<to>[^\\d$€£,:]{1,50}?)";
const PARTY = [new RegExp(`^(?<before>(?: for| of|:)? ?(?:an? )?${CASH}(?:${PER})?) (?:to|from) ${WHO}(?<after>(?:,| for | on ).*)?$`, "i"), new RegExp(`^(?<before>(?: for| of|:)? ?${CASH}) for ${WHO}(?<after>(?:,| for ).+)$`, "i"), new RegExp(`^(?<before>.+?),? (?:for|to|from) ${WHO}(?<after>,.+)?$`, "i"), new RegExp(`^(?<before>.+),? (?:for|to|from) ${WHO}$`, "i")];
function readRest(rest) {
  for (const [at, form] of PARTY.entries()) {
    const { before, to, after = "" } = form.exec(rest ?? "")?.groups ?? {}; if (!to || WORK.test(to) && !isSomebody(to) || at && !isSomebody(to) || !/\p{L}/u.test(before.replace(/^ (?:for|to|of)/, "")) && !HAS_CASH.test(before)) continue;
    const left = `${before.replace(/,$/, "")}${after}`; if (HAS_CASH.test(left) || new RegExp(` (?:at|@) ${FIGURE}`, "i").test(left)) { const found = readPlain(left); if (found && !isSomebody(found.to)) return { to, work: found.to ? left.trim().replace(/^(?:for|of) /i, "") : found.work }; }
  }
  return readPlain(rest);
}
/** What follows "an invoice": for whom, and for what. */
function readPlain(rest) {
  if (!rest || FILE.test(rest)) return {};
  const said = /^(?: (?:for|to)|[:,]| (?=[$€£\d])| (?=of ))\s*(.+)$/i.exec(rest)?.[1].replace(/^of /i, "").replace(/^for /i, ""); if (!said) return null;
  // "For john for mowing for $200": a name people have comes first.
  const first = /^(\p{L}[\p{L}'-]+(?: \p{L}[\p{L}'-]+)?) for (.+)$/iu.exec(said); if (first && isSomebody(first[1])) return { to: first[1], work: first[2] };
  if (BEGINS.test(said) || WORK.test(said)) return { work: said };
  const parts = WHERE.exec(said)?.groups; if (parts && /^an? /i.test(parts.to)) return { work: said }; if (parts) return { to: parts.to, work: parts.work.replace(/^(?:at|of|for) /i, "") };
  return /\d/.test(said) || said.split(" ").length > 6 ? { work: said } : { to: said };
}

/** "Minus the 100 deposit", "with a 100 dollar deposit already paid": paid before, so it comes off. */
const BEFOREHAND = /,?(?: and| but)?(?: (?:minus|less)(?: an?| the| his| her| their)? [$€£]?(\d[\d,]*(?:\.\d{1,2})?)(?: dollars?| bucks)? (?:deposit|down payment)| (?:with|minus|less)? ?(?:an?|the) [$€£]?(\d[\d,]*(?:\.\d{1,2})?)(?: dollars?| bucks)? (?:deposit|down payment) (?:already |that was |was )*paid)(?: already)?(?=$|[,.])/i;
const CHEAPER = /,?(?: and| with| minus| less| but| after)* (?:an? )?[$€£]?(\d[\d,]*(?:\.\d{1,2})?) ?(?:(%|percent)|dollars?|bucks|euros?|pounds?)? (?:discount|off)(?: for (?:cash|paying early|being a good customer))?(?=$|[,.]| with | and )/i;
/** "With 8 percent tax" and "due in 14 days" are no work that was done. */
const TAXED = /,?(?: and| with| plus| including| at| add(?:ing)?)* (?:an? )?(\d{1,2}(?:\.\d{1,3})?) ?(?:%|percent) (?:of )?((?:(?:sales|state|city|local) )?tax|vat|gst|hst|pst)(?: (?:on it|on top|added))?(?=$|[,.]| and | due | for )/i, DUE = /,?(?: and| that is| that's| which is)* due (?:in |within )?(\d{1,2}) days(?=$|[,.]| and | with | for )/i;
/**
 * @param here an invoice was begun in the app, so "show my invoices" means those and not files on the PC
 * @param book the store, lately she spoke of invoices last, about the id of the one she spoke of: see invoice-talk.mjs
 * @returns { action: "make", kind, to?, lines?, sign?, send? } | { action: "paid", number? , to? } | { action: "show", open } | { action: "page" } | null
 */
export function parseInvoiceRequest(content, here = {}) {
  const wish = readFull(content, here); if (wish?.action !== "make" || !wish.lines?.some(line => line.each) || wish.over) return wish;
  // SAID-RIGHT-1: a number that found no place is named, so that nobody sends a sum that leaves it out.
  const figures = text => countedOut(String(text)).match(/\d[\d,]*(?:\.\d+)?/g)?.map(one => Number(one.replaceAll(",", ""))) ?? [];
  const placed = [...wish.lines.flatMap(({ what, many, each }) => [...figures(what), Number(many), Math.abs(Number(each))]), ...figures(wish.to ?? ""), Number(wish.tax), wish.days], over = figures(content).filter(one => { const at = placed.indexOf(one); if (at >= 0) placed.splice(at, 1); return at < 0 && one !== 1; });
  return over.length ? { ...wish, over } : wish;
}
/** What the lines come to, or 0 when one has no price. */
const wholeOf = wish => wish?.action === "make" && wish.lines?.length && wish.lines.every(line => line.each) ? wish.lines.reduce((sum, { many, each }) => sum + Number(many || 1) * Number(each), 0) : 0;
/** "Half up front", "half now and half when done": how it is paid, and no part of the sum. */
const SHARED_OUT = /,? (?:with |and )?((?:half|a third|50 ?%|50 percent|30 ?%|25 ?%) (?:up ?front|now|down|in advance|at the start|today|before (?:we|i) start)(?:,?(?: and)? (?:(?:the )?(?:other )?(?:half|rest|balance|remainder)) (?:when (?:it's |it is )?(?:done|finished|complete)|on completion|at the end|after|later|on delivery|when finished))?)(?=[.! ]*$)/i;
function readFull(content, here) {
  const text = String(content ?? ""), shared = text.length < 400 ? SHARED_OUT.exec(text) : null;
  if (shared) { const wish = readFull(text.replace(shared[0], ""), here); if (wish?.action === "make" && wholeOf(wish) > 0) return { ...wish, aside: shared[1] }; }
  const given = text.length < 400 ? BEFOREHAND.exec(text) : null;
  if (given) {
    const wish = parseInvoiceRequest(text.replace(given[0], ""), here), paid = Number((given[1] ?? given[2]).replaceAll(",", "")), whole = wholeOf(wish);
    if (whole > paid) return { ...wish, lines: [...wish.lines, { what: "Deposit, paid", many: "", each: `-${paid}` }] };
  }
  const off = text.length < 400 ? CHEAPER.exec(text) : null;
  if (off) {
    // "100 minus a 10 dollar discount", "300 with 10 percent off": a line of its own that takes it off.
    const wish = parseInvoiceRequest(text.replace(off[0], ""), here), whole = wholeOf(wish);
    const less = off[2] ? whole * Number(off[1]) / 100 : Number(off[1].replace(/[^\d.]/g, "")); if (whole && less > 0 && less < whole) return { ...wish, lines: [...wish.lines, { what: off[2] ? `Discount, ${off[1]}%` : "Discount", many: "", each: `-${Math.round(less * 100) / 100}` }] };
  }
  const raw = String(content ?? ""), tax = raw.length < 400 ? TAXED.exec(raw) : null, due = raw.length < 400 ? DUE.exec(raw) : null, days = due ? Number(due[1]) : NaN; if (!tax && !due) return readInvoice(content, here);
  let rest = raw; if (tax) rest = rest.replace(tax[0], ""); if (due) rest = rest.replace(due[0], ""); const wish = readInvoice(rest, here);
  // An invoice knows 0, 7, 14, 30 and 60 days: of any other number the price must not become part of it.
  return wish?.action !== "make" ? readInvoice(content, here) : { ...wish, ...(tax && { tax: tax[1], ...(!/^tax$/i.test(tax[2]) && { taxName: /^(?:vat|gst|hst|pst)$/i.test(tax[2]) ? tax[2].toUpperCase() : capital(tax[2].toLowerCase()) }) }), ...(due && { days }) };
}
function readInvoice(content, { here = false, book = null, lately = false, about = "" } = {}) {
  const raw = String(content ?? "").replace(/[’‘]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").replace(/^.{0,400}$/s, countedOut).replace(COINS, (all, whole, coin, part) => `${/^e/i.test(coin) ? "€" : /^p/i.test(coin) ? "£" : "$"}${numberOf(whole)}.${String(numberOf(part)).padStart(2, "0")}`).trim(); if (!raw || raw.length > 400) return null;
  // "An invoice for john for 200" and "for mike 250" end in the price.
  const said = raw.replace(START, "").replace(END, "").replace(/^(?:an? |another )?(?=(?:new|blank|empty) (?:invoice|estimate)\b|(?:invoice|estimate) (?:for|to) (?!me\b|us\b|how\b|what\b).{2,80}[$€£]\d)/i, "make a ").replace(/ for an? (?:new )?(?:customer|client)$/i, "").replace(/ for (\d[\d,]*(?:\.\d\d)?)$/i, (all, sum) => ` for $${sum}`).replace(/ (\p{L}+) (\d{2,}(?:\.\d\d)?)$/u, (all, name, sum) => isFirstName(name) ? ` ${name} for $${sum}` : all); if (PAGE.test(said)) return { action: "page" };
  if (book?.begun || lately && book?.taken.size) { const wish = invoiceTalk(said, { book, lately, about, readWork, signIn, hasCash: text => HAS_CASH.test(text), more: /^\s*(?:and|also|then)\b/i.test(raw) }); if (wish) return { action: "talk", ...wish }; }
  if (here) {
    const show = SHOW.exec(said); if (show) return { action: "show", open: !!(show.groups.open || show.groups.open2 || /^wh/i.test(said)) }; if (OWED.test(said)) return { action: "show", open: true };
    for (const form of PAID) { const got = form.exec(said)?.groups; if (got && !/^(?:has|have|did|is|was|who|when|if)\b/i.test(got.to ?? "")) return got.number ? { action: "paid", number: got.number } : { action: "paid", to: got.to.replace(/^(?:the|my) /i, "") }; }
  }
  for (const tongue of TONGUES) { const got = tongue.exec(said)?.groups; if (got) return { action: "make", kind: "invoice", ...(nameOf(got.to ?? "") && { to: nameOf(got.to) }) }; }
  const slip = RECEIPT.exec(said)?.groups;
  if (slip && (!slip.rest || HAS_CASH.test(slip.rest))) {
    const { to = slip.to ?? "", work } = readRest(slip.rest) ?? { work: slip.rest }, lines = work ? readWork(work) : [], about = /^(?:rent|deposit|donation)$/i.test(slip.about ?? "") ? capital(slip.about) : "", sign = signIn(work ?? ""); if (lines[0] && !lines[0].what) lines[0].what = about;
    return { action: "make", kind: "invoice", paid: true, ...(nameOf(to) && { to: nameOf(to) }), ...(lines.length && { lines }), ...(sign && { sign }) };
  }
  const verb = VERB.exec(said), send = !verb && SEND.exec(said), made = !verb && !send && MAKE.exec(said), hit = verb || send || made; if (!hit) return null;
  const { noun, rest = "", to: named } = hit.groups, found = verb ? { to: named, work: rest.replace(/^(?: for |, ?|: ?| )/i, "") } : readRest(rest); if (!found) return null; if (send) { found.work ??= found.to; found.to = named; }
  // "Bill" and "quote" are other things as well, so those need a price. "Give me an estimate of the drive" is a question for her.
  const priced = HAS_CASH.test(rest) || new RegExp(` (?:at|@) ${FIGURE}`, "i").test(rest), asked = /^(?:estimate|quotation)$/i.test(noun) && (/^ (?:of|for (?:how|what|when|where|the time)) /i.test(`${rest} `) || !/\b(?:make|create|write|draft|prepare|send|start)\b/i.test(hit[0].slice(0, hit[0].toLowerCase().indexOf(noun.toLowerCase()))));
  if (!priced && (asked || /^(?:quote|bill)$/i.test(noun))) return null;
  const to = nameOf(found.to ?? ""), lines = found.work ? readWork(found.work) : [], sign = signIn(found.work ?? "");
  return { action: "make", kind: /^(?:invoice|bill)$/i.test(noun) ? "invoice" : "estimate", ...(to && { to }), ...(lines.length && { lines }), ...(sign && { sign }), ...(send && /send/i.test(hit[0].slice(0, 40)) && { send: true }) };
}
/** The money of a sign that was said. A "$" stays with the owner's own dollars or pesos. */
export const moneyFor = (sign, home) => sign === "€" ? "EUR" : sign === "£" ? "GBP" : sign === "$" ? new Intl.NumberFormat("en-US", { style: "currency", currency: home, currencyDisplay: "narrowSymbol" }).format(1).includes("$") ? home : "USD" : home;

/** What the unpaid ones come to, for each money: "$450.00 and €20.00". */
export function owedText(open, locale) {
  const sums = new Map(); for (const one of open) sums.set(one.money, (sums.get(one.money) ?? 0n) + sumsOf(one).total);
  return [...sums].map(([money, sum]) => moneyText(sum, money, locale)).join(" + ");
}
/** Does what was asked in the store. @returns { text, way: "write" | "all", made? } */
export function answerInvoice(wish, invoices, { locale = "en-US", today = invoices.today, words = text => text, listed, fromName = "" } = {}) {
  const cash = one => moneyText(sumsOf(one).total, one.money, locale), called = one => one.to.trim() || words(`${one.kind} ${one.number.trim()}`.trim());
  const owed = () => { const open = invoices.unpaid; return !open.length ? "Every invoice is paid." : `${open.length === 1 ? "One invoice is" : `${open.length} invoices are`} unpaid: ${owedText(open, locale)}. ${open.length === 1 ? `It is for ${called(open[0])}${invoices.isLate(open[0]) ? ", and it is late" : ""}.` : they(open, { book: invoices, cash, called, words })}`; };
  if (wish.action === "talk") return answerTalk(wish, invoices, { locale, words, listed, fromName, moneyFor, opened, owed: list => owedText(list, locale) });
  if (wish.action === "show") return { text: wish.open ? owed() : "Here are your invoices.", way: "all", about: wish.open && invoices.unpaid.length === 1 ? invoices.unpaid[0].id : "" };
  if (wish.action === "page") return { text: invoices.begun ? "Here are your invoices." : "Here is your invoice page. Fill it in and the finished page grows with it. It stays on this device.", way: invoices.begun ? "all" : "write" };
  if (wish.action === "paid") {
    const same = text => String(text).trim().toLowerCase(), open = invoices.unpaid, name = same(wish.to ?? ""), plain = text => same(text).replace(/^0+(?=.)/, "");
    const hits = wish.number ? open.filter(one => plain(one.number) === plain(wish.number)) : open.filter(one => same(one.to) === name) .concat(open.filter(one => same(one.to) !== name && same(one.to).split(/\s+/).includes(name)));
    if (hits.length === 1) { invoices.act(() => invoices.change({ paid: today }, hits[0].id)); return { text: marked(hits[0]), way: "all", about: hits[0].id }; }
    if (hits.length) return { text: "More than one of those is unpaid. Press the one that was paid.", way: "all" };
    return { text: wish.number ? `There is no unpaid invoice ${wish.number}.` : `There is no unpaid invoice for ${wish.to}.`, way: "all" };
  }
  const { kind, to = "", lines = [], sign, tax, taxName, days, over = [] } = wish, near = days === undefined ? days : [...DAYS].sort((a, b) => Math.abs(a - days) - Math.abs(b - days))[0], last = invoices.list[0]?.money, home = last ?? invoices.now?.money, money = sign ? moneyFor(sign, home ?? "USD") : home;
  const made = invoices.act(() => invoices.start({ kind, to, lines, ...(money && { money }), ...(tax && { tax }), ...(taxName && { taxName }), ...(near !== undefined && { days: near }) })); if (!made) return { text: "There is no room for more invoices. Delete one you no longer need.", way: "all" };
  const sum = hasPrice(made);
  if (wish.paid) { const done = sum && invoices.act(() => invoices.change({ paid: today }, made.id)); return { text: done ? `Here it is${made.to ? ` for ${made.to}` : ""}, ${moneyText(sumsOf(made).total, made.money, locale)}. It is an invoice that says it was paid today, so it works as a receipt. Check it, then save it as a PDF.` : "Here is a new invoice. Fill it in and press Mark as paid. Then it says so, and works as a receipt.", way: "write", made, about: made.id }; }
  const text = `${opened(made)}${near === days ? "" : ` It is due within ${near} days, the nearest to ${days} that an invoice here can have.`}${tax && !sum ? ` The tax on it is ${tax}%.` : ""}`;
  return { text: `${text} ${wish.send ? "I can't send it from here: save it as a PDF and send that." : sum && over.length ? `I did not know where the ${over[0]} you said belongs, so look at the sum before you save it.` : sum && wish.aside ? `That is all of it. To have “${wish.aside}” on the paper, say “add a note: ${wish.aside}”.` : sum ? "Check it, then save it as a PDF." : "Fill it in and save it as a PDF."}`, way: "write", made, about: made.id };

  /** "Here is the invoice for Sarah, $120.00 in all." */
  function opened(made) {
    const { to } = made, estimate = made.kind === "estimate", sums = sumsOf(made), sum = hasPrice(made) ? moneyText(sums.total, made.money, locale) : "", all = sums.tax ? "in all, with tax" : "in all", word = estimate ? "estimate" : "invoice";
    return sum ? to ? `Here is the ${word} for ${to}, ${sum} ${all}.` : `Here is the ${word}, ${sum} ${all}.` : to ? `Here is the ${word} for ${to}.` : estimate ? "Here is a new estimate." : "Here is a new invoice.";
  }
}
