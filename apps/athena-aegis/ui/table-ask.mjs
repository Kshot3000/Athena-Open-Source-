/**
 * TABLE-ASK-1: "how much did I spend on groceries?" about a bank export.
 *
 * Her model has room for a few pages of a file, so a sum over 1,500 rows was a
 * guess. What can be counted is counted here, over every row, and the answer
 * says which rows went into it. Anything else goes on to her model, which gets
 * the figures of the whole table in front (`tableFacts`). Pure: no model.
 */
import { RegExp } from "./kept-pattern.mjs";
import { byMonths, dayIn, fold, readTable } from "./table-read.mjs";

const MONTH = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const M = `(${MONTH.join("|")}|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\\.?`, monthOf = word => MONTH.findIndex(name => name.startsWith(word.slice(0, 3).toLowerCase())), noon = (year, month, day) => new Date(year, month, day, 12).getTime(), DAY = 864e5;
const COUNTED = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20 };

/** The days a question is about: "in March", "last month", "from January to March", "on June 5", "since May". The rest of the sentence comes back without them. */
export function spanIn(text, { last, now = new Date() }) {
  const end = new Date(last ?? now), today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12), year = today.getFullYear(), month = today.getMonth();
  // A month without its year is the last one the file can hold.
  const whole = (m, y) => { const own = y ?? (m > end.getMonth() ? end.getFullYear() - 1 : end.getFullYear()); return { from: noon(own, m, 1), to: noon(own, m + 1, 0), words: `in ${title(MONTH[m])}${y || own !== year ? ` ${own}` : ""}` }; }, title = word => word[0].toUpperCase() + word.slice(1);
  const words = (from, to) => `from ${dayWords(from)} to ${dayWords(to)}`, tries = [
    [new RegExp(`\\b(?:from|between) ${M}(?: (\\d{4}))? (?:to|and|through|until|till|-) ${M}(?: (\\d{4}))?\\b`, "i"), hit => { const b = whole(monthOf(hit[3]), hit[4] && +hit[4]), a = whole(monthOf(hit[1]), hit[2] ? +hit[2] : new Date(b.to).getFullYear() - (monthOf(hit[1]) > monthOf(hit[3]) ? 1 : 0)); return { from: a.from, to: b.to, words: words(a.from, b.to) }; }],
    [new RegExp(`\\b(?:on |the )*${M} (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?\\b`, "i"), hit => { const m = monthOf(hit[1]), day = noon(hit[3] ? +hit[3] : new Date(whole(m).from).getFullYear(), m, +hit[2]); return { from: day, to: day, words: `on ${dayWords(day)}` }; }],
    [/\b(?:on )?(\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d\d-\d\d)\b/, hit => { const day = dayIn(hit[1]); return day && { from: day, to: day, words: `on ${dayWords(day)}` }; }],
    [new RegExp(`\\bsince ${M}(?: (\\d{4}))?\\b`, "i"), hit => { const a = whole(monthOf(hit[1]), hit[2] && +hit[2]); return { from: a.from, to: Infinity, words: `since ${title(MONTH[monthOf(hit[1])])}` }; }],
    [new RegExp(`\\b(?:(?:in|for|during|over|of|this|last) )?(?:the month of )?${M.replace("may|", "").replace(")\\.?", "|(?<=(?:in|for|during|of|last|this) )may)\\.?")}(?: (?:of )?(\\d{4}))?\\b(?!['’])`, "i"), hit => whole(monthOf(hit[1]), hit[2] && +hit[2])],
    [/\b(?:in |for |during )?(?:the )?(?:q([1-4])|(first|second|third|fourth|last) quarter)(?: (?:of )?(\d{4}))?\b/i, hit => { const q = hit[1] ? +hit[1] - 1 : ["first", "second", "third", "fourth", "last"].indexOf(hit[2].toLowerCase()) % 4 + (hit[2].toLowerCase() === "last" ? 3 : 0), y = hit[3] ? +hit[3] : end.getFullYear(); return { from: noon(y, q * 3, 1), to: noon(y, q * 3 + 3, 0), words: `in the ${["first", "second", "third", "fourth"][q]} quarter of ${y}` }; }],
    [/\b(?:in |for |during |over )?(?:the )?last (\d{1,3}|two|three|four|five|six|ten) (day|week|month)s\b/i, hit => { const many = +hit[1] || COUNTED[hit[1].toLowerCase()], unit = hit[2].toLowerCase(), from = unit === "month" ? noon(year, month - many, today.getDate() + 1) : today.getTime() - (many * (unit === "week" ? 7 : 1) - 1) * DAY; return { from, to: today.getTime(), words: `in the last ${many} ${unit}s` }; }],
    [/\b(?:in |for |during |over |this |last )?(?:the )?(spring|summer|fall|autumn|winter)(?: (?:of )?(\d{4}))?\b/i, hit => { const first = { spring: 2, summer: 5, fall: 8, autumn: 8, winter: 11 }[hit[1].toLowerCase()], y = hit[2] ? +hit[2] : end.getFullYear() - (noon(end.getFullYear(), first, 1) > end.getTime() ? 1 : 0); return { from: noon(y, first, 1), to: noon(y, first + 3, 0), words: `in the ${hit[1].toLowerCase()}${y === year ? "" : ` of ${y}`}` }; }],
    [/\b(?:in |for |during )?(this|last) (week|month|year)\b/i, hit => { const back = hit[1].toLowerCase() === "last" ? 1 : 0, unit = hit[2].toLowerCase(), name = `${hit[1].toLowerCase()} ${unit}`; if (unit === "month") return { from: noon(year, month - back, 1), to: noon(year, month - back + 1, 0), words: name }; if (unit === "year") return { from: noon(year - back, 0, 1), to: noon(year - back, 11, 31), words: name }; const start = today.getTime() - ((today.getDay() + 6) % 7 + back * 7) * DAY; return { from: start, to: start + 6 * DAY, words: name }; }],
    [/\b(today|yesterday)\b/i, hit => { const day = today.getTime() - (hit[1].toLowerCase() === "yesterday" ? DAY : 0); return { from: day, to: day, words: hit[1].toLowerCase() }; }],
    [/\b(?:in|for|during|of) (20\d\d)\b/i, hit => ({ from: noon(+hit[1], 0, 1), to: noon(+hit[1], 11, 31), words: `in ${hit[1]}` })],
  ];
  for (const [form, make] of tries) { const hit = form.exec(text), span = hit && make(hit); if (span) return { span: { ...span, to: span.to === Infinity ? Infinity : span.to + DAY / 3, from: span.from - DAY / 3 }, rest: (text.slice(0, hit.index) + " " + text.slice(hit.index + hit[0].length)).replace(/ {2,}/g, " ").trim() }; }
  return { span: null, rest: text };
}
/** A sheet with the months across the top knows no days, and often no year. */
const dated = ({ months }, time, year = true) => months ? new Date(time).toLocaleDateString("en-US", { month: "long", ...(year && months === "year" && { year: "numeric" }) }) : dayWords(time, year);
const dayWords = (time, year = true) => new Date(time).toLocaleDateString("en-US", { month: "long", day: "numeric", ...(year && { year: "numeric" }) });

