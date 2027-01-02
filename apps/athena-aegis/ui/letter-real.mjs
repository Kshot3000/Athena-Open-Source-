/**
 * LETTER-REAL-1: an email, a text or a letter she wrote in the chat, worked on
 * the way people really do it. "My name is Dana" fills in the blank, "change
 * grandma to nana", "take out the last sentence", "put todays date on it", "add
 * my phone number 555 0199" and "i liked the first one better" are done by the
 * app, to the letter. "Less formal" and "she also wants a puppy" go to her
 * model as a whole order, because alone they meant nothing to it. A message
 * pasted to be answered is answered with what the owner wants to say, and she
 * asks for that first. Fixed rules, English, and nothing is stored.
 */
import { RegExp } from "./kept-pattern.mjs";
import { onlyTheText } from "./answer-document.mjs";
import { outOfOffice } from "./away.mjs";
import { readyLetter } from "./letters-ready.mjs";
import { occasionIn } from "./cards-source.mjs";
import { ADDRESS } from "./mail-source.mjs";
import { signsLetter } from "./mail-talk.mjs";
import { swapped } from "./notes-real.mjs";
import { isFirstName, properPlace } from "./proper.mjs";
import { asksForAgain, asksForText } from "./write-it.mjs";

const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
const up = text => text ? text[0].toUpperCase() + text.slice(1) : "", whole = source => new RegExp(`^(?:${source})$`, "iu"), sure = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|but|also|oh|well|um|uh|hmm|alright|athena|oops|wait|actually|then|btw|no|yes|yeah|sure|cool|great|perfect|good|nice|thanks|thank you|i think|maybe|now)(?! subject)[,.! ]+)*(?:(?:can|could|would|will) you (?:please |just )?)?(?:please |just )*/i, END = /(?:,? (?:please|pls|plz|(?<!\b(?:an?|big|huge|warm|say|saying|with|the|my) )(?:thanks|thank you)|for me|though|lol|actually|now))*[.!?\s]*$/i;
const KIND = "(?:text(?: message)?|message|e-?mail|mail|letter|note|reply|response|complaint|review|post|apology|caption|invitation|invite|resignation|excuse|ad|bio|toast)", IT = `(?:it|that|this|that one|this one|(?:the|that|this|my) (?:whole )?${KIND})`, WEEKDAY = "(?:sun|mon|tues|wednes|thurs|fri|satur)day";

