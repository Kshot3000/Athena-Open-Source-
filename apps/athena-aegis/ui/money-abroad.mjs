/**
 * MONEY-ABROAD-1: "how much is 50 dollars in pesos".
 *
 * Pure module. It reads an amount and two currencies from plain words, and
 * words the answer from a rate that was looked up. It never holds a rate of
 * its own: `per` below only decides which way round a pair is written, so that
 * a weak currency keeps its digits.
 */

/** Code, roughly how many make a US dollar, the names people say, and where it is used. */
import { RegExp } from "./kept-pattern.mjs";
export const MONEY = Object.freeze([
  ["USD", 1, "(?:us|u\\.s\\.?|american) (?:dollars?|bucks?|money|currency)|us\\$", "the us|the usa|the united states|usa|america|ecuador|el salvador|puerto rico"],
  ["EUR", 0.93, "euros?", "europe|germany|france|spain|italy|portugal|greece|ireland|austria|belgium|the netherlands|holland|finland|croatia|slovakia|slovenia|malta|cyprus|estonia|latvia|lithuania|luxembourg"],
  ["GBP", 0.78, "(?:british |english |uk )?(?:pounds?(?: sterling)?|quid)|sterling|british (?:money|currency)", "the uk|uk|england|scotland|wales|britain|great britain|london"],
  ["JPY", 162, "(?:japanese )?yen|japanese (?:money|currency)", "japan|tokyo"], ["CNY", 6.7, "(?:chinese )?(?:yuan|renminbi|rmb)|chinese (?:money|currency)", "china"],
  ["CAD", 1.44, "canadian(?: (?:dollars?|bucks?|money|currency))?|loonies?", "canada"], ["AUD", 1.54, "(?:australian|aussie) (?:dollars?|bucks?|money|currency)", "australia"],
  ["NZD", 1.86, "(?:new zealand|nz|kiwi) (?:dollars?|money|currency)", "new zealand"], ["CHF", 0.87, "(?:swiss )?francs?|swiss (?:money|currency)", "switzerland"],
  ["MXN", 20, "mexican (?:pesos?|money|currency)", "mexico|cancun|tijuana"], ["COP", 3470, "colombian (?:pesos?|money|currency)", "colombia"], ["ARS", 1700, "(?:argentine|argentinian) (?:pesos?|money|currency)", "argentina"],
  ["CLP", 1017, "chilean (?:pesos?|money|currency)", "chile"], ["DOP", 61, "dominican (?:pesos?|money|currency)", "the dominican republic|dominican republic"], ["UYU", 41, "uruguayan (?:pesos?|money|currency)", "uruguay"],
  ["CUP", 25, "cuban (?:pesos?|money|currency)", "cuba"], ["PHP", 64, "(?:philippine|filipino) (?:pesos?|money|currency)", "the philippines|philippines"],
  ["BRL", 5.7, "(?:brazilian )?(?:real|reais|reals)|brazilian (?:money|currency)", "brazil"], ["PEN", 3.5, "(?:peruvian )?(?:sol|soles)|peruvian (?:money|currency)", "peru"],
  ["CRC", 443, "(?:costa rican )?col[oó]n(?:es|s)?", "costa rica"], ["GTQ", 7.7, "(?:guatemalan )?quetzal(?:es|s)?", "guatemala"], ["JMD", 159, "jamaican (?:dollars?|money|currency)", "jamaica"],
  ["INR", 93, "indian (?:rupees?|money|currency)", "india"], ["PKR", 276, "pakistani (?:rupees?|money|currency)", "pakistan"], ["LKR", 334, "sri lankan (?:rupees?|money|currency)", "sri lanka"], ["NPR", 149, "nepal(?:i|ese) (?:rupees?|money|currency)", "nepal"],
  ["BDT", 125, "(?:bangladeshi )?taka", "bangladesh"], ["KRW", 1340, "(?:south )?(?:korean )?won|korean (?:money|currency)", "south korea|korea"], ["TWD", 33, "(?:new )?(?:taiwan|taiwanese) (?:dollars?|money|currency)", "taiwan"],
  ["HKD", 7.8, "(?:hong kong|hk) (?:dollars?|money|currency)", "hong kong"], ["SGD", 1.3, "(?:singapore|singaporean|sing) (?:dollars?|money|currency)", "singapore"], ["MYR", 4.2, "(?:malaysian )?ringgits?", "malaysia"],
  ["THB", 34, "(?:thai )?bahts?|thai (?:money|currency)", "thailand"], ["VND", 26000, "(?:vietnamese )?dongs?|vietnamese (?:money|currency)", "vietnam"], ["IDR", 18400, "(?:indonesian )?rupiahs?|indonesian (?:money|currency)", "indonesia|bali"],
  ["SEK", 10.5, "swedish (?:krona|kronor|kroner|crowns?|money|currency)|krona|kronor", "sweden"], ["NOK", 10, "norwegian (?:krone|kroner|crowns?|money|currency)", "norway"], ["DKK", 7, "danish (?:krone|kroner|crowns?|money|currency)", "denmark"],
  ["ISK", 127, "icelandic (?:krona|kronur|crowns?|money|currency)", "iceland"], ["PLN", 4.2, "(?:polish )?(?:zloty|złoty|zlotys|zloties)|polish (?:money|currency)", "poland"], ["CZK", 23, "czech (?:koruna|korunas|crowns?|money|currency)|korunas?", "the czech republic|czechia|prague"],
  ["HUF", 345, "(?:hungarian )?forints?", "hungary"], ["RON", 5, "romanian (?:leu|lei|money|currency)|lei", "romania"], ["UAH", 45, "(?:ukrainian )?hryvnias?", "ukraine"], ["RUB", 82, "(?:russian )?(?:rubles?|roubles?)|russian (?:money|currency)", "russia"],
  ["TRY", 51, "(?:turkish )?lira|turkish (?:money|currency)", "turkey|turkiye"], ["ILS", 3.3, "(?:israeli )?(?:new )?shekels?", "israel"], ["AED", 3.7, "(?:uae |emirati )?dirhams?", "dubai|the uae|uae|abu dhabi"], ["SAR", 3.75, "saudi (?:riyals?|money|currency)|riyals?", "saudi arabia"],
  ["QAR", 3.65, "qatari (?:riyals?|money|currency)", "qatar"], ["KWD", 0.31, "kuwaiti (?:dinars?|money|currency)", "kuwait"], ["BHD", 0.38, "bahraini (?:dinars?|money|currency)", "bahrain"], ["JOD", 0.71, "jordanian (?:dinars?|money|currency)", "jordan"],
  ["EGP", 54, "egyptian (?:pounds?|money|currency)", "egypt"], ["MAD", 10.3, "moroccan (?:dirhams?|money|currency)", "morocco"], ["ZAR", 18, "(?:south african )?rands?|south african (?:money|currency)", "south africa"], ["NGN", 1400, "(?:nigerian )?nairas?|nigerian (?:money|currency)", "nigeria"],
  ["KES", 130, "kenyan (?:shillings?|money|currency)", "kenya"], ["GHS", 12, "(?:ghanaian )?cedis?", "ghana"], ["ETB", 164, "(?:ethiopian )?birr", "ethiopia"],
].map(([code, per, words, places]) => Object.freeze({ code, per, words: new RegExp(`^(?:${words})$`, "i"), places: new RegExp(`^(?:${places})$`, "i") })));
const BY_CODE = new Map(MONEY.map(money => [money.code, money]));
// In small letters these are words: "all", "try", "cup".
const ALSO_WORDS = new Set(["CUP", "PEN", "COP", "RON", "TRY", "MAD", "SAR"]);
const SIGNS = { $: "dollars", "us$": "USD", "c$": "CAD", "ca$": "CAD", "a$": "AUD", "nz$": "NZD", "hk$": "HKD", "mx$": "MXN", "r$": "BRL", "€": "EUR", "£": "GBP", "¥": "JPY", "₹": "INR", "₩": "KRW", "₱": "PHP", "₺": "TRY", "₪": "ILS", "฿": "THB", "₫": "VND", "₦": "NGN", "₴": "UAH", "₽": "RUB", "zł": "PLN" };

