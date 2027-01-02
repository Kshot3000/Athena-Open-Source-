/**
 * MAIL-TALK-1: what a sentence about email means, and which letters it is
 * about. Pure: no page, no network.
 *
 * A request marked `loose` ("reply to Sarah that I'll be there") could be
 * about something else, so the app takes it only with an email linked.
 * `just` is what her last answer showed: "read the second one", "tell him yes".
 */
import { RegExp } from "./kept-pattern.mjs";
import { ADDRESS, LIMITS, flat, headLine, isAddress, peopleNamed } from "./mail-source.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|and|now|then|so)[, ]+)?(?:athena[,:]?\s+)?(?:(?:can|could|would|will) you\s+)?(?:please\s+)?(?:help me (?:to )?(?=write|draft|compose|reply|respond|answer))?(?:(?:i (?:want|need)|i'd like)(?: you)? to\s+)?/i;
const MAIL = String.raw`(?:e-?mails?|mails?)`, BOX = String.raw`(?:e-?mails?|mail|inbox|mailbox)`, MY = String.raw`(?:my |the |any |all |all my |all the |some )?`, NEW = String.raw`(?:(?:new|unread|latest|recent|last|important) )?`;
const re = (text, flags = "i") => new RegExp(`^${text}$`, flags);

// ── When the letters came ───────────────────────────────────────
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, few: 3, couple: 2 };
const WHEN = String.raw`(today|this morning|this afternoon|this evening|tonight|last night|yesterday|this week|last week|this month|(?:the |these )?(?:last|past) (?:(?:few|couple(?: of)?|two|three|four|five|six|seven|ten|\d{1,2}) )?(?:hours?|days?|week|month)|(?:last |this )?(?:${DAYS.join("|")}))`;
const AT_END = new RegExp(String.raw`^(.+?),? (?:(from|on|since|in|within|during|over) )?${WHEN}$`, "i"), OWNED = new RegExp(String.raw`\b(today|yesterday|this week|last week|this morning|(?:${DAYS.join("|")}))'s (?=(?:new |unread )?${MAIL}\b)`, "i");
function cutWhen(ask) {
  const owned = OWNED.exec(ask); if (owned) return { ask: ask.replace(OWNED, ""), when: owned[1].toLowerCase() };
  const m = AT_END.exec(ask); return m ? { ask: m[1], by: m[2] ?? "", when: `${/since/i.test(m[2] ?? "") ? "since " : ""}${m[3]}`.toLowerCase() } : { ask, when: "" };
}
/** "since monday" as {start, end, words}. `end` is null when it goes on until now. */
export function spanOf(when, now) {
  const day = back => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back), hour = (h, back = 0) => { const d = day(back); d.setHours(h); return d; };
  const since = /^since /.test(when), what = when.replace(/^since /, "").replace(/^(?:the|these) /, ""), made = (start, end, words) => ({ start, end: since ? null : end, words: since ? `since ${words.replace(/^(?:on|in) /, "")}` : words });
  if (what === "today") return made(day(0), null, "today"); if (what === "yesterday") return made(day(1), day(0), "yesterday");
  if (what === "this morning") return made(day(0), hour(12), what); if (what === "this afternoon") return made(hour(12), hour(18), what); if (what === "this evening" || what === "tonight") return made(hour(17), null, what); if (what === "last night") return made(hour(17, 1), hour(6), what);
  if (what === "this week") return made(day(now.getDay()), null, what); if (what === "last week") return made(day(now.getDay() + 7), day(now.getDay()), what); if (what === "this month") return made(new Date(now.getFullYear(), now.getMonth(), 1), null, what);
  const named = DAYS.findIndex(name => what.endsWith(name));
  if (named >= 0) { const back = (now.getDay() - named + 7) % 7 || (/^last /.test(what) ? 7 : 0); return made(day(back), back ? day(back - 1) : null, `on ${DAYS[named][0].toUpperCase()}${DAYS[named].slice(1)}`); }
  const m = /^(?:last|past) (?:(\w+)(?: of)? )?(hour|day|week|month)s?$/.exec(what); if (!m) return null;
  const n = Math.max(1, Number(m[1]) || NUMBERS[m[1]] || 1), words = `in the ${what}`;
  return made(m[2] === "hour" ? new Date(+now - n * 3_600_000) : day(m[2] === "day" ? n : m[2] === "week" ? 7 * n : 30 * n), null, words);
}
export const inSpan = (heads, span) => span ? heads.filter(h => h.when * 1000 >= +span.start && (!span.end || h.when * 1000 < +span.end)) : heads;
/** The day as a mail server reads it, one earlier: its clock may stand elsewhere. */
export function sinceText(span) { const d = new Date(span.start); d.setDate(d.getDate() - 1); return `${d.getDate()}-${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]}-${d.getFullYear()}`; }

