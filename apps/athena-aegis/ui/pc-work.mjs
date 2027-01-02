// PC-WORK-1: finding files, tidying folders and opening apps (pure logic, no DOM).
//
// This module turns the owner's words into one bounded request and turns what
// the native side reports back into words and cards. It never touches a file:
// src-tauri/src/pc_files.rs and pc_open.rs plan and run everything, and each
// move or open waits for the owner on a card listing exactly what will happen.

import { RegExp } from "./kept-pattern.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";
import { nextDate } from "./named-days.mjs";

const DAY = 86_400_000;
/** How many files a card shows before "Show more". */
export const SHOWN = 8;
const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const quiet = text => screenInput(text).length > 0 || looksSecret(text);

export const PLACES = Object.freeze({
  desktop: "Desktop", download: "Downloads", downloads: "Downloads", document: "Documents", documents: "Documents",
  picture: "Pictures", pictures: "Pictures", photos: "Pictures", video: "Videos", videos: "Videos", music: "Music",
});

const PHOTO = ["jpg", "jpeg", "png", "gif", "webp", "heic", "bmp", "tif", "tiff"];
const TYPES = [
  [/^(?:photos?|pictures?|pics?|images?)$/, PHOTO],
  [/^pdfs?$/, ["pdf"]],
  [/^(?:spreadsheets?|excels?)$/, ["xlsx", "xls", "xlsm", "ods", "csv"]],
  [/^(?:presentations?|powerpoints?|slides?|slideshows?|decks?)$/, ["pptx", "ppt", "odp"]],
  [/^(?:videos?|movies?|clips?|films?)$/, ["mp4", "mov", "mkv", "avi", "wmv", "webm", "m4v"]],
  [/^(?:songs?|audio|mp3s?|recordings?)$/, ["mp3", "wav", "flac", "m4a", "ogg", "aac", "wma"]],
  [/^(?:zips?|archives?)$/, ["zip", "rar", "7z", "tar", "gz"]],
  [/^(?:installers?)$/, ["exe", "msi", "msix"]],
  [/^(?:ebooks?|epubs?)$/, ["epub", "mobi", "azw3"]],
];
const WORD_DOC = /\bword (?:docs?|documents?|files?|ones?)\b/;
const SCREENSHOT = /^screen(?:shots?|grabs?)$/;
// Said about any file, so they say nothing about this one.
const FILLER = new Set(("a an the my our your his her their i we you it its me us that this these those which what one ones some any all every " +
  "of for from in on at to with about by and or is are was were be been do did does have has had can could would will please " +
  "file files document documents doc docs paper papers folder folders thing things copy version pc computer laptop machine " +
  "called named titled name labeled labelled where when put save saved made make wrote written created create downloaded got get sent " +
  "took taken signed used opened edited worked working last recent recently latest newest new old ago since around during back time " +
  "there here somewhere think thought just ever may might must should talks says mentions containing contains inside show find look locate search open tell " +
  "just anything something everything stuff item items word words go went im ive havent hasnt havnt touched needed").split(" "));
const SYNONYMS = [["resume", "cv", "curriculum"], ["photo", "picture"], ["invoice", "bill"], ["contract", "agreement"], ["lease", "rental", "tenancy"],
  ["insurance", "policy"], ["tax", "1040", "w2"], ["passport"], ["budget", "expenses"], ["recipe", "recipes"], ["screenshot", "screen shot", "snip"]];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, couple: 2, few: 4 };
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const SEASONS = { spring: 2, summer: 5, fall: 8, autumn: 8, winter: 11 };

/** "taxes" and "tax", "photos" and "photo" are one word; names match by prefix. */
function stem(word) {
  if (word.length > 4 && /(?:x|ch|sh|ss)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 4 && /ies$/.test(word)) return word.slice(0, -3);
  return word.length > 3 && /[^su]s$/.test(word) ? word.slice(0, -1) : word;
}

// "Photos from Christmas", "the Thanksgiving videos": the days around the last one.
const FEASTS = "christmas(?: eve| day)?|xmas|thanksgiving|halloween|easter|new years?(?: eve| day)?|valentines day|mothers day|fathers day|labor day|memorial day|the (?:4th|fourth) of july";
const FEAST = new RegExp(String.raw`\b(?:(?:from|at|on|over|around|during|since|of|for) )?(?:(last|this) )?(${FEASTS})(?:,? (20\d\d|19\d\d|last year))?(?=$|[ ,.])(?! (?:list|card|letter|menu|party|dinner|budget|invitation|recipe|tree|song))`);
const EDGE = /\b(?:from )?(before|after|since) (.+)$/;
const AGE = /\b(?:(?:older than|more than|over) (?:(\d{1,2}|an?|one|two|three|four|five|six|(?:a )?couple(?: of)?|(?:a )?few) )(day|week|month|year)s?(?: old| ago)?|(?:(?:havent|have not|hasnt|not) (?:been )?(?:used|opened|touched|looked at|needed) (?:in|for) (?:(?:over|more than|at least) )?(?:(\d{1,2}|an?|one|two|three|four|five|six|(?:a )?couple(?: of)?|(?:a )?few) )?(day|week|month|year)s?|^(?:all |any |my |the |really |very )*old (?=(?:files?|downloads?|documents|installers?|screenshots)\b)))/;
const many = word => Number(word) || NUMBER[String(word ?? "a").replace(/^a (?=c|f)| of$/g, "")] || 1;