/** Names several countries share. Where the owner lives decides, then the first. */
const SHARED = [
  [/^(?:dollars?|bucks?)$/i, ["USD", "CAD", "AUD", "NZD", "HKD", "SGD", "TWD", "JMD"], "dollars"],
  [/^pesos?$/i, ["MXN", "COP", "ARS", "CLP", "PHP", "DOP", "UYU", "CUP"], "pesos"],
  [/^rupees?$/i, ["INR", "PKR", "LKR", "NPR"], "rupees"],
  [/^(?:krone|kroner|crowns?)$/i, ["DKK", "NOK", "SEK", "CZK", "ISK"], "kroner"],
  [/^dinars?$/i, ["KWD", "BHD", "JOD"], "dinars"],
];
const EURO_CITIES = "Berlin|Paris|Madrid|Rome|Lisbon|Athens|Dublin|Vienna|Brussels|Amsterdam|Helsinki|Zagreb|Bratislava|Ljubljana|Malta|Tallinn|Riga|Vilnius|Luxembourg";
const HOMES = [
  ["EUR", new RegExp(`^Europe/(?:${EURO_CITIES})$`)], ["GBP", /^Europe\/London$/], ["CHF", /^Europe\/Zurich$/], ["SEK", /^Europe\/Stockholm$/], ["NOK", /^Europe\/Oslo$/], ["DKK", /^Europe\/Copenhagen$/], ["PLN", /^Europe\/Warsaw$/], ["CZK", /^Europe\/Prague$/],
  ["CAD", /^America\/(?:Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Regina|St_Johns|Moncton)$/], ["AUD", /^Australia\//], ["NZD", /^Pacific\/Auckland$/], ["MXN", /^America\/(?:Mexico_City|Cancun|Tijuana|Monterrey|Merida|Chihuahua|Hermosillo|Mazatlan|Ciudad_Juarez)$/],
  ["ARS", /^America\/(?:Argentina\/|Buenos_Aires)/], ["COP", /^America\/Bogota$/], ["CLP", /^America\/Santiago$/], ["UYU", /^America\/Montevideo$/], ["DOP", /^America\/Santo_Domingo$/], ["PEN", /^America\/Lima$/], ["BRL", /^America\/(?:Sao_Paulo|Bahia|Fortaleza|Recife|Manaus|Belem)$/],
  ["JMD", /^America\/Jamaica$/], ["JPY", /^Asia\/Tokyo$/], ["INR", /^Asia\/(?:Kolkata|Calcutta)$/], ["PKR", /^Asia\/Karachi$/], ["PHP", /^Asia\/Manila$/], ["SGD", /^Asia\/Singapore$/], ["HKD", /^Asia\/Hong_Kong$/], ["TWD", /^Asia\/Taipei$/], ["CNY", /^Asia\/Shanghai$/], ["KRW", /^Asia\/Seoul$/], ["ZAR", /^Africa\/Johannesburg$/],
];
/** The money of the device's time zone. US dollars when it does not say. */
export const homeMoney = zone => HOMES.find(([, zones]) => zones.test(zone))?.[0] ?? "USD";
/** MONEY-HOME-1: what stands before a sum when nobody named a currency: "a 15 percent tip on 64", "I spent 12 on lunch". It
 *  is set below, by the time zone of the window. Every reader of sums asks here and never writes "$" by itself. */
export const home = { sign: "$", code: "" };
export const liveIn = zone => { home.code = homeMoney(zone); home.sign = homeSign(home.code); };
export const homeSign = code => { try { return new Intl.NumberFormat("en", { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(1).find(({ type }) => type === "currency").value; } catch { return "$"; } };
/** A sign that is a word stands apart: "£12", "kr 12". */
export const withSign = (sign, digits) => `${sign}${/\p{L}$/u.test(sign) ? "\u00a0" : ""}${digits}`;
/** "₹640" and "640 rupees" as "640", where that is the owner's own money: the readers know three signs, and a bare sum is home money. */
export function plainHome(text) {
  if (/^[$€£]$/.test(home.sign) || typeof text !== "string" || /[$€£]|\b(?:dollars?|bucks|euros?|pounds?|quid|convert|exchange)\b/i.test(text)) return text;
  const own = HOME_WORDS[home.sign] ?? [home.sign]; let out = text;
  for (const word of own) { const edge = /^\w/.test(word) ? "\\b" : "", said = word.replace(/[$.]/g, "\\$&"); out = out.replace(new RegExp(`${edge}${said}\\.? ?(?=\\d)`, "gi"), "").replace(new RegExp(`(?<=\\d(?:k|\\.\\d+)?) ?${said}(?![\\w$])`, "gi"), ""); }
  return out;
}
const HOME_WORDS = { "₹": ["₹", "rs", "inr", "rupees?"], "₱": ["₱", "php", "pesos?"], "₦": ["₦", "ngn", "nairas?"], "¥": ["¥", "yen", "yuan", "rmb"], R: ["zar", "rands?", "r"], kr: ["kr", "kroner", "kronor", "krone", "krona"], "zł": ["zł", "pln", "zlot(?:ys?|ies)"], CHF: ["chf", "fr", "francs?"], "R$": ["r$", "reais", "reals?"], "₪": ["₪", "nis", "shekels?"], "₩": ["₩", "won"], "₺": ["₺", "tl", "lira"] };
if (globalThis.document) try { liveIn(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { /* A device without zones keeps the dollar. */ }
const here = () => { try { return homeMoney(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return "USD"; } };

/** { code, shared } for the words of one currency, or null. */
function moneyNamed(raw, home, places = false) {
  const said = raw.trim().replace(/^(?:the|a|an) (?!(?:us|uk|uae|usa|united|netherlands|philippines|czech|dominican)\b)/i, "");
  if (/^[a-z]{3}$/i.test(said) && BY_CODE.has(said.toUpperCase()) && (said === said.toUpperCase() || !ALSO_WORDS.has(said.toUpperCase()))) return { code: said.toUpperCase(), shared: "" };
  for (const [words, codes, name] of SHARED) if (words.test(said)) return { code: codes.includes(home) ? home : codes[0], shared: name === "dollars" ? "" : name };
  const known = MONEY.find(money => money.words.test(said)) ?? (places ? MONEY.find(money => money.places.test(said)) : null);
  return known ? { code: known.code, shared: "" } : null;
}

const SMALL = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const TIMES = { k: 1e3, hundred: 100, thousand: 1e3, million: 1e6, mil: 1e6, billion: 1e9 };
const DIGITS = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+";
const WORDY = `(?:${TENS.join("|")})[- ](?:${SMALL.slice(0, 9).join("|")})|${[...TENS, ...[...SMALL].reverse()].join("|")}|half an?|an?`;
const AMOUNT = new RegExp(`^(${DIGITS}|${WORDY})(?: ?(k|hundred|thousand|million|mil|billion)\\b)?(?: (thousand|million)\\b)?`, "i");
const SIGN = new RegExp(`^(${Object.keys(SIGNS).sort((a, b) => b.length - a.length).map(sign => sign.replaceAll("$", "\\$")).join("|")}) ?`, "i");
function numberOf(word) {
  const said = word.toLowerCase();
  if (/^[\d.]/.test(said)) return Number(said.replaceAll(",", ""));
  if (/^an?$/.test(said)) return 1;
  if (/^half/.test(said)) return 0.5;
  return said.split(/[- ]/).reduce((sum, part) => sum + (SMALL.indexOf(part) + 1 || (TENS.indexOf(part) + 2) * 10), 0);
}
/** "50 dollars", "$50", "5k yen", "a euro": { amount, code, shared }. No amount reads as null. */
function side(raw, home, places = false) {
  let said = raw.trim().replace(/^(?:about|around|roughly|like|only|just) /i, "");
  const sign = SIGN.exec(said); if (sign) said = said.slice(sign[0].length);
  const number = AMOUNT.exec(said);
  if (!number || (sign && !/^[\d.]/.test(number[1]))) {
    const money = sign ? null : moneyNamed(said, home, places);
    return money && { amount: null, ...money };
  }
  const amount = numberOf(number[1]) * (TIMES[number[2]?.toLowerCase()] ?? 1) * (TIMES[number[3]?.toLowerCase()] ?? 1);
  let rest = said.slice(number[0].length).trim();
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12) return null;
  const after = sign ? null : SIGN.exec(rest); if (after && after[0].length === rest.length) return { amount, ...signed(after[1], home) };
  if (!sign) { const money = moneyNamed(rest.replace(/^of /i, ""), home); return money && { amount, ...money }; }
  // "$50 US" and "$50 Canadian" name the dollar after the sign.
  const more = rest && sign[1] === "$" ? moneyNamed(/^(?:us|usd)$/i.test(rest) ? "USD" : rest, home) : null;
  return rest && !more ? null : { amount, ...(more ?? signed(sign[1], home)) };
}
const signed = (sign, home) => { const name = SIGNS[sign.toLowerCase()]; return name === "dollars" ? moneyNamed(name, home) : { code: name, shared: "" }; };

const tidy = text => String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/[\s?.!]+$/, "")
  .replace(/^(?:(?:hey|hi|ok|okay)[, ]+)?(?:athena[, ]+)?(?:please )?(?:(?:can|could|would|will) you )?(?:please )?(?:(?:tell|show|give) me |look up |check )?(?:please )?/i, "")
  .replace(/(?:,? (?:please|right now|now|today|currently|at the moment|these days|roughly|approximately|about))+$/i, "").trim();
const ASK = "(?:(?:how much (?:do|would|will|can|could) i get for|what(?:'s| is|s| are| would| does| do)|how much(?:'s| is| are| does| would| will| do)?|convert|change|exchange|turn|calculate|work out) )";
const CROSS = new RegExp(`^${ASK}?(.{1,50}?)(?: (?:be|worth|equal|equals|come out|come|comes|converted))* (?:in to|into|in|to|as) (.{2,40}?)(?: (?:worth|currency|money|be|get me))?$`, "i");
const HOW_MANY = /^(?:how many|how much in) (.{2,40}?) (?:is|are|in|to|for|does|do|would|will|can i get for|do i get for|would i get for|will i get for|make|equals?) (?:there in )?(.{1,50}?)(?: (?:worth|make|buy|buy me|get me|get|be|equal))?$/i;
const PAIR = "(.{2,30}?)(?: ?\\/ ?| (?:to|and|against|vs\\.?|versus|in|into) )(.{2,30}?)";
const RATES = [
  new RegExp(`^(?:what(?:'s| is|s) )?(?:the )?(?:current |latest |today's |live )?(?:exchange|conversion|currency) rates? (?:for|of|from|between|on) ${PAIR}$`, "i"),
  new RegExp(`^(?:what(?:'s| is|s) )?(?:the )?(?:current |latest |today's |live )?${PAIR}(?: (?:exchange |conversion |currency )?rates?)?$`, "i"),
  new RegExp(`^(?:how(?:'s| is|s)|where(?:'s| is|s)|what(?:'s| is|s)) (.{2,30}?)(?: doing| trading| at| standing| looking)? (?:against|versus|vs\\.?|compared (?:to|with)) (.{2,30}?)$`, "i"),
];
const ONE_RATE = [
  /^(?:what(?:'s| is|s) )?(?:the )?(?:current |latest |today's |live )?(?:exchange|conversion|currency) rates? (?:for|of|on|in) (.{2,30}?)$/i,
  /^(?:what(?:'s| is|s) )?(?:the )?(?:current |latest |today's |live )?(.{2,30}?) (?:exchange|conversion) rates?$/i,
];
const ALONE = /^(?:what(?:'s| is|s| are)|how much(?:'s| is| are)) (.{2,40}?)(?: worth)?$/i;
// A pound of apples, a real one and the sun of Peru: these need a second currency.
const VAGUE = /\b(?:pounds?|real|sol|crowns?|sterling)\b/i;

const pair = (from, to, amount) => !from || !to || from.code === to.code ? null
  : { kind: "fx", amount: amount ?? from.amount ?? 1, from: from.code, to: to.code, ...(to.shared ? { shared: to.shared, took: to.code } : from.shared ? { shared: from.shared, took: from.code } : {}) };

/** { kind: "fx", amount, from, to } or null when the words are not about two currencies. */
export function parseMoneyAbroad(text, home = here()) {
  const ask = tidy(text);
  if (!ask || ask.length > 110 || /[\n\r]/.test(String(text ?? "").trim())) return null;
  const many = HOW_MANY.exec(ask);
  if (many) { const to = side(many[1], home), from = side(many[2], home); if (to && to.amount === null && from) return pair(from, to); }
  const cross = CROSS.exec(ask);
  if (cross) { const from = side(cross[1], home), to = side(cross[2], home, true); if (from?.amount && to && to.amount === null) { const found = pair(from, to); if (found) return found; } }
  for (const pattern of RATES) {
    const hit = pattern.exec(ask), from = hit && side(hit[1], home), to = hit && side(hit[2], home);
    // "Euros and dollars" alone asks nothing.
    if (from && to && to.amount === null && !(/ and /i.test(ask) && !/\brates?$|^(?:.*\b)?rates? /i.test(ask))) return pair(from, to);
  }
  for (const pattern of ONE_RATE) {
    const hit = pattern.exec(ask), one = hit && side(hit[1], home, true);
    if (one && one.amount === null) return one.code === home ? null : pair({ code: home, shared: "" }, one);
  }
  const alone = ALONE.exec(ask);
  if (alone && !VAGUE.test(alone[1])) { const from = side(alone[1], home); // "What is a euro" wants it explained.
    if (from && (/\d/.test(alone[1]) || (/^how much/i.test(ask) && (from.amount || /^the /i.test(alone[1]))))) return pair(from, { code: home, shared: "" }); }
  return null;
}

/** "And in yen?", "what about 200?", "the other way": the same sum again, changed. */
export function followMoney(text, last, home = here()) {
  if (last?.kind !== "fx") return null;
  const ask = tidy(text).replace(/^(?:(?:and|ok|okay|so|now)[, ]+)+/i, "").replace(/^(?:what about|how about|what's|what is|how much is|make it) /i, "").replace(/^and /i, "");
  if (!ask || ask.length > 60) return null;
  if (/^(?:the )?(?:other way(?: a?round)?|opposite(?: way)?|reverse(?: (?:it|that))?)$/i.test(ask)) return pair({ code: last.to }, { code: last.from }, last.amount);
  const into = /^(?:that )?(?:in|into|to) (.{2,40})$/i.exec(ask), money = side(into?.[1] ?? ask, home, !!into), number = AMOUNT.exec(ask);
  if (money && money.amount === null) return pair({ code: last.from, shared: "" }, money, last.amount);
  if (into) return null;
  if (money) return pair(money, { code: money.code === last.to ? last.from : last.to, shared: "" });
  return number && number[0].length === ask.length && /^[\d.]/.test(ask) ? pair({ code: last.from }, { code: last.to }, numberOf(number[1]) * (TIMES[number[2]?.toLowerCase()] ?? 1) * (TIMES[number[3]?.toLowerCase()] ?? 1)) : null;
}
/** What the newest of these messages asked, read with the ones before it. */
export const moneyLast = (asks, home = here()) => asks.slice(-12).reduce((last, said) => parseMoneyAbroad(said, home) ?? followMoney(said, last, home), null);

// ---- The rate, and the answer in words ------------------------------------
/** The pair as it is quoted: the stronger money first, so no digits are lost. */
export function quotedPair({ from, to }) {
  const flip = BY_CODE.get(from).per > BY_CODE.get(to).per, [one, other] = flip ? [to, from] : [from, to];
  return { one, other, flip, symbol: `${one}${other}=X` };
}
/** The answer from a quote of `one` in `other`: { rate, before, line, time, source }. */
export function moneyItem(request, quote) {
  const { one, other, flip } = quotedPair(request);
  if (!Number.isFinite(quote.rate) || quote.rate <= 0) throw new Error("There is no usable rate for those two currencies.");
  return { kind: "fx", ...request, one, other, rate: quote.rate, value: flip ? request.amount / quote.rate : request.amount * quote.rate, line: quote.line ?? [], time: quote.time, source: quote.source };
}
/** Every rate against the US dollar at once, for when the first source has no answer. */
export function parseRates(text, { one, other }) {
  let data; try { data = JSON.parse(text)?.data; } catch { throw new Error("Coinbase sent something Athena cannot read."); }
  const of = code => (code === "USD" ? 1 : typeof data?.rates?.[code] === "string" ? Number(data.rates[code]) : NaN), rate = of(other) / of(one);
  if (data?.currency !== "USD" || !Number.isFinite(rate) || rate <= 0) throw new Error("Coinbase has no rate for those two currencies.");
  return rate;
}

const digitsFor = (value, code) => {
  const usual = new Intl.NumberFormat("en-US", { style: "currency", currency: code }).resolvedOptions().maximumFractionDigits;
  return value < 1 ? { maximumSignificantDigits: value < 0.01 ? 2 : 3 } : Number.isInteger(value) || (!usual && value >= 100) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 };
};
/** 999.07, 26,038 or 0.0062. */
export const figure = (value, code) => new Intl.NumberFormat("en-US", digitsFor(value, code)).format(value);
/** "Mexican pesos", or "Mexican peso" for one. */
export const moneyName = (code, value = 2) => new Intl.NumberFormat("en-US", { style: "currency", currency: code, currencyDisplay: "name", maximumFractionDigits: 0, minimumFractionDigits: 0 }).formatToParts(value === 1 ? 1 : 2).find(part => part.type === "currency").value;
export const inWords = (value, code) => `${figure(value, code)} ${moneyName(code, value)}`;
/** The rate alone, with five figures: "19.981". */
export const rateFigure = rate => new Intl.NumberFormat("en-US", { maximumSignificantDigits: 5 }).format(rate);
/** 1 of each in the other. */
export const bothWays = item => [[`1 ${moneyName(item.one, 1)}`, `${rateFigure(item.rate)} ${moneyName(item.other)}`], [`1 ${moneyName(item.other, 1)}`, `${rateFigure(1 / item.rate)} ${moneyName(item.one)}`]];
export function moneyWords(item, when) {
  const sum = `${inWords(item.amount, item.from)} is ${item.source === "Coinbase" ? "about " : ""}${inWords(item.value, item.to)}`;
  return `${sum}${item.amount === 1 && item.from === item.one ? "" : `, at ${rateFigure(item.rate)} to the ${moneyName(item.one, 1)}`}${when ? `, as of ${when}` : ""}.${sharedWords(item)}`;
}
/** Pesos are money in eight countries, so the guess is said. */
export const sharedWords = ({ shared, took }) => shared ? ` I took ${shared} to be ${moneyName(took)}. Say the country if you meant others.` : "";