// The same thing as people say it and as it stands in an account statement.
const ALSO = [["amazon", "amzn"], ["whole foods", "wholefds", "wfm"], ["mcdonalds", "mcdonald", "mcd"], ["walmart", "wal mart", "wm supercenter"], ["costco", "costco whse"], ["target", "target t"], ["eating out", "restaurants", "restaurant", "dining", "dining out", "food drink", "takeout"], ["groceries", "grocery", "supermarket", "supermarkets"], ["gas", "fuel", "gasoline"], ["coffee", "starbucks", "dunkin", "peets", "cafe"], ["streaming", "netflix", "hulu", "spotify", "disney plus", "max"], ["rideshare", "uber", "lyft"], ["pharmacy", "cvs", "walgreens", "rite aid"], ["health", "medical", "healthcare"], ["rent", "mortgage"], ["utilities", "bills utilities", "electric", "electricity"], ["paycheck", "paychecks", "payroll", "salary", "direct dep"], ["entertainment", "fun"]];
const one = word => word.length > 3 ? word.replace(/ies$/, "y").replace(/([^s])s$/, "$1") : word, forms = phrase => { const own = fold(phrase), set = ALSO.find(list => list.includes(own) || list.includes(one(own))); return [...new Set([own, one(own), ...(set ?? [])])].filter(Boolean); };
/** Where in the table these words stand: a category they name, or else any cell that holds them. */
const SORTS = /\b(?:category|categories|kategorie|categoria|categorie)\b/;
function rowsWith(table, phrase, kinds = false) {
  const list = forms(phrase), words = table.columns.map((each, nr) => ({ ...each, nr })).filter(({ kind }) => kind === "words"), said = table.rows.map(row => row.said ??= words.map(({ nr }) => fold(row[nr])));
  const begins = (cell, form) => cell === form || cell.startsWith(form + " ") || one(cell) === form, holds = (cell, form) => (" " + cell).includes(" " + form) && (form.length > 3 || (" " + cell + " ").includes(" " + form + " ")) || form.length > 5 && cell.replace(/ /g, "").includes(form.replace(/ /g, ""));
  // A column with the same few words again and again is one of kinds, and there "gas" means that kind and no gas company.
  const starts = (cell, form) => form.length > 2 && cell.startsWith(form) && !cell.includes(" ") && cell.length < form.length + 5;
  const few = words.filter(({ known }, at) => { const seen = new Set(said.map(row => row[at])); return SORTS.test(known) || seen.size <= Math.max(3, Math.min(60, table.rows.length / 4)); });
  for (const { nr, name } of few) { const at = words.findIndex(each => each.nr === nr); for (const form of list) { const hits = table.rows.filter((_, row) => begins(said[row][at], form) || starts(said[row][at], form)); if (hits.length) return { rows: new Set(hits), column: nr, name, kinds: [...new Set(hits.map(row => row[nr]))] }; } }
  if (kinds) return null; const own = list.slice(0, 2), near = forms => words.map(({ nr, name }, at) => ({ nr, name, hits: table.rows.filter((_, row) => forms.some(form => holds(said[row][at], form))) })).sort((a, b) => b.hits.length - a.hits.length)[0];
  for (const forms of [own, list]) { const best = near(forms); if (best?.hits.length) return { rows: new Set(best.hits), column: best.nr, name: best.name, kinds: [...new Set(best.hits.map(row => row[best.nr]))] }; }
  return null;
}

const EMPTY = new Set("a an the my our all any total of on in at for to from with by and or is are was were be been do does did i we you it they them there that this these those have has had got get me us so please just again overall altogether together file table sheet spreadsheet statement export csv excel list document report data rows row money spend spent spending spendings pay paid paying payment payments purchase purchases transaction transactions charge charges expense expenses cost costs bought buy go went going visit visits visited times time much many how what whats which who when where thing things stuff earn earned make made come came income each every per entire whole amount amounts sum sums dollars euros bucks up out add number count worked work shop shopping order orders trip trips ride rides average column columns sell sells sold selling bill bills most least say says contain contains everything anything something revenue turnover sales purchased orders best worst drive drove driven travel travelled yes no".split(" "));
// These say nothing by themselves, unless the table has a kind of that name: "shopping", "bills".
const WEAK = /^(?:shopping|shop|bills?|work|orders?|trips?|income|expenses?)$/;
const AMOUNTS = { smallest: 1, lowest: 1, cheapest: 1, least: 1, minimum: 1 };
const LEAD = /^(?:(?:and|ok|okay|so|then|now|also|hey|well)[, ]+)+/i, TAIL = /[,]? (?:(?:in|from|on|according to|based on|using|of) )?(?:this|the|that|my) (?:attached )?(?:file|csv|spreadsheet|table|sheet|statement|export|document|list|excel(?: file)?|bank statement|data)(?= |$)/gi;