// ── Who ─────────────────────────────────────────────────────────
const NOBODY = /^(?:me|myself|you|yourself|us|we|i|it|this|that|these|those|him|her|them|they|he|she|someone|somebody|anyone|anybody|everyone|everybody|all|nobody|no one|who|people|e-?mails?|mails?|messages?|letters?|questions?|comments?|with|in|by|as|to|from|about|for|and|or|not|never|only|faster|quickly|a|an|the|my|your)$/i;
const FAMILY = String.raw`(?:mom|mum|mama|mommy|dad|daddy|papa|grandma|grandpa|granny|nana)`;
const WORD = String.raw`\p{L}[\p{L}.'-]*`, NAME = String.raw`(?:${ADDRESS.source}|(?:(?:my|the)\s+)?${WORD}(?:\s+(?!(?:and|that|to|about|saying|telling|asking|with|in|by|for|on|if|an?|the|as|is|of|i|i'm|i'll|we)\b)${WORD}){0,2}?)`, NAMES = String.raw`${NAME}(?:\s*(?:,|and|&)\s*(?!tell\b|say\b|ask\b|let\b)${NAME})?`;
const trimEnd = text => flat(text).replace(/[?!\s]+$/, "");
const clean = text => trimEnd(text).replace(/\.$/, "").replace(/^(?:the|my)\s+(?=\S)/i, "").replace(/'s$/, "");
/** The name in it, or "" when it names nobody. */
const nameIn = text => { const said = clean(text ?? ""); return isAddress(said) ? said : NOBODY.test(said.split(/\s+/)[0] ?? "") || NOBODY.test(said) ? "" : said; };

/** "Sam Rivers", not the "mom chicken" of "email mom chicken is ready". */
const isName = text => { const words = flat(text).replace(/^my\s+/i, "").split(" "); return words.length !== 2 || words.every(word => /^\p{Lu}/u.test(word)); };

/** The letters that came from `wanted`: those whose name fits, else those that hold the words. The server's own search also finds "Ana" in "Banana". */
export function lettersFrom(wanted, heads) {
  const fits = new Set(peopleNamed(wanted, heads.flatMap(h => h.from)).map(p => p.address.toLowerCase())), named = heads.filter(h => h.from.some(p => fits.has(p.address.toLowerCase()))); if (named.length) return named;
  const words = flat(wanted).toLowerCase().split(" ").filter(Boolean); return words.length ? heads.filter(h => h.from.some(p => words.every(w => `${p.name} ${p.address}`.toLowerCase().includes(w)))) : [];
}
/** An address the owner had her note down: "Mom's email is ana@example.org". */
export function addressInNotes(wanted, notes) {
  const words = flat(wanted).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean); if (!words.length || isAddress(wanted)) return "";
  const found = new Set(); for (const note of notes) { const text = flat(note), all = text.match(new RegExp(ADDRESS.source, "gi")) ?? [], held = text.replace(new RegExp(ADDRESS.source, "gi"), " ").toLowerCase().split(/[^\p{L}\p{N}]+/u); if (all.length === 1 && words.every(w => held.includes(w))) found.add(all[0].replace(/\.$/, "").toLowerCase()); }
  return found.size === 1 ? [...found][0] : "";
}
/** "mom and dad" as two people. A name with a comma or "and" in it is rare in a sentence. */
export const everyName = text => flat(text).split(/\s*(?:,|&|\band\b)\s*/i).map(clean).filter(Boolean);

