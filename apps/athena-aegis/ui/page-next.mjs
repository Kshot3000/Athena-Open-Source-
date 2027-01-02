/**
 * PAGE-NEXT-1: what is said in the chat right after a page made something: a
 * greeting card, a poster, a password or a QR code. "Change the message to ...",
 * "make it blue", "longer", "change the password to ...". Fixed rules, no model,
 * no DOM. Each counts only while her last answer was about that page, and what
 * is not surely about it is null, so talk goes on to her model.
 */
import { RegExp } from "./kept-pattern.mjs";
import { LENGTHS } from "./password-make.mjs";
import { parsePasswordRequest } from "./password-source.mjs";
import { readRest } from "./qr-source.mjs";
import { COLOR_NAMES, NO_COLORS, posterColor, readDetails } from "./poster-source.mjs";
import { isFirstName, properName, properPlace } from "./proper.mjs";

const COURTESY = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|also|then|but|no|actually|great|nice|perfect|athena)[,.! ]+)*(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need)(?: you)? to |let's |please )*/i;
const tidy = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(COURTESY, "").replace(/(?:[,\s]+(?:please|thanks|thank you|athena|for me|instead))*[.?!\s]*$/i, "").trim();
/** A message keeps its "!" and its "please". */
const whole = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(COURTESY, "");
const bare = text => text.trim().replace(/^["“'](.+)["”']$/s, "$1").trim(), upper = text => text.replace(/^\p{Ll}/u, letter => letter.toLocaleUpperCase());
const PUT = "(?:change|make|set|switch|update|turn|edit|fix)", TO = "(?: to| into| so it says| say| says| as|:)+", KEEP = /^(?:save|download|export|keep)(?: (?:it|that|this|the (?:card|poster|flyer|sign)))?(?: (?:as (?:an? )?)?(?<as>pdf|picture|image|photo|jpe?g|png|file))?$/i, PRINT = /^print(?: (?:it|that|this|the (?:card|poster|flyer|sign)))?(?: out)?$/i;
const UNDO = /^(?:undo(?: (?:that|it|this))?|(?:take|put|change|bring) (?:that|it) back)$/i;

const THIS_PAGE = "(?:it|this|that|everything|it all|(?:the|this|my) (?:whole )?(?:card|poster|flyer|sign|wheel|beat|room|plan|room plan|floor plan|resume|r[ée]sum[ée]|cv|document|page|invoice|receipt|board|whiteboard|drawing))";
const START_OVER = new RegExp(`^(?:(?:no|ok|okay|actually|well|let's|let us|can we|i want to|i'd like to)[, ]+)*(?:(?:start|begin)(?: (?:it|this|all))? (?:all )?(?:over|again|fresh|anew|from scratch|from the (?:beginning|start))(?: again)?|(?:clear|empty|erase|wipe|reset|delete|trash|throw away|throw out|get rid of) ${THIS_PAGE}(?: (?:out|off|all|completely))?|(?:clear|empty|wipe) (?:out )?${THIS_PAGE}|throw (?:it|this|that|everything|it all) (?:away|out))$`, "i");
/** START-OVER-1: "start over", "clear it" and "delete the card", said of the page she just opened or changed. */
export const startsOver = content => START_OVER.test(tidy(content));

// ---- a greeting card ----
const CARD_COLORS = { blue: "stars", "dark blue": "winter", "light blue": "balloons", pink: "flowers", white: "flowers", red: "hearts", purple: "cake", orange: "sea", gold: "fireworks", black: "stars" };
const CARD_ART = [["cake", /\b(?:birthday )?cakes?\b/i], ["balloons", /\bballoons?\b/i], ["flowers", /\b(?:flowers?|roses?)\b/i], ["fireworks", /\bfireworks?\b/i], ["hearts", /\bhearts?\b/i], ["winter", /\b(?:winter|snow|snowy)\b/i], ["sea", /\b(?:sea|ocean|beach|sunset)\b/i], ["stars", /\b(?:stars?|moon|night sky)\b/i]];
const MESSAGE = "(?:message|words?|text|wording|verse|poem|greeting|inside)", FRONT = "(?:front|title|cover|heading|top)";
/** @returns {{words}|{title}|{name}|{from}|{tone}|{more}|{design}|{save}|{print}|null} */
/** @param here true while her last answer was about the card */
export function parseCardNext(content, here) {
  if (!here) return null; const text = tidy(content), full = whole(content); if (!text || full.length > 500) return null; let hit;
  if ((hit = new RegExp(`^(?:${PUT} (?:the |my )?${MESSAGE}(?: inside| on it)?${TO}|(?:make it|have it|let it|it should|the ${MESSAGE} should|inside,? it should) (?:say|read)|(?:write|put|add) inside:?) (.+)$`, "is").exec(full))) return { words: upper(bare(hit[1])) };
  if ((hit = /^(?:write|put) (.+) (?:inside|on the inside|in it)[.!]?$/is.exec(full))) return { words: upper(bare(hit[1])) };
  if ((hit = new RegExp(`^(?:${PUT} (?:the |my )?${FRONT}(?: of (?:it|the card))?${TO}|the ${FRONT} should say|(?:on the front,? )(?:it should say|write|put)) (.+)$`, "is").exec(full) ?? /^(?:write|put) (.+) on the (?:front|cover)[.!]?$/is.exec(full))) return hit[1].length <= 60 ? { title: upper(bare(hit[1])) } : null;
  if ((hit = /^(?:sign it(?: from| as| with)?|(?:it(?:'s| is) )?from|(?:the|it'?s) signature(?: is)?|(?:write|put|add) from(?=,? \p{L})|(?:write|put|add) love(?=, ?\p{L}))[ :,]+(.+)$/iu.exec(text) ?? /^(?:[Ww]rite|[Pp]ut|[Aa]dd) love (\p{Lu}.*)$/u.exec(text)) && hit[1].length <= 60 && !/^(?:here|there|now|scratch)\b/i.test(hit[1])) return { from: bare(hit[1]) };
  if ((hit = /^(?:(?:it(?:'s| is)|make it) (?:for|to)|(?:change|set|make) the name to|(?:her|his|their|the) name is|address it to) (\p{Lu}[\p{L}'-]*(?:(?: and| &)? \p{Lu}[\p{L}'-]*){0,3})$/u.exec(text))) return { name: hit[1] };
  // "Her name is emily", "it's for my friend tom": typed small, and a name people have.
  if ((hit = /^(?:(?:it(?:'s| is)|that's|this is|make it|address it) (?:for|to)|for|(?:change|set|make) the name to|(?:her|his|their|the) name(?:'s| is)|(?:she|he)(?:'s| is) called)(?: (?:my|our) [a-z]+(?:,| is| named| called)?)? ([\p{L}'-]+(?:(?: and| &)? [\p{L}'-]+){0,2})$/iu.exec(text)) && hit[1].split(/ (?:and |& )?/).every((word, at) => at && !/ (?:and|&) /.test(hit[1]) || isFirstName(word))) return { name: properName(hit[1]) };
  if ((hit = /^(?:she|he|they|my \w+)(?:'s| is| are|'re|'ll be| will be)? (?:turning|turns|gonna be|going to be|will be)? ?(\d{1,3})(?: years old)?(?: (?:today|tomorrow|soon|this \w+|on \w+(?: \w+)?))?$/i.exec(text)) && hit[1] > 0 && hit[1] <= 120) return { age: Number(hit[1]) };
  if ((hit = /^(?:make (?:it|that|the (?:message|words|card)) |(?:a |an? )?(?:bit |little |something |much )*)?(?:more )?(funny|funnier|silly|sillier|short|shorter|warm|warmer|heartfelt|sweet|sweeter|serious)(?: (?:one|message|words))?$/i.exec(text))) return { tone: /^(?:funn|sill)/i.test(hit[1]) ? "funny" : /^short/i.test(hit[1]) ? "short" : "warm" };
  if (/^(?:(?:give me |try |write |show me )?(?:another|a different|other|different|new|some other)(?: (?:message|words?|text|one|verse|wording))?|something else|i don't like (?:the (?:message|words|text)|it|that))$/i.test(text)) return { more: true };
  if ((hit = new RegExp(`^(?:${PUT} (?:it|the (?:card|colou?r|background|front|picture|design))(?: to| into)? )?(?:a )?((?:dark |light )?(?:${Object.keys(CARD_COLORS).filter(name => !name.includes(" ")).join("|")}))(?: one| card)?$`, "i").exec(text))) return { design: CARD_COLORS[hit[1].toLowerCase()] ?? CARD_COLORS[hit[1].toLowerCase().split(" ").at(-1)] };
  if (/^(?:(?:give me |try |show me )?(?:another|a different|a new) (?:design|picture|front|background|look)|change the (?:design|picture|background|look))$/i.test(text)) return { design: "next" };
  if (/^(?:put|add|with|use|make it|change (?:it|the (?:picture|design|front|background)) to|give it|i want)\b/i.test(text) && text.split(" ").length < 9) { const art = CARD_ART.find(([, form]) => form.test(text)); if (art) return { design: art[0] }; }
  if (PRINT.test(text)) return { print: true }; if (KEEP.test(text)) return { save: true };
  // "Write love you on it", "add see you soon": more words for the inside.
  if ((hit = /^(?:(?:also )?(?:write|put|add)) (.+?) (?:on|to|in) (?:it|the card)$/i.exec(text)) && hit[1].length <= 200 && !/^(?:a|an|my|the|some|more|another) /i.test(hit[1])) return { add: upper(bare(hit[1])) };
  return null;
}

// ---- a poster ----
const CLOCK = String.raw`\d{1,2}(?::\d{2})?(?: ?[ap]\.?m\b\.?)?|noon|midnight`, CLOCKS = new RegExp(String.raw`(?:(?:from |at )?(?<![\d/])(?:${CLOCK}) ?(?:to|-|–|until|till) ?(?:${CLOCK})|(?<=(?:from|at) )(?:${CLOCK})|(?<![\d/])\d{1,2}:\d{2}(?: ?[ap]\.?m\b\.?)?|(?<![\d/])\d{1,2} ?[ap]\.?m\b\.?|\b(?:noon|midnight)\b)`, "i");
/** POSTER-PART-1: another time leaves the day where it is, and another day the time: "Saturday at 9" and "10" is "Saturday at 10". @param now what stands there */
export function whenWith(now, said, part) {
  const there = String(now ?? "").trim(), hit = CLOCKS.exec(there), to = String(said).trim(); if (!there) return to;
  if (part === "time") { const clean = to.replace(/^(?:at|from) /i, "").replace(/(?<=\d ?)([ap])\.?m\b\.?/gi, (_, one) => `${one.toUpperCase()}M`), whole = /(?:to|-|–|until|till) /i.test(clean); if (!hit) return CLOCKS.test(`at ${clean}`) ? `${there}, ${whole ? clean : `at ${clean}`}` : to; const half = /([ap])\.?m/i.exec(hit[0])?.[0], end = half && /^\d{1,2}(?::\d{2})?$/.test(clean) ? ` ${half}` : ""; return `${there.slice(0, hit.index)}${/^(?:from|at) /i.exec(hit[0])?.[0] ?? ""}${clean}${end}${there.slice(hit.index + hit[0].length)}`.replace(/,? (?:at|from) (?=\d[^,]* (?:to|until|till) )/i, ", "); }
  if (!hit || CLOCKS.test(to)) return to; return `${to} ${/(?:at|from) $/i.exec(there.slice(0, hit.index))?.[0] ?? (/^(?:at|from) /i.test(hit[0]) ? "" : ", ")}${hit[0]}`.replace(" , ", ", ");
}
const ROLES = { title: "title|heading|headline|name of (?:it|the event)", where: "address|place|location|venue|where", when: "date|time|day|when|hours", phone: "(?:phone|cell|telephone)(?: number)?|number", price: "price|cost", details: "details|description|text|info(?:rmation)?", name: "(?:pet'?s? |cat'?s? |dog'?s? )?name" };
const ROLE = Object.entries(ROLES).map(([role, words]) => [role, new RegExp(`^(?:${words})$`, "i")]), roleOf = said => ROLE.find(([, form]) => form.test(said))?.[0] ?? "", ANY = Object.values(ROLES).join("|");
/** Strong enough to be read from across a street. */
const INKS = { "dark blue": "#14285a", "dark green": "#1f5130", "dark red": "#8c1220", red: "#c81e28", blue: "#1d4fb8", green: "#237a3b", black: "#111111", white: "#ffffff", yellow: "#ffd23f", orange: "#d95f0e", purple: "#6b2fa0", pink: "#d6337c", brown: "#6b4226", gray: "#555b66", grey: "#555b66", gold: "#b8860b" };
const SHAPED = { square: "square", wide: "wide", landscape: "wide", sideways: "wide", tall: "tall", upright: "tall", portrait: "tall" };
/** @returns {{set: object}|{swap: [string,string]}|{size: [string, number]}|{palette}|{shape}|{save}|{print}|{undo}|{drop}|null} */
export function parsePosterNext(content, here) {
  if (!here) return null; const text = tidy(content), full = whole(content).replace(/\.$/, ""); if (!text || full.length > 300) return null; let hit;
  if (UNDO.test(text)) return { undo: true }; if (PRINT.test(text)) return { print: true }; if ((hit = KEEP.exec(text))) return { save: /^(?:picture|image|photo|jpe?g|png)$/i.test(hit.groups.as ?? "") ? "picture" : "pdf" };
  if ((hit = new RegExp(`^(?:make|get) (?:the |my )?(${ANY}|words|letters|it)(?: (?:a (?:bit|little)|much|even))? (bigger|larger|smaller)$|^(bigger|larger|smaller)(?: (${ANY}|words|letters))?$`, "i").exec(text))) { const of = hit[1] ?? hit[4] ?? "it"; return { size: [roleOf(of) || "title", /small/i.test(hit[2] ?? hit[3]) ? 1 / 1.25 : 1.25] }; }
  if ((hit = new RegExp(`^(?:${PUT} (?:it|the (?:poster|flyer|sign|colou?rs?|background))(?: to| into)? )?(${COLOR_NAMES}|${NO_COLORS})(?: (?:one|background))?$`, "i").exec(text))) return { palette: posterColor(hit[1]) || "none" };
  // "Make the letters red", "the title in blue": the words alone, and the paper stays.
  if ((hit = new RegExp(`^(?:(?:${PUT}|write|color|colour) )?(?:the |all the |my )?(${ANY}|words?|letters?|lettering|writing|font)(?: colou?r)?(?: to| into| in)? (${Object.keys(INKS).join("|")})(?: (?:letters|ink|instead|please))*$`, "i").exec(text) ?? new RegExp(`^()(${Object.keys(INKS).join("|")}) (?:letters|words|writing|text|lettering)$`, "i").exec(text))) { const of = /^(?:text|words?)$/i.test(hit[1]) ? "" : roleOf(hit[1]); return { ink: INKS[hit[2].toLowerCase()], of, named: hit[2].toLowerCase() }; }
  // "Make it say cookies 2 dollars", "it should say sold out".
  if ((hit = /^(?:(?:make|have|let) (?:it|the (?:poster|flyer|sign)) (?:say|read)|change (?:it|the (?:poster|flyer|sign)|what it says) to (?:say|read)|(?:it|the (?:poster|flyer|sign)) should (?:say|read))[:,]? (.{2,80})$/i.exec(full))) return { says: upper(bare(hit[1].replace(/ instead$/i, ""))) };
  if ((hit = new RegExp(`^(?:${PUT} (?:it|the (?:poster|flyer|sign)) (?:to )?)?(${Object.keys(SHAPED).join("|")})$`, "i").exec(text))) return { shape: SHAPED[hit[1].toLowerCase()] };
  if ((hit = new RegExp(`^(?:take out|remove|delete|drop|leave out) (?:the |my )?(${ANY})$`, "i").exec(text))) return { drop: roleOf(hit[1]) };
  if ((hit = new RegExp(`^(?:(?:add|put(?: in)?|write|${PUT}) )(?:the |my |our |an? )?(${ANY})(?: (?:on|in|to) (?:it|there|the (?:poster|flyer|sign|invitation))(?=[,:] ))?(?: (?:to|is|as|of|says?|:)|:|,)? (.+)$`, "i").exec(full) ?? new RegExp(`^(?:the |my |our )(${ANY}) (?:is|should (?:be|say)) (.+)$`, "i").exec(full))) { const role = roleOf(hit[1]), said = bare(hit[2]); if (role === "when" && said && /^(?:time|hours|day|date)$/i.test(hit[1])) return { set: { when: upper(said) }, part: /^(?:time|hours)$/i.test(hit[1]) ? "time" : "day" };
    return role && said ? { set: { [role]: upper(role === "where" ? properPlace(said) : said) } } : null; }
  // "Where: 12 oak street", and "change it to 3" or "make it Sunday", which can only be the day or the hour.
  if ((hit = new RegExp(`^(${ANY}) ?: ?(.+)$`, "i").exec(full)) && roleOf(hit[1])) return { set: { [roleOf(hit[1])]: upper(roleOf(hit[1]) === "where" ? properPlace(bare(hit[2])) : bare(hit[2])) } };
  if ((hit = new RegExp(`^(?:change|make|move|set) (?:it|that)(?: to| at| for| on)* ((?:${CLOCK})|\\d{1,2})$`, "i").exec(full)) && (!/^\d+$/.test(hit[1]) || hit[1] > 0 && hit[1] < 13)) return { set: { when: hit[1] }, part: "time" };
  if ((hit = /^(?:change|make|move|set) (?:it|that)(?: to| for| on)* ((?:next |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)$/i.exec(full))) return { set: { when: properName(hit[1]) }, part: "day" };
  if ((hit = /^(?:change|replace|switch|swap) (.+?) (?:to|with|for) (.+)$/i.exec(full))) return { swap: [bare(hit[1]).replace(/^the (?:word|day|date) /i, ""), bare(hit[2])] };
  // "Add back Tuesday at 9", "add no dogs allowed after 6": what a sign says, whatever figures are in it.
  if ((hit = /^(?:also )?(?:add|write|put) ((?:back (?:on|at|in|by|mon|tue|wed|thu|fri|sat|sun|tomorrow|soon|next|the)|(?:re-?)?open(?:s|ing)?(?: again)? |closed |doors open |starts? (?:at|on) |free |kids |children |bring |no (?!more\b)|please |rain or shine|rsvp |call |ask for |use the |sorry|thank you|see you ).{0,70})$/i.exec(full)) && !/ (?:to|on|in|into) (?:my|the|our) (?:list|calendar|notes?|cart|to-?do)\b|\b(?:timer|reminder|calendar|playlist)\b/i.test(hit[1])) return { set: { more: upper(hit[1].trim().replace(/\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/gi, upper)) } };
  // "Write a poem" and "add milk to my list" are not for the poster: more words need "on it", "add that ...", or to be a few plain ones.
  if ((hit = /^(?:add|write|put) (.+?) (?:to|on|onto) (?:it|(?:the|my|our) (?:poster|flyer|sign))$/i.exec(full) ?? /^add (?:that|the words?:?) (?!to )(.+)$/i.exec(full) ?? /^add (?!(?:an?|my|the|our|your|this|these|those|some|more|another) )([^\d]+)$/i.exec(full))) {
    if (hit[1].split(" ").length > 12 || /^add (?!that|the words?)/i.test(full) && !/(?:it|poster|flyer|sign)$/i.test(full) && hit[1].split(" ").length > 4 || / (?:to|on|in|into) (?:my|the|our) |\b(?:timer|reminder|note|list|calendar|photo|picture|slide|slides|music|cart)\b/i.test(hit[1])) return null;
    const { left, ...found } = readDetails(hit[1]), more = left.replace(/^(?:it'?s|and|we (?:also )?have|there (?:is|are|will be)) /i, "").trim(); return Object.keys(found).length || more ? { set: { ...found, ...(more ? { more: upper(more) } : {}) } } : null;
  }
  return null;
}

// ---- a password ----
const MORE = { words: 1, characters: 6, pin: 2 };
/** The wish for the next one, {copy: true}, or null. @param last the wish of the one on the page */
export function parsePasswordNext(content, last) {
  // "No symbols": here the "no" is no mere start of a sentence.
  const text = tidy(String(content ?? "").replace(/^(\W*(?:ok(?:ay)?|and|but)?\W*)no (?=(?:symbols?|signs?|special characters?|punctuation)\b)/i, "without ")).replace(/^(?:make|give me|try|do|i want|get me) (?:it |that |me )?/i, "").replace(/^(?:a |an |one )?(?:bit |little |much |even )?/i, ""); if (!text || text.length > 70 || !last) return null;
  const kind = last.kind ?? "words", length = last.length ?? LENGTHS[kind][2], next = more => ({ ...last, kind, ...more });
  if (/^copy(?: (?:it|that|the password|the pin))?$/i.test(text)) return { copy: true };
  if (/^(?:another|again|other|new|different|one more)(?: (?:one|password|pin))?$|^(?:i )?don't like (?:it|that)(?: one)?$/i.test(text)) return next({});
  if (/^(?:longer|stronger|safer|more secure|too short)(?: (?:one|password|pin))?$/i.test(text)) return next({ length: length + MORE[kind] });
  if (/^(?:shorter|too long)(?: (?:one|password|pin))?$/i.test(text)) return next({ length: length - MORE[kind] });
  if (/^(?:no|without(?: any)?|remove(?: the)?|take out(?: the)?|leave out(?: the)?) (?:symbols?|signs?|special characters?|punctuation)$|^(?:just |only )?(?:letters and (?:numbers|digits)|numbers and letters)(?: only)?$/i.test(text)) return { ...last, kind: "characters", signs: false, ...(kind !== "characters" ? { length: undefined } : {}) };
  if (/^(?:with|add|include|use)(?: some| more)? (?:symbols?|signs?|special characters?|punctuation)$|^random(?: (?:letters|characters))?$/i.test(text)) return { ...last, kind: "characters", signs: true, ...(kind !== "characters" ? { length: undefined } : {}) };
  if (/^(?:easier|easy|simpler|something easier)(?: to (?:remember|type|say))?(?: one)?$|^(?:with|use|only|just)? ?(?:real )?words$/i.test(text)) return { ...last, kind: "words", length: undefined };
  if (/^(?:with )?(?:\d{1,3}|three|four|five|six|seven|eight|nine|ten|twelve|sixteen|twenty) (?:characters?|letters?|digits?|numbers?|words?)(?: long)?$/i.test(text)) { const wish = parsePasswordRequest(`make a ${text.replace(/^with /i, "").replace(/ long$/i, "").replace(/s$/i, "")} password`); return wish && { ...last, ...wish }; }
  if (/^pin(?: code)?$|^(?:only |just )?(?:numbers|digits)(?: only)?$/i.test(text)) return { ...last, kind: "pin", length: undefined };
  return null;
}

// ---- a QR code ----
/** @param last {kind, fields} of the code on the page, never with its password  @returns {{kind, fields, secret?}|null} */
export function parseQrNext(content, last) {
  const text = tidy(content); if (!text || text.length > 300 || !last) return null; let hit;
  if (last.kind === "wifi") {
    // "The network is HomeNet and the password is sunshine22": both at once, and the password stays out of the chat.
    if (/\b(?:network|wi-?fi|name|called|named)\b.*\b(?:password|passcode)\b/i.test(text)) { const { fields } = readRest(whole(content).replace(/(?<=[^.])\.$/, ""), true); if (fields.name && (fields.password || fields.open)) return { kind: "wifi", fields: { ...last.fields, open: false, ...fields }, ...(fields.password && { secret: fields.password }) }; }
    // A password may end with "!" or "?": nothing but a full stop is taken off.
    if ((hit = new RegExp(`^(?:${PUT} (?:the |my )?(?:wi-?fi )?(?:password|passcode)${TO}|(?:the |my )?(?:wi-?fi )?(?:password|passcode) (?:is|should be)) ?(\\S.*)$`, "i").exec(whole(content).replace(/(?<=[^.])\.$/, "")))) { const secret = bare(hit[1]); return { kind: "wifi", fields: { ...last.fields, open: false, password: secret }, secret }; }
    if ((hit = new RegExp(`^(?:${PUT} (?:the |my )?(?:network|wi-?fi|name|network name|wi-?fi name)${TO}|(?:the |my )?(?:network|wi-?fi)(?: name)? is) ?(\\S.*)$`, "i").exec(text))) return { kind: "wifi", fields: { ...last.fields, name: bare(hit[1]) } };
    if (/^(?:it has |there(?:'s| is) )?no password$/i.test(text)) return { kind: "wifi", fields: { ...last.fields, open: true } };
  }
  if ((hit = /^(?:(?:make|do|create|give me|i need|now)(?: me)? )?(?:another(?: one| code)?|one|a new one|a second one|one more|the same)(?: code)? (?:for|of|to|with|that|saying) (.+)$/i.exec(text))) { const got = readRest(/^(?:says?|reads?)\b/i.test(hit[1]) ? `that ${hit[1]}` : hit[1], false); return Object.keys(got.fields).length || /\b(?:website|link|page|site|menu|instagram|facebook|youtube|tiktok|shop|store|wi-?fi|phone|number|contact|email|address|text|note)\b/i.test(hit[1]) ? got : null; }
  if (last.kind !== "wifi" && (hit = new RegExp(`^${PUT} (?:it|that|the (?:link|address|website|number|text|words))${TO} (.+)$`, "i").exec(text))) { const got = readRest(hit[1], false); if (got.kind === last.kind && Object.keys(got.fields).length) return got; if (last.kind === "text") return { kind: "text", fields: { text: bare(hit[1]) } }; }
  return null;
}
/** "Make it blue" and "make it bigger" about a QR code: what it can and cannot be. */
export function qrLook(content) {
  const text = tidy(content);
  if (/^(?:(?:can you |could you )?(?:make|turn|color|colour|paint) (?:it|the (?:qr )?code) |change (?:it|the colou?r) to |in )(?:(?:dark|light) )?(?:blue|red|green|purple|pink|orange|yellow|gold(?:en)?|silver|white|brown|gray|grey|black|colou?rful)$|^change the colou?r$/i.test(text)) return "It stays black on white: that is what every phone reads best. Put it on a poster or a card if you want color around it.";
  if (/^(?:make|print) (?:it|the (?:qr )?code) (?:a (?:bit|little|lot) |much )?(?:bigger|larger|smaller)$|^(?:bigger|larger|smaller)$/i.test(text)) return "You choose its size where you put it: the saved picture is large and stays sharp. Print it at least an inch wide, and bigger when people stand farther away.";
  return null;
}