/** The dates a description names, and the text without them. */
function dates(text, now) {
  // "Older than a year", "I haven't opened in months", "my old downloads".
  const aged = AGE.exec(text);
  if (aged) {
    const span = { day: 1, week: 7, month: 30, year: 365 }[aged[2] ?? aged[4]] ?? 365, n = aged[2] ? many(aged[1]) : aged[4] ? aged[3] ? many(aged[3]) : aged[4] === "year" ? 1 : 2 : 1;
    return { text: text.replace(aged[0], " "), after: null, before: now.getTime() - n * span * DAY, year: null };
  }
  // "Before 2024", "after Christmas": one side of what is named there.
  const edge = EDGE.exec(text);
  if (edge) {
    const inner = dates(edge[2], now);
    if (/^\s/.test(inner.text) && inner.after !== null) return { text: `${text.slice(0, edge.index)} ${inner.text}`, year: null,
      ...(edge[1] === "before" ? { after: null, before: inner.after } : { after: edge[1] === "since" ? inner.after : inner.before ?? inner.after, before: null }) };
  }
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = (y, m, d = 1) => new Date(y, m, d).getTime();
  const [Y, M] = [now.getFullYear(), now.getMonth()];
  const week = new Date(Y, M, now.getDate() - (now.getDay() + 6) % 7);
  const shift = (base, days) => at(base.getFullYear(), base.getMonth(), base.getDate() + days);
  let range = null, year = null;
  const take = (pattern, make) => {
    if (range) return;
    const m = text.match(pattern);
    const made = m && make(m);
    if (made) { range = made; text = text.replace(m[0], " "); }
  };
  const names = MONTHS.map(name => `${name}|${name.slice(0, 3)}`).join("|") + "|sept";
  take(FEAST, m => {
    const name = m[2].replace(/^the (?:4th|fourth) of july$/, "july 4").replace(/^(new year)s?(.*)$/, (_, a, b) => `${a}'s${b || " day"}`).replace(/^(valentine|mother|father)s/, "$1's");
    const on = y => nextDate(name, new Date(y, 0, 1))?.getTime() ?? null;
    let y = m[3] === "last year" ? Y - 1 : Number(m[3]) || Y;
    if (!m[3] && on(y) > now.getTime()) y--;
    return on(y) === null ? null : [shift(new Date(on(y)), -1), shift(new Date(on(y)), 3)];
  });
  // "July 4th", "the 4th of July 2024": one day, the last time it came round.
  const onDay = (name, date, said) => {
    const month = MONTHS.findIndex(full => full.startsWith(name.slice(0, 3))), d = Number(date);
    let y = Number(said) || Y;
    if (!said && at(y, month, d) > now.getTime()) y--;
    return d >= 1 && new Date(y, month, d).getMonth() === month ? [at(y, month, d), at(y, month, d + 1)] : null;
  };
  take(new RegExp(String.raw`\b(?:(?:on|from) )?(${names})\.? (?:the )?(\d{1,2})(?:st|nd|rd|th)?(?:,? (20\d\d|19\d\d))?\b`), m => onDay(m[1], m[2], m[3]));
  take(new RegExp(String.raw`\b(?:(?:on|from) )?(?:the )?(\d{1,2})(?:st|nd|rd|th)? (?:of )?(${names})(?:,? (20\d\d|19\d\d))?\b`), m => onDay(m[2], m[1], m[3]));
  take(/\b(?:today|tonight|this (?:morning|afternoon|evening))\b/, () => [day.getTime(), null]);
  take(/\blast night\b/, () => [shift(day, -1) + DAY / 2, shift(day, 0) + DAY / 4]);
  // A named day is the last one before today.
  take(/\b(?:on|from|last|this|this past) (sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/, m => {
    const back = (now.getDay() - WEEKDAYS.indexOf(m[1]) + 6) % 7 + 1;
    return [shift(day, -back), shift(day, 1 - back)];
  });
  take(/\b(this|last|over the) weekend\b/, m => {
    const saturday = shift(week, m[1] === "last" || now.getDay() % 6 ? -2 : 5);
    return [saturday, shift(new Date(saturday), 2)];
  });
  // "The last 30 days" runs up to now; "last week" is the week before this one.
  take(/\b(?:the |these )?(?:last|past) (?:(\d{1,3}|two|three|four|five|six|(?:a )?couple(?: of)?|(?:a )?few) )?(hour|day|week|month|year)s?\b/, m => {
    if (!m[1] && !/past|the |hour/.test(m[0])) return null;
    const n = m[1] ? Number(m[1]) || NUMBER[m[1].replace(/^a (?=c|f)| of$/g, "")] : 1;
    const span = { hour: 1 / 24, day: 1, week: 7, month: 30, year: 365 }[m[2]];
    return m[2] === "hour" ? [now.getTime() - n * span * DAY, null] : [shift(day, -Math.round(n * span)), null];
  });
  take(/\byesterday\b/, () => [shift(day, -1), day.getTime()]);
  take(/\bthis week\b/, () => [week.getTime(), null]);
  take(/\blast week\b/, () => [shift(week, -7), week.getTime()]);
  take(/\bthis month\b/, () => [at(Y, M), null]);
  take(/\blast month\b/, () => [at(Y, M - 1), at(Y, M)]);
  take(/\bthis year\b/, () => { year = String(Y); return [at(Y, 0), null]; });
  take(/\blast year\b/, () => { year = String(Y - 1); return [at(Y - 1, 0), at(Y, 0)]; });
  // "two weeks ago" is a rough memory, so it allows a margin either side.
  take(/\b(\d{1,2}|an?|one|two|three|four|five|six|(?:a )?couple(?: of)?|(?:a )?few) (day|week|month|year)s? ago\b/, m => {
    const n = Number(m[1]) || NUMBER[m[1].replace(/^a (?=c|f)| of$/g, "")];
    const span = { day: 1, week: 7, month: 30, year: 365 }[m[2]];
    const slack = Math.max(1, span * 0.6);
    return n && [now.getTime() - (n * span + slack) * DAY, now.getTime() - Math.max(0, n * span - slack) * DAY];
  });
  take(/\b(last|this|in|in the|from|from the)? ?(spring|summer|fall|autumn|winter)(?: (?:of )?(20\d\d|19\d\d))?\b/, m => {
    if (!m[1] && !m[3]) return null;
    const start = SEASONS[m[2]];
    let y = Number(m[3]) || Y;
    if (!m[3] && at(y, start) > now.getTime()) y--;
    if (!m[3] && m[1] === "last" && at(y, start + 3) > now.getTime()) y--;
    return [at(y, start), at(y, start + 3)];
  });
  take(new RegExp(String.raw`\b(?:(last|in|from|since|around|during|of|this) )?(${names})(?: (?:of )?(20\d\d|19\d\d))?\b`), m => {
    // "may" and "mar" are ordinary letters unless something makes them a month.
    if (!m[1] && !m[3] && m[2].length < 4) return null;
    const month = MONTHS.findIndex(name => name.startsWith(m[2].slice(0, 3)));
    let y = Number(m[3]) || Y;
    if (!m[3] && at(y, month) > now.getTime()) y--;
    return [at(y, month), m[1] === "since" ? null : at(y, month + 1)];
  });
  take(/\b(20\d\d|19\d\d)\b/, m => { year = m[1]; return [at(Number(year), 0), at(Number(year) + 1, 0)]; });
  return { text, after: range?.[0] ?? null, before: range?.[1] ?? null, year };
}

const THINGS = "files?|documents?|docs|downloads?|pdfs?|photos?|pictures?|pics|images?|videos?|movies?|clips?|songs?|folders?|things?|stuff|spreadsheets?|presentations?|powerpoints?|zips?|ones?|items?|programs?";
const LARGEST = new RegExp([String.raw`(?:the )?(?:biggest|largest|heaviest)`, String.raw`(?:really |very )?(?:big|large|huge) (?=(?:\w+ )?(?:${THINGS})\b)`,
  String.raw`(?:sorted |ordered )?by size`, String.raw`(?:bigger|larger|more|over) (?:than )?\d+(?:\.\d+)? ?(?:mb|gb|megabytes?|gigabytes?|megs?|gigs?)`,
  String.raw`(?:(?:that|which) )?(?:(?:is|are) )?(?:tak|us|eat|fill)(?:e|es|s|ing)?(?: up)? (?:(?:all|so much|too much|the most|most of|a lot of|much) )?(?:(?:of )?(?:my|the) )?(?:(?:disk|drive|hard drive) )?(?:space|storage)`].map(one => String.raw`\b${one}\b`).join("|"), "g");
const NEWEST = /\b(?:newest|latest|recent(?:ly)?|last|just)\b/;
const DOWNLOADED = /\b(?:downloads?|downloaded)\b(?: folder)?/g;

/**
 * "the lease pdf from March" as a native search: words with their synonyms,
 * file types, a date range, one place and what comes first. `loose` marks a
 * place that was only implied: a downloaded file may have been moved since.
 */
export function describeFind(description, now = new Date()) {
  let text = flat(description).toLowerCase().replace(/\b([a-z])-(\d{1,2})\b/g, "$1$2").replace(/[’']s\b/g, "").replace(/[’']/g, "").slice(0, 300);
  let place = null;
  text = text.replace(/\b(?:in|on|from|inside) (?:my |the )?(desktop|downloads?|documents|pictures|videos|music)(?: folder)?\b/, (_, name) => { place = PLACES[name]; return " "; });
  let order = null, loose = false;
  // "Bigger than 100 MB" is counted here, out of the largest the PC names.
  const size = /\b(?:bigger|larger|more|over) (?:than )?(\d+(?:\.\d+)?) ?(mb|gb|megabytes?|gigabytes?|megs?|gigs?)\b/.exec(text), over = size ? Number(size[1]) * 1024 ** (size[2][0] === "g" ? 3 : 2) : 0;
  text = text.replace(LARGEST, () => { order = "largest"; return " "; });
  text = text.replace(/\b(?:(?:sorted |ordered )?by date|(?:newest|latest) first)\b/, () => { order ??= "newest"; return " "; });
  const types = new Set(), words = [];
  text = text.replace(/\bmusic files?\b/g, "songs").replace(WORD_DOC, () => { ["docx", "doc"].forEach(t => types.add(t)); return " "; });
  const when = dates(text, now);
  if (!order && NEWEST.test(when.text)) order = "newest";
  if (!place) when.text = when.text.replace(DOWNLOADED, () => { place = PLACES.downloads; loose = true; return " "; });
  for (const raw of when.text.match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (FILLER.has(raw)) continue;
    const type = TYPES.find(([pattern]) => pattern.test(raw))?.[1];
    if (type) { type.forEach(t => types.add(t)); continue; }
    if (SCREENSHOT.test(raw)) PHOTO.forEach(t => types.add(t));
    const word = stem(raw);
    const same = SYNONYMS.find(group => group.includes(word)) ?? [];
    const options = [...new Set([word, ...same.map(w => w.replace(/ /g, ""))])];
    if (!words.some(known => known[0] === word)) words.push(options);
  }
  // What came into Downloads last is what "newest" means there.
  if (place === "Downloads" && (order === "newest" || !order && !words.length)) order = "arrived";
  return { words: words.slice(0, 12), types: [...types], after: when.after, before: when.before, year: when.year, place, order, loose, ...(over ? { over } : {}) };
}
/**
 * PC-REAL-1: a search said again with more about it. What is said now takes the
 * place of its own sort: another kind, another day, another folder. Words join
 * the ones before ("add"), or stand in for them ("swap"). "keep" only narrows.
 */
export function refineFind(before, more, how = "add", now = new Date()) {
  const next = describeFind(more, now), clean = text => flat(text).toLowerCase().replace(/[’']/g, "");
  let old = clean(before);
  if (next.types.length) old = old.replace(WORD_DOC, " ").split(" ").filter(word => !TYPES.some(([pattern]) => pattern.test(word))).join(" ");
  if (next.after !== null || next.before !== null) for (let i = 0; i < 2; i++) old = flat(dates(old, now).text);
  if (next.place) old = old.replace(/\b(?:in|on|from|inside) (?:my |the )?(?:desktop|downloads?|documents|pictures|videos|music)(?: folder)?\b/g, " ").replace(DOWNLOADED, " ");
  if (next.order) old = old.replace(LARGEST, " ").replace(new RegExp(NEWEST, "g"), " ");
  if (how === "swap" && next.words.length) { const gone = new Set(describeFind(old, now).words.map(set => set[0])); old = old.split(" ").filter(word => !gone.has(stem(word))).join(" "); }
  return flat(`${old} ${clean(more)}`).replace(/\b(the|my|a) (?=\1 )/g, "");
}
const says = find => find.words.length || find.types.length || find.after !== null || find.before !== null || find.place !== null || find.order !== null;

// ------------------------------------------------------------ plain words

const LEAD = String.raw`^(?:(?:hey |ok |okay )?athena[,:]? )?(?:please )?(?:(?:can|could|would|will) you )?(?:please )?`;
const END = String.raw`(?: for me)?(?:,? please)?[.!?]*$`;
const re = body => new RegExp(LEAD + body + END, "i");
const UNDO = re(String.raw`(?:(?:undo|reverse|take back) (?:(?:that|the|my|your|last|the last) )?(?:tidy|tidying|tidy up|clean ?up|sorting|sort|moves?|folder)|put (?:them|everything|(?:all )?(?:the|my) files|those files|it all)(?: all)? back(?: (?:where|how) (?:they|it) (?:were|was|came from))?)`);
const UNDO_BARE = re(String.raw`(?:undo(?: (?:that|it|this))?|put (?:it|that) back)`);
const TIDY = re(String.raw`(?:tidy|clean|organi[sz]e|sort|declutter)(?: up| out)? (?:up )?(?:my |the )?(.+?)(?: folder)?(?: (?:up|out))?(?: (?:by|into) (types?|kinds?|months?|dates?))?`);
const GATHER = re(String.raw`(?:put|move|gather|collect) (?:all |every )?(?:(?:of )?(?:my|the) )?(.+?) (?:from|in|on) (?:my |the )?(.+?)(?: folder)? (?:into|in|to) (?:an? |the |my )?(?:new )?(?:folder (?:called |named )?)?["“']?([^"”']+?)["”']?(?: folder)?`);
const OPEN = re(String.raw`(?:open|launch|start|run)(?: up)? (.+?)`);
/** "Start a letter to my landlord" begins something new. No program is called "a letter to my landlord". */
const BEGINS = /^(?:an? |another |my |our |the )?(?:new |short |quick |little )?(?:\w+ )?(?:letter|poem|story|essay|e-?mail|speech|song|report|article|blog post|novel|book|script|document|presentation|slide ?show|slides|spread ?sheet|budget|resume|cv|family tree|card|invitation|flyer|poster|invoice|plan|list|diary|journal|chat|conversation|game|quiz|recipe|lesson|course|workout|routine|habit|summary|draft|paragraph|toast|debate|discussion|petition|review|cover letter)s?\b(?! (?:maker|editor|app|program|studio|creator)\b)/i;
const NO_PROGRAM = /^(?:over|again|afresh|anew|fresh|now|from|on|with|at|by|in|for|it (?:over|again|on|from|with|at|by))(?: |$)/i;
const FIND = re(String.raw`(?:help me )?(?:find|locate|look for|search for|where(?:[’']s| is| are| did i (?:put|save|leave))) (.+?)`);
const FILE_NOUN = /\b(?:files?|documents?|docs?|papers?|pdfs?|spreadsheets?|excel|word doc\w*|presentations?|powerpoints?|slides|decks?|photos?|pictures?|images?|screenshots?|videos?|recordings?|resume|cv|invoices?|receipts?|contracts?|lease|essay|letter|notes|report|zip|tax(?:es| returns?| forms?)|w-?2s?|1099s?|(?:bank )?statements?|warrant(?:y|ies)|manuals?|report cards?|transcripts?|certificates?|diplomas?|(?:insurance )?polic(?:y|ies)|budget)\b/i;
const MINE = /\b(?:my|did i (?:put|save|leave)|that i|i (?:saved|downloaded|made|wrote|signed|got|took|put|had|was)|on (?:my|this|the) (?:pc|computer|laptop|desktop)|in (?:my )?(?:downloads|documents|pictures))\b|^(?:please )?(?:help me )?(?:find|locate|look for) the (?:pdf|file|document|spreadsheet|photo|picture|screenshot|letter|invoice|receipt|contract)s? (?:from|with|about|i)\b/i;
// Nothing but a file on this PC is called one of these.
const HEAD = String.raw`^(?:(?:me|all|any|some|of|the|that|those|my|an?|every) )*(?:(?!(?:in|of|from|on|with|to|about|for|at|by|i|and|how|why|what|this)\b)[\w'’-]+ ){0,3}?`;
const TAIL = String.raw`(?=$| (?:from|about|with|called|named|i|we|in|on|that|which|of|for|since|before|after|older|not|to|by|and|or|bigger|larger|over|modified|changed|edited|created|made|saved|downloaded|today|yesterday|this|last|tak\w+)\b)`;
const SURE = new RegExp(`${HEAD}(?:files?|pdfs?|spreadsheets?|powerpoints?|word (?:docs?|documents?)|screenshots?|downloads?|zips?|ebooks?|[\\w-]+\\.(?:pdf|docx?|xlsx?|pptx?|csv|txt|jpe?g|png|mp[34]|mov|zip))${TAIL}`, "i");
const MEDIA = new RegExp(`${HEAD}(?:photos?|pictures?|pics|images?|videos?|recordings?|songs?|documents?|everything|anything)${TAIL}`, "i");
const PAPER = /^(?:me )?(?:my|the|that|our|a copy of (?:my|the)) (?:[\w'’-]+ ){0,2}?(?:resume|cv|lease(?: agreement| contract)?|(?:rental|loan|custody|divorce|service|work) agreement|contracts?|letters?(?= (?:to|i|we|about)\b)|invoices?|receipts?|essay|homework|tax(?:es| returns?| forms?| papers?)|w-?2s?|1099s?|(?:bank|credit card|mortgage) statements?|insurance (?:polic(?:y|ies)|cards?|papers?)|(?<!\b(?:missing|hidden|first|last|next|right|correct|odd|same|silent|love|capital|greek|big|small) )(?<=\b(?:the|my|our|that) [\w'’-]+ )letter(?=$)|boarding pass(?:es)?|scans?|itinerary|report cards?|transcripts?|certificates?|diplomas?|warrant(?:y|ies)|budget)(?=$| (?:from|for|with|about|to|i|we|that|in|on)\b)/i;
// Somewhere she cannot look, a question about files, or a kind of file she cannot tell apart.
const ELSEWHERE = /\b(?:online|(?:on|from) (?:the )?(?:web|internet|net|github|google|youtube|my (?:phone|iphone|ipad|tablet|usb|flash drive|camera))|github|google (?:drive|docs)|dropbox|icloud|websites?|(?:in|with|using|on) (?:python|linux|bash|powershell|cmd|java|javascript|node|git|windows|mac(?:os)?|android)|this (?:file|pdf|document|spreadsheet|photo|picture|video)|duplicates?|duplicated|identical|unused|unneeded|temp|temporary|empty|corrupt(?:ed)?|deleted|infected|hidden|virus(?:es)?|malware|errors?|updates?|don[’']?t|do not|never|i (?:should|could|need|must|would))\b/i;
const FOLDERS = "downloads?|desktop|documents|pictures|videos|music";
const ON_PC = String.raw`(?: (?:on|in) (?:my|this|the) (?:pc|computer|laptop|machine|hard drive|drive|disk))?`;
/** Kept on a website, so not among the files here. */
const ONLINE = /\b(?:in|on|from) (?:my )?(?:notion|gmail|google|slack|trello|github|linear|asana)\b/i;
/** "I can't find the lease", "I'm looking for the letter to the landlord". */
const SEEK = re(String.raw`i(?:[’']?m| am) (?:looking for|trying to find) (.+?)`);
const SHOW = re(String.raw`(?:show|list|pull up|bring up|give|get)(?: me)? (.+?)`);
const HAVE = re(String.raw`do i (?:still |already )?have (.+?)`);
const LOST = re(String.raw`(?:sorry,? )?i (?:can[’']?t|cannot|can not|couldn[’']?t) (?:seem to )?(?:find|locate|remember where i (?:put|saved)) ((?:my|the) .+?)`);
const WITHIN = re(String.raw`(?:search|look (?:in|through)|go through) (?:(?:all )?my |this |the )?(pc|computer|laptop|files|${FOLDERS})(?: folder)? for (.+?)`);
const CONTENTS = re(String.raw`(?:what(?:[’']s| is| do i have| files (?:are|do i have))(?: saved| sitting)? (?:in|on)|(?:show|list)(?: me)? (?:what[’']?s|everything|all the files|the files|the contents|my files) (?:in|on|of)) (?:my |the )(${FOLDERS})(?: folder)?`);
const LISTED = re(String.raw`(?:show|list|see)(?: me)? (?:my |the )(?:(downloads|desktop)|(${FOLDERS}) folder|downloads folder)`);
const GOT = re(String.raw`(?:what(?: files?| stuff)? (?:did|have) i (?:just |last |recently )?download(?:ed)?|what(?:[’']s| is| was) (?:my|the) (?:last|latest) (?:(?:thing|file) i downloaded|download)|where (?:did|do|have|has) (?:all )?(?:my |the )(?:last |latest )?(?:downloads?|downloaded files?|file i (?:just )?downloaded)(?: just)? (?:go|gone|end up|land)|where(?:[’']s| is| are) (?:my |the )(?:last |latest )?downloads?)(?: (.+?))?`);
const WORKED = re(String.raw`what (?:files?|documents?|docs) (?:did|have) i (?:just |last |recently )?(?:work(?:ed)? on|open(?:ed)?|used?|edit(?:ed)?|changed?|saved?|made?|make|created?)(?: (.+?))?`);
const HOGS = re(String.raw`(?:what|which)(?: files?| things?)?(?:[’']s| is| are)?(?: (?:all|the ones))? ((?:that )?(?:tak|us|eat|fill)\w+(?: up)? .*?(?:space|storage))(?: (?:in|on) (?:my|the|this) (?:(${FOLDERS})(?: folder)?|(?:pc|computer|laptop|machine|hard drive|drive|disk)))?`);
const MOST = re(String.raw`(?:what|which) (?:is|are) (?:my|the) ((?:biggest|largest|newest|latest|most recent) (?:files?|documents?|downloads?|photos?|pictures?|videos?)(?: (?:in|on|from) .+?)?)`);
const IN_FOLDER = re(String.raw`(?:(?:open|show(?: me)?|take me to|go to) (?:(?:the|its|that) )?(?:(?:containing |file )?(?:folder|location)|folder (?:it[’']?s|it is|that[’']?s|that is|that file is)(?: saved| stored)? in|folder (?:of|for|with) (.+?))|(?:show|open)(?: me)? (.+?) in (?:its|the|a|file) (?:folder|explorer))`);
const WHERE = re(String.raw`(?:(?:where(?:[’']s| is)|what folder is|which folder is|where (?:did|do) (?:you|i) (?:find|have)) (it|that|that one|that file|the file|the (?:first|second|third|fourth|fifth|last) (?:one|file))(?: saved| stored| at| in)?)`);
const MORE = re(String.raw`(?:(?:show|list|give|see)(?: me)? )?(?:more|the rest|the others|all(?: of them)?|them all|more (?:files|results))`);

/** The words to look with, or "" when this is not about files on this PC. */
function wanted(text, now) {
  if (ELSEWHERE.test(text)) return "";
  let m = text.match(CONTENTS) ?? text.match(LISTED);
  if (m) return `everything in my ${m[1] ?? m[2] ?? "downloads"}`;
  // What follows "did I download" is a day; anything else is a story.
  const days = (words, rest = "") => describeFind(rest, now).words.length ? "" : `${words} ${rest}`.trim();
  if (m = text.match(GOT)) return days("last downloads", m[1]);
  if (m = text.match(WORKED)) return days(m[1] ? "files from" : "newest files", m[1]);
  m = text.match(HOGS);
  if (m && (/^(?:what|which) files?\b/i.test(text) || /\b(?:my|this|the) (?:pc|computer|laptop|machine|hard drive|drive|disk|storage|space)\b/i.test(text) || m[2])) return `biggest files${m[2] ? ` in my ${m[2]}` : ""}`;
  if (m = text.match(MOST)) return days(m[1], m[1]) && m[1];
  if (m = text.match(WITHIN)) return new RegExp(`^(?:${FOLDERS})$`, "i").test(m[1]) ? `${m[2]} in my ${m[1]}` : m[2];
  m = text.match(LOST);
  if (m) return FILE_NOUN.test(m[1]) || PAPER.test(m[1]) ? m[1] : "";
  if ((m = text.match(HAVE)) && (SURE.test(m[1]) || PAPER.test(m[1]))) return m[1];
  const found = text.match(FIND) ?? text.match(SEEK), said = (found ?? text.match(SHOW))?.[1];
  if (!said || ONLINE.test(said)) return "";
  // "Find me a pdf of the constitution" and "show me a spreadsheet for a
  // budget" ask for something new.
  if (SURE.test(said) && !(found ? /^me an? |^an? .* of /i : /^an? /i).test(said)) return said;
  if (PAPER.test(said)) return said;
  if (!MEDIA.test(said) || /^an? /i.test(said)) return "";
  const seen = describeFind(said, now), all = /^(?:everything|anything)\b/i.test(said);
  if (/^(?:all )?my /i.test(said)) return said;
  if (/\bdocuments?\b/i.test(said) && !seen.words.length && seen.before !== null) return said;
  return !seen.words.length && !seen.year && (seen.after !== null && !all || seen.before !== null && !all || seen.place || seen.order === "largest") ? said : "";
}
const ORDINAL = { first: 1, top: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, last: -1 };

/** "it", "the second one" or "number 3" as an index into the last results. `it`: the one just spoken of. */
export function pick(what, count, it = 0) {
  const m = what.toLowerCase().match(/^(?:(it|this|that|that one|that file|the file)|(?:the )?(first|top|second|third|fourth|fifth|sixth|seventh|eighth|last)(?: (?:one|file|result))?|(?:number |no\.? |#)?(\d{1,2}))$/);
  if (!m || !count) return -1;
  const n = m[1] ? it + 1 : m[2] ? ORDINAL[m[2]] : Number(m[3]);
  const index = n < 0 ? count - 1 : n - 1;
  return index < count ? index : -1;
}

/**
 * What the owner asked for in plain words, or null for ordinary chat.
 * @param {object} ctx { folders: names she may work in, found: last results,
 *   it: which of them was just spoken of, hidden: how many of them wait behind
 *   "Show more", tidied: the last answer was a tidy }
 */
export function parsePcRequest(content, { folders = [], found = [], it = 0, tidied = false, hidden = 0 } = {}, now = new Date()) {
  const text = flat(content);
  if (!text || text.length > 200 || /\n/.test(String(content).trim())) return null;
  if (UNDO.test(text) || tidied && UNDO_BARE.test(text)) return { action: "undo" };
  const folder = name => {
    const key = name.toLowerCase().replace(/^(?:my|the) /, "").replace(/ folder$/, "");
    return folders.find(f => f.toLowerCase() === key) ?? (Object.hasOwn(PLACES, key) ? PLACES[key] : null);
  };
  let m = text.match(TIDY);
  if (m && folder(m[1])) return { action: "tidy", folder: folder(m[1]), how: /^(?:month|date)/i.test(m[2] ?? "") ? "month" : "type" };
  m = text.match(GATHER);
  if (m && folder(m[2]) && says(describeFind(m[1])) && describeFind(m[1]).order !== "largest") return { action: "tidy", folder: folder(m[2]), how: "match", files: m[1], into: tidyName(m[3]) };
  if (found.length) {
    m = text.match(IN_FOLDER);
    let index = m ? pick(m[1] ?? m[2] ?? "it", found.length, it) : -1;
    if (index >= 0 && found[index].folder) return { action: "open", what: found[index].folder, sure: true };
    m = text.match(WHERE);
    index = m ? pick(m[1], found.length, it) : -1;
    if (index >= 0) return { action: "where", file: found[index] };
    if (hidden > 0 && MORE.test(text)) return { action: "more" };
  }
  m = text.match(OPEN);
  // "Start over" and "start on Monday" name no program.
  if (m && m[1].length <= 80 && !NO_PROGRAM.test(m[1]) && !(/^(?:start|run|launch)\b/i.test(text) && BEGINS.test(m[1]))) {
    const index = pick(m[1], found.length, it);
    if (index >= 0) return { action: "open", what: found[index].path, sure: true };
    const named = folder(m[1]), search = describeFind(m[1], now);
    // "The file I just downloaded" can only be a file, so she looks for it
    // and says so when it is not there.
    const file = !named && SURE.test(m[1]) && !ELSEWHERE.test(m[1]) && !/^an? /i.test(m[1]) && (search.order !== null || search.after !== null || search.words.length > 0);
    // Her own folders open only once she may look in them, so that is asked first.
    return { action: "open", what: named ?? m[1], sure: false, ...(file ? { file } : {}), ...(named && /(?:^|\b(?:my|the) )(?:downloads|documents|desktop)$| folder$/i.test(m[1]) ? { place: true } : {}) };
  }
  m = text.match(FIND);
  if (m && MINE.test(text) && FILE_NOUN.test(m[1]) && says(describeFind(m[1]))) return { action: "find", description: m[1] };
  const description = wanted(text, now);
  if (description && says(describeFind(description, now))) return { action: "find", description };
  return null;
}
const tidyName = raw => { const name = flat(raw).replace(/[.]+$/, ""); return name.charAt(0).toUpperCase() + name.slice(1); };

/** The same request in the shape the model's tool call has. */
export function pcCall(request, id = "pc") {
  const call = (name, args) => ({ id, name, arguments: JSON.stringify(args) });
  if (request.action === "find") return call("find_files", { description: request.description });
  if (request.action === "open") return call("open_on_pc", { what: request.what });
  return call("tidy_folder", { folder: request.folder, how: request.how, ...(request.how === "match" ? { files: request.files, into: request.into } : {}) });
}

/** On a phone she reaches no files. What to say to someone who asks for one, or "". */
export function phoneFiles(content) {
  const ask = parsePcRequest(content);
  if (!ask || !(ask.action === "find" || ask.action === "tidy" || ask.file)) return "";
  return "I can't look through the files on this phone. Its own Files app finds them by name and shows your downloads. I can read a file you add to our chat, and on a PC I look for files myself.";
}

// ------------------------------------------------------------ native steps

/** Refusals that need no disk. Returns a reason, or "". */
export function pcRefusal(name, args) {
  if (Object.values(args).some(value => typeof value === "string" && quiet(value)))
    return "Aegis refused: the request matches a known injection or secret pattern.";
  if (name === "find_files" && !says(describeFind(args.description)))
    return "Describe the file with a word from its name, its kind or when it was used.";
  if (name === "tidy_folder" && args.how === "match" && !(args.into?.trim() && args.files?.trim() && says(describeFind(args.files)) && describeFind(args.files).order !== "largest"))
    return "To gather files, say which files and the name of the folder they go into.";
  return "";
}

export async function runFind(invoke, args, now = new Date()) {
  const { loose, over = 0, ...find } = describeFind(args.description, now);
  const look = request => invoke("tool_find_files", { request });
  let out = await look(find), place = find.place;
  // Downloaded, but moved since: the other folders may have it.
  if (loose && !out?.files?.length && (find.words.length || find.types.length)) { place = null; out = await look({ ...find, place, order: find.order === "arrived" ? "newest" : find.order }); }
  const files = (Array.isArray(out?.files) ? out.files : []).filter(f => typeof f?.path === "string" && typeof f.name === "string")
    // A name can carry an instruction as easily as a page can.
    .filter(f => !quiet(f.path) && !(Number(f.size) < over)).map(f => {
      const modified = Number(f.modified) || 0, created = Number(f.created) || 0, came = place && find.order === "arrived" && created > modified + DAY;
      return Object.freeze({ path: f.path, name: f.name, folder: String(f.folder ?? ""), modified, size: Number(f.size) || 0, inside: f.inside === true, ...(came ? { came: created } : {}) });
    });
  return Object.freeze({ files: Object.freeze(files), total: over ? files.length : Math.max(Number(out?.total) || 0, files.length), ...(over && files.length && files.length === out.files.length && out.total > files.length ? { more: true } : {}), complete: out?.complete === true, exact: out?.exact === true,
    order: find.order, place, plain: !find.words.length, whole: !find.words.length && !find.types.length && find.after === null && find.before === null,
    looked: Object.freeze((Array.isArray(out?.looked) ? out.looked : []).map(String).filter(name => !quiet(name))) });
}

/** "4.2 GB", as Windows counts it. */
export function sizeOf(bytes) {
  if (!(bytes > 0)) return "empty";
  const units = ["KB", "MB", "GB", "TB"];
  let size = bytes / 1024, unit = 0;
  while (size >= 999.5 && unit < units.length - 1) { size /= 1024; unit++; }
  return `${size >= 10 || unit === 0 ? Math.max(1, Math.round(size)) : size.toFixed(1)} ${units[unit]}`;
}

export function dayOf(ms, now = new Date()) {
  if (!ms) return "date unknown";
  const d = new Date(ms), days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / DAY);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${d.getDate()} ${MONTHS[d.getMonth()].replace(/^./, c => c.toUpperCase())} ${d.getFullYear()}`;
}
const partial = found => found.complete ? "" : " There was too much to look through in one go, so I may have missed some. Naming a folder helps.";

/** For the model: the facts, one file per line. */
export function findText(found, now = new Date()) {
  if (!found.files.length) return `No file fits that description.${partial(found)}`;
  return [`${plural(found.total, "file")} fit${found.total === 1 ? "s" : ""}${found.exact ? "" : " only part of the description"}. Best first. Use the path with read_file or open_on_pc.`,
    ...found.files.slice(0, SHOWN).map(f => `${f.path} (${sizeOf(f.size)}, changed ${dayOf(f.modified, now)}${f.inside ? ", the words are inside it" : ""})`)].join("\n") + partial(found);
}
const names = list => list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
/** For the owner. The files themselves are on the card under the answer. */
export function findReply(found) {
  const { files, total, looked = [], order = null } = found;
  if (!files.length) {
    if (found.whole && found.place) return `There is nothing in ${found.place} that I can show.${partial(found)}`;
    return `I looked${looked.length ? ` in ${names(looked)}` : ""}, and nothing fits that.${partial(found)} Try a word from its name, what kind of file it is, or roughly when you used it.`;
  }
  const one = files.length === 1, top = files.slice(0, SHOWN), many = `${found.more ? "more than " : ""}${plural(total, "file")}`;
  const lead = !found.exact ? `Nothing fits all of that, but ${one ? "this is" : "these are"} close.`
    : one ? found.whole ? "There is one file." : "I found it."
    : order === "largest" ? `I found ${many}, the largest first. The top ${top.length} take up ${sizeOf(top.reduce((sum, f) => sum + f.size, 0))}.${found.whole && !found.place ? " Programs and Windows itself are not counted." : ""}`
    : order || found.plain ? `I found ${many}, the newest first.`
    : `I found ${total} that fit, best match first.`;
  const more = total > files.length ? ` I can show the first ${files.length}.` : "";
  return `${lead}${more}${partial(found)} Say “open ${one ? "it" : "the first one"}”, or press Open.`;
}
/** For "how many PDFs do I have". */
export function countReply(found) {
  const { files, total, looked = [] } = found, at = looked.length ? ` in ${names(looked)}` : "";
  if (!files.length) return `None that I can see${at}.${partial(found)}`;
  return `${found.complete ? "" : "At least "}${plural(total, "file")}${at}.${files.length > 1 ? ` ${found.order === "largest" ? "The largest" : "The newest"} come first.` : ""}${partial(found)}`;
}
/** Where a found file is, for "where is it". */
export const whereReply = file => `The file “${file.name}” is in ${file.folder}. Say “open its folder” to see it there.`;

/** Plan a tidy, an undo or an open: what the card shows, and its ticket. */
export async function planPcStep(invoke, name, args, now = new Date()) {
  if (name === "open_on_pc") {
    const { loose, over, ...search } = describeFind(args.what, now);
    const view = await invoke("pc_plan_open", { what: args.what, search });
    if (view?.kind === "choose") {
      const found = await runFind(async () => ({ files: view.choices, total: view.choices?.length, complete: true, exact: true }), { description: args.what }, now);
      return { choose: found };
    }
    if (!view?.ticket || typeof view.name !== "string") throw new Error("The app could not say what it would open.");
    return { ticket: view.ticket, name: view.name, kind: view.kind,
      preview: Object.freeze({ title: view.kind === "app" ? "Open this app on your PC?" : `Open this ${view.kind === "folder" ? "folder" : "file"} on your PC?`,
        body: view.place ? `${view.name}\nIn ${view.place}` : view.name, look: Object.freeze({ open: view.name, kind: view.kind, place: view.place ?? "" }) }) };
  }
  const view = name === "undo" ? await invoke("pc_plan_undo", {}) : await invoke("pc_plan_tidy", { request: {
    folder: args.folder, how: args.how, offset_minutes: -now.getTimezoneOffset(),
    ...(args.how === "match" ? { find: describeFind(args.files, now), into: args.into.trim() } : {}) } });
  if (!view?.ticket || !Array.isArray(view.groups)) throw new Error("The app could not list the moves.");
  const back = name === "undo";
  const body = view.groups.map(g => `${back ? "Back to " : ""}${g.folder}  (${g.files.length})\n${g.files.map(f => `   ${f}`).join("\n")}`).join("\n\n");
  const staying = [view.left > 0 && (back ? `${plural(view.left, "file")} moved since, so ${view.left === 1 ? "it stays" : "they stay"} put.` : `${plural(view.left, "other file")} stay${view.left === 1 ? "s" : ""} where ${view.left === 1 ? "it is" : "they are"}.`),
    view.more > 0 && `${view.more} more fit. Ask again afterwards for the next batch.`].filter(Boolean), stays = staying.join(" ");
  return { ticket: view.ticket, name: view.folder, kind: back ? "undo" : "tidy",
    preview: Object.freeze({
      title: back ? `Put ${plural(view.count, "file")} in ${view.folder} back where ${view.count === 1 ? "it was" : "they were"}?`
        : `Move ${plural(view.count, "file")} inside ${view.folder}? Nothing is deleted, and you can undo it.${stays ? ` ${stays}` : ""}`,
      body: back && stays ? `${body}\n\n${stays}` : body,
      look: Object.freeze({ back, notes: [!back && "Nothing is deleted, and you can undo it.", ...staying].filter(Boolean),
        head: back ? "" : `Move ${plural(view.count, "file")} inside ${view.folder}?`, groups: view.groups }) }) };
}

/** What pc_move or pc_open reported, in words. */
export function doneText(out, kind = "") {
  if (typeof out?.opened === "string") return `Opened ${out.opened}.`;
  const r = out?.report;
  if (!r || !Array.isArray(r.groups)) throw new Error("The app did not say what it did.");
  const skipped = r.skipped?.length ? ` I left ${plural(r.skipped.length, "file")} alone: ${r.skipped.slice(0, 5).join(", ")}${r.skipped.length > 5 ? ` and ${r.skipped.length - 5} more` : ""}.` : "";
  if (!r.moved) return `Nothing moved.${skipped}`;
  if (r.undone || kind === "undo") return `Done. ${plural(r.moved, "file")} ${r.moved === 1 ? "is" : "are"} back where ${r.moved === 1 ? "it was" : "they were"}.${skipped}`;
  const where = r.groups.map(([name, count]) => `${count} to ${name}`).join(", ");
  return `Done. I moved ${plural(r.moved, "file")} in ${r.folder}: ${where}.${skipped} Say “undo that tidy” and I will put everything back.`;
}

// ------------------------------------------------------------ what it looks like

const FAMILIES = [["picture", [...PHOTO, "svg", "raw", "psd"]], ["pdf", ["pdf"]], ["sheet", ["xlsx", "xls", "xlsm", "ods", "csv", "numbers"]], ["slides", ["pptx", "ppt", "odp", "key"]],
  ["film", ["mp4", "mov", "mkv", "avi", "wmv", "webm", "m4v"]], ["sound", ["mp3", "wav", "flac", "m4a", "ogg", "aac", "wma"]], ["box", ["zip", "rar", "7z", "gz", "tar", "iso", "exe", "msi", "msix", "apk"]]];
/** The kind of a file and the letters on its sign, from its name: "cat.jpg" is a picture, JPG. */
export function fileSign(name) {
  const ending = /[^.]\.([\p{L}\p{N}]{1,5})$/u.exec(String(name ?? ""))?.[1].toLowerCase() ?? "";
  return { family: FAMILIES.find(([, endings]) => endings.includes(ending))?.[0] ?? "other", letters: ending.toUpperCase() };
}
/** FILES-3D-1: the small 3D thing for each kind, the ones of Send files and Studio (work-tools.css). */
const GLYPHS = { Pictures: "picture", Videos: "film", Music: "sound", Documents: "other", Spreadsheets: "sheet", Presentations: "slides", Installers: "box" };
const glyph = (document, kind) => { const node = document.createElement("i"); node.className = "pc-glyph"; node.dataset.family = kind; node.setAttribute("aria-hidden", "true"); return node; };
/** The thing a file is, without its letters: beside a name that already ends in them. */
export const fileThing = (document, name) => glyph(document, fileSign(name).family);
/** A real name on this PC: shown as it is, never translated. */
const real = (document, tag, text) => { const node = document.createElement(tag); node.textContent = text; node.translate = false; return node; };
function sign(document, name) {
  const { family, letters } = fileSign(name);
  if (!letters) return glyph(document, "other");
  const node = document.createElement("i"); node.append(real(document, "b", letters)); node.className = "file-sign"; node.dataset.family = family; node.setAttribute("aria-hidden", "true"); return node;
}

/** One folder to tidy, as something to press. */
export function folderChoice(document, name, chosen) {
  const label = document.createElement("label"), input = document.createElement("input");
  input.type = "radio"; input.name = "pc-folder"; input.value = name; input.checked = chosen;
  label.append(input, real(document, "span", name)); return label;
}

/**
 * What waits for a yes, drawn: every file under the folder it goes to, or the
 * one thing that opens. Nothing is left out or cut short; it says what the
 * plain text of the preview says.
 */
export function planLook(document, look) {
  const box = document.createElement("div"); box.className = "pc-plan";
  if (look.open) {
    const row = document.createElement("div"), words = document.createElement("span"); row.className = "pc-one";
    words.append(real(document, "strong", look.open));
    if (look.place) { const place = document.createElement("small"); place.textContent = `In ${look.place}`; words.append(place); }
    row.append(look.kind === "file" ? sign(document, look.open) : glyph(document, look.kind === "folder" ? "folder" : "app"), words); box.append(row); return box;
  }
  if (look.notes.length) { const note = document.createElement("p"); note.append(...look.notes.flatMap(text => { const part = document.createElement("span"); part.textContent = text; return [part, " "]; })); box.append(note); }
  const list = document.createElement("ul"); list.tabIndex = 0; list.setAttribute("aria-label", "Every file that moves");
  for (const group of look.groups) {
    const row = document.createElement("li"), head = document.createElement("div"), files = document.createElement("ul"), count = document.createElement("small");
    const name = look.back ? document.createElement("strong") : real(document, "strong", group.folder);
    if (look.back) name.textContent = `Back to ${group.folder}`;
    count.textContent = plural(group.files.length, "file"); head.append(glyph(document, !look.back && Object.hasOwn(GLYPHS, group.folder) ? GLYPHS[group.folder] : "folder"), name, count);
    files.append(...group.files.map(file => real(document, "li", file))); row.append(head, files); list.append(row);
  }
  box.append(list); return box;
}

/**
 * ALLOW-LOOK-1: what else waits for a yes, drawn by its kind: the words in a search field, the page in a browser
 * window, the place with its weather, a new file as a sheet of paper, and below it where it all goes. Every word of
 * the preview stands here, in its order; a kind it does not know stays plain text.
 */
export function allowLook(document, preview) {
  const { kind, body } = preview, plain = () => { const pre = document.createElement("pre"); pre.textContent = body; pre.tabIndex = 0; return pre; };
  const box = document.createElement("div"), part = (name, ...inside) => { const node = document.createElement("div"); node.className = `allow-${name}`; node.append(...inside); return node; };
  box.className = "allow-look"; box.dataset.kind = kind;
  if (kind === "file") { const sheet = plain(); sheet.className = "allow-sheet"; sheet.translate = false; box.append(sheet); return box; }
  if (kind === "page") {
    const at = /^(https?:\/\/)([^/?#]+)([^]*)$/.exec(body); if (!at) return plain();
    const line = part("page", real(document, "span", at[1]), real(document, "strong", at[2]), real(document, "span", at[3])); line.tabIndex = 0; box.append(line); return box;
  }
  if (!["search", "topic", "weather", "globe"].includes(kind)) return plain();
  const cut = body.indexOf("\n"), what = cut < 0 ? body : body.slice(0, cut), rest = cut < 0 ? "" : body.slice(cut + 1);
  const place = kind === "weather" && /^([^]*) (\([-\d., ]+\))$/.exec(what);
  box.append(part("words", ...(place ? [real(document, "strong", place[1]), " ", real(document, "small", place[2])] : [real(document, "strong", what)])));
  if (!rest) return box;
  // The full address is long and only for who wants to see it: a line of its own, smaller.
  const long = kind === "search" ? rest.indexOf(" The full address: ") : -1, goes = document.createElement("span"); goes.textContent = long < 0 ? rest : rest.slice(0, long);
  const host = /(?:go|goes) to ([a-z\d.-]+\.[a-z]+)/i.exec(rest)?.[1] ?? "";
  const way = part("way", goes); if (host) way.dataset.letter = host.replace(/^api\./, "")[0].toUpperCase();
  box.append("\n", way); if (long >= 0) { const full = document.createElement("small"); full.textContent = rest.slice(long + 1); way.append(" ", full); }
  return box;
}

/**
 * The files she found, each with its own Open button and one for its folder.
 * The first few show; the rest wait behind a button, which calls `opened`.
 */
export function foundCard(document, files, open, { now = new Date(), all = false, opened = () => {} } = {}) {
  const box = document.createElement("div"), list = document.createElement("ul");
  box.className = "found-box"; list.className = "found-files"; list.setAttribute("aria-label", "Files she found");
  const button = (text, label, press) => {
    const node = document.createElement("button"); node.type = "button"; node.className = "message-action"; node.textContent = text;
    node.setAttribute("aria-label", label); node.addEventListener("click", press); return node;
  };
  const line = file => {
    const row = document.createElement("li"), words = document.createElement("span"), where = document.createElement("small");
    where.textContent = `${file.folder} · ${sizeOf(file.size)} · ${file.came ? `arrived ${dayOf(file.came, now)}` : `changed ${dayOf(file.modified, now)}`}${file.inside ? " · words found inside" : ""}`;
    words.append(real(document, "strong", file.name), where);
    const ways = document.createElement("div"); ways.className = "found-ways";
    if (file.folder) ways.append(button("Folder", `Open the folder of ${file.name}`, () => open(file, true)));
    ways.append(button("Open", `Open ${file.name}`, () => open(file)));
    row.append(sign(document, file.name), words, ways); return row;
  };
  const shown = all ? files.length : SHOWN;
  list.append(...files.slice(0, shown).map(line)); box.append(list);
  if (files.length > shown) {
    const rest = files.length - shown, more = button(`Show ${rest} more`, `Show ${rest} more files`, () => {
      const first = list.children.length; list.append(...files.slice(shown).map(line)); more.remove(); opened();
      list.children[first]?.querySelector("button")?.focus();
    });
    more.classList.add("found-more"); box.append(more);
  }
  return box;
}