// ── Reading ─────────────────────────────────────────────────────
const OPEN = re(String.raw`(?:open|show(?: me)?|bring up|go to) (?:my |the )?${BOX}`);
const FRESH = [
  re(String.raw`(?:check|look at|look in|read(?: me)?|open|show(?: me)?|get|see|list|what are) ${MY}${NEW}${BOX}(?: for me| to me)?`),
  re(String.raw`(?:do i have|have i got|is there|are there|did i get|have i gotten|got)?\s*(?:any |some )?(?:new |unread |important )?${MAIL}(?: for me| waiting| came(?: in)?| come(?: in)?)?`),
  re(String.raw`(?:did|have|has) (?:i (?:get|got|gotten|received?)|any(?:thing)?(?: new)?)(?: any| some)?(?: new)? ?(?:${MAIL}(?: come(?: in)?| arrived?)?|come in by ${MAIL})`),
  re(String.raw`(?:what(?:'s| is| do i have)|is there anything|anything|do i have anything)(?: new)? in my ${BOX}`),
  re(String.raw`what(?:'s| is)? (?:new )?${MAIL}s? (?:do i have|did i get|came(?: in)?|have i got)`),
  re(String.raw`how many (?:new |unread )?${MAIL} (?:do i have|did i get|have i got|are there|came(?: in)?)(?: in my inbox)?`),
  re(String.raw`(?:who(?: all)? (?:has )?(?:${MAIL}ed|e-?mailed|mailed)|did (?:anyone|anybody|someone) (?:e-?mail|mail)|has (?:anyone|anybody) (?:e-?mailed|mailed)) me`),
];
const SUM = [
  re(String.raw`(?:sum up|summari[sz]e|recap|brief me on|catch me up on|go through) ${MY}${NEW}${BOX}(?: for me)?`),
  re(String.raw`(?:what(?:'s| is)|is there|do i have|have i got)? ?(?:anything )?(?:important|urgent) in my ${BOX}`),
];
const NEWEST = re(String.raw`(?:(?:read(?: me)?|open|show(?: me)?|sum up|summari[sz]e|what does|what's in|get) (?:my |the )?(?:very )?(?:latest|last|newest|most recent) (?:e-?mail|mail)(?: say| to me| for me)?)`);
const FROM = [
  re(String.raw`(?:what (?:does|did|is in|'s in)|what's in|read(?: me)?|open|show(?: me)?|sum up|summari[sz]e|get|find|pull up) (?:the |my |that )?${NEW}${MAIL} (?:from|by) (.{2,80}?)(?: (?:say|about|to me|for me))?`),
  re(String.raw`(?:what (?:does|did)|what's in|read(?: me)?|open|show(?: me)?|sum up|summari[sz]e) (.{2,60}?)'s ${NEW}(?:e-?mail|mail)(?: say)?`),
  re(String.raw`what did (.{2,60}?) (?:(?:e-?mail|mail) me(?: about)?|(?:say|write|want|ask)(?: for)? in (?:his|her|their|the|that) (?:last |latest )?(?:e-?mail|mail))`),
];
const ANY = [
  re(String.raw`(?:do i have |have i got |is there |are there |did i get |anything new or )?(?:any(?:thing)? |an? )?(new |unread )?(?:e-?mails?|mail) from (.{2,80}?)(?: yet)?`),
  re(String.raw`(?:did|has) ()(.{2,60}?) (?:(?:e-?mail|mail|e-?mailed|mailed)(?: me)?|(?:write|written|reply|replied|respond(?:ed)?|answer(?:ed)?)(?: (?:to )?me)?(?: back)? by (?:e-?mail|mail))(?: (?:back|yet))*`),
];
// "Did I hear back from the bank?" may be about a call, so only with an email linked.
const HEARD = [re(String.raw`(?:did i hear|have i heard|any word|anything)(?: back)?(?: yet)? from (.{2,60}?)(?: yet)?`), re(String.raw`(?:did|has) (.{2,60}?) (?:(?:write|written|reply|replied|respond(?:ed)?|answered) (?:back )?to me|(?:write|written|wrote) (?:me )?back|repl(?:y|ied)|respond(?:ed)?)(?: yet)?`)];
const FIND = [
  re(String.raw`(?:find|look for|search for|show me|get|pull up|where(?:'s| is)) (?:me )?(?:the |an? |my |that |all |all my |any )?${MAIL} (?:about|with|that mentions?|mentioning|on|regarding) (.{2,120})`),
  re(String.raw`search (?:in |through )?(?:my |the )?${BOX} for (.{2,120})`), re(String.raw`(?:look|check) (?:in |through )?my ${BOX} for (.{2,120})`),
  re(String.raw`(?:do i have |is there |are there |did i get |have i got )?(?:an?|any|some) ${MAIL} (?:about|with|on|regarding) (.{2,120})`),
];
const WHERE = re(String.raw`(?:what(?:'s| is)|do you (?:have|know)|find|look up|get me|give me) (.{2,60}?)(?:'s?)? (?:e-?mail(?: address)?|mail address)`);

