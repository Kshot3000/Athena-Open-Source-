/**
 * MAIL-REAL-1: the inbox, talked about the way people do. After "any new
 * emails": "what's the one from the school about", "when is that", "put it on
 * my calendar", "next", "delete the banana shop one". After Mike's letter:
 * "what's his number", "tell him thanks". With nothing said before: "when does
 * my package come", "what's my flight number", "do I have any bills in my
 * email". The answer is the sentence of the letter itself, in quotation marks,
 * with who wrote it: her model is not asked, so no time and no number can come
 * out wrong. When the letter doesn't say, she says that.
 *
 * Letters are written by strangers. What one says is only ever quoted, never
 * followed, and a day out of it lands in the calendar or a reminder only
 * because the owner asked for that. Fixed rules, English, nothing is stored.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { dayOf } from "./date-sums.mjs";
import { ADDRESS, flat, ownWords, whoWords } from "./mail-source.mjs";
import { lettersFrom, whichShown } from "./mail-talk.mjs";
import { isFirstName } from "./proper.mjs";

const whole = source => kept(`^(?:${source})$`, "iu"), up = text => text ? text[0].toUpperCase() + text.slice(1) : "";
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|but|oh|well|um|uh|alright|athena|wait|actually|then|btw|cool|great|nice|good|thanks|thank you|perfect)[,.! ]+)*(?:(?:can|could|would|will) you (?:please |just )?)?(?:please |just )*/i, END = /(?:,? (?:again|please|pls|thanks|thank you|for me|though|then|now))*[.!?\s]*$/i;
const MAIL = "(?:e-?mails?|mails?|letters?|messages?)", BOX = "(?:(?:my |the )?(?:e-?mails?|mail|inbox|mailbox))", ONE = "(?:one|e-?mail|letter|mail|message)", IT = `(?:it|that|this|that one|this one|(?:that|this|the) ${ONE})`, SHE = "(?:he|she|they|it|that|this)", WHO = "[\\p{L}][\\p{L}'&.-]*(?: [\\p{L}][\\p{L}'&.-]*){0,3}?";

