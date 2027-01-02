/**
 * PAPER-TALK-1: the next sentence to PDF pages, Scan papers, Photo collage and
 * Photos. "Turn the second page", "delete the last page", "make it black and
 * white", "a white border", "save it". Every page has the button, and only the
 * finger could reach it. Fixed rules, no model, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { parseCutRequest } from "./cut-source.mjs";
import { parseFaceRequest } from "./face-source.mjs";
import { parseFixRequest, withoutTail } from "./fix-source.mjs";

const COURTESY = /^(?:(?:hey|ok|okay|so|now|please|then|and|also|athena|no(?=,)|wait|great|perfect|nice)[,.! ]+)*(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i want|i'd like|i need|let's) (?:you )?(?:to )?|please )*/i;
export const tidy = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(COURTESY, "").replace(/(?:[,\s]+(?:please|thanks|thank you|athena|for me|now|too|as well|instead))*[.?!\s]*$/i, "").trim();
const NR = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }, WORDS = Object.keys(NR).join("|"), ONE = `(?:\\d{1,3}(?:st|nd|rd|th)?|${WORDS})`;
const number = word => NR[word] ?? Number.parseInt(word, 10);
/** "Page 2", "the last two pages", "pages 1 to 3 and 5" as places from 0. null when no page was named, [] when there is no such page. */
export function pagesIn(words, count) {
  const text = words.toLowerCase().trim(), all = [...Array(count).keys()], real = list => list.every(at => at >= 0 && at < count) ? [...new Set(list)].sort((a, b) => a - b) : []; let m;
  if (/^(?:all|every|each)(?: (?:of )?(?:the )?)?(?:pages?|sheets?|of them|one)?$|^(?:the )?(?:whole|entire) (?:thing|pdf|document|file)$|^everything$/.test(text)) return all;
  if (m = new RegExp(`^(?:the )?(first|last)(?: (${ONE}))?(?: (?:pages?|sheets?|ones?))?$`).exec(text)) { const many = m[2] ? number(m[2]) : 1; return real(m[1] === "first" ? all.slice(0, many) : all.slice(-many)).length === many ? m[1] === "first" ? all.slice(0, many) : all.slice(-many) : []; }
  if (/^(?:the )?(?:second to last|next to last|last but one)(?: (?:page|sheet|one))?$/.test(text)) return real([count - 2]);
  if (/^(?:the )?(?:even)(?: pages?)?$/.test(text)) return all.filter(at => at % 2); if (/^(?:the )?(?:odd)(?: pages?)?$/.test(text)) return all.filter(at => at % 2 === 0);
  const named = new RegExp(`^(?:the )?(?:pages?|sheets?) (?:numbers? )?(.+)$`).exec(text)?.[1] ?? new RegExp(`^(?:the )?(.+?) (?:pages?|sheets?|one)$`).exec(text)?.[1]; if (!named) return null;
  const out = []; for (const part of named.split(/ ?(?:,|&|\band\b) ?/).filter(Boolean)) { const span = new RegExp(`^(${ONE}) ?(?:-|–|to|through|till|until) ?(${ONE})$`).exec(part), one = new RegExp(`^${ONE}$`).test(part); if (span) { const a = number(span[1]), b = number(span[2]); if (b < a || b - a > 500) return []; for (let at = a; at <= b; at++) out.push(at - 1); } else if (one) out.push(number(part) - 1); else return null; } return real(out);
}
const TURN = /^(?:turn|rotate|spin)(?: around)? (.+?)((?: (?:to the )?(?:right|left)| (?:counter|anti)[- ]?clockwise| clockwise| sideways| upside ?down| around| over| (?:by )?(?:90|180|270)(?: ?degrees|°)?| (?:the )?right way up| once| twice)*)$/;
const SAVE = /^(?:save|download|export|keep)(?: (?:it|that|this|them|all|the (?:pdf|file|document|scan|scans|collage|picture|photo|image)|my (?:pdf|scan|collage|photo|picture)))?(?: as (?:an? )?(?:new )?(?:pdf|picture|image|photo|jpe?g|file|copy)(?: file)?)?$|^(?:i'm |i am |that's |that is |all )?(?:done|finished)$/;
const UNDO = /^(?:undo(?: (?:it|that|the last (?:one|change|step)))?|(?:take|put|bring) (?:it|that|the page|them) back|go back (?:one|a) step)$/;
const ADD = kind => new RegExp(`^(?:add|take|put in|include|scan|photograph|insert|attach|use|choose)(?: in)? (?:some |a few |a couple (?:of )?|two |three |four |five |six |\\d+ )?(?:my |the |a |an )?(?:another |more |one more |new |next |other |different )*(?:${kind})(?: (?:to (?:it|this|the pdf|that)|too))?$|^(?:another|one more|next)(?: (?:${kind}))?$|^more (?:${kind})$`);