// ── What she can't do with a letter. Her model would only say it was done. ──
const THEIRS = String.raw`(?:(?:that|this|the|my|all|all my|all the|those|these|every|any) )*(?:(?:old|last|latest|unread|new|junk|spam|other|first|second|third) )*(?:e-?mails?|inbox)(?: (?:from|about|by|with) .{2,60}?)?`, POSSESSED = String.raw`(?:.{2,40}?'s (?:last |latest )?e-?mails?)`;
const CANNOT = [
  ["delete", String.raw`(?:delete|trash|erase|get rid of|throw away|clear|empty|remove|clean (?:up|out)) (?:${THEIRS}|${POSSESSED})`], ["move", String.raw`(?:archive|move|star|flag|pin|snooze|block|label|sort) (?:${THEIRS}|${POSSESSED})(?: (?:to|in|into|as) .{2,40})?`],
  ["forward", String.raw`forward (?:${THEIRS}|${POSSESSED})(?: (?:on )?to .{2,80})?`], ["leave", String.raw`unsubscribe(?: me)?(?: from)? (?:.{2,60}? )?(?:e-?mails?|newsletters?|mailing list)`], ["allread", String.raw`mark (?:all|everything|all (?:of )?(?:my|the|my unread) e-?mails?|my e-?mails?|my inbox)(?: in my inbox)? (?:as )?(?:read|unread)`],
  ["sent", String.raw`(?:show(?: me)?|read|open|check|find) (?:my |the )?(?:sent (?:e-?mails?|mail|folder|items)|outbox)|(?:show(?: me)?|open|read) (?:the )?(?:last )?e-?mails? (?:that )?i sent(?: .{2,60})?|what (?:did i|i) e-?mail(?:ed)? .{2,60}|did i (?:already )?(?:e-?mail|mail) (?!get\b).{2,60}`], ["all", String.raw`reply (?:to )?all(?: .+)?`],
].map(([what, text]) => [what, re(text)]);
const PERHAPS = [["leave", re(String.raw`unsubscribe(?: me)? from .{2,60}`)], ["file", re(String.raw`(?:open|save|download|show me|get) (?:the |that |this )?(?:attachments?|attached (?:file|document|photo|picture)s?)(?: (?:from|in|on|to) .{2,60})?`)], ["sent", re(String.raw`did i (?:already |ever )?(?:reply|respond|write back|get back) to .{2,60}|what did i send(?: to)? .{2,60}`)]];

// ── Writing ─────────────────────────────────────────────────────
const THEM = "(?:him|her|them)", SAYING = String.raw`(?:,?\s*(?:and\s+)?(?:saying(?: that)?|say|says|that says|to say(?: that)?|(?:telling|to tell|tell) ${THEM}(?: that)?|(?:letting|to let|let) ${THEM} know(?: that)?|asking|ask|about|that|to ask|with|:)\s*)`;
const PLAIN = /^(?:(?:new|quick|short|polite|friendly|nice|formal|little|brief|another|simple)\s*)*$/i;
const WRITE = [
  new RegExp(String.raw`^(?:write|send|draft|compose|prepare|start|shoot|drop|fire off)\s+(?:me\s+)?(?:an?\s+|the\s+|another\s+)?(?:(?:new|quick|short|polite|friendly|nice|formal)\s+)*(?:e-?mail|mail)(?:\s+to\s+(.{2,120}?))?(?:${SAYING}(.+))?$`, "i"),
  new RegExp(String.raw`^(?:e-?mail|mail)\s+(${NAMES})(?:${SAYING}(.+))$`, "iu"),
  new RegExp(String.raw`^(?:write|send\s+(?:a\s+)?(?:letter|note|message))\s+to\s+(${ADDRESS.source})(?:${SAYING}(.+))?$`, "i"),
  new RegExp(String.raw`^(?:write|send|draft|shoot|drop)\s+(${NAMES})\s+(?:an?\s+)?(?:(?:new|quick|short|polite|friendly|nice)\s+)*(?:e-?mail)(?:${SAYING}(.+))?$`, "iu"),
  new RegExp(String.raw`^(?:let\s+(${NAME})\s+know|tell\s+(${NAME}))\s+(?:by|via|in an?)\s+(?:e-?mail|mail)(?:\s+that)?\s+(.+)$`, "iu"),
];
const KIND = new RegExp(String.raw`^(?:write|send|draft|compose|prepare)\s+(?:me\s+)?an?\s+(?!invit)((?:[\p{L}'-]+\s+){1,4}?)(?:e-?mail)\s+to\s+(?!an?\s)(${NAMES})(?:${SAYING}(.+))?$`, "iu");
const SO = String.raw`(?:i|i'm|i am|i'll|i've|i'd|we|we're|we'll|we've|the|our|can|could|would|will|please|happy|merry|thanks?|hi|hello|hey|dinner|lunch|sorry|yes|no|do|did|are|is|don't|when|what|where|see|good)\b`;
const STRAIGHT = new RegExp(String.raw`^(?:e-?mail)\s+(${ADDRESS.source}|(?:my\s+)?${WORD}(?:\s+(?!${SO}|to\b)${WORD}|\s+and\s+(?:my\s+)?${WORD})?),?\s+(${SO}.+|to\s+(?:[a-z]+)\s.+|to\s+[a-z]+)$`, "iu");
const TO_ADDRESS = new RegExp(String.raw`^(?:e-?mail)\s+(${ADDRESS.source})(?:,?\s+(.+))?$`, "i"), BARE = new RegExp(String.raw`^(?:e-?mail)\s+(${FAMILY}|my\s+${WORD})$`, "iu"), CAPITAL = /^[Ee]-?mail\s+(\p{Lu}[\p{L}'-]+(?:\s\p{Lu}[\p{L}'-]+)?)$/u;
const NOT_WHO = /^(?:address(?:es)?|accounts?|signatures?|marketing|clients?|etiquette|templates?|servers?|apps?|providers?|settings?|passwords?|privacy|security|spam|inbox|newsletters?|campaigns?|subject|lists?|services?|works?|is|was|has|can|notifications?|resume|cv|shopping|grocery|photos?|notes?|files?|documents?)$/i;
const ANSWER = [
  new RegExp(String.raw`^(?:e-?mail|mail)\s+(?:this|that|it|your answer|the answer|that answer|this answer)\s+to\s+(${NAMES})$`, "iu"), new RegExp(String.raw`^(?:e-?mail|mail)\s+(me)\s+(?:this|that|it|your answer|the answer|that answer|this answer)$`, "i"),
  new RegExp(String.raw`^send\s+(?:this|that|it|your answer|the answer|that answer|this answer)\s+(?:to\s+(${ADDRESS.source})|(?:to\s+(${NAMES}|me)\s+)?(?:by|via|in|as)\s+(?:an?\s+)?(?:e-?mail)|to\s+(my)\s+(?:e-?mail|inbox))$`, "iu"),
];
const BACK = String.raw`(?:reply|respond|write back|answer|get back|email back|(?:write|draft|send)(?: me)?(?: an?)?(?: (?:quick|short|polite|friendly))? (?:reply|answer|response))`;
const REPLY = [
  new RegExp(String.raw`^${BACK}(?:\s+to)?\s+(?:the\s+|my\s+)?(?:last\s+|latest\s+)?(?:e-?mail|mail)\s+from\s+(.{2,80}?)(?:${SAYING}(.+))?$`, "i"),
  new RegExp(String.raw`^${BACK}(?:\s+to)?\s+(.{2,60}?)'s\s+(?:last\s+|latest\s+)?(?:e-?mail|mail)(?:${SAYING}(.+))?$`, "i"),
];
const BACK_TO = new RegExp(String.raw`^(?!answer\s)${BACK}\s+to\s+(${NAME})(?:${SAYING}(.+))?$`, "iu");