const MOST = /^(?:on )?(?:who|which|what|where|when)\b.*\b(?:the )?(most|least)(?: (?:expensive|costly)$|\b(?! (?:expensive|costly)))/i;
const kindOf = text =>
  /\b(?:who|which|what)\b.*\b(?:owes?|(?:has|have)(?:n'?t| not) paid|(?:is|are)(?:n'?t| not) paid|not paid|unpaid|outstanding|overdue)\b|^(?:show me |list )?(?:the |all )*unpaid\b|\bhow much (?:is|am i|do (?:they|people)|does \w+)?.{0,12}\b(?:owed?|unpaid|outstanding|still open)\b/i.test(text) ? "open"
  : MOST.test(text) || /\bwhere (?:does|did|is|has) (?:all )?(?:my|the|our) money\b|\bwhat (?:do|did|have) (?:i|we) (?:spen[dt]) (?:the )?most(?: money)? on\b|\bbreak (?:it|this|that|everything|my spending|them|the spending) ?down\b|\b(?:per|by|each|every|for each) (?:category|categories|month|week|day|year|customer|client|person|shop|store|merchant|region|product|type|kind|name|\w+)$|\bhow much\b.*\b(?:per|by|each|every) (?:month|week|day|year)\b/i.test(text) && !/\b(?:average|mean|how (?:many|often))\b/i.test(text) ? "group"
  : /^when (?:did|was|were) (?!it\b|that\b)/i.test(text) || /\bwhen (?:did|was|have)\b.*\b(?:last|latest|first|most recent)\b|\b(?:last|latest|first|most recent) time\b/i.test(text) ? "when"
  : /\b(?:on average|average|mean)\b/i.test(text) ? "average"
  : /\b(?:biggest|largest|highest|most expensive|priciest|smallest|lowest|cheapest|top \d+|maximum|minimum|best|longest)\b/i.test(text) ? "top"
  : /\bhow (?:many|often)\b|^(?:the )?number of\b|^count\b/i.test(text) ? "count"
  : /^(?:show|list|give|tell)(?: me)?\b(?! (?:how|what|why))|^what (?:did|have) (?:i|we) (?:buy|bought|spend|spent|paid|pay)\b(?!.*\bmost\b)|^which\b/i.test(text) ? "list"
  : /\bhow much\b|\b(?:what(?:'s| is| was| were)|whats|give me|tell me|show me|work out|calculate)?\b.{0,12}\b(?:total|sum)\b|\badd (?:up|it up|them up|everything up)|\bin total\b/i.test(text) ? "total" : "";

/**
 * @param content the question  @param table from readTable()
 * @param lately what the answer before was about, so "and in November?" goes on
 * @returns {{text, wish}} or null, and then her model answers
 */
export function askTable(content, table, { now = new Date(), money = (value, currency) => value.toLocaleString("en-US", { style: "currency", currency }), lately = null, name = "the file" } = {}) {
  let text = String(content ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[?!.\s]+$/, "").replace(LEAD, ""); if (!text || text.length > 160 || /[:;]/.test(text)) return null;
  text = text.replace(/^(?:can|could|would) you (?:please )?(?=\w)|^please /i, "").replace(TAIL, "").trim();
  // These have a word such as "make" or "every" in them, and ask for something else.
  if (/^(?:what|how|why|who)?$|^(?:make|set|do|keep|remind|wake|write|draw|play|open|start|turn|send|call|put)\b(?! (?:a )?(?:total|sum))|\bwhat (?:do|should|can|could) (?:i|we) (?:have to |need to )?do\b|\bhow are you\b|, no\b|\bwhat (?:does|do|did) .{1,40} mean\b|\b(?:should|ever|recipe|does this make|can (?:i|we) (?:spend|afford|buy))\b|\b(?:i|we) (?:make|earn|have|get|am|was) \$?\d|\bwhat do you\b|\b(?:do|did) (?:i|we)(?: still)? owe\b/i.test(text)) return null;
  if (!lately && /^(?:(?:per|by|each|every) \w+|(?:show|give|tell) me (?:the )?[\w'’]+(?: [\w'’]+)?)$/i.test(text) && !/^(?:per|by)\b|\b(?:spending|purchases|expenses|charges|payments|income|totals?|rows|jobs|orders|invoices|everything|all|deposits|sales)\b/i.test(text)) return null;
  const facts = { money: value => money(value, table.currency), name };
  if (/^(?:summari[sz]e|sum up|describe|explain|give me (?:a|the) (?:summary|overview)|an? (?:summary|overview))(?: (?:it|this|that|of|the|whole|file|for|me|please|everything|all|briefly|quickly|in it))*$|^(?:what(?:'s| is| does| do)?|tell me what(?:'s| is)?|describe|summari[sz]e|explain)(?: (?:in|about|it|is|this|that|inside|contain|show|have|the|here|say|all))*$|^(?:what (?:columns|headings)|how many (?:rows|lines|entries))(?: (?:are|does|do|there|it|have|has|in|is))*$|^(?:summari[sz]e|describe|explain) (?:it|this|that)$|^what(?:'s| is) (?:this|that|it)(?: about)?$/i.test(text)) return { text: about(table, facts, !/^(?:how many|what (?:columns|headings))/i.test(text)), wish: null, about: true };
  const follows = lately && /^(?:what about|how about|and|same for|only|just)? ?(?:in|on|at|for|with|from|to|since|during|last|this)?\b/i.test(text) && !kindOf(text), them = lately && /^(?:(?:show|list|give|tell)(?: me)? (?:them|those|these|all of them|all)|which (?:ones|are they|were they)|what (?:are|were) (?:they|those|these)|(?:show|see) (?:the )?details)$/i.test(text);
  if (them) return answer({ ...lately, kind: "list" }, table, facts);
  if (/^(?:the )?(?:smallest|biggest|largest|cheapest|lowest|highest|average|most expensive)(?: one)?$/i.test(text) && !lately) return null;
  let kind = kindOf(text); if (!kind && !follows) return null;
  // "How much is a latte at Starbucks" asks for a price, not for a sum.
  const price = /^how (?:much|many) (?:is|are|does|do|would|should|can|could) (?!(?:i|we|my|our|the total|in total|unpaid|owed|still|outstanding|there|left)\b)/i.test(text) && !String(content).match(TAIL);
  if (follows && !/^(?:what about|how about|and|same for|only|just|in|on|at|for|with|from|to|since|during|last|this)\b/i.test(text) && !/^(?:and|so|ok|okay|then)\b/i.test(String(content).trim())) return null;
  // Without a column of days a month can still be the name of a sheet or of a column.
  const { span, rest } = table.day >= 0 ? spanIn(text, { last: table.last, now }) : { span: null, rest: text };
  // "How much do I make a month" is an average; "my best month" the month with the most.
  if (kind === "total" && /\ba (?:day|week|month|year)\b/i.test(rest)) kind = "average";
  const peak = /\b(best|worst|biggest|highest|most expensive|priciest|cheapest|lowest|smallest) (day|week|month|year)\b/i.exec(rest); if (peak && (table.day < 0 || table.mixed && /best|worst/i.test(peak[1]))) return null;
  // Which figures: a column that is named ("how many hours"), or what was paid.
  const figures = table.columns.map((each, nr) => ({ ...each, nr })).filter(each => each.kind === "figure"), said = ` ${fold(rest)} `, named = figures.filter(({ known }) => known && (said.includes(` ${known} `) || said.includes(` ${one(known)} `) || known.split(" ").some(word => word.length > 3 && !EMPTY.has(word) && said.includes(` ${word} `)))).sort((a, b) => b.known.length - a.known.length)[0];
  const came = /\b(?:earn(?:ed)?|ma[dk]e|get paid|got paid|come in|came in|coming in|income|receive[d]?|deposit(?:s|ed)?|paycheck|(?:pay|paid|pays) (?:me|us)|s[eo]ll|sold|sales|revenue|turnover)\b/i.test(rest) && !/\b(?:spen[dt]|purchases?|bought|buy|payments?)\b/i.test(rest), spent = /\b(?:spen[dt]|spending|paid|pay|cost|costs|bought|buy|purchases?|charges?|expenses?|expensive|payments?|money go)\b/i.test(rest), wish = { kind, span, column: -1, side: came ? "in" : spent ? "out" : "", with: [], low: Object.keys(AMOUNTS).some(word => said.includes(` ${word} `)), many: 1, by: null };
  if (came && !spent && !named && table.amount >= 0 && !table.pair && !table.mixed && (rowsBelow(table) || /\b(?:cost|spent|expenses?|debit|withdrawals?|kosten|ausgaben?)\b/.test(table.columns[table.amount].known))) return { text: `Nothing came in: ${name} holds only money that went out.`, wish: null };
  const long = kind === "top" && /\blongest\b/i.test(rest) && figures.find(({ known }) => /\b(?:hours?|minutes?|duration|time|stunden|dauer)\b/.test(known)), own = named ?? long ?? null;
  const cash = own ? own.money : table.amount >= 0 || !!table.pair; wish.column = own && (own.nr !== table.amount || table.piece >= 0) ? own.nr : -1;
  // What else the sentence names must stand in the table.
  let left = rest.replace(/^(?:what|how) about\b|^same for\b/i, " ").replace(/\b(?:how much|how many|how often)\b/gi, " ").replace(/^(what|who|where|when)'s\b/i, "$1");
  if (kind === "top") { wish.word = /\b(?:biggest|largest|highest|most expensive|priciest|smallest|lowest|cheapest|best|longest)\b/i.exec(left)?.[0].toLowerCase(); const many = /\b(?:top |the )?(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten) (?:biggest|largest|highest|most|smallest|lowest|cheapest)\b|\btop (\d{1,2}|three|five|ten|twenty)\b/i.exec(left); if (many) { const word = (many[1] ?? many[2]).toLowerCase(); wish.many = Math.min(20, +word || COUNTED[word] || 1); left = left.replace(many[0], " "); } left = left.replace(/\b(?:biggest|largest|highest|most expensive|priciest|smallest|lowest|cheapest|maximum|minimum|best|longest|single|one|ones)\b/gi, " "); }
  if (kind === "average") left = left.replace(/\b(?:on average|average|mean)\b/gi, " ");
  if (kind === "when") left = left.replace(/\b(?:last|latest|first|most recent)\b/gi, " ");
  if (kind === "open") left = left.replace(/\b(?:owes?|owed|still|unpaid|outstanding|overdue|open|not|has|have|hasn't|haven't|isn't|aren't|yet|people|customers?|clients?|jobs?|invoices?|ones?)\b/gi, " ");
  if (kind === "list") left = left.replace(/^(?:show|list|give|tell)\b/i, " ");
  const grouped = /\b(?:per|by|each|every|for each|a) (month|week|day|year)\b/i.exec(left) ?? /\b(?:per|by|each|every|for each) ([\w ]+)$/i.exec(left);
  if (peak) { left = left.replace(peak[1], " "); kind = wish.kind = "group"; wish.most = /worst|cheapest|lowest|smallest/i.test(peak[1]) ? "least" : "most"; wish.by = { unit: peak[2].toLowerCase() }; left = left.replace(/\b(?:day|week|month|year)\b/i, " "); }
  const most = !peak && kind === "group" ? MOST.exec(left) : null; if (most) { wish.most = most[1].toLowerCase(); const word = /^(?:on |in )?(?:which|what) (\w+)\b(?! (?:i|we)\b)/i.exec(left)?.[1]?.toLowerCase(), who = /^who\b/i.test(left); if (word && /^(?:day|week|month|year)$/.test(word)) { if (table.day < 0) return null; wish.by = { unit: word }; left = left.replace(word, " "); } else if (/^(?:shop|store|place|merchant|company|business|restaurant)$/.test(word)) { wish.by = { column: nameOf(table) }; if (wish.by.column < 0) return null; left = left.replace(word, " "); }
    else if (word && !EMPTY.has(word) || who) { const hit = table.columns.findIndex(({ kind, known }) => kind === "words" && (who ? /\b(?:customer|client|name|who|company|person|kunde|cliente?|payee)\b/.test(known) : known.split(" ").some(part => one(part) === one(word)))); if (hit < 0) return null; wish.by = { column: hit }; if (word) left = left.replace(word, " "); } left = left.replace(/\bwhen\b|\b(?:expensive|costly)\b/gi, " "); }
  if (!wish.by && (kind === "group" || (kind === "average" || kind === "count") && grouped && /^(?:month|week|day|year)$/i.test(grouped[1]))) {
    const word = grouped?.[1].toLowerCase() ?? "", unit = /^(?:month|week|day|year)$/.test(word) ? word : ""; if (grouped) left = `${left.slice(0, grouped.index)} ${left.slice(grouped.index + grouped[0].length)}`;
    if (unit) { if (table.day < 0) return null; wish.by = { unit }; }
    else { const kinds = table.columns.map((each, nr) => ({ ...each, nr })).filter(each => each.kind === "words"), asked = word && kinds.find(({ known }) => one(known) === one(fold(word)) || known.split(" ").some(part => one(part) === one(fold(word)))), few = ({ nr }) => new Set(table.rows.map(row => fold(row[nr]))).size, usual = kinds.find(({ known }) => /\b(?:category|kategorie|categoria|categorie)\b/.test(known)) ?? kinds.filter(each => few(each) > 1 && few(each) <= Math.max(2, table.rows.length / 3)).sort((a, b) => few(b) - few(a))[0]; if (word && !asked && !/^(?:categor(?:y|ies)|type|kind|shop|store|merchant|customer|client|person|name)$/.test(word)) return null; const by = asked || usual; if (!by) return null; wish.by = { column: by.nr }; }
    left = left.replace(/\b(?:break (?:it|this|that|everything|my spending|them|the spending) ?down|where|most|goes|go)\b/gi, " ");
  }
  // "Average hours per job": one job is one row.
  const headed = phrase => { const own = one(fold(phrase)); return table.columns.findIndex(({ kind, known }) => kind === "words" && own.length > 2 && known.split(" ").some(part => one(part) === own)); };
  const known = new Set(figures.flatMap(each => each.known.split(" ").flatMap(word => [word, one(word)]))), lost = [];
  for (const phrase of left.split(/\b(?:on|at|for|to|from|with|by|in|of|than|did|do|does|were|was|are|is)\b/i)) {
    const weak = phrase.trim().split(" ").filter(word => WEAK.test(fold(word))); if (weak.length && phrase.trim().split(" ").every(word => EMPTY.has(fold(word)))) { const hit = rowsWith(table, weak[0], true); if (hit) { wish.with.push({ said: [weak[0]], rows: hit.rows, hits: [hit] }); continue; } if (/^(?:shopping|bills?|trips?)$/.test(fold(weak[0])) && /\b(?:on|for) (?:the |my |our )?(?:shopping|bills?|trips?)\b|^(?:what|how) about/i.test(rest)) { lost.push(weak[0]); continue; } }
    const parts = phrase.split(/\s*(?:,|\band\b|\bor\b|&)\s*/i).map(part => { const words = part.trim().split(" ").filter(Boolean), keep = words.filter(word => !EMPTY.has(fold(word)) && !(named && known.has(fold(word)))); return keep.length ? { all: words.filter((word, at) => at >= words.indexOf(keep[0]) && at <= words.lastIndexOf(keep.at(-1))).join(" "), keep: keep.join(" "), raw: part.trim() } : null; }).filter(Boolean);
    if (!parts.length) continue; const hits = parts.map(part => ({ said: ALSO.some(list => list.includes(fold(part.raw))) ? part.raw : part.all, hit: (part.raw !== part.all && ALSO.some(list => list.includes(fold(part.raw))) ? rowsWith(table, part.raw) : null) ?? rowsWith(table, part.all) ?? (part.keep !== part.all ? rowsWith(table, part.keep) : null) })); for (const each of hits) if (!each.hit) { const own = headed(each.said); if (own < 0 || !["count", "average", "top", "list", "open"].includes(kind)) lost.push(each.said); else if (kind === "count") wish.kinds = own; }
    if (hits.some(each => each.hit)) wish.with.push({ said: hits.filter(each => each.hit).map(each => each.said), rows: new Set(hits.flatMap(each => [...each.hit?.rows ?? []])), hits: hits.filter(each => each.hit).map(each => each.hit) });
  }
  if (follows) { const old = lately, turned = { ...old, ...(span && { span }), ...(wish.with.length && { with: wish.with }) }; if (!span && !wish.with.length) return lost.length === 1 && /^(?:what about|how about|and)\b/i.test(String(content).trim()) ? { text: nothing(lost[0], table, facts), wish: old, none: true } : null; return lost.length ? null : answer(turned, table, facts); }
  // Her own tools and her model answer what this table says nothing about.
  const about_ = kind === "top" && /^(?:what|which)(?:'s| is| was| were)? (?:the )?[a-z ]+(?: ones?)?$/i.test(text) && !fold(left).split(" ").some(word => word && !EMPTY.has(word)) || wish.with.length || own || wish.kinds !== undefined || span || spent || came || ["open", "group"].includes(kind) || /\b(?:total|sum|rows|entries|add)\b/i.test(rest) || !!String(content).match(TAIL);
  if (lost.length) return !price && (spent || came) && lost.length === 1 && kind !== "group" && lost[0].split(" ").length < 4 && !/\d/.test(lost[0]) && /^(?:how|when|did|what (?:did|was|have)|who|have)\b/i.test(text) ? { text: nothing(lost[0], table, facts), wish: null, none: true } : null;
  if (!about_ || !cash && !own && ["total", "average", "top"].includes(kind)) return null;
  return answer(wish, table, facts);
}

/** The column that says who or what a row is about. */
function nameOf(table) {
  const words = table.columns.map((each, nr) => ({ ...each, nr })).filter(({ kind }) => kind === "words"); return (words.find(({ known }) => /\b(?:description|merchant|payee|name|customer|client|auftraggeber|empfanger|descripcion|libelle|descrizione|descricao|item|what|details)\b/.test(known)) ?? words.sort((a, b) => avg(table, b.nr) - avg(table, a.nr))[0])?.nr ?? -1;
}
const plural = (many, word) => `${many.toLocaleString("en-US")} ${word}${many === 1 ? "" : "s"}`;
const sayAll = list => list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`, short = (text, most = 48) => text.length > most ? `${text.slice(0, most - 1).trim()}…` : text;
const nothing = (word, table, { name }) => `I find nothing with “${word}” in ${name}. I looked through all ${plural(table.rows.length, "row")}.`;

/** What one row counts for: money spent or come in above zero, and the figure as it stands for any other column. */
function valueOf(wish, table) {
  if (wish.column >= 0) return row => row[wish.column];
  if (table.piece >= 0) return row => row[table.amount] === null || row[table.piece] === null ? null : row[table.amount] * row[table.piece];
  const { pair, amount, sign } = table; if (pair && !(wish.side === "" && amount >= 0 && amount !== pair.out && amount !== pair.in)) { const turn = wish.side === "in" ? -1 : 1; return row => row[pair.out] === null && row[pair.in] === null ? null : turn * (Math.abs(row[pair.out] ?? 0) - Math.abs(row[pair.in] ?? 0)) || 0; }
  if (amount < 0) return () => null; return !table.mixed ? row => row[amount] === null ? null : Math.abs(row[amount]) * (Math.sign(row[amount]) || 1) * (rowsBelow(table) ? -1 : 1) : wish.side === "in" ? row => row[amount] === null ? null : -row[amount] * sign : row => row[amount] === null ? null : row[amount] * sign;
}
const rowsBelow = table => table.below ??= table.rows.every(row => !(row[table.amount] > 0));

function answer(wish, table, facts) {
  const { columns, day } = table, value = valueOf(wish, table), cash = wish.column < 0 || columns[wish.column].money, show = number => cash ? facts.money(Math.abs(number) < .005 ? 0 : number) : `${Number(number.toFixed(2)).toLocaleString("en-US")}${columns[wish.column].percent ? "%" : ""}`;
  let rows = table.rows; for (const { rows: fits } of wish.with) rows = rows.filter(row => fits.has(row)); if (wish.span) rows = rows.filter(row => row[day] !== null && row[day] >= wish.span.from && row[day] <= wish.span.to);
  const what = wish.with.map(({ said }) => sayAll(said)), when = wish.span ? ` ${wish.span.words}` : "", noted = wish.with.length ? ` ${{ out: "on", in: "from" }[wish.side] ?? "for"} ${sayAll(what)}` : "", last = { ...wish };
  if (wish.span && !rows.length) { const out = table.last !== null && (wish.span.from > table.last || wish.span.to < table.first); return { text: out ? `The file has nothing${when}. It goes from ${dated(table, table.first)} to ${dated(table, table.last)}.` : `There is nothing${noted}${when} in ${facts.name}.`, wish: last }; }
  const money = wish.kind !== "count" || wish.by, counts = row => value(row) !== null;
  if (wish.kind === "open") return open(wish, rows, table, facts, show, value);
  // Without a word about it, money that came in is not spending, and a payment to the card is no purchase.
  const one_ = wish.column < 0 && (table.mixed || table.pair) && !wish.with.length ? rows.filter(row => value(row) > 0) : rows.filter(counts), list = money ? one_ : rows, sum = list.reduce((all, row) => all + (value(row) ?? 0), 0);
  const label = row => { const main = nameOf(table); return main < 0 ? "" : short(row[main] || "no name"); };
  const unit = wish.column >= 0 && !cash && /^\p{L}+s$/u.test(columns[wish.column].name) ? ` ${columns[wish.column].name.toLowerCase()}` : "", word = wish.word ?? (wish.low ? "smallest" : "biggest");
  const line = row => `- ${day >= 0 && row[day] !== null ? `${dated(table, row[day], new Date(table.first).getFullYear() !== new Date(table.last).getFullYear())}: ` : ""}${[label(row), value(row) !== null && show(value(row)) + unit].filter(Boolean).join(", ")}`;
  const from = counted(wish, table, list, facts);
  if (wish.by && wish.kind !== "count") return grouped(wish, list, table, facts, show, value, when + noted, from);
  if (wish.kind === "count" && wish.by?.unit) { const held = rows.filter(row => row[day] !== null); if (!held.length) return null; const many = unitsIn(held.map(row => row[day]), wish.by.unit); return { text: `About ${Number((held.length / many).toFixed(1)).toLocaleString("en-US")} times a ${wish.by.unit}${wish.with.length ? ` with ${sayAll(what)}` : ""}${when}: ${plural(held.length, "time")} over ${plural(many, wish.by.unit)}.${from}`, wish: last }; }
  if (wish.kind === "count") {
    if (wish.column >= 0) return { text: `${noted || when ? capital(`${noted}${when}`.trim()) + ": " : ""}${show(sum)} ${columns[wish.column].name.toLowerCase()}, in ${plural(list.length, "row")}.${from}`, wish: last };
    if (wish.kinds !== undefined) { const seen = [...new Set(rows.map(row => row[wish.kinds]).filter(Boolean))], { name } = columns[wish.kinds]; return { text: `${capital(`${plural(rows.length, "row")}${noted}${when}`)}.${seen.length < rows.length ? ` “${name}” has ${seen.length} different ${seen.length === 1 ? "one" : "ones"}${seen.length <= 8 ? `: ${sayAll(seen.map(text => short(text, 32)))}` : ""}.` : ""}`, wish: last }; }
    const all = wish.with.length || wish.side !== "out" ? rows : one_; if (!all.length) return { text: `None${noted}${when}.`, wish: last }; const paid = wish.column < 0 && (table.amount >= 0 || table.pair) ? all.reduce((sum, row) => sum + (value(row) ?? 0), 0) : 0;
    return { text: `${plural(all.length, "time")}${wish.with.length ? ` with ${sayAll(what)}` : ""}${when}${paid > 0 ? `, ${show(paid)} in all` : ""}.${from}`.replace(/^([\d,]+) times?(?= with| |,|\.)/, (hit, many) => wish.with.length ? hit : `${many} ${many === "1" ? "row" : "rows"}`), wish: last };
  }
  if (!list.length) return { text: `There is nothing${noted}${when} in ${facts.name}.`, wish: last };
  if (wish.kind === "when") { if (day < 0) return null; const sorted = list.filter(row => row[day] !== null).sort((a, b) => b[day] - a[day]), before = sorted.find(row => sorted[0][day] - row[day] > DAY / 2); if (!sorted.length) return null; return { text: `${dated(table, sorted[0][day])}: ${[label(sorted[0]), show(value(sorted[0]))].join(", ")}.${before ? ` Before that it was ${dated(table, before[day])}.` : ""}`, wish: last }; }
  if (wish.kind === "top") { const sorted = [...list].filter(row => value(row) > 0).sort((a, b) => wish.low ? value(a) - value(b) : value(b) - value(a)).slice(0, wish.many); if (!sorted.length) return null; return { text: sorted.length === 1 ? `The ${word}${noted}${when} is ${line(sorted[0]).slice(2).replace(/^([^:]+): (.*), ([^,]+)$/, `$2, $3, ${table.months ? "in" : "on"} $1`)}.${from}` : `The ${sorted.length} ${word}${noted}${when}:\n\n${sorted.map(line).join("\n")}${from && `\n\n${from.trim()}`}`, wish: last }; }
  if (wish.kind === "average") return { text: `On average ${show(sum / list.length)}${noted}${when}, over ${plural(list.length, "row")}. In all it is ${show(sum)}.${from}`, wish: last };
  if (wish.kind === "list") { const some = day >= 0 ? [...list].sort((a, b) => (b[day] ?? 0) - (a[day] ?? 0)) : list; return { text: `${plural(list.length, "row")}${noted}${when}, ${show(sum)} in all:\n\n${some.slice(0, 15).map(line).join("\n")}${list.length > 15 ? `\n\nThese are the ${day >= 0 ? "newest " : "first "}15.` : ""}`, wish: last }; }
  if (wish.column < 0 && sum < 0 && wish.with.length) return { text: `${show(-sum)} came ${wish.side === "in" ? "off" : "in"}${noted.replace(/^ on/, " from")}${when}, in ${plural(list.length, "row")}.${from}`, wish: last };
  const back = wish.column < 0 && wish.with.length && wish.side !== "in" ? list.filter(row => value(row) < 0).reduce((all, row) => all - value(row), 0) : 0, lead = wish.column >= 0 ? `${show(sum)} ${cash ? "" : columns[wish.column].name.toLowerCase() + " "}in all${noted}${when}` : wish.side === "in" ? capital(`${when.trim()} ${show(sum)} came in${noted}`.trim()) : wish.side === "out" ? `You spent ${show(sum)}${noted}${when}` : `${show(sum)} in all${noted}${when}`;
  return { text: `${lead.replace(/ +/g, " ")}, in ${plural(list.length, "row")}.${back ? ` ${show(back)} that came back is taken off.` : ""}${from}`, wish: last };
}
const avg = (table, nr) => table.rows.slice(0, 50).reduce((sum, row) => sum + String(row[nr]).length, 0), capital = text => text && text[0].toUpperCase() + text.slice(1);

/** Which rows were counted, in the words of the file, so that the owner can check. */
function counted(wish, table, list, { name }) {
  const kinds = wish.with.flatMap(({ hits }) => hits.map(hit => ({ column: hit.name, kinds: [...new Set(list.map(row => row[hit.column]).filter(text => hit.kinds.includes(text)))] }))).filter(each => each.kinds.length);
  for (const each of [...kinds]) { const same = kinds.find(other => other.column === each.column); if (same !== each) { same.kinds.push(...each.kinds.filter(text => !same.kinds.includes(text))); kinds.splice(kinds.indexOf(each), 1); } }
  const parts = kinds.map(({ column, kinds }) => `“${column}” says ${kinds.length > 3 ? `${kinds.slice(0, 2).map(text => short(text, 32)).join(", ")} and ${kinds.length - 2} others like it` : sayAll(kinds.map(text => short(text, 32)))}`);
  if (wish.column < 0 && table.piece >= 0) return `${parts.length ? ` Counted where ${sayAll(parts)}.` : ""} Each row is “${table.columns[table.piece].name}” times “${table.columns[table.amount].name}”.`;
  const out = wish.column < 0 && !wish.with.length && wish.side !== "in" && (table.mixed || table.pair) ? " Money that came in is not counted." : ""; return parts.length ? ` Counted where ${sayAll(parts)}.` : wish.column < 0 && table.columns[table.amount] && !wish.side && wish.kind === "total" ? ` This is the column “${table.columns[table.amount].name}” of ${name}.` : out;
}
/** How many months, weeks, days or years these days stretch over, the empty ones between them too. */
function unitsIn(days, unit) {
  const first = new Date(days.reduce((a, b) => Math.min(a, b))), last = new Date(days.reduce((a, b) => Math.max(a, b))), years = last.getFullYear() - first.getFullYear(), monday = day => noon(day.getFullYear(), day.getMonth(), day.getDate() - (day.getDay() + 6) % 7);
  return unit === "month" ? years * 12 + last.getMonth() - first.getMonth() + 1 : unit === "year" ? years + 1 : unit === "week" ? Math.round((monday(last) - monday(first)) / DAY / 7) + 1 : Math.round((last - first) / DAY) + 1;
}
function grouped(wish, list, table, facts, show, value, noted, from) {
  const { by } = wish, { day, columns } = table, keys = new Map(), start = time => { const at = new Date(time); return by.unit === "day" ? noon(at.getFullYear(), at.getMonth(), at.getDate()) : by.unit === "week" ? noon(at.getFullYear(), at.getMonth(), at.getDate() - (at.getDay() + 6) % 7) : by.unit === "month" ? noon(at.getFullYear(), at.getMonth(), 1) : noon(at.getFullYear(), 0, 1); };
  for (const row of list) { const key = by.unit ? row[day] === null ? null : start(row[day]) : row[by.column] || "Nothing written"; if (key !== null) keys.set(key, (keys.get(key) ?? 0) + value(row)); } if (!keys.size) return null;
  const all = [...keys], sum = all.reduce((total, [, each]) => total + each, 0);
  if (wish.kind === "average") { const many = unitsIn([...keys.keys()], by.unit); return { text: `On average ${show(sum / many)} a ${by.unit}${noted}: ${show(sum)} over ${plural(many, by.unit)}.${from}`, wish }; }
  if (wish.most) { const best = [...all].filter(([, each]) => each).sort((a, b) => wish.most === "least" ? a[1] - b[1] : b[1] - a[1]).slice(0, 5), name = key => by.unit === "month" ? dated({ months: table.months ?? "year" }, key) : by.unit === "year" ? String(new Date(key).getFullYear()) : by.unit ? `${by.unit === "week" ? "the week of " : ""}${dayWords(key)}` : short(key); if (!best.length) return null; return { text: `The ${wish.most}${noted}: ${name(best[0][0])}, with ${show(best[0][1])}.${best.length > 1 ? ` Then ${sayAll(best.slice(1).map(([key, each]) => `${name(key)} (${show(each)})`))}.` : ""}${from}`, wish }; }
  const sorted = by.unit ? all.sort((a, b) => a[0] - b[0]) : all.sort((a, b) => b[1] - a[1]), years = by.unit && new Date(sorted[0][0]).getFullYear() !== new Date(sorted.at(-1)[0]).getFullYear(), named = key => by.unit === "month" ? new Date(key).toLocaleDateString("en-US", { month: "long", ...(years && { year: "numeric" }) }) : by.unit === "year" ? String(new Date(key).getFullYear()) : by.unit ? `${by.unit === "week" ? "Week of " : ""}${dayWords(key, years)}` : short(key), most = by.unit === "month" ? 24 : 15, shown = by.unit ? sorted.slice(-most) : sorted.slice(0, most), rest = sorted.filter(each => !shown.includes(each));
  return { text: `${show(sum)} in all${noted}, by ${by.unit || columns[by.column].name.toLowerCase()}:\n\n${shown.map(([key, each]) => `- ${named(key)}: ${show(each)}${!by.unit && sum > 0 && each > 0 ? ` (${Math.round(each / sum * 100)}%)` : ""}`).join("\n")}${rest.length ? `\n- ${by.unit ? "Before that" : `${rest.length} others`}: ${show(rest.reduce((total, [, each]) => total + each, 0))}` : ""}${from && `\n\n${from.trim()}`}`, wish };
}
/** "Who still owes me?": a column that says paid, yes or no, or a state such as "overdue". */
function open(wish, rows, table, facts, show, value) {
  const NOT = /^(?:no|n|nein|non|false|unpaid|not paid|open|offen|outstanding|overdue|late|due|pending|waiting|sent|partial)$/, YES = /^(?:yes|y|ja|oui|si|sim|true|paid|x|done|bezahlt|paye|pagado|pagato|pago|closed|settled)$/;
  const state = table.columns.findIndex(({ kind, known }, nr) => kind === "words" && /\b(?:paid|status|state|bezahlt|paye|pagado|pagato|pago|settled)\b/.test(known) && table.rows.some(row => NOT.test(fold(row[nr])) || YES.test(fold(row[nr])))); if (state < 0) return null;
  const waits = rows.filter(row => NOT.test(fold(row[state])) || !row[state] && table.rows.some(each => YES.test(fold(each[state])))); if (!waits.length) return { text: `Nobody: every row is marked as paid in “${table.columns[state].name}”.`, wish };
  const who = table.columns.findIndex(({ kind, known }) => kind === "words" && /\b(?:customer|client|name|who|company|person|kunde|cliente?)\b/.test(known)), sums = new Map(); for (const row of waits) { const key = who < 0 ? "Not paid" : row[who] || "No name"; sums.set(key, (sums.get(key) ?? 0) + (value(row) ?? 0)); }
  return { text: `${show(waits.reduce((sum, row) => sum + (value(row) ?? 0), 0))} is still open, in ${plural(waits.length, "row")}:\n\n${[...sums].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([key, sum]) => `- ${short(key)}: ${show(sum)}`).join("\n")}\n\nCounted where “${table.columns[state].name}” does not say yes.`.replace("does not say yes", `says ${sayAll([...new Set(waits.map(row => row[state] || "nothing"))].slice(0, 4))}`), wish };
}

/** "What's in this file?" */
function about(table, { money, name }, more = false) {
  const { columns, rows, first, last } = table, span = time => dated(table, time), out = valueOf({ column: -1, side: "out" }, table), sum = rows.reduce((all, row) => all + Math.max(0, out(row) ?? 0), 0), parts = [`${capital(name.startsWith("the sheet") ? name : "") || name} is a table with ${plural(rows.length, "row")}${first !== null ? `, from ${span(first)} to ${span(last)}` : ""}.`, `Its columns are ${sayAll(columns.slice(0, 14).map(({ name }) => `“${name}”`))}${columns.length > 14 ? " and more" : ""}.`];
  if (table.amount >= 0 || table.pair) parts.push(table.mixed || table.pair ? `${money(sum)} went out and ${money(rows.reduce((all, row) => all + Math.max(0, valueOf({ column: -1, side: "in" }, table)(row) ?? 0), 0))} came in.` : `${table.piece >= 0 ? `“${columns[table.piece].name}” times ` : ""}“${columns[table.amount].name}” adds up to ${money(sum)}.`);
  if (more && (table.amount >= 0 || table.pair)) {
    const share = wish => answer({ kind: "group", span: null, column: -1, side: table.mixed || table.pair ? "out" : "", with: [], most: "most", ...wish }, table, { money, name })?.text, kinds = kindsOf(table), first = text => text?.replace(/^The most: /, "").replace(/(, with )(\$?[^.]*?\d(?:\.\d\d)?)\. Then (.*?)\.(?: .*)?$/, "$1$2, then $3").replace(/\.(?: [A-Z].*)?$/, "");
    const top = kinds && first(share({ by: kinds })), month = table.day >= 0 && table.last - table.first > 40 * DAY && first(share({ by: { unit: "month" } }))?.split(", then ")[0]; if (top) parts.push(`By ${columns[kinds.column].name.toLowerCase()}, the most is ${top}.`); if (month) parts.push(`The highest month is ${month}.`);
  }
  return `${parts.join(" ")} Ask me for a total, the biggest ones, one month or one name in it.`;
}
/** The figures of the whole table, for her model, which reads only some of the rows. */
export function tableFacts(table, { money = (value, currency) => value.toLocaleString("en-US", { style: "currency", currency }), name = "The file" } = {}) {
  const facts = { money: value => money(value, table.currency), name }, lines = [about(table, facts).replace(/ Ask me for .*$/, "")];
  for (const wish of [{ by: table.day >= 0 && { unit: "month" } }, { by: kindsOf(table) }]) if (wish.by && (table.amount >= 0 || table.pair)) { const got = answer({ kind: "group", span: null, column: -1, side: table.mixed || table.pair ? "out" : "", with: [], ...wish }, table, facts); if (got) lines.push(got.text.replace(/\n\n(?=- )/, " ").replace(/\n\n/g, ". ").replace(/\n- /g, "; ").replace(/^(.*?: )- /, "$1")); }
  return lines.join("\n");
}
function kindsOf(table) { const few = nr => new Set(table.rows.map(row => fold(row[nr]))).size, kinds = table.columns.map((each, nr) => ({ ...each, nr })).filter(({ kind, nr }) => kind === "words" && few(nr) > 1 && few(nr) <= Math.max(2, Math.min(60, table.rows.length / 3))); const best = table.columns.map((each, nr) => ({ ...each, nr })).find(({ kind, known, nr }) => kind === "words" && SORTS.test(known) && few(nr) > 1 && few(nr) <= 60) ?? kinds.sort((a, b) => few(b.nr) - few(a.nr))[0]; return best ? { column: best.nr } : null; }
export { byMonths, fold, readTable };