/**
 * @param count how many pages there are  @param at the one in sight, from 0, or -1
 * @returns {{do: string, pages?: number[], by?: number, to?: number} | null}
 */
export function pagesNext(content, { count, at = -1 }) {
  const text = tidy(content).toLowerCase(); if (!text || text.length > 90) return null; let m;
  if (SAVE.test(text)) return { do: "save" }; if (UNDO.test(text)) return { do: "undo" };
  if (/^how many pages(?: (?:are there|does it have|is it|are in it|do i have|has it got))?$/.test(text)) return { do: "count" }; if (/^(?:start over|start again|begin again|clear (?:it|everything)|a new one)$/.test(text)) return { do: "over" };
  if (!/^take (?:a |my |the )?(?:photo|picture)$/.test(text) && ADD("pages?|files?|pdfs?|photos?|pictures?|sheets?|documents?|one").test(text)) return { do: "add" };
  /** The pages that are meant: named, or the only one, or the one in sight. */
  const which = words => /^(?:it|this|that|this page|that page|the page|this one|that one)$/.test(words) ? count === 1 ? [0] : at >= 0 ? [at] : /page|one/.test(words) ? [-1] : null : pagesIn(words, count);
  if (m = TURN.exec(text)) { const all = /^(?:it|this|that)$/.test(m[1]) && at < 0 ? [...Array(count).keys()] : which(m[1]); if (all) return { do: "turn", pages: all, by: /left|counter|anti|270/.test(m[2]) ? 270 : /upside|around|over|180|twice|way up/.test(m[2]) ? 180 : 90 }; }
  if (m = /^(.+?) (?:is|are|came out) (upside ?down|sideways)$/.exec(text)) { const all = which(m[1]); if (all) return { do: "turn", pages: all, by: m[2] === "sideways" ? 90 : 180 }; }
  if (m = /^(?:delete|remove|take out|drop|get rid of|throw (?:away|out)|leave out|cut out|lose|erase) (.+)$/.exec(text)) { const all = which(m[1]); if (all) return { do: "remove", pages: all }; }
  if (m = /^(?:only |just )?(?:keep|save|extract|export|pull out|i (?:only )?(?:want|need)|get)(?: me)?(?: only| just)? (.+?)(?: only| out| as (?:a|its own) (?:new )?(?:pdf|file))?$/.exec(text)) { const all = pagesIn(m[1], count); if (all && (!count || all.length !== count)) return { do: "part", pages: all }; }
  if (m = /^(?:move|put|bring|send|shift) (.+?) (?:to )?(?:(the (?:front|start|beginning|top)|first|up front)|(the (?:end|back|bottom)|last)|(before|in front of|after|behind) (.+)|(?:to |into )?(?:place|position|spot) (\d+))$/.exec(text)) {
    const all = which(m[1]); if (!all) return null; if (m[2]) return { do: "move", pages: all, to: 0 }; if (m[3]) return { do: "move", pages: all, to: count }; if (m[6]) return { do: "move", pages: all, to: Number(m[6]) > count ? -1 : Number(m[6]) - 1 + (all[0] < Number(m[6]) - 1 ? 1 : 0) }; const by = pagesIn(m[5], count); return by ? { do: "move", pages: all, to: by.length === 1 ? by[0] + (/after|behind/.test(m[4]) ? 1 : 0) : -1 } : null;
  }
  if (m = /^(?:swap|switch)(?: around)? (?:pages? )?(\d+|[a-z]+) (?:and|with) (?:pages? )?(\d+|[a-z]+)(?: pages?| around)?$/.exec(text)) { const a = number(m[1]) - 1, b = number(m[2]) - 1; if (Number.isInteger(a) && Number.isInteger(b)) return a >= 0 && b >= 0 && a < count && b < count && a !== b ? { do: "swap", pages: [Math.min(a, b), Math.max(a, b)] } : { do: "swap", pages: [] }; }
  if (/^(?:reverse|flip|turn around) (?:the )?(?:order|pages|order of (?:the|all) pages)$/.test(text)) return { do: "reverse" };
  return null;
}
/** How a scan looks. */
export function scanLook(content) {
  const text = tidy(content).toLowerCase(), to = /^(?:make|turn|do|have|show|put|change)(?: (?:it|this|that|them|the (?:page|paper|scan)|this page))?(?: look)? (?:in(?:to)? |to )?(.+)$|^(?:in )?(.+)$/.exec(text), word = to?.[1] ?? to?.[2] ?? "";
  return /^(?:black (?:and|&|n) white|gr[ae]y(?: ?scale)?|b ?& ?w)$/.test(word) ? "gray" : /^(?:clean(?:er)?(?: paper| it| up)?|clean it up|white(?:r)?(?: paper)?|brighter|sharper|easier to read)$/.test(word) || /^clean (?:it|this|that)(?: up)?$/.test(text) ? "clean" : /^(?:(?:like|as) (?:in )?(?:the|a) photo|(?:in |full )?colou?r(?: again)?|the way it was|original)$/.test(word) ? "photo" : null;
}
export const scanExtra = content => /^(?:straighten (?:it|the page|this)|(?:fix|change|move|adjust|set|correct) (?:the )?(?:edges|corners)|crop (?:it|the page|this))$/.test(tidy(content).toLowerCase()) ? "edges" : null;