// ── About what her last answer showed ───────────────────────────
const ORDER = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"], ONE = "(?:one|e-?mail|letter|mail|message)";
const PICK = String.raw`(?:the )?(?:(${ORDER.join("|")}|last|[1-8](?:st|nd|rd|th))(?: ${ONE})?|(?:number |#)([1-8])|${ONE} (?:from|about) (.{2,60}?))`, IT = String.raw`(?:it|that|this|(?:that|this|the) ${ONE}|${THEM})`;
const pickOf = (nth, number, words) => nth ? { nth: /^last$/i.test(nth) ? -1 : ORDER.includes(nth.toLowerCase()) ? ORDER.indexOf(nth.toLowerCase()) : parseInt(nth, 10) - 1 } : number ? { nth: Number(number) - 1 } : words ? { words: clean(words) } : null;
const READ_ONE = re(String.raw`(?:read(?: me)?|show(?: me)?|sum up|summari[sz]e|what(?:'s| is) in|what does|what did|tell me about) ${PICK}(?: (?:say|says|want|to me|for me))?`), OPEN_ONE = re(String.raw`open ${PICK}`), BARE_ONE = re(PICK);
const READ_IT = re(String.raw`(?:read ${IT}(?: to me| for me| again)?|sum ${IT} up|sum up ${IT}|summari[sz]e ${IT}|what (?:does|did) (?:it|he|she|they|that|this) (?:say|want))`), SUM_THEM = re(String.raw`(?:sum|read) (?:them|these|those|them all|all of them) up|(?:sum up|summari[sz]e|read(?: me)?) (?:them|these|those|them all|all of them)(?: (?:to|for) me)?`), FULL = re(String.raw`(?:read|show)(?: me)? (?:the whole (?:thing|${ONE})|all of it|it all|(?:it|the ${ONE}) in full|the full ${ONE})(?: to me)?`), OPEN_IT = re(String.raw`(?:open|show me) ${IT}(?: in email)?`), STEP = re(String.raw`(?:(?:read|show|open)(?: me)? )?(?:the )?(next|previous) ${ONE}`);
const MARK = re(String.raw`mark (?:${IT}|${PICK}) (?:as )?(read|unread)`), CANNOT_IT = [["delete", re(String.raw`(?:delete|trash|erase|get rid of|remove) (?:${IT}|${PICK})`)], ["move", re(String.raw`(?:archive|star|flag|snooze|block) (?:${IT}|${PICK})|move (?:${IT}|${PICK}) to .{2,40}`)], ["forward", re(String.raw`(?:forward|send|e-?mail) (?:${IT}|${PICK})(?: (?:on )?to .{2,80})?`)]];
const REPLY_IT = new RegExp(String.raw`^(?:reply|respond|answer|write back|e-?mail back|draft a reply|write a reply)(?:(?: to)?(?: (?:the )?${ONE}| ${IT}| ${PICK}))?(?:${SAYING}(.+))?$`, "i"), TELL = new RegExp(String.raw`^(?:tell ${THEM}|let ${THEM} know)(?: that)? (.+)$`, "i");