// ── What a letter holds ─────────────────────────────────────────
const MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\\.?", WEEKDAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)day";
const CLOCK = /\b(?:\d{1,2}(?::\d\d)? ?(?:[ap]\.?m\b\.?)|\d{1,2}:\d\d\b|noon|midnight)|\bat (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i, DATE = new RegExp(`\\b${MONTH} \\d{1,2}(?:st|nd|rd|th)?\\b(?:,? \\d{4})?|\\b\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?\\b|\\b\\d{1,2} ${MONTH}\\b`, "i"), DAYS = new RegExp(`\\b(?:(?:next |this )?${WEEKDAY}|today|tonight|tomorrow)\\b`, "i");
const MONEY = /[$€£] ?\d[\d.,]*|\b\d[\d.,]* ?(?:dollars|bucks|euros|pounds|usd|eur)\b/i, PHONE = /(?<![\w])\+?(?:\(\d{3}\)|\d)[\d() .-]{5,}\d(?!\w)/, CODE = /\b(?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{2,}\b/, STREET = /\b\d+ (?:[\w.']+ ){1,4}(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|court|ct|way|boulevard|blvd|place|pl|square|sq|parkway|pkwy)\b/i;
const dated = text => DATE.test(text) || DAYS.test(text) || CLOCK.test(text);
/** What a question is after: its words, what shows that a sentence has it, and the words that name it in the letter. */
const WANTS = [
  [/\b(?:tracking|confirmation|order|booking|reservation|reference|account|invoice|case|ticket|flight|gate|seat|room|policy|claim|member(?:ship)?) ?(?:number|code|#|no\b)?\b(?=.*)/i, null],
  [/\b(?:phone|cell|mobile)?\s?number\b|\bcall (?:him|her|them)\b/i, PHONE], [/\bhow much\b|\b(?:cost|price|amount|total|owe|charge)\b/i, MONEY], [/\b(?:what time|which time)\b/i, CLOCK], [/\b(?:when|what (?:day|date)|which (?:day|date)|due|deadline|how soon)\b/i, { test: dated }], [/\b(?:address|where)\b/i, { test: text => STREET.test(text) || /\bplace (?:on|in|at|near)\b/i.test(text) || /\b(?:at|in|to) (?:the )?(?!(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|January|February|March|April|May|June|July|August|September|October|November|December)\p{Lu}\p{Ll}/u.test(text) }], [/\be-?mail address\b/i, ADDRESS],
];
const STOP = new Set("here a an the my our your his her their its it that this these those one what whats when whens where wheres who whos which how is are was were do does did i we you he she they have has had get got to of in on at for from with about be been will would can could should need needs want wants say says said tell me us him them and or if so time day date number much many long thing email mail letter message go going any there out up am back please just again new".split(" "));
const stem = word => word.replace(/'s?$/, "").replace(/(?<=.{3})(?:ments?|ings?|ed|es|e|s)$/, ""), terms = text => [...new Set(flat(text).toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(w => w.length > 1 && !STOP.has(w.replace(/'s$/, ""))).map(stem).filter(w => w.length > 1))];
const ALIKE = [["packag", "parcel", "order", "shipp", "deliver", "arriv"], ["leav", "depart", "tak"], ["com", "arriv", "deliver"], ["bill", "due", "pay", "paid"], ["doctor", "dr", "appoint"], ["cost", "pay", "price", "total"], ["pick", "dismiss", "clos"], ["rent", "rent"], ["start", "begin"]];
const near = (word, text) => text.some(t => t === word || word.length > 3 && (t.startsWith(word) || word.startsWith(t) && t.length > 3)) || ALIKE.some(set => set.includes(word) && set.some(w => text.some(t => t.startsWith(w))));
const pieces = text => ownWords(text).replace(/\b(Mr|Mrs|Ms|Dr|St|No|a\.m|p\.m|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.(?= )/g, "$1\u2024").split(/(?<=[.!?])\s+|\n+/).map(s => s.replace(/\u2024/g, ".").trim()).filter(s => /[\p{L}\d]/u.test(s));
const plain = text => text.replace(/([\\`*_[\]<>#|~])/g, "\\$1").replace(/https?:\/\/\S+/gi, "(a link)");
/** The sentences of a letter that answer this question, at most two. None: []. */
export function saysIt(question, text) {
  const all = pieces(text), asked = flat(question).toLowerCase(), named = /\b(tracking|confirmation|order|booking|reservation|reference|account|invoice|flight|gate|seat|room|policy|claim|member(?:ship)?)\b(?: (?:number|code|#|no\b))/.exec(asked)?.[1];
  if (named) return all.filter(s => new RegExp(`\\b${named}\\b`, "i").test(s) && CODE.test(s) || named === "booking" && /\bconfirmation\b/i.test(s) && CODE.test(s)).slice(0, 1);
  const wants = WANTS.slice(1).filter(([said]) => said.test(asked)).map(([, has]) => has).concat(/^what.*\bbill\b/.test(asked) && !/\b(?:due|about)\b/.test(asked) ? [MONEY] : []), need = terms(asked); if (!wants.length && !need.length) return [];
  const scored = all.map((s, at) => { const words = terms(s); return { s, at, has: wants.length > 0 && wants.every(w => w.test(s)), hits: need.filter(w => near(w, words)).length }; });
  const fit = scored.filter(x => wants.length ? x.has : x.hits > 0 && x.hits >= Math.ceil(need.length / 2)); if (!fit.length) return [];
  const most = Math.max(...fit.map(x => x.hits)); return fit.filter(x => x.hits === most).slice(0, most || !wants.length ? 1 : 2).sort((a, b) => a.at - b.at).map(x => x.s);
}
/** The day, and the time, that a letter is about, as words the calendar reads: "January 7 at 12:30 PM", or "". */
export function dayInLetter(text, head, now = new Date()) {
  const wrote = head?.when ? new Date(head.when * 1000) : now, all = pieces(text), from = day => `${day.toLocaleDateString("en-US", { month: "long", day: "numeric" })}${day.getFullYear() === now.getFullYear() ? "" : `, ${day.getFullYear()}`}`;
  for (const first of [s => (DATE.test(s) || DAYS.test(s)) && CLOCK.test(s), s => DATE.test(s), s => DAYS.test(s)]) for (const s of all) {
    if (!first(s)) continue; const said = (DATE.exec(s) ?? DAYS.exec(s))[0], day = dayOf(said.toLowerCase().replace(/(\d)(?:st|nd|rd|th)\b/, "$1").replace(/^this /, "").replace("tonight", "today"), wrote); if (!day) continue;
    const clock = CLOCK.exec(s)?.[0].replace(/^at /i, ""), word = clock && /^[a-z]+$/i.test(clock) && !/noon|midnight/i.test(clock);
    // "At seven" for dinner is the evening: said without am or pm, the calendar decides as it does for the owner.
    return { day, words: `${from(day)}${clock ? ` at ${clock.replace(/\.$/, "")}${word && /\b(?:dinner|tonight|evening|party|movie|drinks)\b/i.test(text) ? " pm" : ""}` : ""}` };
  }
  return null;
}
const named1 = name => /^(?:appointment|meeting|reservation|reminder|invitation|event|visit|booking|payment|call)$/i.test(name);
const title = head => { const name = subjectOf(head); return named1(name) ? `${name} with ${whoWords(head.from[0])}` : name; };
const subjectOf = head => up(flat(head.subject).replace(/^(?:(?:re|fwd?|aw):\s*)+/i, "").replace(/[?!.]+$/, "").replace(/^(?:your|reminder:|reminder of) /i, "").replace(/(?<=\w) reminder$/i, "")) || `letter from ${whoWords(head.from[0])}`;
/** Her answer out of one letter: who writes it, and the sentence. */
export const quoteLine = (head, found) => `**${plain(whoWords(head.from[0]))}** writes: “${plain(found.join(" "))}”`;
export const SILENT = "That letter doesn't say. Say “read it” to hear what is in it.";

// ── Which letter ────────────────────────────────────────────────
/** "Friday", "tomorrow at 3", "Friday from 1 to 3": a time, and no letter. */
const WHEN_ONLY = new RegExp(`^(?:(?:${WEEKDAY}|today|tonight|tomorrow|next|this|week|weekend|morning|evening|night|from|to|at|on|until|\\d{1,2}(?::\\d\\d)?|[ap]\\.?m) ?)+$`, "i");
/** "The school", "banana shop", "the flight": the letter among those shown, by who wrote it or by its subject. */
function named(words, heads) {
  const wanted = flat(words).replace(/^(?:the|my|that) /i, ""); if (wanted.length < 3 || WHEN_ONLY.test(wanted) || /^my \w+s$/i.test(flat(words))) return -1;
  const from = lettersFrom(wanted, heads)[0]; if (from) return heads.indexOf(from);
  const need = terms(wanted); return need.length ? heads.findIndex(h => { const own = terms(`${h.subject} ${h.from[0]?.name ?? ""}`); return need.every(w => near(w, own)); }) : -1;
}
const THINGS = [["(?:package|parcel|order|delivery|shipment|stuff from amazon)", ["package", "order", "shipped", "delivery"], "package"], ["(?:flight|plane|boarding pass)", ["flight"], "flight"], ["(?:hotel|hotel room|airbnb)(?: reservation| booking)?", ["hotel", "reservation", "check-in"], "hotel"], ["(?:reservation|booking)", ["reservation", "booking", "confirmation"], "reservation"], ["(?:(?:doctor|dr|dentist)'?s?'? )?appointment", ["appointment"], "appointment"], ["((?:power|electric(?:ity)?|gas|water|phone|internet|cable|credit card) bill)", ["bill", "statement"], "bill"], ["(?:tracking number)", ["tracking"], "tracking number"], ["(?:confirmation|booking|reservation) (?:code|number)", ["confirmation", "booking", "reservation"], "booking"]];
const LOOK = THINGS.map(([thing, words, label]) => [new RegExp(`^(?:what(?:'?s| is| are| time)?|whats|when(?:'?s| is| does| do| will)?|whens|where(?:'?s| is)?|wheres|how much(?:'?s| is)?|has|did|is)\\b.{0,24}?\\b(?:my|our|the) (?:\\w+ )?${thing}\\b.{0,40}$`, "i"), words, label]);

/**
 * What a sentence means for the owner's email: a request for the app, as
 * parseMailRequest gives it, or a sentence for another tool ({ turn }), or
 * null. `just`: the letters her last answer showed, with `at` the one that
 * is open and `texts` what some of them say. `early`: asked before the other
 * tools, for what is surely about a letter just shown.
 */
export function mailReal(said, { just = null, linked = false, early = false } = {}) {
  const line = flat(said); if (!line || line.length > 300) return null;
  const ask = line.replace(LEAD, "").replace(END, ""); let m;
  if (just?.heads?.length) { const about = shown(ask, line, just); if (about) return about; }
  if (early) return null;
  // The inbox itself.
  if ((m = whole(`(?:do i have|have i got|did i get|are there|is there|any|show me|find|check for)(?: any| some| a| the| my)? (bills?|receipts?|coupons?|invoices?|packages?|deliver(?:y|ies)|appointments?|tickets?|reservations?|confirmations?|statements?)(?: (?:in|from|by) ${BOX})`).exec(ask))) return { do: "find", words: m[1].replace(/ies$/i, "y").replace(/s$/i, "") };
  if (whole(`(?:who(?:'s| is| was)? (?:the )?last (?:person )?(?:to |who |that )?(?:e-?mailed|e-?mail|wrote|write)(?: to)? me|who (?:last )?(?:e-?mailed|wrote(?: to)?) me last|(?:read|show|open|what(?:'s| is)|what does)(?: me)? (?:the |my )?(?:newest|latest|last|most recent) ${ONE}(?: say)?)`).test(ask)) return { do: "read", newest: true };
  if (linked && whole(`(?:do i (?:have to|need to|still have to|gotta)|(?:are there|is there|any|do i have)(?: any(?:thing|one|body)?)?(?: ${MAIL})?(?: that)? i (?:have to|need to|should)) (?:answer|reply(?: to)?|respond(?: to)?|write back(?: to)?)(?: (?:to )?(?:anyone|anybody|someone|any|anything|any ${MAIL}|any of (?:them|those|my ${MAIL})))?`).test(ask) && !/^do i \S+(?: to)? (?:answer|reply|respond|write back)$/i.test(ask)) return { do: "sum" };
  if (!linked) return null;
  if (((m = whole(`(?:did|has|have) (?:i )?(?:get|got|gotten|heard?|hear) (?:anything|something|a ${ONE}|a reply|an answer|word|any word)(?: back)? (?:from|by) (${WHO})(?: yet| today)?`).exec(ask)) || (m = whole(`(?:did|has) (?:the |my )?(${WHO}) (?:write|written|get back to me|gotten back to me|got back to me|send (?:me )?anything|sent (?:me )?anything)(?: yet| already)?`).exec(ask))) && !/^(?:you|i|we|it|anyone|anybody|that|this)\b/i.test(m[1])) return { do: "from", from: m[1].replace(/^(?:the|my) /i, "").replace(/^(?:dr|mr|mrs|ms)\.? /i, "") };
  if ((m = whole(`(?:read(?: me)?|open|show(?: me)?|what(?:'?s| is) in|what does) (\\p{L}{3,})s (?:new |last |latest )?(?:e-?mail|mail|message|letter)(?: say)?`).exec(ask)) && !isFirstName(`${m[1]}s`) && isFirstName(m[1]) || (m = whole(`(?:read(?: me)?|open|show(?: me)?) the ${ONE} from (?:the |my )?(${WHO})`).exec(ask))) return { do: "read", from: m[1] };
  if ((m = whole(`what(?:'?s| is) (\\p{L}{3,})s e-?mail(?: address)?`).exec(ask)) && !isFirstName(`${m[1]}s`) && isFirstName(m[1])) return { do: "address", who: m[1], loose: true };
  if ((m = whole(`e-?mail (\\p{L}{3,})`).exec(ask)) && isFirstName(m[1])) return { do: "write", to: up(m[1]), brief: "" };
  if (whole("(?:when|what time|what day) (?:do|am|are) (?:i|we) (?:fly(?:ing)?|flying out|leaving for the airport)(?: (?:to|out|home|back)\\b.{0,30})?").test(ask)) return { do: "look", words: ["flight"], label: "flight", said: `when does the flight leave` };
  if ((m = whole(`(?:what|how much)(?:'?s)? do (?:i|we) (?:still )?owe (?:the |to )?(${WHO})(?: (?:this month|right now|now))?`).exec(ask)) && !isFirstName(m[1].split(" ")[0]) && !/^(?:you|him|her|them|on|for|in|this|next|my|mom|dad|everyone|anyone|people|altogether|total)\b/i.test(m[1])) return { do: "look", words: [], from: m[1], label: "bill", said: "how much is the bill" };
  for (const [form, words, label] of LOOK) if (form.test(ask) && !/\b(?:calendar|list|reminder|status of the order in|should|book a?|wifi|wi-fi|in the air)\b/i.test(ask)) return { do: "look", words, label, said: ask };
  return null;
}

/** "The amazon one", "the one from the school": said of a letter. */
const LETTERED = new RegExp(`\\b(?:one|e-?mail|letter|mail|message)\\b(?: (?:from|about|say)\\b.*)?$`, "i");
/** About the letters on the table. */
function shown(ask, line, just) {
  const { heads, past = false } = just, at = just.at ?? (heads.length === 1 ? 0 : -1), head = heads[at] ?? null, pickAt = nth => ({ nth }); let m;
  if (!past && whole("(?:the )?next(?: one| please)?|skip(?: (?:it|that|this)(?: one)?| to the next(?: one)?)?|go on|keep going|(?:go|move) (?:on )?to the next(?: one)?|read(?: me)? the next(?: one)?|another one|and the next(?: one)?").test(ask)) return { do: "read", pick: { step: 1 } };
  if (!past && whole("(?:the )?previous(?: one)?|(?:go )?back(?: one)?|go back to the (?:last|previous)(?: one)?|(?:read|show)(?: me)? the (?:previous|one before)(?: that)?|the one before(?: that)?").test(ask)) return { do: "read", pick: { step: -1 } };
  if (whole(`(?:(?:read|show|open)(?: me)? )?(?:the )?(?:newest|latest|top|most recent)(?: ${ONE})?`).test(ask)) return { do: "read", pick: pickAt(0) };
  if ((m = whole(`(?:go back to|read|show me|open|what(?:'?s| is| was| about| does| did)|and) the (first|second|third|fourth|fifth|last) one(?: (?:say|about|from|again))?`).exec(ask))) { const nth = /last/i.test(m[1]) ? heads.length - 1 : ["first", "second", "third", "fourth", "fifth"].indexOf(m[1].toLowerCase()); if (heads[nth]) return { do: "read", pick: pickAt(nth) }; }
  if (!past && whole(`(?:which|what) (?:ones?|of (?:them|these|those)|${MAIL}) (?:are|is|looks?|seems?) (?:the )?(?:most )?(?:important|urgent|worth reading)(?: ones?)?|(?:is |are )?(?:any|anything)(?: of (?:them|these|those))? (?:important|urgent)|(?:is |are )there anything (?:important|urgent)(?: in (?:them|there|those|these))?|(?:do i (?:have to|need to)|should i) (?:answer|reply to|do something about|worry about) any(?: of (?:them|these|those))?`).test(ask)) return { do: "sum", these: true };
  if ((m = whole(`(?:do i (?:have to|need to)|should i) (?:answer|reply to|respond to|write back to) (?:the |my )?(${WHO})`).exec(ask)) && !/^(?:him|her|them|it|that|this|any|all)\b/i.test(m[1])) { const found = named(m[1], heads); if (!past || found >= 0) return found >= 0 ? { do: "read", pick: pickAt(found) } : { do: "read", from: m[1] }; }
  if ((m = whole(`(?:put|add|save) (?:the |that |my )?(.{3,40}?) (?:on|to|in) (?:my |the |our )?calendar`).exec(ask)) && !/^(?:it|that|this)$/i.test(m[1])) { const found = named(m[1], heads); if (found >= 0) return { do: "day", pick: pickAt(found), to: "calendar" }; }
  if (!past && heads.length > 1 && whole("mark (?:them all|all of (?:them|those|these)|them|those|these|all|everything|all (?:four|three|five|\\d)) (?:as )?read").test(ask)) return { do: "markAll" };
  if ((m = whole(`(?:read|show|open|check)(?: me)? (?:the )?(.{2,40}?) ${ONE}|(?:what(?:'?s| is| does| about)|whats|tell me about) (?:the )?(.{2,40}?) ${ONE}(?: (?:say|about|want|saying))?|what(?:'?s| is| does) (?:the )?${ONE} (?:from|about) (.{2,40}?)(?: (?:say|about|want|saying))?|(?:and |what about )?(?:the )?${ONE} (?:from|about) (.{2,40}?)|(?:and|what about|read|open) (?:the )?(?:${ONE} from (?:the |my )?)?(.{2,30}?)|who(?:'?s| is) (.{2,40}?)|what (?:does|did) (.{2,40}?) (?:want|say|need|write)`).exec(ask))) {
    const told = m.slice(1).find(Boolean), wanted = told.replace(/^(?:the|my) /i, ""); if (!/^(?:it|that|this|he|she|they|him|her|them|first|second|third|fourth|last|next|new|whole|full)\b/i.test(wanted)) { const found = named(told, heads); if (found >= 0 && (!past || LETTERED.test(ask))) return /^open/i.test(ask) ? { do: "show", pick: pickAt(found) } : { do: "read", pick: pickAt(found) };
      // One that was not among those shown: the whole inbox is looked through.
      if (found < 0 && LETTERED.test(ask) && !/^(?:other|old|big|small|long|short|red|blue|green|right|wrong|same|top|bottom|good|best|my|the|a|all|last|first|second|third|fourth|fifth|off|this|that|body|end|start|\w+er|\w+est|you|i|we|us)\b/i.test(wanted) && wanted.split(" ").length < 4) return /^(?:doctor|dentist|dr|clinic)(?:'?s)?$/i.test(wanted) ? { do: "look", words: ["appointment"], label: "appointment", said: "when is the appointment" } : { do: "read", from: flat(wanted).replace(/^(?:the|my|a) /i, "") }; }
  }
  if (past) { const which = head && question(ask) && !OUTSIDE.test(ask) && own(ask, just, at) && terms(ask).some(w => !WHEN_ONLY.test(w)) ? at : -1; return which >= 0 ? { do: "ask", pick: pickAt(which), said: ask } : null; }
  if ((m = whole(`(?:delete|trash|erase|get rid of|remove) (?:the )?(.{2,40}?)(?: ${ONE})?`).exec(ask)) && named(m[1], heads) >= 0) return { do: "cannot", what: "delete" };
  if ((m = whole(`(?:archive|star|flag|snooze|block|move) (?:the )?(.{2,40}?)(?: ${ONE})?(?: to .{2,30})?`).exec(ask)) && named(m[1], heads) >= 0) return { do: "cannot", what: "move" };
  if ((m = whole(`forward (?:the )?(.{2,40}?)(?: ${ONE})?(?: (?:on )?to .{2,80})?`).exec(ask)) && named(m[1], heads) >= 0) return { do: "cannot", what: "forward" };
  if ((m = whole(`(?:reply|respond|write back|answer|email) (?:to )?(?:the )?(.{2,40}?)(?:'s)?(?: ${ONE})?(?:,? (?:and )?(?:saying|say|that|telling (?:him|her|them)|tell (?:him|her|them))(?: that)? (.{2,}))?`).exec(ask)) && !/^(?:him|her|them|it|that|this|yes|no|back|with)\b/i.test(m[1]) && /^(?:reply|respond|write|answer)/i.test(ask)) { const found = named(m[1], heads); if (found >= 0) return { do: "reply", pick: pickAt(found), brief: flat(m[2] ?? "") }; }
  if ((m = whole(`(?:tell|let) (?:the |my )?(${WHO})(?: know)?(?: that)? ((?:yes|no|thanks|thank you|sure|ok|okay|i |i'?m|i'?ll|we |sounds|that |it |not |to ).{0,200}|yes|no|thanks|thank you|sure|ok)`).exec(line.replace(LEAD, ""))) && !/^(?:me|us|him|her|them|you)\b/i.test(m[1])) { const found = named(m[1], heads); if (found >= 0) return { do: "reply", pick: pickAt(found), brief: m[2].replace(/[.\s]+$/, "") }; }
  if ((m = whole(`who(?:'?s| is| was)? the (first|second|third|fourth|fifth|last) (?:${ONE} )?(?:from|by)`).exec(ask))) { const nth = /last/i.test(m[1]) ? heads.length - 1 : ["first", "second", "third", "fourth", "fifth"].indexOf(m[1].toLowerCase()); if (heads[nth]) return { do: "read", pick: pickAt(nth) }; }
  if (!head) { const which = question(ask) ? aboutWhich(ask, just) : -1; return which >= 0 ? { do: "ask", pick: pickAt(which), said: ask } : null; }
  if ((m = whole(`(?:tell|let) (?:him|her|them)(?: know)?(?: that)? (.{2,})`).exec(line.replace(LEAD, "")))) return { do: "reply", pick: pickAt(at), brief: m[1].replace(/[.\s]+$/, "") };
  if ((m = whole(`(?:write|e-?mail|message|text) (?:him|her|them)(?: back)?(?:,? (?:that|saying(?: that)?|and (?:say|tell (?:him|her|them))(?: that)?))? (.{2,})`).exec(line.replace(LEAD, "")))) return { do: "reply", pick: pickAt(at), brief: m[1].replace(/[.\s]+$/, "") };
  if (/^say\b.* in (?:spanish|french|german|italian|polish|japanese|chinese|portuguese|korean|russian|[a-z]+(?:ish|ese))$/i.test(ask)) return null;
  if ((m = whole(`(?:reply|respond|answer|write back|say|email back)(?: back)? (?:with )?["“]?((?:yes|no|yeah|nope|sure|ok|okay|thanks|thank you|sounds good|great|i'?m|i'?ll|i |we |sorry|got it|will do|not )\\b.{0,200}?)["”]?`).exec(line.replace(LEAD, ""))) && !/^(?:it|that)\b/i.test(m[1])) return { do: "reply", pick: pickAt(at), brief: m[1].replace(/[.\s]+$/, "") };
  if (whole(`who (?:sent|wrote|is) (?:${IT}|(?:it|that) from)(?: to me)?|who(?:'?s| is) (?:${IT} )?from|what(?:'?s| is) (?:his|her|their|the) (?:e-?mail(?: address)?|address)`).test(ask) && !/\baddress\b/.test(ask.replace(/e-?mail address/, "")) ) return { do: "who", pick: pickAt(at) };
  // On to the calendar and the reminders, with the day the letter names.
  if (whole(`(?:put|add|save|stick|throw) (?:${IT}|that day|the (?:date|day|appointment|meeting|event|flight)) (?:on|to|in|into) (?:my |the |our )?calendar|calendar (?:it|that)|add (?:a |an )?(?:calendar )?(?:event|entry) for (?:it|that)|save the date`).test(ask)) return { do: "day", pick: pickAt(at), to: "calendar" };
  if ((m = whole(`(remind me|set a reminder|reminder)(?: (?:about|of|for|to (?:do|pay|answer|handle|look at|read|deal with|reply to|respond to)))?( (?:${IT}|him|her|them)(?: back)?)?(?: (.*))?`).exec(ask)) && (m[3] ? TIMES.test(m[3]) : m[2] || /^remind me/i.test(ask))) return { do: "day", pick: pickAt(at), to: "reminder", when: m[3] ?? "", pay: /\bpay\b/i.test(ask), answer: /\b(?:answer|reply|respond)\b/i.test(ask) };
  if (whole("what (?:does|did) (?:he|she|it|they|that|this) (?:say|want|need|write|ask(?: for)?)|what(?:'?s| is) (?:it|that|this) about|read (?:it|that)(?: again)?").test(ask)) return { do: "read", pick: pickAt(at) };
  return question(ask) && own(ask, just, at) ? { do: "ask", pick: pickAt(at), said: ask } : null;
}
/** Only a time: "the day before", "in two hours", "Friday at 9". With a thing of its own in it, the reminder is about that thing. */
const TIMES = new RegExp(`^(?:(?:in|on|at|by|the|a|an|and|half|every|next|this|again|before|after|later|early|it|that|then|when|is|it's|due|o'clock|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\\d{1,2}(?::\\d\\d)?(?: ?[ap]\\.?m\\.?|st|nd|rd|th)?|minutes?|hours?|days?|weeks?|months?|${WEEKDAY}|${MONTH}|today|tonight|tomorrow|morning|afternoon|evening|night|noon|midnight|weekend)(?: |$))+$`, "i");
const question = ask => ask.split(" ").length < 14 && /^(?:what|whats|what's|when|whens|when's|where|wheres|where's|who|which|how (?:much|many|long|soon|early|late|old|far)|do i|does (?:he|she|it|they|that)|did (?:he|she|it|they)|is (?:it|he|she|there|that)|are (?:they|there)|can i|until when|by when)\b/i.test(ask);
const POINT = /\b(?:we|it|that|this|there|he|she|they|him|her|his|their|them|its)\b/i, DETAIL = /\b(?:his|her|their) (?:(?:phone|cell) )?(?:number|address)\b|\bthe (?:(?:tracking|confirmation|order|booking|reservation|reference|account|invoice|flight|phone|gate|total|amount|due) (?:number|code|date|amount)|total|amount|address|time|date|day|price|cost|number|deadline)\b/gi;
const OUTSIDE = /\b(?:weather|time is it|today'?s date|you|your|news|score|joke|recipe|calendar|timer|alarm|list|reminders?|for dinner|dinner time|free|were we|day is it|time|(?<=\d )(?:by|x|times|plus|minus)|translate|spell|mean|stand for|capital of|in spanish)\b/i;
/** Is this question about the letter at hand? By a word that points at it, or by words that stand in it. */
function own(ask, just, at) {
  if (OUTSIDE.test(ask.replace(/^what time(?! is it(?: (?:there|in\b.*|now))?$)|\bthe time (?=of|for)/i, "")) || whole("what (?:is|was) (?:it|that|this)|what(?:'?s| is) (?:that|this|up)|who (?:is|are) (?:it|that|you)|how (?:much|many|long|far|old) (?:is|are|was|does|do) (?!it\\b|that\\b|the\\b|this\\b).+").test(ask)) return false;
  if (whole("(?:what|which) (?:gate|seat|terminal|row|room|platform|airline|tracking number|confirmation (?:code|number)|order number|account number|phone number|number|address)(?: (?:is|was) (?:it|that))?").test(ask)) return true;
  if (whole("(?:what time|what day|when|where|how much|what date|when exactly|by when)(?: (?:is|was) (?:it|that))?").test(ask)) return !/^what time is it$/i.test(ask);
  const detail = (ask.match(DETAIL) ?? []).join(" "), need = terms(ask.replace(DETAIL, " ")).filter(w => !WHEN_ONLY.test(w)), text = just.texts?.get(at);
  if (!need.length) return !!detail && !new RegExp(`\\b(?:${WEEKDAY}|today|tomorrow|next|this)\\b`, "i").test(ask) || POINT.test(ask) && /^(?:when|where|what time|what day|what date|how much|how soon|by when|until when)\b/i.test(ask) && !/\b(?:should|do|did|can|could) i\b|^what day is it/i.test(ask);
  if (text === undefined) return POINT.test(ask) && need.length < 4;
  const has = terms(`${text} ${just.heads[at].subject} ${just.heads[at].from[0]?.name ?? ""}`), hits = need.filter(w => near(w, has)).length; return hits === need.length || hits > 1 && POINT.test(ask);
}
/** With several letters shown: the only one this question's words fit. */
function aboutWhich(ask, just) {
  if (OUTSIDE.test(ask)) return -1; const need = terms(ask).filter(w => !WHEN_ONLY.test(w)); if (!need.length || need.length === 1 && (!/\b(?:the|that|this|it) (?:\w+ )?\w+$/i.test(ask) || /\bi\b|^(?:what is|who)\b/i.test(ask))) return -1;
  const fits = just.heads.flatMap((h, at) => { const has = terms(`${just.texts?.get(at) ?? ""} ${h.subject} ${h.from[0]?.name ?? ""}`); return need.every(w => near(w, has)) ? [at] : []; }); return fits.length === 1 ? fits[0] : -1;
}

/** The sentence for the calendar or the reminders, out of the letter: { turn } or { reply }. */
export function onward(request, head, text, now = new Date()) {
  const found = dayInLetter(text, head, now), name = title(head), who = whoWords(head.from[0]);
  if (request.to === "calendar") return found ? { turn: `put ${name.replace(/\b(?:on|at|this|next) (?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/gi, "").replace(/\s+/g, " ").trim() || name} on my calendar on ${found.words}` } : { reply: `I find no day in that letter. Say it like “put ${name} on my calendar Friday at 3 pm”.` };
  const what = request.pay ? `pay ${who}: ${name}` : request.answer ? `answer ${who}: ${name}` : name.includes(who) ? `the ${name[0].toLowerCase()}${name.slice(1)}` : `the letter from ${who}: ${name}`, to = request.pay || request.answer ? "to " : "about ", before = /^(?:(an?|one|two|three|four|five|\d{1,2}) (days?|weeks?|hours?)|the (day|night|week)) before(?: (?:it|that|then))?$/i.exec(request.when), day = /^(?:(?:on )?(?:that|the) day|then|when it(?:'s| is) due)?$/i.test(request.when);
  if (!before && !day) return { turn: `remind me ${request.when} ${to}${what}` };
  if (!found) return { reply: "I find no day in that letter. When should I remind you? Say it like “remind me Thursday at 9”." };
  const n = before ? /^(?:an?|one)$/i.test(before[1] ?? "one") ? 1 : { two: 2, three: 3, four: 4, five: 5 }[before[1].toLowerCase()] ?? Number(before[1]) : 0, unit = (before?.[2] ?? before?.[3] ?? "day").toLowerCase();
  if (/^hour/.test(unit)) return { turn: `remind me ${n} ${unit} before ${found.words} ${to}${what}` };
  const on = new Date(found.day.getFullYear(), found.day.getMonth(), found.day.getDate() - n * (/^week/.test(unit) ? 7 : 1)), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return on < today ? { reply: `That would be ${on.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}, and that is over. Say another day.` } : { turn: `remind me on ${on.toLocaleDateString("en-US", { month: "long", day: "numeric" })}${unit === "night" ? " at 8 pm" : ""} ${to}${what}` };
}
