/**
 * PAGE-NEXT-1: what is said in the chat right after a page made something: a
 * greeting card, a poster, a password or a QR code. "Change the message to ...",
 * "make it blue", "longer", "change the password to ...". Fixed rules, no model,
 * no DOM. Each counts only while her last answer was about that page, and what
 * is not surely about it is null, so talk goes on to her model.
 */
import { LENGTHS } from "./password-make.mjs";
import { parsePasswordRequest } from "./password-source.mjs";
import { readRest } from "./qr-source.mjs";
import { readDetails } from "./poster-source.mjs";

const COURTESY = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|also|then|but|no|actually|great|nice|perfect|athena)[,.! ]+)*(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need)(?: you)? to |let's |please )*/i;
const tidy = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(COURTESY, "").replace(/(?:[,\s]+(?:please|thanks|thank you|athena|for me|instead))*[.?!\s]*$/i, "").trim();
/** A message keeps its "!" and its "please". */
const whole = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(COURTESY, "");
const bare = text => text.trim().replace(/^["“'](.+)["”']$/s, "$1").trim(), upper = text => text.replace(/^\p{Ll}/u, letter => letter.toLocaleUpperCase());
const PUT = "(?:change|make|set|switch|update|turn|edit|fix)", TO = "(?: to| into| so it says| say| says| as|:)+", KEEP = /^(?:save|download|export|keep)(?: (?:it|that|this|the (?:card|poster|flyer|sign)))?(?: (?:as (?:an? )?)?(?<as>pdf|picture|image|photo|jpe?g|png|file))?$/i, PRINT = /^print(?: (?:it|that|this|the (?:card|poster|flyer|sign)))?(?: out)?$/i;
const UNDO = /^(?:undo(?: (?:that|it|this))?|(?:take|put|change|bring) (?:that|it) back)$/i;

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
  if ((hit = /^(?:sign it(?: from| as| with)?|(?:it(?:'s| is) )?from|(?:the|it'?s) signature(?: is)?|(?:write|put|add) (?:love|from)(?=,? \p{Lu}))[ :,]+(.+)$/iu.exec(text)) && hit[1].length <= 60 && !/^(?:here|there|now|scratch)\b/i.test(hit[1])) return { from: bare(hit[1]) };
  if ((hit = /^(?:(?:it(?:'s| is)|make it) (?:for|to)|(?:change|set|make) the name to|(?:her|his|their|the) name is|address it to) (\p{Lu}[\p{L}'-]*(?:(?: and| &)? \p{Lu}[\p{L}'-]*){0,3})$/u.exec(text))) return { name: hit[1] };
  if ((hit = /^(?:make (?:it|that|the (?:message|words|card)) |(?:a |an? )?(?:bit |little |something |much )*)?(?:more )?(funny|funnier|silly|sillier|short|shorter|warm|warmer|heartfelt|sweet|sweeter|serious)(?: (?:one|message|words))?$/i.exec(text))) return { tone: /^(?:funn|sill)/i.test(hit[1]) ? "funny" : /^short/i.test(hit[1]) ? "short" : "warm" };
  if (/^(?:(?:give me |try |write |show me )?(?:another|a different|other|different|new|some other)(?: (?:message|words?|text|one|verse|wording))?|something else|i don't like (?:the (?:message|words|text)|it|that))$/i.test(text)) return { more: true };
  if ((hit = new RegExp(`^(?:${PUT} (?:it|the (?:card|colou?r|background|front|picture|design))(?: to| into)? )?(?:a )?((?:dark |light )?(?:${Object.keys(CARD_COLORS).filter(name => !name.includes(" ")).join("|")}))(?: one| card)?$`, "i").exec(text))) return { design: CARD_COLORS[hit[1].toLowerCase()] ?? CARD_COLORS[hit[1].toLowerCase().split(" ").at(-1)] };
  if (/^(?:(?:give me |try |show me )?(?:another|a different|a new) (?:design|picture|front|background|look)|change the (?:design|picture|background|look))$/i.test(text)) return { design: "next" };
  if (/^(?:put|add|with|use|make it|change (?:it|the (?:picture|design|front|background)) to|give it|i want)\b/i.test(text) && text.split(" ").length < 9) { const art = CARD_ART.find(([, form]) => form.test(text)); if (art) return { design: art[0] }; }
  if (PRINT.test(text)) return { print: true }; if (KEEP.test(text)) return { save: true };
  return null;
}

// ---- a poster ----
const ROLES = { title: "title|heading|headline|name of (?:it|the event)", where: "address|place|location|venue|where", when: "date|time|day|when|hours", phone: "(?:phone|cell|telephone)(?: number)?|number", price: "price|cost", details: "details|description|text|info(?:rmation)?", name: "(?:pet'?s? |cat'?s? |dog'?s? )?name" };
const ROLE = Object.entries(ROLES).map(([role, words]) => [role, new RegExp(`^(?:${words})$`, "i")]), roleOf = said => ROLE.find(([, form]) => form.test(said))?.[0] ?? "", ANY = Object.values(ROLES).join("|");
const POSTER_COLORS = { yellow: "sunny", sunny: "sunny", blue: "sky", "light blue": "sky", red: "berry", pink: "berry", dark: "night", black: "night", "dark blue": "night", navy: "night", green: "leaf", white: "plain", plain: "plain" }, SHAPED = { square: "square", wide: "wide", landscape: "wide", sideways: "wide", tall: "tall", upright: "tall", portrait: "tall" };
/** @returns {{set: object}|{swap: [string,string]}|{size: [string, number]}|{palette}|{shape}|{save}|{print}|{undo}|{drop}|null} */
export function parsePosterNext(content, here) {
  if (!here) return null; const text = tidy(content), full = whole(content).replace(/\.$/, ""); if (!text || full.length > 300) return null; let hit;
  if (UNDO.test(text)) return { undo: true }; if (PRINT.test(text)) return { print: true }; if ((hit = KEEP.exec(text))) return { save: /^(?:picture|image|photo|jpe?g|png)$/i.test(hit.groups.as ?? "") ? "picture" : "pdf" };
  if ((hit = new RegExp(`^(?:make|get) (?:the |my )?(${ANY}|words|letters|it)(?: (?:a (?:bit|little)|much|even))? (bigger|larger|smaller)$|^(bigger|larger|smaller)(?: (${ANY}|words|letters))?$`, "i").exec(text))) { const of = hit[1] ?? hit[4] ?? "it"; return { size: [roleOf(of) || "title", /small/i.test(hit[2] ?? hit[3]) ? 1 / 1.25 : 1.25] }; }
  if ((hit = new RegExp(`^(?:${PUT} (?:it|the (?:poster|flyer|sign|colou?rs?|background))(?: to| into)? )?((?:light |dark )?(?:${Object.keys(POSTER_COLORS).filter(name => !name.includes(" ")).join("|")}))(?: (?:one|background))?$`, "i").exec(text))) return { palette: POSTER_COLORS[hit[1].toLowerCase()] ?? POSTER_COLORS[hit[1].toLowerCase().split(" ").at(-1)] };
  if ((hit = new RegExp(`^(?:${PUT} (?:it|the (?:poster|flyer|sign)) (?:to )?)?(${Object.keys(SHAPED).join("|")})$`, "i").exec(text))) return { shape: SHAPED[hit[1].toLowerCase()] };
  if ((hit = new RegExp(`^(?:take out|remove|delete|drop|leave out) (?:the |my )?(${ANY})$`, "i").exec(text))) return { drop: roleOf(hit[1]) };
  if ((hit = new RegExp(`^(?:(?:add|put(?: in)?|write|${PUT}) )(?:the |my |our |an? )?(${ANY})(?: (?:to|is|as|of|says?|:)|:|,)? (.+)$`, "i").exec(full) ?? new RegExp(`^(?:the |my |our )(${ANY}) (?:is|should (?:be|say)) (.+)$`, "i").exec(full))) { const role = roleOf(hit[1]), said = bare(hit[2]); return role && said ? { set: { [role]: upper(said) } } : null; }
  if ((hit = /^(?:change|replace|switch|swap) (.+?) (?:to|with|for) (.+)$/i.exec(full))) return { swap: [bare(hit[1]).replace(/^the (?:word|day|date) /i, ""), bare(hit[2])] };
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
  const text = tidy(content).replace(/^(?:make|give me|try|do|i want|get me) (?:it |that |me )?/i, "").replace(/^(?:a |an |one )?(?:bit |little |much |even )?/i, ""); if (!text || text.length > 70 || !last) return null;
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
    // A password may end with "!" or "?": nothing but a full stop is taken off.
    if ((hit = new RegExp(`^(?:${PUT} (?:the |my )?(?:wi-?fi )?(?:password|passcode)${TO}|(?:the |my )?(?:wi-?fi )?(?:password|passcode) (?:is|should be)) ?(\\S.*)$`, "i").exec(whole(content).replace(/(?<=[^.])\.$/, "")))) { const secret = bare(hit[1]); return { kind: "wifi", fields: { ...last.fields, open: false, password: secret }, secret }; }
    if ((hit = new RegExp(`^(?:${PUT} (?:the |my )?(?:network|wi-?fi|name|network name|wi-?fi name)${TO}|(?:the |my )?(?:network|wi-?fi)(?: name)? is) ?(\\S.*)$`, "i").exec(text))) return { kind: "wifi", fields: { ...last.fields, name: bare(hit[1]) } };
    if (/^(?:it has |there(?:'s| is) )?no password$/i.test(text)) return { kind: "wifi", fields: { ...last.fields, open: true } };
  }
  if ((hit = /^(?:(?:make|do|create|give me|i need|now)(?: me)? )?(?:another(?: one| code)?|one|a new one|a second one|one more|the same)(?: code)? (?:for|of|to|with|that|saying) (.+)$/i.exec(text))) { const got = readRest(/^(?:says?|reads?)\b/i.test(hit[1]) ? `that ${hit[1]}` : hit[1], false); return Object.keys(got.fields).length || /\b(?:website|link|page|site|menu|instagram|facebook|youtube|tiktok|shop|store|wi-?fi|phone|number|contact|email|address|text|note)\b/i.test(hit[1]) ? got : null; }
  if (last.kind !== "wifi" && (hit = new RegExp(`^${PUT} (?:it|that|the (?:link|address|website|number|text|words))${TO} (.+)$`, "i").exec(text))) { const got = readRest(hit[1], false); if (got.kind === last.kind && Object.keys(got.fields).length) return got; if (last.kind === "text") return { kind: "text", fields: { text: bare(hit[1]) } }; }
  return null;
}