/** "asking for a day off" keeps its verb, "saying I'm late" loses it. */
function briefOf(whole, brief) { if (!brief) return ""; const at = whole.lastIndexOf(brief), verb = /(?:asking|about|asks?|to ask)\s*$/i.exec(whole.slice(0, at)); return flat(`${verb ? `${verb[0].trim()} ` : ""}${brief}`).slice(0, LIMITS.words); }

function aboutShown(ask, whole, just) {
  let m; const read = (pick, more = {}) => ({ do: "read", pick, ...more });
  if (just.heads.length > 1 && SUM_THEM.test(ask)) return { do: "sum", these: true };
  if ((m = STEP.exec(ask))) return read({ step: /next/i.test(m[1]) ? 1 : -1 });
  if ((m = MARK.exec(ask))) return { do: "mark", pick: pickOf(m[1], m[2], m[3]), seen: !/unread/i.test(m[4]) };
  for (const [what, p] of CANNOT_IT) if (p.test(ask)) return { do: "cannot", what };
  if ((m = OPEN_ONE.exec(ask))) return { do: "show", pick: pickOf(m[1], m[2], m[3]) }; if (OPEN_IT.test(ask)) return { do: "show", pick: null };
  if ((m = READ_ONE.exec(ask)) || just.heads.length > 1 && (m = BARE_ONE.exec(ask))) return read(pickOf(m[1], m[2], m[3]));
  if (FULL.test(ask)) return read(null, { full: true }); if (READ_IT.test(ask)) return read(null);
  if ((m = REPLY_IT.exec(whole))) return { do: "reply", pick: pickOf(m[1], m[2], m[3]), brief: briefOf(whole, m[4]) };
  if (just.at !== null && (m = TELL.exec(whole))) return { do: "reply", pick: null, brief: flat(m[1]).slice(0, LIMITS.words) };
  return null;
}

