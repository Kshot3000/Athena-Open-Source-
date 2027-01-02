/**
 * BOOK-TALK-1: what people say about a book that is being read: "go to chapter
 * 5", "stop after this chapter", "how much is left", "who wrote it", "I
 * finished it". And about the free books that were just found: "the one by
 * Shelley", "what else is there", "only in Spanish". And first sentences that
 * never say "book" the way the older readers want it: "do you have Dracula".
 * Only reads; book-does.mjs does it. English only.
 */
import { kept } from "./kept-pattern.mjs";
import { plain as bare } from "./book-source.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|um|uh|well|please|athena|now|then|yes|yeah|no|great|cool|nice|thanks|perfect|alright|all right|just|but|or|oh|hmm|actually|wait|also)[, ]+)+(?=\S)/, ASK = /^(?:(?:can|could|would|will) you (?:please |just |maybe )?|(?:i want you to|i'd like you to|let's|let us) |(?:i want|i'd like|i wanna) (?:to )?(?=(?:go|hear|listen|read|skip|start)\b)|(?:can|could|may|should) (?:we|i) (?=(?:go|hear|listen|skip|start)\b)|do you know |tell me (?=(?:what|where|how|who|which)\b))/;
const TAIL = /(?:[, ]+(?:please|athena|for me|for us|thanks|thank you|instead))+$/;
const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
const NTH = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };
const NUMBER = `(?:\\d{1,3}|(?:twenty|thirty|forty|fifty)[- ](?:one|two|three|four|five|six|seven|eight|nine)|${Object.keys(COUNT).join("|")}|[ivxlc]{1,7})`;
const ROMAN = /^(?=[ivxlc])(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})$/, VALUE = { i: 1, v: 5, x: 10, l: 50, c: 100 };
/** "5", "five", "twenty-one" or "xiv" as a number, or 0. @param {string} word */
export function numberOf(word) {
  const text = String(word ?? "").toLowerCase().trim(); if (/^\d{1,3}$/.test(text)) return Number(text); if (COUNT[text]) return COUNT[text];
  const two = text.split(/[- ]/); if (two.length === 2 && COUNT[two[0]] && COUNT[two[1]]) return COUNT[two[0]] + COUNT[two[1]];
  return text && ROMAN.test(text) ? [...text].reduce((sum, letter, at) => sum + (VALUE[letter] < (VALUE[text[at + 1]] ?? 0) ? -VALUE[letter] : VALUE[letter]), 0) : 0;
}
/** Small letters, no courtesy around it. */
export function tidy(content) { const text = String(content ?? "").replace(/[’‘]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim().toLowerCase().replace(/[?.!\s]+$/, "").replace(/\b(what|where|who|how|that)s\b(?= )/g, "$1's"); return text.replace(LEAD, "").replace(ASK, "").replace(TAIL, "").trim() || text; }
const is = (form, text) => kept(`^(?:${form})$`).test(text), cut = (form, text) => kept(`^(?:${form})$`).exec(text);

const BOOK = "(?:(?:my|the|our|this|that) (?:current )?(?:audio ?|e-?)?(?:book|novel)|it|this|this one|that|that one)", PART = "(?:chapter|part|story|stave|section|letter|act|scene)", HERE = `(?:this|the|that|my|the current) ${PART}`;
const ALOUD = /,? (?:to (?:me|us)|aloud|out loud)$/, NAMED = /\b(?:book|novel|audiobook|e-?book)\b/, PIECE = /\b(?:chapters?|staves?|stave)\b/;
const GO = "(?:(?:go|skip|jump|turn|move|take me|get|switch|go back|go on|skip ahead|skip forward|jump ahead)(?: (?:back|ahead|forward))? to|open|open (?:it|the book) (?:at|on|to)|read (?:me|us)|read|show me|show|start(?: (?:reading|again))?(?: (?:from|at|with|on))?|begin(?: (?:at|with|from))?|play|continue (?:from|at|with)|let me hear)";
const YES = "(?:yes|yeah|yep|yup|sure|ok|okay|please do|do it|do that|go ahead|yes please|yes do it|yes remove it|remove it|delete it|take it off|take it away|i'm sure)", NO = "(?:no|nope|nah|no thanks|no thank you|never ?mind|don't|keep it|leave it|leave it there|cancel|stop)";

/** "20 minutes", "half an hour", "an hour and a half": minutes, or 0. */
function minutesOf(text) {
  if (/^(?:half an hour|a half hour|half hour)$/.test(text)) return 30; if (/^(?:an?|one) hour and a half$/.test(text)) return 90; if (/^(?:a )?quarter of an hour$/.test(text)) return 15;
  const hit = /^(a few|a couple of|an?|[\w-]+(?: (?:one|two|three|four|five|six|seven|eight|nine))?)(?: more)? (minute|min|hour|hr)s?$/.exec(text); if (!hit) return 0;
  const n = hit[1] === "a few" ? 5 : hit[1] === "a couple of" ? 2 : /^an?$/.test(hit[1]) ? 1 : numberOf(hit[1]), all = n * (/^h/.test(hit[2]) ? 60 : 1); return all > 0 && all <= 480 ? all : 0;
}
const LONG = "((?:a few|a couple of|half an?|an?|\\d{1,3}|[a-z]+(?:-[a-z]+)?)(?: more)? (?:minutes?|mins?|hours?|hrs?)(?: and a half)?|(?:a )?quarter of an hour)";

/** When she is to stop reading: { chapters } or { minutes }, `asleep` for "until I fall asleep", `off` when the limit goes. */
function until(text) {
  let hit;
  const HALT = "(?:stop|pause|quit|turn off|turn it off|finish|end)(?: reading| it| the book| the audiobook)?(?: to (?:me|us))?", MORE = `(?:(?:read|play|keep reading|go on reading|continue|continue reading|keep going|go on)(?: (?:me|us|it|${BOOK}))?(?: to (?:me|us))?)`;
  if (is(`(?:${HALT}|${MORE}(?: and (?:then )?(?:stop|pause))?|only ${MORE}) (?:after|at the end of|when (?:you (?:finish|are done with|reach the end of|get to the end of)|you're done with|you've finished)|until the end of|till the end of|to the end of|when) (?:${HERE}|it)(?: (?:is over|ends|is done|is finished|finishes))?`, text)) return { chapters: 1 };
  if (is(`${HALT} (?:after|when) (?:the next|one more|another) ${PART}(?: (?:is over|ends))?`, text)) return { chapters: 2 };
  if ((hit = cut(`(?:only |just )?(?:${MORE} )?(?:only |just )?(?:for )?(one|a|one more|another|the next|two|three|four|five|two more|three more|the next two|the next three)(?: more)? ${PART}s?(?: (?:and (?:then )?stop|only|then stop|and no more))?`, text)) && /read|play|keep|go on|continue|more|another|only|just/.test(text) && !/^(?:a|one) \w+$|\b(?:a|another|one more) (?:\w+ )?(?:story|letter|section|act|scene)$/.test(text) && (!/next/.test(hit[1]) || /only|just|stop|no more|two|three/.test(text))) return { chapters: COUNT[hit[1].split(" ").find(word => COUNT[word])] ?? 1, on: true, next: /next/.test(hit[1]) };
  if ((hit = cut(`${HALT} (?:in|after) ${LONG}`, text) ?? cut(`(?:set )?(?:a )?sleep timer(?: (?:for|of|to|in))? ${LONG}|${LONG} sleep timer`, text))) { const minutes = minutesOf(hit[1] ?? hit[2]); return minutes ? { minutes, ...(/timer/.test(text) && { timer: true }) } : null; }
  if ((hit = cut(`${MORE} (?:for )?(?:only |just )?${LONG}(?: and (?:then )?(?:stop|pause)| longer)?`, text))) { const minutes = minutesOf(hit[1]); return minutes ? { minutes, on: true } : null; }
  if (is(`(?:${MORE}|read me ${BOOK}) (?:until|till) (?:i(?:'m| am| fall| go)? ?(?:asleep|to sleep|sleeping)|i've fallen asleep|i sleep)|(?:read|put) me to sleep(?: with (?:my|the|a|our) (?:book|audio ?book))?|(?:set )?(?:a |the )?sleep timer`, text)) return { minutes: 30, asleep: true, on: /^(?:read|play|keep|go|continue|put)/.test(text) };
  return is(`(?:don't stop|do not stop|don't stop reading|keep reading (?:and )?don't stop)(?: (?:after|at the end of) ${HERE})?|(?:cancel|turn off|forget|stop) the sleep timer|no sleep timer|(?:read|keep reading) (?:the whole (?:book|thing)|(?:right )?through|to the end|until the end|all of it)`, text) ? { off: true } : null;
}

/** A chapter named in the sentence: { n } , { which }, { name } or null. */
function chapterIn(text, near) {
  let hit = cut(`(?:${GO} )?(?:the )?(?:${PART}|number) (?:number |no\\.? )?(${NUMBER})(?: (?:again|in it))?`, text); if (hit && numberOf(hit[1])) return { n: numberOf(hit[1]), ...(/\bpart\b/.test(text) && { part: true }) };
  if ((hit = cut(`(?:${GO} )?the (${Object.keys(NTH).join("|")}) ${PART}`, text))) return { n: NTH[hit[1]] };
  if ((hit = cut(`(?:part|book|volume|act) (${NUMBER}),? (?:chapter|scene) (${NUMBER})|(?:${GO} )(?:part|book|volume|act) (${NUMBER}),? (?:chapter|scene) (${NUMBER})`, text))) return { in: numberOf(hit[1] ?? hit[3]), n: numberOf(hit[2] ?? hit[4]) };
  if (is(`(?:${GO} )?the (?:very )?(?:final|very last|last) ${PART}(?: of (?:${BOOK}))?`, text) && !/^(?:the )?last|^(?:go|show|open|turn|go back)(?: back)?(?: to)? the last/.test(text)) return { which: "final" };
  if (near && (hit = cut(`${GO} (?:the )?(?:${PART} |one )?(?:called |named |about |with |where |on )?(.{3,60})`, text)) && !/^(?:it|this|that|on|my|an?|me|us|more|again|next|previous|last|first|beginning|start|end|top)\b|\b(?:page|chapter|book|books|novel)s?\b/.test(hit[1])) return { name: hit[1].replace(ALOUD, "") };
  return null;
}

const LEFT = `(?:how (?:much|long|many (?:minutes|hours|pages))(?: (?:time|longer|more))?(?: (?:is|are|do i have|have i got|does ${BOOK} have))?(?: (?:there|still))?(?: (?:left|to go|remaining))?|how (?:much )?(?:longer|more)(?: is)?)`;
/** What is asked or wanted about the open book, or null. `near`: the talk or the page is about a book right now. */
function about(text, near) {
  const book = near ? BOOK : "(?:my|our|the) (?:current )?(?:audio ?|e-?)?(?:book|novel)", chapter = near ? HERE : null;
  const stop = until(text); if (stop && (near || NAMED.test(text) || PIECE.test(text) || stop.asleep && /book/.test(text))) return { do: "until", ...stop };
  if (is(`where (?:was|am|were|are) (?:i|we)(?: (?:at|up to))? (?:in|with) ${book}|where did (?:i|we) (?:leave off|stop|get to|finish)(?: (?:reading|last time))?(?: (?:in|with) ${book})|(?:what|which) (?:chapter|part|page) (?:was|am|were|are|is) (?:i|we|this|it|you)(?: (?:on|in|at|reading))*(?: (?:in|of) ${book})`, text)) return { do: "where" };
  if (near && is(`where (?:was|am|were|are) (?:i|we)(?: (?:at|up to|now))?|where did (?:i|we|you) (?:leave off|stop|get to)(?: last time)?|(?:what|which) (?:chapter|part|page|story) (?:was|am|were|are|is) (?:i|we|this|it|that|you)(?: (?:on|in|at|reading|now))*|what(?:'s| is) this ${PART}(?: called)?|what(?:'s| is) the (?:name|title) of this ${PART}|how far (?:along )?(?:am|are|did) (?:i|we)(?: (?:in|into|through|get|along|now))*(?: ${BOOK})?`, text)) return { do: "where" };
  if (is("(?:what|which) (?:book |novel )?(?:was|were) (?:i|we) (?:reading|listening to)(?: last(?: time| night)?)?|what(?:'s| is| was) the last book (?:i|we) (?:read|opened|was reading|were reading)|what (?:book )?(?:did|have) (?:i|we) (?:been )?(?:read|reading|start|started)(?: last)?(?: here)?", text) && (near || NAMED.test(text) || /\bread/.test(text) && !/did|have/.test(text))) return { do: "where" };
  if (is(`(?:${LEFT}|how long until|how long till|how far (?:is it )?(?:to|until)|when (?:is|does)|how long (?:does|will) it take (?:you )?to (?:read|finish|get through))(?: (?:in|of|to|until|for|the end of|to the end of|until the end of))* (?:the rest of )?${book}(?: (?:over|end|left|to go|have left|aloud|(?:for (?:me|you) )?to (?:finish|read)(?: it)?))*|how long (?:would|will) (?:it|${book}) take(?: (?:me|you))?(?: to (?:read|finish)(?: (?:it|${book}))?)?|how long (?:is|are) ${book}(?: to read)?|how many pages (?:does|are in|is) ${book}(?: have)?|how (?:long|big|thick) is ${book}`, text) && !/^when (?:is|does) (?!.*(?:over|end))/.test(text) && (near || NAMED.test(text))) return { do: "left", of: "book", whole: /^how (?:long|big|thick) is (?!left)|^how many pages (?:does|are in|is)/.test(text) && !/left|to go|over|finish|rest/.test(text) };
  if (PIECE.test(text) && !/\bhow many chapters\b/.test(text) && is(`(?:${LEFT}|how long until|how long till|when (?:is|does))(?: (?:in|of|to|until|for|the end of|to the end of|until the end of))* ${HERE}(?: (?:over|end|left|to go|have left))*|how long is ${HERE}|how long (?:does|will) (?:it take to (?:read|finish) )?${HERE}(?: take)?`, text)) return { do: "left", of: "chapter", whole: /^how long is /.test(text) && !/left/.test(text) };
  if (near && is(`${LEFT}|how long till the end|how long until the end|how much longer|is there much left|are we (?:almost|nearly) (?:done|finished|there)|how long (?:is|will) (?:it|this)(?: take)?`, text) && /left|to go|remaining|end|longer|almost|nearly|how long/.test(text)) return { do: "left", of: "book", whole: false };
  if (is(`how many (?:chapters|parts|stories|staves)(?: (?:are|does|do))?(?: (?:there|left|to go|remaining|it have|${book} have|i have left|we have left|are left|(?:are )?(?:there )?(?:in|of) ${book}|left in ${book}|are left in ${book}))*`, text) && (near || NAMED.test(text))) return { do: "count", left: /left|to go|remaining/.test(text) };
  if (near && is("how many(?: more)? (?:are|do (?:i|we) have) (?:left|to go)", text)) return { do: "count", left: true };
  if (is(`(?:(?:what|which)(?: are)?(?: the)?(?: other)? (?:chapters|stories)(?: (?:are|does|do))?(?: (?:there|in ${book}|it have|${book} have|left))*|(?:show|list|read|give)(?: me)?(?: the| all(?: the)?)? (?:chapters|stories|table of contents|contents|chapter list)(?: (?:of|in) ${book})?|(?:the )?table of contents|what(?:'s| is) in ${book})`, text) && (near || NAMED.test(text))) return { do: "contents" };
  if (is(`who (?:wrote|is the (?:author|writer) of|'s the author of|(?:was|is) ${book} (?:written )?by)(?: ${book})?|who(?:'s| is) (?:the )?(?:author|writer)(?: of ${book})?|who(?:'s| is) it by|who is ${book} by`, text) && (near || NAMED.test(text))) return { do: "who" };
  if (near && is("what(?:'s| is) (?:it|the book|this book|this|the title)(?: called)?|what(?:'s| is) the (?:name|title) of (?:it|the book|this book|this)|(?:what|which) book is (?:this|it|that)", text) && !/^what(?:'s| is) (?:it|this)$/.test(text)) return { do: "title" };
  if (is(`(?:i |we )?(?:have |'ve )?(?:just |already )?(?:finished|read|completed|am done with|'m done with)(?: reading)? ${book}(?: (?:already|now|yesterday|last night|today))?|i'(?:m|ve) (?:done with|finished(?: with)?|already read) ${book}|mark ${book} (?:as )?(?:finished|read|done)`, text) && (near || /^mark/.test(text)) && !/^(?:read|finished) /.test(text)) return { do: "finished" };
  if (is(`(?:remove|delete|get rid of|take|throw out|throw away) ${book}(?: (?:off|from|out of|away)(?: (?:my|the|your) (?:books|shelf|library|book ?shelf|device|phone|computer|pc))?)?`, text) && (near || NAMED.test(text))) return { do: "remove" };
  if (is(`(?:(?:put|add|set|make|leave|place|save) (?:a |my )?)?book ?mark(?: (?:this|here|it|my place|this page|this place|the page|this chapter|on this page))*|(?:save|keep|remember|mark) (?:my|this|the) (?:place|page|spot)(?: in ${book})?|remember where (?:i am|i was|we are|we were)(?: in ${book})?`, text) && (near || NAMED.test(text.replace(/bookmark/, "")) || /page|place|here/.test(text) && /book ?mark/.test(text))) return { do: "mark" };
  if ((near || NAMED.test(text)) && cut(`(?:search|look (?:in|through)|find in) ${near ? "(?:the book|this book|my book|it)" : book} for .{2,60}|(?:find|search for|look for|where does it say|where is) .{2,60} in (?:the|this|my) (?:book|chapter)`, text)) return { do: "within" };
  if (!near) return null;
  // ---- only while a book is what the talk is about ----
  if (is(`(?:start|go|read|begin|play)(?: (?:it|this|the book|reading))?(?: (?:over|again|back))*(?: (?:from|at|to))? (?:the )?(?:very )?(?:beginning|start|top)(?: of ${BOOK})?|start (?:it |the book |this book )?(?:over|again)|start over|restart (?:it|the book)|from the (?:beginning|start|top)|back to the (?:beginning|start)`, text)) return { do: "start", aloud: /read|play/.test(text) };
  if (is(`(?:read|start|play|repeat|restart|hear|do)(?: me)? ${HERE}(?: (?:again|over|once more|from the (?:beginning|start|top)|over again))+|(?:start|go back to|back to) (?:the )?(?:start|beginning|top) of ${HERE}|(?:repeat|restart) ${HERE}|start ${HERE} over`, text)) return { do: "again", what: "chapter" };
  if (is("(?:read|repeat|play) (?:that|it|this|that (?:part|bit|paragraph|last part|last bit)|the last (?:part|bit|paragraph|sentence|paragraphs))(?: (?:again|once more|one more time|over))*|(?:go|skip|jump|move|rewind|scroll)(?: back)? (?:a (?:bit|little|little bit|few lines|paragraph|minute|few seconds)|back|one paragraph|(?:\\d+|thirty|ten|fifteen) seconds)|rewind|i missed that(?: (?:part|bit))?|i (?:lost (?:my place|track)|wasn't (?:listening|paying attention)|dozed off|fell asleep)(?: .{0,20})?", text) && /again|back|rewind|repeat|last|once|one more|over|missed|lost|listening|dozed|asleep/.test(text)) return { do: "again", what: /minute|dozed|asleep|few|seconds/.test(text) ? "more" : /again|repeat|once|one more/.test(text) ? "that" : "bit" };
  if (is(`(?:skip|next)(?: (?:this|the|that))?(?: (?:one|chapter|part|story))|skip (?:it|this|ahead|forward)|(?:the )?next(?: one| chapter| story| part)?(?: (?:to (?:me|us)|aloud))?|(?:go|move|skip|jump|turn)(?: (?:on|ahead|forward))?(?: to)? (?:the )?next (?:one|chapter|story|part)|(?:read|play|open|start)(?: me| us)? the next (?:one|chapter|story|part)|go (?:forward|ahead) (?:a|one) chapter`, text)) return { do: "step", step: 1, aloud: /\bread|play|aloud|to (?:me|us)$/.test(text) };
  if (is("(?:go |move |turn |skip |take me )?(?:back )?(?:to )?(?:the )?(?:previous|last|one before|chapter before|story before)(?: (?:one|chapter|story|part))?|(?:read|open|play)(?: me)? the (?:previous|last) (?:one|chapter|story)(?: again)?|go back (?:a|one) (?:chapter|story)|back (?:a|one) chapter", text) && !/^(?:last|the last)$/.test(text)) return { do: "step", step: -1, aloud: /\bread|play/.test(text) };
  if (is(`(?:(?:make|set|turn)(?: (?:the|it|its))? ?(?:text|letters?|font|words|print|writing|type)?(?: size)? (?:bigger|larger)|(?:turn|make) (?:the )?(?:text|letters|font)(?: size)? up|(?:bigger|larger) (?:text|letters|font|print|words|type)|(?:the )?(?:text|letters|font|print|words) (?:is|are) too small|i can't read (?:it|this|that)|increase the (?:font|text|letters)(?: size)?)`, text)) return { do: "look", press: "larger" };
  if (is("(?:(?:make|set|turn)(?: (?:the|it|its))? ?(?:text|letters?|font|words|print|writing|type)?(?: size)? smaller|smaller (?:text|letters|font|print|words|type)|(?:the )?(?:text|letters|font|print|words) (?:is|are) too (?:big|large)|decrease the (?:font|text|letters)(?: size)?)", text)) return { do: "look", press: "smaller" };
  if (is("(?:make|turn|use|show|i want|give me|switch to|put)?(?: ?(?:it|the page|me))?(?: (?:on|to|in))? ?(?:a |the )?(?:light|white|bright|paper|dark|black|night)(?: (?:page|paper|background|mode))?|(?:dark|black) (?:letters|words|text) on (?:a )?(?:white|light)(?: (?:page|paper|background))?|(?:make )?(?:it|the page)(?: is)? (?:too )?(?:dark|bright|lighter|darker)", text) && !/^(?:paper|night|light|dark)$/.test(text) && /page|paper|background|mode|letters|words|too|lighter|darker/.test(text)) return { do: "look", press: "light", on: /too dark|lighter|white|(?<!night )light|bright(?!$)|paper/.test(text) && !/too bright/.test(text) };
  if (is(`(?:go on|keep going|keep on|continue|carry on|resume|proceed|read on|keep on reading|and then|what happens next|continue reading|resume reading|unpause|play|play it|start reading|begin reading|read|start)(?: (?:from )?where (?:we|i|you) (?:left off|stopped|were|was))?(?: (?:to (?:me|us)|aloud))?`, text)) return { do: "on", aloud: /read|play|aloud/.test(text) };
  if (is("(?:stop|pause|hold on|wait|hold it|pause it|that's enough|that's enough for (?:now|today|tonight)|enough for (?:now|today|tonight)|that's it for (?:now|today|tonight))(?: (?:reading|there|here|it|the book))?", text)) return { do: "stop" };
  if (is(`(?:what happened|what(?:'s| is| was) (?:happening|going on)|sum(?:marize| up)|summary of|give me a summary of|what(?:'s| is| was)|explain|tell me about|recap)(?: (?:so far|in))* ${HERE}(?: about| so far)?|what happened in ${HERE}`, text) && !/called/.test(text)) return { do: "chat" };
  if (is(`what(?:'s| has| is)? happened (?:so far|until now|up to now|before)(?: in ${BOOK})?|(?:catch me up|remind me what happened|recap)(?: (?:so far|on ${BOOK}|in ${BOOK}))*`, text)) return { do: "sofar" };
  return null;
}

/**
 * What was said right after an answer about books, or while the Library is open.
 * @param {string} content
 * @param {{ held?: any, near?: boolean, last?: any, shelf?: any[] }} [at] `held`: what the last answer was about; `near`: the
 *   talk or the page is about one book; `last`: the book being read, or null; `shelf`: the books here
 */
export function bookNext(content, { held = null, near = false, last = null, shelf = [] } = {}) {
  const text = tidy(content); if (!text || text.length > 120) return null;
  if (held?.offer) { const raw = String(content).toLowerCase().replace(/[.!?]+$/, "").trim(); if (is(YES, raw) || is(YES, text)) return { do: "yes" }; if (is(NO, raw)) return { do: "no" }; }
  if (held?.found) {
    if (is("(?:what|which|anything|something|any)(?: (?:other|more))? else(?: (?:is there|do you have|have you got|did you find))?|(?:show me |any |give me |are there |see |list )*(?:more|others|other ones|the rest)(?: (?:of them|books|like that))?|next(?: ones)?|what(?:'s| are) the others", text)) return { do: "more" };
    if (is("how many(?: (?:are there|did you find|books|do you have|are they|of them))*", text)) return { do: "many" };
    const by = cut("(?:open |read |get |take |show |i want |i'd like |i'll take )?(?:me |us )?(?:the )?(?:one|book|version) (?:by|from|of|called|named|about) (.{2,60})", text); if (by) return { do: "pick", name: by[1].replace(ALOUD, ""), aloud: ALOUD.test(text) || /^read (?:me|us) /.test(text) };
    const tongue = cut("(?:(?:show me |find |are there |do you have |only |just |any |what about |how about |is it |is there one )+)?(?:(?:the )?(?:ones?|them|those|books|it|any|that) )?(?:in )(english|spanish|french|german|italian|portuguese|dutch|finnish|latin|greek|swedish|chinese|hungarian|polish|danish|esperanto|every language|any language)(?: (?:only|instead))?", text); if (tongue) return { do: "tongue", tongue: tongue[1] };
  }
  const wish = about(text, near); if (wish) return wish;
  const then = / and (?:start |then )?(?:read|reading|play)(?: (?:it|that|on|from there))?(?: (?:to (?:me|us)|aloud|out loud))?$/, words = text.replace(then, "").replace(ALOUD, ""), heard = ALOUD.test(text) || /\b(?:read|play|hear|listen)\b/.test(text);
  // "Read chapter 3 of Alice in Wonderland": a book on the shelf goes before the one in the talk.
  const of = cut(`(.{3,60}?) (?:of|in|from) (?:the (?:book|novel) )?(.{2,80})`, words), named = of && shelf.find(book => calledIn(book).includes(bare(of[2]))), at = named && chapterIn(of[1], false); if (at) return { do: "chapter", ...at, id: named.id, aloud: heard };
  if (near || last && PIECE.test(text)) { const found = chapterIn(/^(?:of|in) /.test(words) ? "" : words.replace(kept(` (?:of|in) ${BOOK}$`), ""), near); if (found) return { do: "chapter", ...found, aloud: heard }; }
  return null;
}
const calledIn = book => { const title = book.title, short = title.split(/[:;(]| - /)[0]; return [...new Set([title, short, `${short} by ${book.author}`, ...({ alice: ["alice", "alice in wonderland"], "sherlock-holmes": ["sherlock holmes"], "wizard-of-oz": ["wizard of oz"] }[book.id] ?? [])].map(bare).filter(Boolean))]; };

// One-word titles that are said for the book and hardly for anything else; "do you have Emma" may be about a girl.
const SURE = new Set("frankenstein dracula middlemarch cranford ulysses beowulf dubliners persuasion iliad odyssey candide aeneid hamlet siddhartha macbeth kidnapped ivanhoe pollyanna pygmalion othello metamorphosis".split(" ")), COMMON = /^(?:common (?:sense|law)|self help|short stor(?:y|ies)|false face|bar act|hard times|public opinion|big four|one woman|four million|on war|last man|new life|i mars|nature|room 13)$/;
const SEEKS = /\b(?:read|book|books|novels?|stor(?:y|ies)|author|library)\b/;
/**
 * A first sentence about books that the older readers leave: a sentence they know, or { do }.
 * @param {string} content
 * @param {{ shelf?: any[], last?: any, famous?: (title: string) => boolean }} [here]
 */
export function bookAlone(content, { shelf = [], last = null, famous = () => false } = {}) {
  const text = tidy(content); if (!text || text.length > 120) return null; let hit;
  if (is("(?:i (?:want|would like|feel like|need)|i'd like)?(?: ?to)? ?(?:listen|listening)(?: to)? (?:an?|some|my|the|one of (?:my|your)) (?:audio ?)?books?|(?:play|put on|start|open|read(?: me)?|give me|find me|get me|do you have|have you got|are there)(?: (?:an?|some|any|my|the))? audio ?books?|audio ?books?|(?:can you |do you )?read (?:books|a book) (?:aloud|out loud|to (?:me|us))|(?:can you |do you )?read (?:to (?:me|us)|something to me)(?: (?:a (?:bit|little|while)|for a while|from (?:a|my) book))?", text)) return { do: "listen" };
  if (is("add (?:a|an|my|some|another|this) (?:e-?|audio ?)?(?:books?|epubs?|kindle books?)(?: (?:of mine|i have|to (?:my |the |your )?(?:library|shelf|books|book ?shelf)))*|(?:how do i |can i |where do i |how can i )?(?:add|import|upload|put|open) (?:my )?(?:own )?(?:e-?|kindle |epub )?(?:books?|files?)(?: (?:in|on|to) (?:here|the library|my shelf|athena|you))", text) && /book|epub|kindle/.test(text)) return { say: "add a book" };
  const onShelf = name => shelf.find(book => calledIn(book).includes(bare(name)));
  if ((hit = cut("(?:i(?:'ve| have)?(?: just| already| finally)?|we(?:'ve| have)?(?: just)?) (?:finished|read|completed)(?: reading)? (.{2,80}?)(?: (?:already|now|yesterday|last night|today))?|mark (.{2,80}) (?:as )?(?:finished|read|done)", text))) { const book = onShelf(hit[1] ?? hit[2]); if (book?.read) return { do: "finished", id: book.id }; }
  if ((hit = cut("(?:remove|delete|take|get rid of) (.{2,80}?) (?:off|from|out of) (?:my|the|your) (?:books|shelf|library|book ?shelf)", text))) { const book = onShelf(hit[1]); return book ? { do: "remove", id: book.id } : /books|library/.test(text) ? { do: "remove", missing: hit[1] } : null; }
  if ((hit = cut("(?:how far (?:am i|are we|did i get|have i (?:read|got|gotten))(?: (?:in|into|through|with))*|where (?:was|am) i (?:in|with)|where did i (?:leave off|stop) (?:in|with|reading)|how much (?:is|do i have) left (?:in|of)|how long is|how long (?:does|will|would) it take to (?:read|finish)|who wrote|how many chapters (?:are (?:there )?in|does|has)|what(?:'s| are) the chapters (?:of|in)) (.{2,80}?)(?: have)?", text))) {
    const book = onShelf(hit[1]), what = /^who/.test(text) ? { do: "who" } : /^how long|left/.test(text) ? { do: "left", of: "book", whole: /^how long/.test(text) } : /chapters/.test(text) ? { do: /^how many/.test(text) ? "count" : "contents" } : { do: "where" }; if (book && (book.read || what.do !== "where")) return { ...what, id: book.id };
  }
  // "Do you have Dracula", "is Moby Dick in the library", "can I read Emma here".
  if ((hit = cut("(?:do you have|have you got|do we have|can you get|can you find|is there|i(?:'m| am) looking for|i want|get me|find me|download|can i (?:read|get)|could i (?:read|get))(?: (?:the (?:book|novel)|a copy of|a book called))? (.{2,80}?)( (?:in (?:the|your|my) library|on (?:the|your|my) shelf|as (?:a|an) (?:e-?|audio ?)?book|to read|here|for me to read))?", text) ?? cut("is (.{2,80}?)( (?:in (?:the|your|my) library|on (?:the|your|my) shelf))", text))) {
    const name = bare(hit[1]).replace(/^(?:book|novel) /, ""), sure = !!hit[2] || SEEKS.test(text.replace(hit[1], "")); if (onShelf(hit[1]) && (sure || name.includes(" "))) return { do: "have", id: onShelf(hit[1]).id };
    if (famous(name) && (sure || (name.includes(" ") ? !COMMON.test(name) : SURE.has(name)))) return { say: /^(?:get|find|download|i want|can you get)\b/.test(text) ? `read the book ${name}` : `search the library for ${name}` };
  }
  if ((hit = cut("(?:(?:show me|find(?: me)?|do you have|have you got|are there|is there|got|i want|i'd like|give me|what)(?: (?:any|some|the|all|all the))* |any |more |all )?(free )?(?:books|novels)(?: (?:(?:do you have|are there|have you got|can i read))*)? (by|about|on|from|of) (.{2,60})", text))) return /\b(?:my|our|amazon|store|shop|near|school)\b/.test(hit[3]) ? null : { say: `find books ${hit[2] === "by" || hit[2] === "from" ? "by" : "about"} ${hit[3]}` };
  if ((hit = cut("(?:do you have |have you got |is there |find me |show me |i want |got )?(?:anything|something) (?:by|from|written by) (.{3,50}?)( (?:to read|i can read|in (?:the|your) library))", text))) return { say: `find books by ${hit[1]}` };
  if ((hit = cut("(?:(?:find|show|give|get)(?: me| us)? |do you have |have you got |are there |is there |i (?:want|need|'d like) |i'd like )?(?:an?|any|some)(?: (?:good|great|nice|free|new))? (mystery|mysteries|thriller|thrillers|detective story|detective stories|crime story|romance|romances|love story|love stories|ghost story|ghost stories|horror story|horror stories|adventure|adventures|adventure story|adventure stories|science fiction|sci-fi|fantasy|western|westerns|biography|biographies|memoir|memoirs|poetry|poems|fairy tales|short stories|history)(?: (?:to read|i can read|for (?:tonight|the weekend|bedtime|the train|the plane)|in (?:the|your) library))", text))) return { say: `find ${hit[1]} books` };
  return last && PIECE.test(text) ? about(text, true) ?? bookNext(content, { last, shelf }) : about(text, false) ?? bookNext(content, { last: null, shelf });
}

// ---- the chapters of a book ----
const AROUND = /^(?:title ?page|half ?title|cover|imprint|copyright(?: .*)?|uncopyright|colophon|dedication|epigraph|contents|table of contents|list of (?:illustrations|figures|plates|maps|tables)|illustrations|frontispiece|end ?notes|foot ?notes|notes|index|bibliography|acknowledge?ments?|about the author|also by .*|transcribers? .*|(?:the )?(?:full )?project gutenberg.*|advertisements?|errata|preface.*|foreword.*|introduction|introductory note|authors? (?:note|preface).*|publishers? note|glossary|etymology.*|extracts.*)$/;
/** The number a chapter is called by: "Chapter 5. Breakfast", "V: Advice", "Stave II", "5". Or 0. */
export function chapterNumber(label) {
  const text = String(label ?? "").toLowerCase().trim(), hit = kept(`^(?:(?:the )?(?:chapter|chap\\.?|stave|part|book|letter|act|scene|section|canto|volume|no\\.?)\\s+)(?:the )?(${NUMBER}|${Object.keys(NTH).join("|")})(?![\\w'’])`).exec(text) ?? kept("^(\\d{1,3}|[ivxlc]{1,7})(?:[.:)—–-]|$)").exec(text); return hit ? NTH[hit[1]] ?? numberOf(hit[1]) : 0;
}
/** The chapters among the contents of a book: without the pages before and after them, each with its number and the part it lies in. */
export function chaptersOf(contents, title = "") {
  const name = bare(title), above = []; let list = contents.map((item, at) => { above.length = item.level; above[item.level] = at; return { ...item, at, n: chapterNumber(item.label), up: above.slice(0, item.level).findLast(each => each !== undefined) ?? -1 }; });
  const all = list; list = list.filter(item => !AROUND.test(bare(item.label)) && bare(item.label) !== name && !name.startsWith(`${bare(item.label)} `)); if (!list.length) return { all, list: all, main: all };
  // Most of the names stand on one level. That is what people call the chapters.
  const many = new Map(); for (const item of list) many.set(item.level, (many.get(item.level) ?? 0) + 1); const level = [...many].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0], main = list.filter(item => item.level === level);
  // A preface or a poem before "I" is no chapter when the rest is numbered.
  const numbered = main.filter(item => item.n); return { all, list, main: numbered.length > 2 && numbered.length >= main.length * .6 ? numbered : main };
}
const SMALL = new Set("the a an of and in on to chapter story part one about with adventure".split(" "));
/**
 * The chapter that is meant, or null.
 * @param {ReturnType<typeof chaptersOf>} chapters  @param {any} wish from bookNext: n, in, which or name  @param {number} now the place in the contents where the book lies open, or -1
 */
export function findChapter({ all, list, main }, wish, now = -1) {
  if (wish.which === "final") return main.at(-1) ?? null;
  if (wish.name) { const words = bare(wish.name).split(" ").filter(word => !SMALL.has(word)); return words.length ? list.find(item => { const label = ` ${bare(item.label)} `; return words.every(word => label.includes(` ${word} `)); }) ?? null : null; }
  const parentOf = at => all[at]?.up ?? -1, upper = list.filter(item => item.level < (main[0]?.level ?? 0) && item.n);
  if (wish.in) { const over = upper.find(item => item.n === wish.in); return over ? main.find(item => item.n === wish.n && parentOf(item.at) === over.at) ?? null : null; }
  if (wish.part && upper.length) return upper.find(item => item.n === wish.n) ?? null;
  const fit = main.filter(item => item.n === wish.n); if (fit.length) { const up = all[now]?.level === main[0].level ? parentOf(now) : now; return fit.find(item => item.up === up) ?? fit[0]; }
  // Without numbers, such as a book of stories, they are counted.
  return main.some(item => item.n) ? null : main[wish.n - 1] ?? null;
}
/** How long it takes, in words people use. @param {number} words @param {number} pace words a minute */
export function takes(words, pace) { const minutes = words / pace; if (minutes < 1.5) return "about a minute"; if (minutes < 55) return `about ${minutes < 12 ? Math.round(minutes) : Math.round(minutes / 5) * 5} minutes`; const half = Math.round(minutes / 30) / 2; return half === 1 ? "about an hour" : half < 4 && half % 1 ? `about ${Math.floor(half)} and a half hours`.replace("about 1 and a half hours", "about an hour and a half") : `about ${Math.round(minutes / 60)} hours`; }