const BACK = { white: "(?:snow ?)?white", cream: "cream|beige|ivory", blush: "rose|pink", sage: "(?:light )?green", sky: "(?:light )?blue", night: "(?:dark|night|navy) ?blue|navy", black: "(?:deep )?black|dark", soft: "blurred|blurry|blur|soft" };
const COLOR = "(?:(?:snow|light|dark|deep|night|navy) ?)?[a-z]+";
/** @param backs the colors the page has, by their ids  @returns {{do: string, value?: unknown}[] | {do: string, value?: unknown} | null} */
export function collageNext(content, { backs = [], gap = 2, round = 2, words = "" } = {}) {
  const text = tidy(content).toLowerCase(); if (!text || text.length > 120) return null; let m;
  if (SAVE.test(text)) return { do: "save" }; if (UNDO.test(text)) return { do: "undo" }; if (/^(?:start over|start again|begin again|a new one)$/.test(text)) return { do: "over" }; if (ADD("photos?|pictures?|images?|pics?|one").test(text)) return { do: "add" };
  if (/^(?:mix|shuffle|rearrange)(?: (?:them|it|the (?:photos|pictures)))?(?: up)?$|^(?:change|switch) the order(?: of (?:the )?(?:photos|pictures))?$/.test(text)) return { do: "mix" };
  if (/^(?:(?:try |show me |use |give me |another |a |an |the |different |other |next |new )+|(?:change|switch) (?:the )?)(?:layout|arrangement|order)$|^(?:arrange|lay) (?:them|it) (?:out )?differently$/.test(text)) return { do: "layout" };
  if (m = /^(?:make (?:it|this|that|the collage)|turn it(?: into)?|in|as)(?: (?:a|an|the))? ?(square|wide|landscape|horizontal|tall|portrait|vertical|upright|story|phone wallpaper)(?: (?:format|shape|picture|one))?$|^(square|landscape|portrait|wide|tall)(?: (?:format|shape))?$/.exec(text)) { const to = m[1] ?? m[2]; return { do: "shape", value: to === "square" ? "square" : /wide|landscape|horizontal/.test(to) ? "wide" : /story|wallpaper/.test(to) ? "story" : "post" }; }
  if (m = /^(?:write|put|add) (?:the (?:words?|text|title|caption) )?["“']?(.{1,60}?)["”']? (?:under|below|on|underneath|at the bottom of|to) (?:it|them|(?:my|the) (?:collage|photos?|pictures?))$|^(?:add|put|write) (?:a |the )?(?:title|caption|text|words?)[: ]+["“']?(.{1,60}?)["”']?$/i.exec(tidy(content))) { const said = m[1] ?? m[2]; if (!/^(?:an?|some|another|more) (?:\w+ )?(?:border|frame|photo|picture|color|colour)s?$|border|frame/i.test(said)) return { do: "words", value: said.replace(/^./, one => one.toUpperCase()) }; }
  if (words && /^(?:remove|delete|take (?:out|off|away)) the (?:words?|text|title|caption)$/.test(text)) return { do: "words", value: "" };
  if (m = new RegExp(`^(?:(?:add|put|give|make|use|with)(?: (?:it|them|on|in))? )?(?:an? |the |some )?(?:(${COLOR}) )?(?:borders?|frames?|lines?|space|gaps?)(?: (?:around|between|on|to) (?:it|them|the (?:photos|pictures)|each))?$`).exec(text)) { const back = id(m[1], backs); if (m[1] && !back && !/^(?:thick|thicker|wide|wider|big|bigger|more|larger|thin|thinner|small|smaller|less|narrow|narrower|no|without)$/.test(m[1])) return null; const less = /^(?:thin|thinner|small|smaller|less|narrow|narrower)$/.test(m[1] ?? ""), none = /^(?:no|without)$/.test(m[1] ?? ""); return [{ do: "gap", value: none ? 0 : less ? Math.max(.5, gap / 2) : Math.min(8, Math.max(3.5, gap + 1.5)) }, ...(back ? [{ do: "back", value: back }] : [])]; }
  if (/^(?:remove|no|without|take (?:off|away)|get rid of)(?: the| any)? (?:borders?|frames?|lines?|gaps?|space)$/.test(text)) return { do: "gap", value: 0 };
  if (/^(?:make |with |give (?:it|them) )?(?:the )?(?:round(?:er|ed)?(?: the)? corners?|corners? round(?:er|ed)?)$|^round (?:the|off the) corners$/.test(text)) return { do: "round", value: Math.min(16, round + 6) }; if (/^(?:make |with )?(?:the )?(?:square|sharp|straight) corners$/.test(text)) return { do: "round", value: 0 };
  if (m = new RegExp(`^(?:make|change|turn|set|use|with)(?: (?:the )?(?:background|back ?ground color|color|colour|it))?(?: behind (?:it|them|the photos))?(?: to| in(?:to)?| as)? ?(?:an? )?(${COLOR})(?: (?:background|behind (?:it|them|the photos)))?$`).exec(text)) { const back = id(m[1], backs); if (back) return { do: "back", value: back }; }
  return null;
}
const id = (word, backs) => word ? backs.find(each => each === word) ?? backs.find(each => new RegExp(`^(?:${BACK[each] ?? each})$`).test(word)) ?? null : null;

const ON_IT = "(?:the |my |your |those )?(words?|text|writing|captions?|titles?|messages?|letters|lettering|date|time ?stamp|date ?stamp)", TO_IT = `(?:${ON_IT}|it|them|that)`, OFF = "(?: (?:off|from|on)(?: (?:it|this|(?:the|my) (?:photo|picture)))?)?";
/**
 * PHOTO-WORDS-1: what is said of the words on the photo. "Make it bigger" is
 * about them while there are some, because the photo itself can't be larger.
 * @param words whether there are words on the photo in sight
 */
export function wordsNext(content, words = false) {
  const said = tidy(content), [rest, more] = withoutTail(said), on = form => new RegExp(`^${form}$`, "i"); let m;
  // "Make the text bigger" is about her own letters, as long as nothing was written on the photo.
  if (!words && /\b(?:text|writing|letters|lettering|messages?)\b/i.test(said) && !/\b(?:photo|picture)\b/i.test(said)) return null;
  const dated = word => /date|stamp/i.test(word) ? "date" : "text";
  // "Remove the date from my photo" is about the file, as long as nothing was written on it.
  const file = !words && /photo|picture/i.test(said);
  if (!file) if (m = on(`(?:remove|delete|take (?:off|away|out)|get rid of|clear|erase|drop) ${ON_IT}${OFF}`).exec(said) ?? on(`take ${ON_IT} (?:off|away|out)(?: (?:of )?(?:it|this|(?:the|my) (?:photo|picture)))?`).exec(said) ?? on("no (words|text|date)").exec(said)) return { off: dated(m[1]) };
  if (m = on(`(?:change|set|correct) ${ON_IT} to ["“]?(.+?)["”]?`).exec(said)) { const ink = withoutTail(`x in ${m[2]}`)[1]; if (ink.ink) return { ink: ink.ink }; return /^today(?:'s date)?$/i.test(m[2]) ? { today: true } : dated(m[1]) === "date" ? { day: m[2] } : { text: m[2] }; }
  if (m = on(`(?:make|change|turn|set) (?:the )?colou?r of ${TO_IT} (?:to )?([a-z]+)`).exec(said)) { const { ink } = withoutTail(`x in ${m[2]}`)[1]; if (ink && (m[1] || words)) return { ink }; }
  if (m = on(`(?:(?:it|${ON_IT}) should (?:say|read)|make (?:it|${ON_IT}) say|write:?) ["“](.+?)["”]`).exec(said) ?? on(`(?:it|${ON_IT}) should (?:say|read):? (.+)`).exec(said)) return { text: m.at(-1) };
  if (m = on(`(?:make )?${TO_IT} (?:a (?:bit|little) |a lot |much |even |still )?(bigger|larger|smaller)|(bigger|larger|smaller) (?:words|text|letters|writing)`).exec(said)) return m[1] || m[3] || words ? { size: /small/i.test(m[2] ?? m[3]) ? "smaller" : "bigger" } : null;
  if (words && /^(?:at|in|on|to) /i.test(said)) { const [left, where] = withoutTail(`it ${said}`); if (left === "it") return where; }
  // "Turn it to the left" turns the photo.
  if (Object.keys(more).length && (m = on(`(?:(?:move|put|place|set|drag|shift|have|show|write|(make|change|turn)) )?${TO_IT}`).exec(rest)) && !(m[1] && more.at)) return m[2] || words ? more : null;
  if (m = on(`(?:make|turn|change|color|colour) ${TO_IT} ([a-z]+)`).exec(said)) { const { ink } = withoutTail(`x in ${m[2]}`)[1]; if (ink && (m[1] || words)) return { ink }; }
  return null;
}
const MUCH = "(?:(?:even|still|just|a (?:bit|little|touch)|much|a lot|some|way|slightly|make it|give it|it's|it is|it looks|add) )*", UP = "(?:more|stronger|too little|not enough)", DOWN = "(?:less|weaker|softer|too much)", of = words => new RegExp(`^${MUCH}${words}$`);
/** PHOTO-COLOR-1: "more contrast", "a bit warmer", "too yellow", each about the photo in sight. */
const TONE_WORDS = [[of(`${UP} (?:light|brightness)`), { light: 20 }], [of(`(?:${DOWN} (?:light|brightness)|less bright)`), { light: -20 }], [of(`${UP} contrast`), { contrast: 20 }], [of(`${DOWN} contrast`), { contrast: -20 }], [of(`(?:${UP} (?:colou?rs?|saturation)|more (?:colou?rful|vivid|vibrant|saturated))`), { color: 30 }], [of(`(?:${DOWN} (?:colou?rs?|saturation)|(?:less|too) (?:colou?rful|vivid|vibrant|saturated))`), { color: -30 }],
  [of("(?:warmer|less (?:blue|cold)|too (?:blue|cold|cool))"), { warm: 20 }], [of("(?:cooler|colder|less (?:yellow|orange|warm)|too (?:yellow|orange|warm))"), { warm: -20 }], [/^(?:(?:in|like|as|to) )?(?:an? )?(?:old(?:[- ]fashioned)?(?: (?:photo|look))+|old[- ]fashioned|sepia|vintage|retro)$/, { old: true }],
  [/^(?:(?:take|remove|drop|turn) (?:off )?(?:the |that |this )?(?:filter|effect|old look|sepia)(?: (?:off|away))?|no filter|(?:make it |back to |with )?(?:the |its )?(?:normal|original|real|natural|true) colou?rs?(?: (?:again|back))?)$/, { plain: true }], [/^(?:add|use|try|apply|put on)(?: on)? (?:an? |some |another )(?:filters?|effects?)$/, { tune: "look" }]];
/** "Make the colors pop" is about the photo in sight. */
const ofIt = said => said.replace(/\b(?:the |its )?(colou?rs?|contrast|brightness|saturation|lighting|light|exposure|white balance)(?! (?:of|in|on|to|from)\b)(?=$| )/i, "the $1 of it");
const LESS = /^(?:(?:that's|that is|that was|it's|it is) )?(?:a (?:bit|little) |way |far |much )?too (?:much|strong|intense)$|^(?:just )?(?:a (?:bit|little|touch) )?(?:less|weaker|softer)(?: of (?:it|that))?$|^not (?:so|that|quite so|as) (?:much|strong)$|^(?:tone it down|dial it back|half (?:of that|as much))(?: a (?:bit|little))?$/, MORE = /^(?:just )?(?:(?:even|still|a (?:bit|little|touch)) )*(?:more|stronger)(?: of (?:it|that|the same))?$|^(?:(?:that's |it's )?not (?:strong )?enough)$/;
/** What is said of the photo on the page. @param words whether there are words on it  @param toned whether its light or colors were changed last  @returns {{fix: object} | {cut: string} | {hide: object} | {press: "save"|"undo"|"over"|"next"|"before"|"more"|"less"} | null} */
export function photoNext(content, { region = "", many = false, words = false, toned = false } = {}) {
  const text = tidy(content).toLowerCase(); if (!text || text.length > 160) return null;
  const about = wordsNext(content, words); if (about) return { fix: { words: about } };
  if (SAVE.test(text)) return { press: "save" }; if (UNDO.test(text)) return { press: "undo" }; if (/^(?:start over|start again|begin again|the original(?: again| back)?|back to the original|reset(?: it)?)$/.test(text)) return { press: "over" };
  if (many && /^(?:the )?next(?: (?:one|photo|picture))?$/.test(text)) return { press: "next" }; if (many && /^(?:the )?(?:previous|last|one before)(?: (?:one|photo|picture))?$/.test(text)) return { press: "before" };
  if (/^(?:(?:even|still|a (?:bit|little)|much) )*(?:brighter|lighter|too dark)(?: (?:still|a (?:bit|little)))?$/.test(text)) return { fix: { light: 20 } }; if (/^(?:(?:even|still|a (?:bit|little)|much) )*(?:darker|too (?:bright|light))$/.test(text)) return { fix: { light: -20 } };
  if (/^(?:(?:make it|put it|back|turn it) )*(?:back )?(?:in|to|in to|into)? ?(?:full )?colou?r(?: again)?$/.test(text)) return { fix: { gray: false } }; if (/^(?:in )?black and white$/.test(text)) return { fix: { gray: true } }; if (/^(?:a |to a |in a )?square$/.test(text)) return { fix: { crop: true, shape: "1:1" } };
  if (toned && LESS.test(text)) return { press: "less" }; if (toned && MORE.test(text)) return { press: "more" }; for (const [form, wish] of TONE_WORDS) if (form.test(text)) return { fix: { ...wish } };
  if (/^(?:turn|rotate) (?:it )?(?:again|once more|back)$/.test(text)) return { fix: { turn: / back$/.test(text) ? 3 : 1 } };
  const said = tidy(content), hide = parseFaceRequest(said, { photo: true }); if (hide) return { hide }; const cut = parseCutRequest(said, { photo: true }); if (cut) return { cut: cut.behind }; const fix = parseFixRequest(said, { photo: true, next: true, region }) ?? parseFixRequest(ofIt(said), { photo: true, next: true, region }); return fix && !fix.many ? { fix } : null;
}
/** What she says when it is done to the photo in sight. */
export function photoSaid(fix) {
  if (fix.trim) return `I took ${fix.half ? "half" : "a strip"} off ${{ left: "the left", right: "the right", top: "the top", bottom: "the bottom" }[fix.trim]}. Say “a bit more off ${{ left: "the left", right: "the right", top: "the top", bottom: "the bottom" }[fix.trim]}”, or drag the frame.`;
  if (fix.passport) return `It has the passport shape now, ${fix.passport}. Put the face in the middle, and check what your office asks for.`; if (fix.clean) return "What you save here has no place, date or camera in it."; if (fix.lean) return "Move Straighten until it stands straight.";
  if (fix.under) return `It is ${fix.under < 1e6 ? `under ${Math.round(fix.under / 1e3)} KB` : `under ${fix.under / 1e6} MB`} when you save it.`; if (fix.size) return "It has that size when you save it."; if (fix.type) return `It is saved as a ${fix.type === "png" ? "PNG" : "JPEG"}.`;
  if (fix.words) { const { off, at, size, ink } = fix.words, text = fix.words.day ?? fix.words.text; return off ? off === "date" ? "The date is off." : "The words are off." : text ? `It says “${text}” now. Drag it where you want it.` : text === "" ? "Write your words beside the photo, and they appear on it." : at ? "Moved." : size ? `The words are ${/small/.test(size) ? "smaller" : "bigger"} now.` : ink ? `The words are ${ink} now.` : "Done."; }
  if (fix.shape === "round") return "It is round now. Move the circle to where you want it."; if (fix.shape) return fix.shape === "1:1" ? "It is square now. Move the frame to where you want it." : `It is cut to ${fix.shape} now. Move the frame to where you want it.`; if (fix.crop) return "Drag the corners to keep only a part.";
  if (fix.old) return "It looks like an old photo now."; if (fix.plain) return "It has its own light and colors again."; if (fix.tune) return fix.tune === "look" ? "Try Improve, Black and white or Old photo." : "Move the slider until it looks right.";
  if (fix.contrast) return fix.contrast > 0 ? "It has more contrast now." : "It has less contrast now."; if (fix.color) return fix.color > 0 ? "Its colors are stronger now." : "Its colors are softer now."; if (fix.warm) return fix.warm > 0 ? "Its colors are warmer now." : "Its colors are cooler now.";
  return fix.turn ? "Turned." : fix.mirror ? "Mirrored." : fix.light > 0 ? "It is brighter now." : fix.light < 0 ? "It is darker now." : fix.gray ? "It is black and white now." : fix.gray === false ? "It has its colors back." : "Done.";
}