/** "Check if Sam emailed me" as "has Sam emailed me". */
function asAsked(text) {
  const m = /^(?:check|see|tell me|find out)(?: for me)? (?:if|whether) (.+)$/i.exec(text); if (!m) return text;
  return m[1].replace(/^i(?:'ve got| have| got)\b/i, "do i have").replace(/^(?!do i have)(.{2,60}?) (?:has )?(e-?mailed|mailed|written|wrote|replied|responded|answered)\b/i, "has $1 $2");
}
/** An owner's sentence about email, or null for ordinary chat. */
export function parseMailRequest(content, just = null) {
  const raw = flat(content); if (!raw || raw.length > LIMITS.words) return null;
  if (/^\/(?:mail|email)$/i.test(raw)) return { do: "open" };
  const full = asAsked(raw.replace(LEAD, "")), whole = full.trim(), ask = trimEnd(full).replace(/\.$/, "").replace(/,? (?:please|thanks|thank you)$/i, "");
  let m; const shown = just?.heads?.length ? aboutShown(ask, whole, just) : null; if (shown) return shown;
  if (OPEN.test(ask)) return { do: "open" };
  for (const [what, p] of CANNOT) if (p.test(ask)) return { do: "cannot", what };
  for (const [what, p] of PERHAPS) if (p.test(ask)) return { do: "cannot", what, loose: true };
  const cut = cutWhen(ask), timed = cut.when ? { when: cut.when } : {}, mine = cut.ask;
  if (NEWEST.test(ask)) return { do: "read", newest: true };
  if (SUM.some(p => p.test(mine))) return { do: "sum", ...timed };
  if (FRESH.some(p => p.test(mine))) return { do: "new", ...timed };
  for (const p of FROM) if ((m = p.exec(mine)) && nameIn(m[1])) return { do: "read", from: nameIn(m[1]), ...timed };
  for (const p of ANY) if ((m = p.exec(mine)) && nameIn(m[2])) return { do: "from", from: nameIn(m[2]), ...(m[1] ? { fresh: true } : {}), ...timed };
  // "About the flight on Monday" is what it says, "about the flight from last month" is when it came.
  const dated = /^(?:from|since)$/i.test(cut.by ?? "");
  for (const p of FIND) if ((m = p.exec(dated ? mine : ask))) return { do: "find", words: flat(m[1]).replace(/^(?:the|my|an?)\s+/i, ""), ...(dated ? timed : {}) };
  for (const p of ANSWER) if ((m = p.exec(ask))) { const who = m.slice(1).find(Boolean) ?? ""; return { do: "answer", to: /^(?:me|my|myself)$/i.test(who) ? "me" : nameIn(who) }; }
  if ((m = WHERE.exec(ask)) && nameIn(m[1]) && nameIn(m[1]).split(" ").length < 4 && !/\b(?:your|good|valid|best|new|own)\b/i.test(m[1])) return { do: "address", who: nameIn(m[1]), loose: true };
  for (const p of REPLY) if ((m = p.exec(whole)) && nameIn(m[1])) return { do: "reply", from: nameIn(m[1]), brief: briefOf(whole, m[2]) };
  for (const p of WRITE) if ((m = p.exec(whole))) {
    const last = m.length === 4 && p === WRITE[4], who = last ? m[1] ?? m[2] : m[1], to = everyName(who ?? "").map(nameIn); if (to.includes("") || to[0] && NOT_WHO.test(to[0].split(" ")[0])) continue;
    return { do: "write", to: to.join(" and "), brief: last ? flat(m[3]).slice(0, LIMITS.words) : briefOf(whole, m[2]) };
  }
  if ((m = KIND.exec(whole)) && nameIn(m[2])) { const kind = flat(m[1]); return { do: "write", to: everyName(m[2]).map(clean).join(" and "), brief: PLAIN.test(kind) ? briefOf(whole, m[3]) : flat(`a ${kind} email${m[3] ? `, ${briefOf(whole, m[3])}` : ""}`).slice(0, LIMITS.words) }; }
  if ((m = TO_ADDRESS.exec(whole)) || (m = STRAIGHT.exec(whole)) || (m = BARE.exec(ask)) || (m = CAPITAL.exec(ask))) if (nameIn(m[1]) && !NOT_WHO.test(nameIn(m[1]).split(" ")[0]) && isName(m[1])) return { do: "write", to: everyName(m[1]).join(" and "), brief: flat(m[2] ?? "").slice(0, LIMITS.words) };
  // The time counts here too: "did I hear back from the bank this week".
  for (const p of HEARD) if ((m = p.exec(mine)) && nameIn(m[1])) return { do: "from", from: nameIn(m[1]), loose: true, ...timed };
  if ((m = BACK_TO.exec(whole)) && nameIn(m[1])) return { do: "reply", from: nameIn(m[1]), brief: briefOf(whole, m[2]), loose: true };
  return null;
}

const SEND_IT = new RegExp(String.raw`^(?:(?:ok|okay|yes|yep|great|perfect|good|looks good|that's (?:good|great|perfect|fine|it)|thanks|now|and|then|please|go ahead and)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:send|mail|e-?mail)(?: (?:it|this|that|(?:the|this|that|my) (?:e-?mail|letter|message)))(?: (?:off|now|out|for me|please))*(?: to (${NAMES}))?(?: (?:now|please|for me))*[.!?]*$`, "iu");
/**
 * "Send it", right after she wrote an email in the chat: { do, to } for the
 * letter that the owner looks over and sends, or null. An address said while
 * the email was written goes with it.
 */
export function sendsLetter(content, messages = []) {
  const hit = SEND_IT.exec(flat(content)), last = messages.at(-1); if (!hit || last?.role !== "assistant" || last.source === "mail" || !/^\s*(?:\*\*)?subject(?: line)?:/im.test(last.content ?? "")) return null;
  const said = messages.slice(-12).filter(m => m.role === "user").flatMap(m => flat(m.content).match(new RegExp(ADDRESS.source, "gi")) ?? []).map(one => one.replace(/\.$/, "").toLowerCase());
  return { do: "answer", to: /^(?:me|myself)$/i.test(hit[1] ?? "") ? "me" : nameIn(hit[1] ?? "") || (new Set(said).size === 1 ? said[0] : "") };
}

const SIGN_IT = /^(?:(?:ok|okay|and|now|then|please|great)[,.! ]+)*(?:(?:can|could) you )?(?:sign|end|close|finish)(?: (?:it|this|that|(?:the|this|that|my) (?:e-?mail|letter|message|note)))?(?: off)?(?: (?:as|with|from|by))?(?: my name,?)? ([\p{L}][\p{L}'’.-]*(?: [\p{L}][\p{L}'’.-]*){0,3}?)(?:,? (?:please|for me))?[.! ]*$/iu, CLOSING = /^((?:(?:yours|best|kind|warm(?:est)?|many|sincerely|regards|love|thanks|thank you|cheers|respectfully|take care|warmly|cordially)\b)[^\n]{0,24}[,.!]?)[ \t]*\n+[ \t]*([^\n]{2,60})\s*$/imu;
/** "Sign it Tom Baker", right after a letter in the chat: the whole letter with that name, or "". Her small model wrote only the last two lines. */
export function signsLetter(content, messages = []) {
  const hit = SIGN_IT.exec(flat(content)), last = messages.at(-1), letter = last?.role === "assistant" && last.source !== "mail" ? String(last.content ?? "") : "";
  if (!hit || !letter || NOBODY.test(hit[1].split(" ")[0]) || /\b(?:line|sentence|joke|question|smiley|emoji|regards|sincerely|love|thanks|warmly|note|tone|name)\b/i.test(hit[1])) return "";
  const told = hit[1].replace(/(\p{L}{2,})\.$/u, "$1"), name = told === told.toLowerCase() ? told.replace(/(^|[ -])\p{L}/gu, one => one.toUpperCase()) : told, blank = /\[(?:your|my) (?:full |first )?name\]/gi;
  if (blank.test(letter)) return letter.replace(blank, () => name);
  return /^\s*(?:(?:\*\*)?subject(?: line)?:|dear |hi |hello |hey )/im.test(letter) && CLOSING.test(letter) ? letter.replace(CLOSING, (_, end) => `${end}\n${name}`) : "";
}

/** Which of the letters shown is meant: its place, or -1 when that is open. */
export function whichShown(pick, just) {
  const n = just.heads.length; if (!pick) return just.at ?? (n === 1 ? 0 : -1);
  if (pick.step) { const at = just.at === null ? (pick.step > 0 ? 0 : -1) : just.at + pick.step; return at >= 0 && at < n ? at : -2; }
  if (pick.words) { const found = lettersFrom(pick.words, just.heads)[0] ?? just.heads.find(h => h.subject.toLowerCase().includes(pick.words.toLowerCase())); return found ? just.heads.indexOf(found) : -2; }
  const at = pick.nth < 0 ? n - 1 : pick.nth; return at < n ? at : -2;
}

// ── Her words ───────────────────────────────────────────────────
/** How many letters stand in one answer. */
export const SHOWN = 8;
/** Several get numbers, so "the second one" is plain to see. */
export const listLines = (heads, now) => heads.slice(0, SHOWN).map((head, i) => `${heads.length > 1 ? `${i + 1}.` : "-"} ${headLine(head, now)}`).join("\n");
export const CANNOT_WORDS = Object.freeze({
  delete: "I can't delete letters, so nothing was deleted. I can read them, sum them up and write answers. To delete one, use your mail app.", move: "I can't move, star or block letters, so nothing was changed. That works in your mail app.", forward: "I can't forward letters, so nothing was sent. I can write a new one: say “write an email to” and the name.",
  leave: "I can't unsubscribe you, so nothing was changed. Open one of those letters in your mail app and press Unsubscribe there.", allread: "I can mark one letter at a time, not all of them, so nothing was changed. Your mail app can mark them all.", sent: "I can't look through what you sent, only through the letters that came to you. Your mail app shows them under Sent.", file: "I can't open files that came with a letter. Open that letter in your mail app to get them.", all: "I answer only the one who wrote. Say “reply to” and the name, then press “Add a copy to someone” for the others.",
});
/** The answer to "any new emails", "emails from yesterday", "any email from Sam today". */
export function lettersWords({ heads, shown, unread = 0, more = false }, request, now) {
  const span = request.when ? spanOf(request.when, now) : null, count = n => n === 1 && !more ? "one letter" : `${n}${more ? " or more" : ""} letters`, rest = shown.length > SHOWN ? "\n\nOpen Email to see the rest." : "";
  if (request.do === "new" && !span) return shown.length ? `You have ${unread === 1 ? "one unread letter" : `${unread} unread letters`}:\n${listLines(shown, now)}${rest}` : "You have no unread email.";
  if (request.do === "new") { const open = shown.filter(h => h.unread).length, all = open === shown.length ? shown.length === 1 ? ", unread" : ", all unread" : open ? `, ${open === 1 ? "one" : open} of them unread` : ""; return shown.length ? `${count(shown.length).replace(/^o/, "O")} came ${span.words}${all}:\n${listLines(shown, now)}${rest}` : `No letter came ${span.words}.`; }
  if (request.do === "find") return shown.length ? `I found ${shown.length === 1 ? "one letter" : `${shown.length}${more ? " or more" : ""}`}:\n${listLines(shown, now)}${rest}` : `I found no letter about “${request.words}”.`;
  if (shown.length) return `Yes, ${count(shown.length)}${span ? ` ${span.words}` : ""}${request.fresh ? " you have not read" : ""}:\n${listLines(shown, now)}${rest}`;
  return heads.length ? `Nothing ${request.fresh ? "unread" : "came"} from “${request.from}”${span ? ` ${span.words}` : ""}. This is the latest:\n${listLines(heads.slice(0, 1), now)}` : `I found no letter from “${request.from}”.${isAddress(request.from) ? "" : " I look for the name as it stands on their letters."}`;
}