// ── The letter on the table ─────────────────────────────────────
const FORMED = /^\s*(?:\*\*)?subject(?: line)?:|^\s*(?:dear|hi|hello|hey|good (?:morning|afternoon|evening)|to whom)\b[^\n]{0,60}[,:!]\s*$|\[(?:your|my) (?:full |first )?name\]/im;
/** The subject lines in "1. Heater out since Monday", or null for any other text. */
const linesOffered = text => { const all = text.split("\n").map(line => line.trim()).filter(Boolean), lines = all.map(line => /^(?:\d[.)]|[-*•]) ?(.{3,100})$/.exec(line)?.[1].replace(/^(?:\*\*)?subject(?: line)?:(?:\*\*)?\s*/i, "").replace(/^["“*]+|["”*]+$/g, "").trim()).filter(Boolean); return lines.length >= 2 && lines.length <= 5 && all.length - lines.length < 3 ? lines : null; };
/** What the app itself said about a letter. Behind such a line the letter still lies there. */
const ASIDE = /^(?:It says: “|It has no subject|It has \d|Nothing is missing|Still open:|I can't send|No, it is still here|Press Copy|I can't find “|Good\. Press Copy|There is no (?:other|earlier))/;
/** The text message she put down to be copied: that one is on the table. */
const TO_TAKE = /(?:Here is one|Here it is) to copy: “([\s\S]+)”$/;
/** What Copy takes along: of "Here is one to copy" the message alone, and under "Press Copy" the letter that is meant. */
export function toTake(message, messages = []) {
  const said = String(message?.content ?? ""), one = message?.source === "access" ? TO_TAKE.exec(said)?.[1] : ""; if (one) return one;
  if (message?.source !== "access" || !/\bPress Copy under it\b/.test(said)) return said;
  for (let at = messages.indexOf(message) - 1; at > 0; at--) { const each = messages[at]; if (each.role !== "assistant" || ASIDE.test(each.content ?? "") && !TO_TAKE.test(each.content ?? "")) continue; return each.source && each.source !== "access" ? said : TO_TAKE.exec(each.content)?.[1] ?? onlyTheText(each.content); }
  return said;
}
const kindOf = text => { const word = new RegExp(`\\b${KIND}\\b`, "i").exec(text)?.[0].toLowerCase() ?? ""; return /mail/.test(word) ? "email" : /^text/.test(word) ? "text" : word || "text"; };
const ABOUT_TEXT = new RegExp(`\\b${KIND}s?\\b`, "i"), OTHER = /\b(?:poem|story|song|speech|essay|recipe|code|list)\b/i;
const WORKED = /^(?:(?:ok|okay|and|but|no|actually|now|please|can you)[,. ]+)*(?:change|replace|swap|say|put|take|cut|make|add|sign|start|end|its|it's|not|no|undo|my name|the)\b/i;
const wordsIn = text => text.toLowerCase().match(/[\p{L}\d']{3,}/gu) ?? [];
/** How much of a text stands in another one, 0 to 1. */
function alikeness(text, other) { const own = wordsIn(text), set = new Set(wordsIn(other)); return own.length < 5 ? 0 : own.filter(word => set.has(word)).length / own.length; }
/** { text, kind, at, order } for the newest letter of this chat, while it is still what is talked about. */
function letterHere(messages) {
  let past = false, picks = null;
  for (let at = messages.length - 1, steps = 0; at > 0 && steps < 4; at -= 2, steps++) {
    const said = messages[at], ask = messages[at - 1]; if (said?.role !== "assistant" || ask?.role !== "user" || said.document || said.cards) return null;
    const content = String(said.content ?? "");
    // SUBJECT-PICK-1: three subject lines to choose from. The letter still lies there.
    const offered = /\bsubject\b/i.test(ask.content ?? "") && linesOffered(content); if (offered && !said.source) { picks ??= offered; continue; }
    const one = TO_TAKE.exec(content)?.[1]; if (one) return { text: one, kind: "text", at, order: "", past: false, take: true };
    if (ASIDE.test(content)) continue;
    if (said.source) return null;
    let order = ""; for (let i = at - 1, n = 0; i >= 0 && n < 9; i -= 2, n++) { const each = String(messages[i]?.content ?? ""); if (messages[i]?.role === "user" && ABOUT_TEXT.test(each) && (asksForText(each) || PASTED.test(flat(each)) || FIXES.test(flat(each)))) { order = each; break; } }
    const direct = String(ask.content ?? ""), worked = asksForText(direct) || asksForAgain(direct) || PASTED.test(flat(direct)) || FIXES.test(flat(direct)) || MORE.test(flat(direct)) || WORKED.test(flat(direct)) || !!change(flat(direct).replace(LEAD, "").replace(END, ""));
    const formed = FORMED.test(content) || order && worked && content.length >= 20 && !OTHER.test(order) && !past;
    // Her model took in something told behind a letter, and wrote it again: most of its words stand in the one before.
    const before = !formed && order && messages[at - 2]?.role === "assistant" && !messages[at - 2].source ? alikeness(content, String(messages[at - 2].content ?? "")) : 0;
    if (before > 0.5) return { text: onlyTheText(content), kind: kindOf(order), at, order, past, picks };
    // A short answer of hers in between, to something else: "put Saturday instead of Friday" still means the letter.
    if (!formed && !past && content.length < 240) { past = true; continue; }
    return formed ? { text: onlyTheText(content), kind: kindOf(order || (/^\s*(?:\*\*)?subject/im.test(content) ? "email" : "letter")), at, order, past, picks } : null;
  }
  return null;
}
const SUBJECT = /^(\s*(?:\*\*)?subject(?: line)?:(?:\*\*)?\s*)(.+?)[ \t]*$/im, HELLO = /^(?:dear|hi|hello|hey|good (?:morning|afternoon|evening)|to whom)\b[^\n]{0,60}[,:!]?[ \t]*$/i;
const CLOSE = /^(?:(?:yours|best|kind|warm(?:est)?|many|sincerely|regards|love|thanks|thank you|cheers|respectfully|take care|warmly|cordially|with)\b)[^\n]{0,28}[,.!]?[ \t]*$/i, NAME_BLANK = /\[(?:your|my) (?:full |first )?name\]/gi;
/** Its lines: subject, greeting, body, and from the closing on. */
function parts(text) {
  const lines = text.split("\n"), end = lines.findLastIndex(line => CLOSE.test(line.trim())), from = lines.findIndex(line => HELLO.test(line.trim())), subject = lines.findIndex(line => SUBJECT.test(line));
  const start = Math.max(from, subject) + 1, stop = end > start ? end : lines.findLastIndex(line => /^\s*\[(?:your|my)\b/i.test(line)); return { lines, start, stop: stop > start ? stop : lines.length, subject, from };
}
const SENTENCE = /[^.!?\n]+(?:[.!?]+["”)]*|$)/g, tidy = text => text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/ {2,}/g, " ").trim();
/** The sentences between greeting and closing, with their places. */
function sentences(text) {
  const { lines, start, stop } = parts(text), before = lines.slice(0, start).join("\n").length + (start ? 1 : 0), body = lines.slice(start, stop).join("\n").replace(/\b(Mr|Mrs|Ms|Dr|St|a\.m|p\.m|No)\./g, "$1\u2024");
  return [...body.matchAll(SENTENCE)].filter(m => /[\p{L}\d]/u.test(m[0])).map(m => ({ from: before + m.index, to: before + m.index + m[0].length, text: m[0].trim() }));
}
const without = (text, gone) => tidy(gone.toSorted((a, b) => b.from - a.from).reduce((all, s) => all.slice(0, s.from) + all.slice(s.to), text).replace(/\n[ \t]+(?=\S)/g, "\n"));
/** A line of its own right under the name. */
function underName(text, line) { const all = tidy(text); return `${all}\n${line}`; }

// ── What is done to the letter ──────────────────────────────────
const NAME = "[\\p{L}][\\p{L}'.-]*(?: [\\p{L}][\\p{L}'.-]*){0,2}", NOT_NAME = /^(?:up|language|it|that|this|not|so|very|really|sorry|sick|ill|late|fine|ok|okay|good|happy|sad|tired|going|trying|done|here|there|at|on|in|the|a|an|my|your|his|her|sincerely|love|best|from|with|just|still|busy|ready|sure|glad|free|home|out|off|back|mad|angry|upset|nervous|worried|confused|stuck|lost|hungry|bored|me|you|him|them)\b/i;
const titled = name => capital(name).replace(/^(mr|mrs|ms|dr|prof)\.? /i, title => `${up(title.trim().replace(/\.$/, "").toLowerCase())}. `);
const capital = name => name === name.toLowerCase() ? name.replace(/(^|[ -])\p{L}/gu, one => one.toUpperCase()) : name;
const SAME = new RegExp(`\\b(?:sun|mon|tues|wednes|thurs|fri|satur)day\\b`, "i");
/** Every place where `old` stands, as a whole word, in the letter's own capitals. */
function put(text, old, now) {
  const found = new RegExp(`(?<![\\p{L}\\d])${sure(old).replace(/ /g, "\\s+")}(?![\\p{L}\\d])`, "giu"); let hits = 0;
  const next = text.replace(found, was => { hits++; return /^\p{Lu}/u.test(was) && !/^\p{Lu}/u.test(now) ? up(now) : now; }); return hits ? next : "";
}
const PROPER = new RegExp(`^(?:${WEEKDAY}|january|february|march|april|may|june|july|august|september|october|november|december)\\b`, "i"), properly = word => PROPER.test(word) || isFirstName(word.split(" ")[0]) && word.split(" ").length < 3 ? capital(word) : word;
const CLOCK = /\b\d{1,2}(?::\d\d)? ?[ap]\.?m\b|\b(?:noon|midnight)\b/gi;
const AMOUNT = /[$€£] ?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)? ?(?:dollars|bucks|euros|pounds)\b/gi;
/** Am or pm for a bare "make it 11": the half of the day it was, unless that would be an odd hour: 3 pm becomes 11 am, and 10 am becomes 2 pm. */
function half(was, hour) { const end = / ?[ap]\.?m$/i.exec(was)[0], old = Number(/^\d+/.exec(was)[0]), late = /p/i.test(end), day = late ? old === 12 || old < 6 : old > 6 && old < 12; return !day ? end : late && hour > 7 && hour < 12 ? end.replace(/p/, "a").replace(/P/, "A") : !late && (hour < 6 || hour === 12) ? end.replace(/a/, "p").replace(/A/, "P") : end; }
/** A day for the day, a time for the time, a price for the price, when the letter names only one. */
function like(text, next) {
  const now = next.replace(/[. ]+$/, ""), only = (form, value) => { const all = [...text.matchAll(form)], same = new Set(all.map(m => m[0].toLowerCase().replace(/[\s.]/g, ""))); return same.size === 1 ? text.replace(form, was => value(was)) : null; };
  const bare = /^(1[0-2]|[1-9])(:[0-5]\d|15|30|45)?$/.exec(now); if (bare && !text.match(AMOUNT)) { const told = bare[1] + (bare[2] ? `:${bare[2].slice(-2)}` : ""), made = only(CLOCK, was => /^\d/.test(was) ? `${told}${half(was, Number(bare[1]))}` : now); if (made) return made; }
  const clock = now.match(CLOCK)?.[0], price = /^[$€£]? ?(\d[\d,]*(?:\.\d+)?)(?: ?(dollars|bucks|euros|pounds))?$/i.exec(now);
  if (clock && clock.length === now.length) return only(CLOCK, () => clock);
  if (new RegExp(`^${WEEKDAY}$`, "i").test(now)) return only(new RegExp(`\\b${WEEKDAY}\\b`, "gi"), () => capital(now.toLowerCase()));
  if (price && (text.match(AMOUNT) || /\D$|^\D/.test(now))) return only(AMOUNT, was => /^[$€£]/.test(was) ? was[0] + price[1] : `${price[1]} ${/[a-z]+$/i.exec(was)[0]}`);
  return swapped(text, next, "", true);
}
const ORDINAL = ["first", "second", "third", "fourth", "fifth"];

/** The text with a blank filled that carries the very name of what was told, or "". */
function filled(ask, text) {
  const m = whole("(?:and |also )?(?:(his|her|their|the|my|our|your) )?(?:(son|daughter|child|kid)(?:'?s)? )?([\\w' ]{2,40}?)(?: (?:is|was|are)|:) (?:on |at )?(.{1,80}?)").exec(ask); if (!m) return "";
  const bare = words => words.toLowerCase().replace(/^(?:your|my|the|a|an) /, "").replace(/'/g, ""), want = bare(m[3]), who = m[2]?.toLowerCase().replace("kid", "child"), child = want === "name" && (who ? [who, "child"] : m[1] === "his" ? ["son", "child"] : m[1] === "her" ? ["daughter", "child"] : m[1] === "their" ? ["child"] : []);
  const blank = [...text.matchAll(/\[([^\]\n]{2,60})\]/g)].map(b => b[1]).find(b => child ? child.some(c => bare(b) === `${c}s name`) : bare(b) === want); if (!blank || child && !/^\p{L}[\p{L}' .-]{1,30}$/u.test(m[4])) return "";
  return text.split(`[${blank}]`).join(child || /name|city|from|to\b/.test(want) ? titled(m[4]) : /address/.test(want) ? properPlace(m[4]) : m[4]);
}
function edits(ask, letter, { now, messages, owner }) {
  const { text } = letter; let m;
  // "The heater part": "take the heater part out".
  if ((m = whole("(?:take|leave|cut|get) (?:the )?(.{2,40}?) (?:part|bit|sentence|line|thing|stuff) out").exec(ask))) ask = `take out the part about ${m[1]}`;
  // "My name is Dana", "it's from Dana and Mike". Without a blank for it, a name told in passing is only told.
  if ((m = whole(`(?:(?:from|my name is|my name'?s|the name is|(?:it's|its|this is|sign it|put|say it's|make it) from|i'm|im|i am|sign it(?: as| with)?|sign(?: off)?(?: as| with)?|put my name(?:,| as|:)?(?: on it)?) )(${NAME})`).exec(ask)) && !NOT_NAME.test(m[1]) && !/ (?:to|when|until|and then) |^(?:when|what|where|now|then|one|all|every)\b/i.test(m[1]) && (!/^(?:i'?m|i am|from) /i.test(ask) || isFirstName(m[1].split(" ")[0]) || /^\p{Lu}/u.test(m[1]))) {
    const told = capital(m[1].replace(/\.$/, "")), order = /^(?:sign|put|make|say)/i.test(ask); if (new RegExp(NAME_BLANK.source, "i").test(text)) return { text: text.replace(NAME_BLANK, () => told) };
    if (order || /^(?:it's|its|this is) from/i.test(ask)) return { text: signsLetter(`sign it ${told}`, [{ role: "assistant", content: text }]) || underName(text, told) };
  }
  if (owner && whole(`(?:put|add|sign|use|fill in) my (?:own )?name(?: (?:on|to|in|under|at the (?:bottom|end) of) ${IT})?|sign ${IT}(?: for me)?|put my name (?:in|there|on it)`).test(ask)) return { text: new RegExp(NAME_BLANK.source, "i").test(text) ? text.replace(NAME_BLANK, () => owner) : signsLetter(`sign it ${owner}`, [{ role: "assistant", content: text }]) || underName(text, owner) };
  // BLANK-NAMED-1: "the flight number is 212" and "my son's name is Leo" go where just that is asked for, in every place.
  const fill = filled(ask, text); if (fill) return { text: fill };
  // "Her name is Mrs. Lopez": the blank behind the greeting, or the one that says whose name it is.
  if ((m = whole(`(?:(?:her|his|their|the (?:teacher|landlord|boss|manager|doctor|neighbor|coach|principal|owner|company|person)(?:'?s)?|(?:my|the) (?:${NAME}?)'?s?) names? (?:is|are)|(?:his|her|my|our|their|the) (?:teacher|boss|manager|landlord|landlady|doctor|coach|principal|neighbou?r|supervisor|professor) is(?= (?:(?:mr|mrs|ms|miss|dr|prof|professor|coach)\\b|\\p{Lu}))|(?:it's|its|it is|this is) (?:to|for)|address it to|(?:it's|its|it is|this is)(?= (?:mr|mrs|ms|miss|dr|prof|professor|coach)\\b)) ((?:mr|mrs|ms|miss|dr|prof|professor|coach)\\.? [\\p{L}'-]+|${NAME})`).exec(ask)) && !NOT_NAME.test(m[1]) && !/ not /i.test(m[1])) {
    const told = titled(m[1]), blanks = [...text.matchAll(/\[([^\]\n]{2,50})\]/g)].filter(b => /\bname\b/i.test(b[1]) && !/^(?:your|my)\b/i.test(b[1]));
    if (blanks.length) { const first = blanks[0][0]; return { text: text.split(first).join(told) }; }
    const { lines, from } = parts(text);
    // "Her name is Rose", behind "Dear Grandma": that is only told.
    if (from >= 0 && (/^(?:it|this|address|send)/i.test(ask) || /\[|\b(?:sir|madam|teacher|landlord|manager|hiring|neighbou?r|team|there|whom|boss|principal|coach|doctor)\b/i.test(lines[from]))) { lines[from] = lines[from].replace(/^(\s*(?:dear|hi|hello|hey|good \w+))\b[^,:!\n]*([,:!]?)/i, (_, hello, end) => `${hello} ${told}${end || ","}`); return { text: lines.join("\n") }; }
  }
  // "Change grandma to nana", "say nana instead of grandma", "nana not grandma".
  let old = "", next = "", said = true;
  if ((m = whole("(?:change|replace|swap|switch|correct) (?:the (?:word|name|day|date|time|number) )?\"?(.{1,60}?)\"? (?:to|with|for|into) \"?(.{1,80}?)\"?").exec(ask))) [, old, next] = m;
  else if ((m = whole("(?:say|write|put|use|make it|call (?:her|him|them|it)|it'?s|it should (?:be|say)|it is) \"?(.{1,60}?)\"? (?:instead of|and not|,? ?not|rather than) \"?(.{1,60}?)\"?").exec(ask))) [, next, old] = m;
  else if ((m = whole("\"?([^ ].{0,40}?)\"? (?:instead of|,? ?not) \"?(.{1,40}?)\"?").exec(ask)) && !/^(?:why|what|how|is|are|do|i|make|it|that|this|put|add|don'?t|sound|i'?m|he|she|they|we|so)\b/i.test(ask) && ask.split(" ").length < 9) { [, next, old] = m; said = false; }
  // "The microphone does not work", "lower, but not low enough": somebody talks, nothing is to be changed.
  if (/\b(?:is|are|was|were|does|do|did|has|have|had|can|could|would|should|must|will|may|might|but|or|if|i|you)$/i.test(next) || /\b(?:my|the|our|her|his) (?:[\w']+ ){0,4}(?:notes?|habits?|lists?|reminders?|alarms?|timers?|calendar|photos?|pictures?|voice|wallpaper|background|password|theme)\b/i.test(ask)) return null;
  if (old && /^(?:the )?subject(?: line)?$/i.test(old)) { ask = `make the subject ${next}`; old = ""; }
  if (old && /^(?:the )?(?:greeting|hello|start)$/i.test(old)) { ask = `start it with ${next}`; old = ""; }
  if (old && /^(?:the )?(?:closing|ending|sign[- ]?off)$/i.test(old)) { ask = `end it with ${next}`; old = ""; }
  if (old && !/^(?:it|that|this|him|her|them)$/i.test(old)) {
    const made = put(text, old, properly(next)) || /^(?:the|my|a|an) /i.test(old) && put(text, old.replace(/^\w+ /, ""), properly(next.replace(/^(?:the|my|a|an) /i, ""))); if (made) return { text: made };
    const alike = SAME.test(old) || /\d/.test(old) || /^(?:the )?(?:time|day|date|hour)$/i.test(old) ? like(text, next) : null; if (alike) return { text: alike };
    if (!said || /^(?:my|the|our) /i.test(old) && old.split(" ").length < 4 || letter.past && /^(?:use|put)\b/i.test(ask)) return null;
    return /^(?:change|replace|swap|switch|correct)\b/i.test(ask) && !/^(?:tone|style|wording|language|part|sentence|paragraph|last|first|ending|whole)\b/i.test(old) && old.split(" ").length < 3 ? { reply: `I can't find “${old}” in it. Tell me the words as they stand there, or say what it should say instead.` } : { change: `with this change: ${ask}` };
  }
  // "Actually its at 3", "make it thursday", "no, the 22nd".
  if ((m = whole(`(?:(?:make|change) (?:it|that|the (?:day|date|time)) (?:to )?|(?:it|that|the (?:day|date|time|meeting|party|appointment))(?:'?s| is| should be) (?:on |at |actually )*|i meant |on |at )?((?:${WEEKDAY}|\\d{1,2}(?::\\d\\d)? ?[ap]\\.?m\\.?|(?:january|february|march|april|may|june|july|august|september|october|november|december) \\d{1,2}(?:st|nd|rd|th)?|the \\d{1,2}(?:st|nd|rd|th)|noon|midnight|\\d{1,2}:\\d\\d|[$€£]?\\d[\\d.,]*(?: dollars| bucks| euros)?))(?: instead)?`).exec(ask))) { const made = like(text, m[1]); if (made) return { text: made }; if (/\d$|dollars$|bucks$|euros$/i.test(m[1]) && !/\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(m[1])) return /^(?:make|change|i meant)\b/i.test(ask) ? { change: `with ${m[1]} as the number` } : /^(?:it|that).*[$€£a-z]$/i.test(ask) && /[$€£]|dollars|bucks|euros/i.test(m[1]) ? { change: `with this in it too: ${ask}` } : null; if (/^(?:make|change|i meant)|instead$/i.test(ask)) return { change: `with ${properly(m[1])} as the day or time` }; }
  // The subject line.
  if (SUBJECT.test(text) && whole(`(?:take out|remove|drop|delete|leave out|cut|lose|no|without) (?:the )?subject(?: line)?(?: from ${IT})?|it does(?:n't| not) need a subject(?: line)?`).test(ask)) return { text: tidy(text.replace(SUBJECT, "")) };
  if ((m = whole("(?:(?:make|change|set|put|use) (?:the )?subject(?: line)?(?: should be| should say| to say|:| to| as| is)?|(?:the )?subject(?: line)?(?: should be| should say|:| is)) \"?(.{2,120}?)\"?").exec(ask)) && !/^(?:make|change)? ?(?:the )?subject(?: line)? (?:shorter|better|longer|nicer|more|less|sound|be|catchier|say)\b/i.test(ask)) { const line = `Subject: ${up(m[1])}`; return { text: SUBJECT.test(text) ? text.replace(SUBJECT, (_, head) => `${head}${up(m[1])}`) : `${line}\n\n${text}` }; }
  // Greeting and closing.
  if ((m = whole(`(?:start|begin|open) (?:${IT} )?(?:with|by saying) "?((?:dear|hi|hello|hey|good (?:morning|afternoon|evening)|to whom)\\b.{0,50}?)"?`).exec(ask))) { const { lines, from, subject } = parts(text), hello = `${up(m[1]).replace(/[,.]$/, "")},`.replace(/^(\w+) (\p{L}+)/u, (all, a, b) => `${a} ${isFirstName(b) || /^(?:mr|mrs|ms|dr)$/i.test(b) ? up(b) : b}`); if (from >= 0) { lines[from] = hello; return { text: lines.join("\n") }; } lines.splice(subject + 1, 0, ...(subject >= 0 ? [""] : []), hello, ""); return { text: tidy(lines.join("\n")) }; }
  if ((m = whole(`(?:end|close|finish|sign off|sign) (?:${IT} )?(?:off )?(?:with|by saying) "?((?:yours|best|kind|warm|many|sincerely|regards|love|thanks|thank you|cheers|respectfully|take care|warmly|xoxo|hugs)\\b[^,]{0,24}?)(?:, ?(${NAME}))?"?`).exec(ask))) {
    const { lines } = parts(text), at = lines.findLastIndex(line => CLOSE.test(line.trim())), name = m[2] ? capital(m[2]) : ""; if (at >= 0) { lines[at] = `${up(m[1])},`; if (name) lines.splice(at + 1, lines.length, name); return { text: lines.join("\n") }; } return { text: `${tidy(text)}\n\n${up(m[1])},${name ? `\n${name}` : ""}` };
  }
  if (whole(`(?:take out|remove|drop|delete|leave out|cut|lose) (?:the )?(?:greeting|hello|dear(?: .{2,30})?)`).test(ask)) { const { lines, from } = parts(text); if (from >= 0) { lines.splice(from, 1); return { text: tidy(lines.join("\n")) }; } }
  // "Take out the last sentence", "cut the first two sentences", "take out the part about the night".
  if ((m = whole(`(?:take out|take off|remove|drop|delete|leave out|cut(?: out)?|lose|get rid of|erase) (?:the )?(?:(very )?(last|first|second|third|fourth|fifth)(?: (one|two|three|\\d))? (sentence|line|paragraph)s?|(?:sentence|part|bit|line|thing|stuff|sentences?) (?:about|with|where (?:i|it|you) (?:say|says|mention|talk about)|that says|on) (.{2,60}?))(?: (?:of|from|in) ${IT})?`).exec(ask))) {
    const all = sentences(text);
    if (m[2] && /paragraph/i.test(m[4])) { const { lines, start, stop } = parts(text), body = lines.slice(start, stop).join("\n").split(/\n{2,}/).filter(p => p.trim()), at = /last/i.test(m[2]) ? body.length - 1 : ORDINAL.indexOf(m[2].toLowerCase()); if (body.length > 1 && body[at]) return { text: tidy([...lines.slice(0, start), "", body.filter((_, i) => i !== at).join("\n\n"), "", ...lines.slice(stop)].join("\n")) }; }
    else if (m[2]) { const n = { one: 1, two: 2, three: 3 }[m[3]?.toLowerCase()] ?? (Number(m[3]) || 1), at = /last/i.test(m[2]) ? all.length - n : ORDINAL.indexOf(m[2].toLowerCase()), gone = all.slice(at, at + n); if (gone.length === n && all.length > n) return { text: without(text, gone) }; }
    else { const words = m[5].toLowerCase().replace(/^(?:the|my|his|her|their|our|a|an|how|being|that|him|me|it) /g, "").split(/[^\p{L}\d']+/u).filter(w => w.length > 2 && !/^(?:the|and|about|with|being|him|her|his|for|was|were|are|that)$/.test(w)).map(w => w.replace(/(?:ing|ed|es|s)$/, "")); const gone = words.length ? all.filter(s => words.every(w => s.text.toLowerCase().includes(w))) : []; if (gone.length === 1 && all.length > 1) return { text: without(text, gone) }; }
    return { change: `without ${ask.replace(/^(?:take out|take off|remove|drop|delete|leave out|cut(?: out)?|lose|get rid of|erase) /i, "")}` };
  }
  // The date on top, and how to reach the owner under the name.
  if (whole(`(?:put|add|write|include) (?:the|today'?s|todays|a) date(?: (?:on|to|in|at the top of|on top of) ${IT}| at the top| on top)?|date ${IT}`).test(ask)) { const day = new Date(now).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }), at = SUBJECT.exec(text); if (/^\[(?:today'?s )?date\]$/im.test(text)) return { text: text.replace(/^\[(?:today'?s )?date\]$/im, day) }; return { text: at && at.index < 5 ? text.replace(SUBJECT, line => `${line}\n\n${day}`) : `${day}\n\n${text}` }; }
  if ((m = whole(`(?:(?:put|add|include|give (?:them|him|her))(?: in)? )?my ((?:cell |phone |mobile |work |home )?(?:number|phone|cell)|(?:e-?mail|mailing|home|street )?\\s?address|e-?mail)(?: is|:|,)? (.{5,80}?)(?: (?:to|in|on|under|at the (?:bottom|end) of) ${IT}| at the (?:bottom|end))?`).exec(ask))) {
    const phone = /number|phone|cell/i.test(m[1]), value = m[2].trim(), mail = new RegExp(`^${ADDRESS.source}$`, "i").test(value);
    if (phone ? /^\+?[\d() .-]{7,}$/.test(value) : mail || /^\d+ \S/.test(value)) { const shown = phone ? value.replace(/^(\d{3})[ .-]?(\d{3})[ .-]?(\d{4})$/, "$1-$2-$3").replace(/^(\d{3})[ .](\d{4})$/, "$1-$2") : value, blank = phone ? /\[(?:your |my )?(?:phone|cell|mobile|contact)[^\]\n]{0,30}\]/i : mail ? /\[(?:your |my )?e-?mail[^\]\n]{0,20}\]/i : /\[(?:your |my )?(?:street |home |mailing )?address\]/i; return { text: blank.test(text) ? text.replace(blank, shown) : underName(text, shown) }; }
  }
  if ((m = whole("(?:(?:add|put|write)(?: in)? )?(?:an? )?p\\.? ?s\\.?(?: at the (?:end|bottom))?(?: that says| saying| that|:|,)? (.{3,200}?)").exec(ask))) return { text: `${tidy(text)}\n\nP.S. ${up(m[1])}${/[.!?]$/.test(m[1]) ? "" : "."}` };
  // "I liked the first one better".
  if ((m = whole(`(?:(?:go|switch|change) back(?: to)?|(?:give me|use|take|keep|show me|bring|i want) ?(?:back)?|i (?:like|liked|prefer(?:red)?)|undo|put it back(?: (?:to|how|the way))?|never ?mind,? (?:use|keep))(?: (?:${IT}|(?:the )?(first|original|old|previous|last|earlier|other|one before)(?: (?:one|version|${KIND}))?|(?:how|the way) it was(?: before)?))?(?: (?:better|more|back|before|instead))*`).exec(ask)) && (m[1] || /^undo|back/i.test(ask))) {
    const before = []; for (let at = letter.at - 2; at > 0; at -= 2) { const each = messages[at]; if (each?.role !== "assistant" || each.source && !ASIDE.test(each.content ?? "")) break; if (!ASIDE.test(each.content ?? "") && FORMED.test(each.content ?? "")) before.push(onlyTheText(each.content)); }
    const pick = /first|original/i.test(m[1] ?? "") ? before.at(-1) : before[0]; return pick ? { text: pick } : { reply: "There is no earlier one in this chat." };
  }
  return null;
}

// ── What is asked about it ──────────────────────────────────────
function asked(ask, letter, { linked }) {
  const { text, kind } = letter, subject = SUBJECT.exec(text)?.[2].replace(/\*+/g, "");
  const MORE_LINES = "(?:can you |could you )?(?:what (?:should|would|could)(?: be)?|what(?:'?s| is)?(?= (?:a|an|another|some) )|got|give me|i need|i want|write|think of|come up with|suggest|find|any|another|a (?:better|different)|how about)(?: (?:me|the|a|an|another|any|some|other|others|different|better|good|new|for|few|two|three|3|more|ideas|suggestions))* subjects?(?: lines?| ideas?)?(?: (?:be|say|ideas?|i (?:use|put|write)|for (?:it|this|that)))*";
  if (whole(MORE_LINES).test(ask)) return { order: `Write three ${subject ? "other " : ""}short subject lines for that ${kind}, numbered 1 to 3, each under eight words and with nothing in it that the ${kind} does not say. Write nothing else.${subject ? ` Now it says “${subject}”.` : ""}` };
  if (whole("(?:what(?:'?s| is)?|whats|tell me) (?:the )?subject(?: line)?(?: (?:now|again|say|of (?:it|this|that)))*").test(ask)) return subject ? { reply: `It says: “${subject}”. Say “another subject” for three others.` } : { reply: "It has no subject yet. Say “suggest a subject” for three to choose from." };
  if (whole(`(?:what(?:'?s| does| is) ${IT} (?:say|look like)|what does ${IT} (?:say|look like)|whats ${IT} say|show (?:me )?(?:${IT}|the whole (?:thing|${KIND})|all of it)|(?:let me )?see ${IT}|read (?:it|that) back(?: to me)?)(?: (?:again|now|so far))*`).test(ask)) return { reply: text, source: "", whole: true };
  if (whole(`how (?:long|many words) (?:is|are|does)(?: in)? ?(?:${IT})?(?: have)?|how many words(?: (?:is|are in|does) ${IT}(?: have)?)?|(?:is|isn't) ${IT} (?:too|very|kinda|a bit|a little) (?:long|short)`).test(ask)) { const n = (text.replace(SUBJECT, "").match(/[\p{L}\d]+(?:['’.-][\p{L}\d]+)*/gu) ?? []).length, secs = Math.round(n / 3.5); return { reply: `It has ${n} words, and takes ${secs < 50 ? `about ${Math.max(5, Math.round(secs / 5) * 5)} seconds` : secs < 90 ? "about a minute" : `about ${Math.round(secs / 60)} minutes`} to read. Say “make it shorter” or “make it longer”, and I write it again.` }; }
  if (whole(`what(?:'?s| is)? (?:still )?(?:missing|left to fill in|blank)(?: (?:in|from) ${IT})?|what (?:do|should) i (?:still )?(?:need to |have to )?(?:fill (?:in|out)|change|replace)(?: in ${IT})?|(?:is|are) there (?:any(?:thing)? )?(?:blanks?|missing)(?: (?:in|from) ${IT})?`).test(ask)) { const open = [...new Set([...text.matchAll(/\[([^\]\n]{2,60})\]/g)].map(b => b[1]))]; return { reply: open.length ? `Still open: ${open.join("; ")}. Tell me, like “my name is” and your name, and I fill it in.` : "Nothing is missing in it. No blanks are left." }; }
  if (whole(`(?:did|have|has) (?:you|it|that|the (?:${KIND})) (?:already )?(?:send|sent|go|gone|get|got)(?: (?:it|that|them|out|off|sent|through|the ${KIND}))*(?: (?:yet|already))?|(?:is|was) ${IT} sent(?: yet)?|(?:so )?you sent ${IT}`).test(ask)) return { reply: linked ? "No, it is still here. Say “send it”, and it opens as a letter: it goes out when you press Send." : "No, it is still here in the chat. I can't send it by myself. Press Copy under it and paste it where you write your messages." };
  if (whole(`(?:send|text|message) ${IT}(?: to)?(?: (?:my )?${NAME})?(?: (?:now|as a text))?|(?:ok |okay )?send(?: it)?(?: off| out| now)?`).test(ask) && (kind !== "email" && !subject || /^text /i.test(ask))) return { reply: kind === "text" || kind === "message" || /^text|as a text/i.test(ask) ? "I can't send texts. Press Copy under it, and paste it into your messages." : "I can't send it by itself. Press Copy under it, or say “print it” or “save it as a Word file”." };
  return null;
}

// ── What goes to her model as a whole order ─────────────────────
const MANNER = "(?:short|long|formal|casual|friendl(?:y|ier)|nice|kind|polite|professional|mean|harsh|rude|cold|stiff|angry|firm|strong|strict|serious|funny|cute|sweet|warm|personal|simple|plain|clear|direct|blunt|soft|gentle|pushy|needy|desperate|wordy|fancy|emotional|dramatic|robotic|generic|cheesy|corny|boring|complicated|apologetic|grateful|confident|urgent|sarcastic|aggressive|flowery|excited|upbeat|informal|respectful)(?:er)?";
const ER = "(?:shorter|longer|nicer|kinder|friendlier|firmer|stronger|warmer|softer|simpler|clearer|sweeter|funnier|cuter|meaner|angrier|politer|stricter|gentler|colder|plainer|better|tighter|briefer|snappier)";
const OPPOSITE = { short: "longer", long: "shorter", wordy: "shorter", formal: "less formal", stiff: "less stiff", casual: "more formal", mean: "kinder", harsh: "softer", rude: "more polite", cold: "warmer", nice: "firmer", polite: "firmer", angry: "calmer" };
function change(ask) {
  let m;
  if ((m = whole(`(?:a (?:bit|little|lot|tad) |much |way |even |slightly |still )?((?:(?:more|less|not so|not as) )(?:${MANNER})(?: (?:and|but) (?:more |less )?(?:${MANNER}|${ER}))?|${ER}(?: and ${ER})?)`).exec(ask))) return `${/^(?:a |much|way|even|slightly)/i.test(ask) ? ask : m[1]}`;
  if ((m = whole(`(?:(?:it|that|this)(?:'?s| is| sounds| seems| feels| comes off| came out)(?: still)? |(?:sounds|seems|feels|still) )?(?:a (?:bit|little) |way |much |kinda |kind of )?too (${MANNER})(?: (?:though|for (?:me|him|her|them)))?`).exec(ask))) return OPPOSITE[m[1].toLowerCase()] ?? `less ${m[1]}`;
  if ((m = whole(`(?:but )?(?:don'?t|do not|without) (?:make|making|have|let) ${IT} (?:sound |be |sounding |come (?:off|across)(?: as)? )?(?:so |too |like )?(.{3,60}?)`).exec(ask)) || (m = whole(`${IT} (?:shouldn'?t|should not|can'?t) (?:sound|be|seem) (?:so |too )?(.{3,60}?)`).exec(ask))) return `so that it does not sound ${m[1]}`;
  if ((m = whole(`(?:not|no|without|don'?t use|leave out the|skip the|lose the) ((?:so |too |as |that )?(?:${MANNER})|emojis?|hash ?tags?|titles?|quotes?|bullet points?|bullets|dashes|abbreviations|all caps|caps|exclamation (?:points?|marks?)|slang|big words|swearing|jokes?|(?:smiley|smiling) faces?)`).exec(ask))) return `${/^(?:so|too|as|that) |^[a-z]+$/i.test(m[1]) && new RegExp(`^(?:(?:so|too|as|that) )?${MANNER}$`, "i").test(m[1]) ? `so that it is not ${m[1].replace(/^(?:so|as|that) /i, "")}` : `without ${m[1]}`}`;
  if ((m = whole(`i (?:don'?t|do not) (?:like|love|want) (the (?:[a-z]+ )?(?:part|sentence|word|words|line|ending|end|start|beginning|opening|greeting|closing|subject|tone|title|joke|last|first)\\b.{0,40}|that (?:part|sentence|word|line).{0,40})`).exec(ask))) return `with ${m[1].replace(/^that/i, "the")} said in another way`;
  if ((m = whole(`(?:but )?(?:it|that|this) (?:doesn'?t|does not) sound (?:like me|right|good|natural|human)|(?:it|that) sounds (?:like (?:a robot|ai|an ai|a machine)|weird|off|fake)|i don'?t (?:like|love) (?:it|that)(?: (?:much|very much))?|not (?:quite )?(?:like that|what i (?:meant|want(?:ed)?))`).exec(ask))) return "in plain everyday words, the way a person would say it";
  if ((m = whole(`(?:make|have|let|can) ${IT} (?:sound|look|read|be|seem) (.{3,80}?)|(?:sound|be) (.{3,40}?)`).exec(ask)) && /^(?:make|have|let|can|sound|be) /i.test(ask)) { const how = m[1] ?? m[2]; if ((m[1] || new RegExp(`^(?:(?:more|less|a (?:bit|little)|as|so|very|really) )*(?:${MANNER}|${ER})\\b(?! (?:to|with) me\\b)`, "i").test(how)) && !/^(?:a (?:list|table|poem|song)|ready|done|sure|careful|quiet|right back)\b/i.test(how)) return `so that it sounds ${how.replace(/^like /i, "like ")}`; }
  return "";
}
const PRAISE = /^(?:(?:ok|okay|yes|yeah|oh|wow|great|good|nice|perfect|awesome|cool|sweet|amazing)[,.! ]+)*(?:(?:that'?s|thats|it'?s|its|that is|this is|looks?|that looks|that sounds|sounds|it sounds) (?:so |really |very |just )?(?:perfect|great|good|it|nice|awesome|lovely|beautiful|wonderful|better|much better|amazing|fine)|(?:i )?(?:love|like) (?:it|that|this)(?: (?:a lot|so much))?|that works|works for me|(?:much )?better|perfect)[.! ]*$/i;
/** "Also how are you", "also remind me to", "add that to my notes": for somebody else than the letter. */
const NOT_MORE = /\balso,? (?:what|how|why|when|who|where|is|are|do|does|did|can|could|would|will|remind|set|add|put|play|open|call|show|find|look|tell me)\b|^add that(?: too| as well)?[.!]*$|\b(?:to|on|in) my (?:[\w-]+ ){0,3}(?:notes?|lists?|calendar|reminders?)\b/i;
const MORE = /^(?:(?:and|also|oh|but|plus|ok|okay|yes|yeah|oops)[,. ]+)*(?:(?:i |we )?forgot to (?:say|mention|add|tell (?:him|her|them))(?: that)? |(?:he|she|they|it|we|i|my \w+|our \w+|the \w+)(?:'s|'m|'re|'ll)? also |also |mention (?:that |how |the )?|(?:say|tell (?:him|her|them)) also |add (?:that|something about|a (?:line|sentence|part|bit) (?:about|that|saying)|in that|how) )/i;

// ── A message from somebody else, to be answered ────────────────
const THEY = "(?:he|she|they|somebody|someone|(?:my|the|our) [\\p{L}' ]{2,24}?|[\\p{L}][\\p{L}'-]+)", PASTE_LEAD = `^(?:${LEAD.source.slice(1)})?`, ANSWER_TO = `(?:help me (?:to )?|i (?:need|want|have) to |how (?:do|should|can|would) i |what (?:do|should|can|would) i (?:say|write|answer|reply|respond)(?: back)?|(?:write|draft|give me) (?:me )?an? (?:${KIND}|answer) ?)?(?:(?:reply|respond|answer|write back|say back)?(?: back)? ?to|answer) (?:this|that|the following)(?: (?:${KIND}|person|guy|one))?(?: (?:i (?:just )?got|from (?:my )?[\\p{L}' ]{2,30}?))?`;
const GOT = `(?:this is (?:the|a|an) ${KIND} (?:i (?:just )?got|from ${THEY}|${THEY} sent(?: me)?)|(?:i (?:just )?got (?:this|an?|the) ${KIND}(?: from ${THEY})?)|${THEY} (?:just )?(?:texted|e-?mailed|wrote|messaged|sent)(?: me)?(?: (?:this|that|back))?)`;
/** What the owner says to it, when that stands before the message, and the message: behind a colon, in quotation marks, or right behind "reply to this". */
const PASTES = [new RegExp(`${PASTE_LEAD}${ANSWER_TO},? (?:and )?(?:saying|say|says|that|telling (?:him|her|them)|tell (?:him|her|them))(?: that)? ([^:"]{2,120}?) ?[:"] ?(.{3,})$`, "iu"), new RegExp(`${PASTE_LEAD}(?:${ANSWER_TO}|${GOT}) ?(?:[:"]|- ) ?()(.{3,})$`, "iu"), new RegExp(`${PASTE_LEAD}${ANSWER_TO} ()(.{20,})$`, "iu")];
const PASTED = { exec(text) { for (const form of PASTES) { const m = form.exec(text); if (m) return m; } return null; }, test(text) { return !!this.exec(text); } };
const ASKS_WHAT = "Sure. What do you want to say back? A few words are enough, like “yes, but at 3”, and I'll put it into good words.";
const GOT_IT = "If you want to answer it, tell me what to say. A few words are enough, like “yes, but at 3”, and I'll put it into good words.";
const SAYS = /^(?:(?:just |you can |i want to |i'd like to |i would |can you |please |maybe )*(?:say|tell|ask|answer|reply|respond|write|let)|yes|yeah|yep|no|nope|sure|i (?:don'?t|do not|can|can'?t|cannot|will|won'?t|would|want|need|have|am|already|think)|i'?m|i'?ll|im|ill|politely|not (?:interested|this|now)|only if|thank|thanks|sorry|maybe)\b/i;
const quoted = text => text.replace(/^["“\s]+|["”\s]+$/g, "").trim();
function answering(said, messages) {
  const now = PASTED.exec(said); if (now && !/^(?:how|what)\b/i.test(said.replace(LEAD, ""))) return now[1] ? { order: answerOrder(now[1], now[2]) } : { reply: new RegExp(`^${GOT}`, "iu").test(said.replace(LEAD, "")) ? GOT_IT : ASKS_WHAT };
  const last = messages.at(-1), before = messages.at(-2); if (last?.role !== "assistant" || last.source || before?.role !== "user") return null;
  const old = PASTED.exec(flat(before.content)); if (!old) return null;
  const open = last.content === ASKS_WHAT || last.content === GOT_IT; if (/^(?:never ?mind|forget it|cancel|nothing|stop)\b/i.test(said)) return null;
  return open && !/^(?:what|how|who|when|where|why|open|play|show|set|remind)\b/i.test(said) || !open && said.length < 200 && SAYS.test(said) && !/^(?:thanks|thank you|yes|no|sure|ok)[.! ]*$/i.test(said) ? { order: answerOrder(said, old[2]) } : null;
}
const answerOrder = (say, message) => `Write a reply from me. I want to tell them this: ${say.replace(/^(?:(?:just|please|you can|i want to|i'd like to) )*(?:say|tell (?:him|her|them)|answer|reply|respond)(?: that)? /i, "").replace(/[.\s]*$/, "")}. It answers this message, which somebody else wrote: "${quoted(message)}"`;

// ── Words of the owner, to be put right ─────────────────────────
const FIXES = new RegExp(`^(?:${LEAD.source.slice(1)})?(?:(fix|correct|check|proof ?read|look over|clean up) (?:(?:my|the|this|for)\\s?)*(?:(?:spelling|grammar|typos?|mistakes|punctuation|english|writing|text|e-?mail|message|sentence|letter|paragraph)(?: (?:and|&) (?:spelling|grammar|punctuation|typos?))?)?(?: (?:in|of|on|for) (?:this|that|my \\w+)(?: (?:e-?mail|text|message|sentence))?)?|(?:is|does) (?:this|that)(?: \\w+)? (?:spelled |spelt |written |look |sound )?(?:right|correct|correctly|ok|okay|good)(spell)?|(shorten|condense|simplify|cut down|sum down) (?:this|that)(?: (?:e-?mail|text|message|sentence|paragraph))?|(reword|rephrase|rewrite|re-write|redo) (?:this|that)(?: (?:e-?mail|text|message|sentence|paragraph))?((?: (?:so (?:that )?it(?:'?s| is| sounds)|to (?:sound|be)))? (?:more |less )?[a-z]+(?:er|ly)?)?|(?:make|say) (?:this|that)(?: (?:e-?mail|text|message|sentence))?( (?:sound |look |in )?(?:a (?:bit|little) )?(?:more |less )?[a-z]+(?: way)?)) ?: ?["“]?(.{6,})`, "iu");
function fixing(said, raw) {
  const m = FIXES.exec(said); if (!m) return null;
  const text = quoted(raw.replace(/[‘’]/g, "'").slice(raw.indexOf(":") + 1)), manner = flat(m[5] ?? m[6] ?? "").replace(/^(?:so (?:that )?it(?:'?s| is| sounds)|sound|look|to sound|to be|in) /i, "");
  const what = m[1] || !m[3] && !m[4] && !m[6] ? "Correct the spelling, the grammar and the punctuation of the text below. Keep its words and its tone otherwise." : m[3] ? "Say what the text below says in as few words as you can, in the same voice." : manner ? `Say what the text below says, but ${manner.replace(/^(?:an? )?(.+?)(?: way)?$/i, "$1")}.${/short|long|brief/i.test(manner) ? "" : " Keep it about as long."}` : "Say what the text below says in other words. Keep it about as long and in the same tone.";
  return { order: `${what} It is mine and not meant for you, so do not answer it. Write the new text alone, with nothing before or after it.\n\n${text}` };
}
/** "What did you change", after a text was put right: the words that went and the ones that came, counted by the app. */
function changed(ask, messages) {
  if (!whole("(?:what|which (?:words?|things?|parts?)) (?:did|have) you (?:change|changed|fix|fixed|correct|corrected)(?: (?:in it|there))?|what (?:was|were) (?:wrong|the mistakes?)(?: with it)?|what(?:'s| is) different|show me (?:the|what) (?:changes|you changed|mistakes)").test(ask)) return null;
  const last = messages.at(-1), before = messages.at(-2), raw = String(before?.content ?? ""); if (last?.role !== "assistant" || last.source || !FIXES.test(flat(raw))) return null;
  const cut = text => quoted(text).split(/\s+/).filter(Boolean), a = cut(raw.slice(raw.indexOf(":") + 1)), b = cut(onlyTheText(last.content)); if (a.length > 400 || b.length > 400) return null;
  const same = (x, y) => x.replace(/[’]/g, "'") === y.replace(/[’]/g, "'"), t = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1)); for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = same(a[i], b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out = []; for (let i = 0, j = 0; i < a.length || j < b.length;) { const was = [], is = []; while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && same(a[i], b[j]))) if (j >= b.length || i < a.length && t[i + 1][j] >= t[i][j + 1]) was.push(a[i++]); else is.push(b[j++]); if (was.length || is.length) out.push(was.length && is.length ? `“${was.join(" ")}” is now “${is.join(" ")}”` : was.length ? `“${was.join(" ")}” went out` : `“${is.join(" ")}” came in`); else { i++; j++; } }
  return { reply: !out.length ? "Nothing. It was right as it stood." : out.length > 12 ? `Nearly all of it: ${out.length} places are different.` : `${out.length === 1 ? "One thing" : `${out.length} things`}:\n${out.map(line => `- ${line}`).join("\n")}`, source: "access" };
}

// ── What she can send, and a line to copy ───────────────────────
const KIN = "(?:mom|mum|mama|dad|papa|mother|father|wife|husband|brother|sister|son|daughter|boss|friend|girlfriend|boyfriend|fiance|grandma|grandpa|aunt|uncle|cousin|neighbou?r|landlord|roommate|partner|babysitter|sitter|coach|teacher|manager|coworker)", LINE = "(?:i'm|im|i'll|ill|i am|i will|i can|i can't|i cant|i've|i'd|we're|we'll|we are|we can|we have|i have|i need|i got|i love|i miss|dinner|lunch|happy|merry|thanks|thank you|sorry|congrat\\w*|good (?:luck|morning|night)|to (?!me\\b|us\\b)[a-z]+|the |my |running|on my way|be there|see you|don't|dont|not to)\\b";
const TEXTING = new RegExp(`^(?:text|message|send (?:a )?(?:text|message) to) ((?:my )?${KIN}|[\\p{L}][\\p{L}'-]+)$`, "iu");
const TO_COPY = [new RegExp(`^(?:text|message|send (?:a )?(?:text|message) to) ((?:my )?${KIN}|[\\p{L}][\\p{L}'-]+),?(?: (?:that|saying(?: that)?|to say(?: that)?|and (?:say|tell (?:him|her|them))(?: that)?))? (${LINE}.{0,200})$`, "iu"), new RegExp(`^(?:tell|let) (my ${KIN}|[\\p{L}][\\p{L}'-]+)(?: know)?(?: that)? ((?:(?:his|her|your|he|she|we|they|it's|its) |${LINE}).{0,160})$`, "iu"), new RegExp(`^(?:shoot|send|drop|write) (?:my )?(${KIN}|[\\p{L}][\\p{L}'-]+) an? (?:quick |short |nice |little )*(?:text|sms|message|dm|whatsapp)(?: message)? ?(?:that says|saying(?: that)?|to say(?: that)?|that|telling (?:him|her|them)(?: that)?|:) ?(.{3,200})$`, "iu"), new RegExp(`^(?:send|shoot|write) an? (?:quick |short )*(?:text|sms|message)(?: message)? to ((?:my )?${KIN}|\\+?[\\d() -]{7,}|[\\p{L}][\\p{L}'-]+) ?(?:that says|saying(?: that)?|to say(?: that)?|that|telling (?:him|her|them)(?: that)?|and say|:) ?(.{3,200})$`, "iu"), new RegExp(`^(?:text|message|whatsapp|dm) (\\+?[\\d() -]{7,}) ?(?:that says|saying|that|:|and say)? ?(.{3,200})$`, "iu")];
const SHE = /\b(?:mom|mum|mama|mother|wife|sister|daughter|girlfriend|grandma|aunt)\b/i, HE = /\b(?:dad|papa|father|husband|brother|son|boyfriend|grandpa|uncle)\b/i, OBJECT = "(?= (?:to|up|out|for|a|an|the|at|on|in|next|soon|tomorrow|today|tonight|when|if|and|but|back|later|so|very|again|that|then|more|from|after|before|there|my|some)\\b|[.,!?]|$)";
/** "Tell my mom I'll call her later" is "I'll call you later" on her phone. Whoever else is talked about stays as said. */
function toThem(words, who) {
  const she = SHE.test(who), he = HE.test(who), them = she ? "her" : he ? "him" : "", own = she ? "her" : he ? "his" : "", sub = she ? "she" : he ? "he" : "";
  const out = them ? words.replace(new RegExp(`\\b${them}\\b${OBJECT}`, "gi"), "you").replace(new RegExp(`\\b${own}\\b`, "gi"), "your").replace(new RegExp(`\\b${sub}(?:'s| is)\\b`, "gi"), "you're").replace(new RegExp(`\\b${sub}\\b`, "gi"), "you") : words.replace(new RegExp(`\\b(?:her|him)\\b${OBJECT}`, "gi"), "you"); return out;
}
function toCopy(ask) {
  const bare = TEXTING.exec(ask)?.[1]; if (bare && (/^my /i.test(bare) || isFirstName(bare) || new RegExp(`^${KIN}$`, "i").test(bare))) return { reply: "I can't send texts. Tell me what it should say, and I write it for you to copy.", source: "access" };
  for (const [at, form] of TO_COPY.entries()) { const m = form.exec(ask); if (!m) continue; if (at < 2 && !/^my /i.test(m[1]) && !isFirstName(m[1]) && !(at === 0 && new RegExp(`^${KIN}$`, "i").test(m[1]))) return null; if (at !== 1 && /^(?:me|us|it|them|him|her|you|everyone|santa|myself)$/i.test(m[1])) return null;
    const words = toThem(m[2], m[1]).replace(/^to (?=\p{L})/iu, "please ").replace(/^(?:please )?not to /i, "please don't ").replace(/^(?:i am|im) /i, "I'm ").replace(/^ill (?=\p{L})/iu, "I'll ").replace(/\b(don|can|won|didn|isn|couldn|doesn)t\b/gi, "$1't").replace(/^happy birthday$/i, "Happy birthday!"); if (/^(?:a |an )?(?:joke|story|poem|something (?:nice|funny|sweet))\b/i.test(words)) return null;
    return { reply: `I can't send texts. Here is one to copy: “${up(words)}${/[.!?]$/.test(words) ? "" : /^(?:can|could|will|would|are|do|did|what|when|where|how|is)\b/i.test(words) ? "?" : "."}”`, source: "access" }; }
  return null;
}
function abilities(ask, { linked }) {
  const box = "(?:e-?mails?|gmail|yahoo(?: mail)?|icloud(?: mail)?|outlook|hotmail|inbox|mail|e-?mail account)";
  if (whole(`(?:can|could|do|are) you (?:able to )?(?:send|write(?: and send)?|do) (?:an? |my |actual |real )?e-?mails?(?: (?:for me|to people|to someone|from here|yourself))*|(?:are|is) (?:you|athena) able to send e-?mails?`).test(ask)) return { reply: linked ? "Yes. Say “email Sam that I'm running late”, and I write it. You look it over, and it goes out when you press Send." : "I write them here in the chat, and you copy them out. To send one from here, link your email first: say “link my email”. Then each letter waits until you press Send.", source: "access" };
  if (whole("(?:can|could|do|are) you (?:able to )?(?:send|write(?: and send)?|do)? ?(?:an? )?(?:text|texts|text messages?|sms|whatsapps?|messages|text people|text someone|text my \\w+)(?: (?:for me|to people|to someone|from here|yourself|people|someone))*").test(ask)) return { reply: "I can't send texts. Tell me who it is for and what it should say, and I write one for you to copy.", source: "access" };
  const m = whole(`(?:how (?:do|can|would|should) (?:i|we|you) |i (?:want|need|'d like|would like) to |can (?:i|you|we) |where do i |help me |let's |lets )?(?:hook up|connect|link|set ?up|add|attach|sync|sign (?:in(?: to)?|into)|log ?in(?:to| to)|give you access to|get you (?:into|on)) (?:my |the |our |an? )?(?:\\w+ )?(${box})(?: account)?(?: (?:up|in|here))*(?: (?:to|with|in|into) (?:you|athena|this|this app|here|the app))?`).exec(ask);
  if (m && !/\b(?:list|card|signature|attachment|reminder|calendar|phone|computer|outlook calendar)\b/i.test(ask)) return /outlook|hotmail/i.test(m[1]) ? { reply: "Outlook.com and Hotmail can't be linked yet: Microsoft lets in only apps registered with them. Gmail, iCloud, Yahoo, AOL and Fastmail work, each with an app password. Say “link my email” for the steps.", source: "access" } : { link: true };
  return null;
}

/**
 * What a sentence means for the letter she wrote in this chat, for a message
 * to be answered, or for a text of the owner's own: { reply, source } to show,
 * { order } for her model, { link } for the page where email is linked, or
 * null for everything else. `messages` is the chat without this sentence.
 * `mail`: one of the owner's letters was just shown, and is meant instead.
 */
export function letterReal(said, { messages = [], now = Date.now(), linked = false, mail = false, owner = "", raw = said } = {}) {
  const line = flat(said); if (!line || line.length > 4000) return null;
  // "Text Bob", and she asked what it should say.
  const last = messages.at(-1); if (last?.role === "assistant" && /^I can't send texts\. Tell me (?:what it should say|who it is for)/.test(last.content ?? "") && !/^(?:never ?mind|forget it|cancel|what|how|who|when|where|why|open|play|show|set|remind|can you)\b/i.test(line) && line.length < 200) { const one = toCopy(`text 555 0100 saying ${line.replace(/^(?:(?:just|please) )?(?:say|tell (?:him|her|them)|that|ask (?:him|her|them))(?: that)? /i, "")}`); if (one) return one; }
  const pasted = mail ? null : fixing(line, String(raw)) ?? answering(line, messages); if (pasted) return pasted;
  if (line.length > 400) return null;
  const ask = line.replace(LEAD, "").replace(END, ""), can = abilities(line.replace(/^(?:(?:hey|hi|ok|okay|so|and|athena)[, ]+)*/i, "").replace(END, ""), { linked }) ?? changed(ask, messages); if (can) return can;
  const away = outOfOffice(line, messages, now); if (away) return { reply: away, source: "" };
  // The letters everybody writes stand at once. With email linked, an email opens as a card that can be sent.
  const ready = mail || linked && /\be-?mail/i.test(line) ? "" : readyLetter(raw); if (ready) return { reply: owner ? ready.replace(/\[your name\]$/, owner) : ready, source: "" };
  const copied = toCopy(ask), letter = mail || copied ? null : letterHere(messages);
  if (letter) {
    if (whole(`(?:can i )?(?:put|make|turn|print|write) ${IT} (?:into |in |on |onto |as )?an? (?:nice |pretty |greeting |thank[- ]you |birthday )*card`).test(ask)) { const { lines, from, stop } = parts(letter.text), words = sentences(letter.text).map(s => s.text).join(" "); return { card: { kind: occasionIn(`${letter.order} ${words}`), name: from >= 0 ? lines[from].trim().replace(/^(?:dear|hi|hello|hey) /i, "").replace(/[,:!]$/, "") : "", from: /^[\p{L} .'-]{2,30}$/u.test(lines[stop + 1]?.trim() ?? "") ? lines[stop + 1].trim() : "", says: words, tone: "warm", age: 0, polite: false, photo: false } }; }
    if (letter.picks) {
      const which = whole("(?:(?:i (?:like|liked|love|prefer|want|take|pick|choose|ll take|'ll take)|use|take|go with|let'?s (?:go with|use|take)|put|pick) )?(?:the |number |no\\.? |#)?(first|second|third|fourth|last|1st|2nd|3rd|one|two|three|[1-5])(?: (?:one|subject|line|best|is (?:good|best|perfect|nice)))*").exec(ask)?.[1].toLowerCase();
      const line = which && letter.picks.at({ last: -1, first: 0, one: 0, "1st": 0, second: 1, two: 1, "2nd": 1, third: 2, three: 2, "3rd": 2, fourth: 3 }[which] ?? Number(which) - 1); if (line) { const made = edits(`make the subject ${line.replace(/[.]$/, "")}`, letter, { now, messages, owner }); if (made?.text) return { reply: made.text, source: "" }; }
    }
    const about = asked(ask, letter, { linked }); if (about) return about.whole ? { reply: about.reply, source: "" } : about.reply ? { ...about, source: "access", aside: true } : about;
    // The words as they were typed come first: in "change recieve to receive" the mistake is meant.
    const typed = flat(raw).replace(LEAD, "").replace(END, ""), exact = typed !== ask && typed.length < 400 ? edits(typed, letter, { now, messages, owner }) : null, made = exact?.text ? exact : edits(ask, letter, { now, messages, owner }); if (made?.text) return letter.take ? { reply: `Here it is to copy: “${made.text}${/[.!?]$/.test(made.text) ? "" : "."}”`, source: "access" } : { reply: made.text, source: "" };
    if (letter.take) { const manner = change(ask) || (line.length < 120 && /^(?:add|include|mention|say) \S/i.test(ask) && !NOT_MORE.test(line) ? `with this in it too: ${ask.replace(/^\S+ (?:that )?/i, "")}` : ""); return manner ? { order: `Write this text message again, ${manner}. It is from me, short, and nothing stands before or after it: “${letter.text}”` } : toCopy(ask); } if (made?.reply) return { ...made, source: "access", aside: true };
    if (letter.past) return toCopy(ask);
    const how = made?.change ?? (change(ask) || change(line.replace(END, ""))); if (how) return { order: `Write that ${letter.kind} again, whole, ${how}.` };
    // "Okay that's perfect": it stays the letter, and "copy that" still means it.
    if (messages.length - letter.at < 6 && PRAISE.test(line)) return { reply: `Good. Press Copy under it to take it along${letter.kind === "text" || letter.kind === "message" ? "" : ", or say “print it”"}.`, source: "access", aside: true };
    // What they have done, for a letter that applies for work; what it costs or has, for something they sell or plan.
    if (messages.length - letter.at < 2 && line.length < 160 && !/\?$/.test(line) && (/\b(?:cover letter|application|applying|apply for|motivation)\b/i.test(letter.order) && /^(?:i|i'?ve|ive|my) (?!(?:love|like|hate|don'?t|dont|need|want|think|guess|mean)\b)/i.test(line) || /\b(?:selling|for sale|ad|listing|invit\w+|post|flyer)\b/i.test(letter.order) && /^(?:it'?s|its|it is|it has|there'?s|there is|bring|starts|free|we have) /i.test(line) && !/^it'?s (?:good|great|perfect|fine|ok|okay|nice|too|bad|late|cold|hot|raining)\b/i.test(line))) return { order: `Write that ${letter.kind} again, whole, with this in it too: ${line}` };
    if (MORE.test(line) && !NOT_MORE.test(line)) return { order: `Write that ${letter.kind} again, whole, with this in it too: ${line.replace(/^(?:(?:and|also|oh|but|plus|ok|okay|yes|yeah|oops)[,. ]+)+/i, "").replace(/^(?:i |we )?forgot to (?:say|mention|add)(?: that)? /i, "")}` };
  }
  return mail ? null : toCopy(ask);
}
/** How a letter that waits on its card is to sound: "shorter", "less formal", or "". */
export const mannerOf = said => { const ask = flat(said).replace(LEAD, "").replace(END, ""), made = whole("(?:make|have|write) (?:it|that|this)(?: (?:sound|a (?:bit|little)))? (.{3,60})").exec(ask)?.[1]; return change(ask) || made && change(made) || ""; };
export const addsMore = said => MORE.test(flat(said));
/** An exact change to a letter that stands elsewhere: the new words, or "". */
export function editText(said, text, { now = Date.now(), owner = "" } = {}) {
  const messages = [{ role: "user", content: "write an email" }, { role: "assistant", content: text }]; return edits(flat(said).replace(LEAD, "").replace(END, ""), { text, kind: "email", at: 1, order: "" }, { now, messages, owner })?.text ?? "";
}
