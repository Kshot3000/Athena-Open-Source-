/**
 * PHOTO-FIX-1: when somebody wants a photo cropped, turned, straightened,
 * brightened, made smaller or saved as another kind, and what she says. Pure
 * words, no DOM. Whole sentences only, and a photo must be named, unless one
 * is attached to the chat: "turn it around" may be about anything.
 * PHOTO-MANY-1: "my photos" and "all of them at once" are for many of them.
 * PHOTO-WORDS-1: "put the date on my photo", "write Happy Birthday on it".
 * PHOTO-COLOR-1: "fix my photo", "make the colors pop", "it looks washed out".
 */
import { RegExp } from "./kept-pattern.mjs";
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need| have)(?: you)? to |help me (?:to )?|let's |let me |(?:how (?:do|can|would) i|is there a way to) |please )+/i;
const END = /(?:[,\s]+(?:(?:all )?at (?:once|the same time)|in (?:one go|bulk|a batch)|please|thanks|thank you|athena|for me|for us|on my (?:phone|pc|computer)|a (?:bit|little)(?: bit)?|slightly))*[.?!\s]*$/i;
const COUNT = "\\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|several|multiple|many|both|all|a few|a bunch of|a lot of|lots of|a couple of|a batch of";
const NAMED = `(?:(?:(?:all|both|some|one) (?:of )?(?:the|my|our|these|those) (?:(?:${COUNT}) )?|(?:the|my|our|these|those) (?:${COUNT}) |(?:${COUNT}) )|(?:a|an|the|my|our|this|that|these|those|some|his|her|their) )?(?:(?!and\\b|or\\b|into\\b|of\\b)\\w+ )?(?:photos?|pictures?|pics?|images?|selfies?|portraits?|snapshots?|screenshots?)`, HERE = "(?:it|this|that|this one)";
const KIND = "(jpe?gs?|pngs?)(?: (?:file|photo|picture|image|format))?", GRAY = "(?:black (?:and|&|n) white|b ?& ?w|gr[ae]y ?scale|gr[ae]y|monochrome)";
const RIGHT = "(?: (?:to the )?right| clockwise| (?:by )?90(?: ?degrees|°)?(?: (?:clockwise|(?:to the )?right))?| sideways)", LEFT = "(?: (?:to the )?left| (?:counter|anti)[- ]?clockwise| (?:by )?90(?: ?degrees|°)? (?:(?:counter|anti)[- ]?clockwise|(?:to the )?left)| (?:by )?270(?: ?degrees|°)?)", ROUND = "(?: upside ?down| around| (?:by )?180(?: ?degrees|°)?| (?:the )?right (?:way|side) up)";
// Why it has to be smaller may follow: "for email", "so I can send them".
const WHY = "(?:,? (?:for|to|so(?: that)? (?:i|we) can|before i|enough (?:for|to)) (?:an? |the |my )?(?:e-?mail(?:ing)?|send(?:ing)?|upload(?:ing)?|attach(?:ing)?|text(?:ing)?|post(?:ing)?|whats ?app|the web|web|website|web ?site)(?: (?:it|them|by e-?mail|to .{2,30}|online|on .{2,30}|page))?)?";
const NUMBER = "(\\d{1,2}(?:[ ,]?\\d{3})|\\d{2,4})", PX = "(?: ?(?:px|pixels?))";
const whole = text => Number(text.replace(/[ ,]/g, ""));
const kindOf = word => /^p/i.test(word) ? "png" : "jpg";
const bytes = (number, unit) => Math.round(Number(number.replace(",", ".")) * (/^k/i.test(unit) ? 1e3 : 1e6));
/** "a square", "16:9", "4x6", "8 by 10": the shape, or null. */
function shapeIn(words) {
  if (/\b(?:square|profile (?:photo|picture|pic)|avatar)\b/i.test(words)) return "1:1";
  if (/\b(?:wide ?screen)\b/i.test(words)) return "16:9";
  const [, a, b] = /\b(\d{1,2}) ?(?::|x|×|by) ?(\d{1,2})\b/i.exec(words) ?? []; if (!(a > 0 && b > 0)) return null;
  const [long, short] = [Math.max(a, b), Math.min(a, b)], same = ["1:1", "4:3", "3:2", "16:9"].find(shape => { const [x, y] = shape.split(":"); return x * short === y * long; });
  return long / short > 4 ? null : same ?? `${long}:${short}`;
}
const HIDDEN = "(?:gps|location|place|address|meta ?data|exif|camera|date|time|hidden|personal)(?: (?:data|info|information|details|tags?|stamps?|coordinates))?";
const OFFICIAL = "(?:passport|visa|id)(?:[- ]sized?)?(?: (?:photos?|pictures?|pics?|size|format|shape|card|application))*";
const SHAPE = "(?:a |an )?(?:square|wide ?screen|profile (?:photo|picture|pic)|avatar|\\d{1,2} ?(?::|x|×|by) ?\\d{1,2})(?: (?:inches|shape|format|ratio|print|photo|picture))?";

/** The usual passport picture where the owner lives: always standing up, width before height. */
const PASSPORT = { US: ["1:1", "2 × 2 in"], CA: ["5:7", "50 × 70 mm"], CN: ["33:48", "33 × 48 mm"] };
export const passportShape = region => PASSPORT[/-([A-Z]{2})\b/.exec(String(region ?? ""))?.[1]] ?? ["35:45", "35 × 45 mm"];
/** "My photos", "10 pictures", "in bulk". */
const MANY = /\b(?:(?:photos|pictures|pics|images|selfies|portraits|snapshots|screenshots)\b(?! (?:editor|cropper|resizer))|(?:pngs|jpe?gs|webps|(?:png|jpe?g|webp) files) (?:in)?(?:to|as)\b)/i, BULK = /^(?:batch|bulk|mass)[- ](?=\w+ )/i;

const AMOUNT = "(?:(?:way|much|far|a (?:bit|little)|so|very|really|pretty|quite|kind of|kinda|all|just|too) )*", LOOKS = "(?:'s| is| are|(?: just| all)? looks?| came out| turned out|'re| seems?)", AT = "(?:of|in|on|to|for)";
const PALE = "(?:dull|flat|faded|washed[- ]?out|pale|drab|hazy|lifeless|bland|underexposed|overexposed|badly lit|poorly lit)", LIGHTING = "(?:light(?:ing)?|colou?rs?|exposure|white balance|tones?|brightness|contrast)";
const OLDEN = "(?:old(?:[- ](?:fashioned|timey|school|style|time|looking))?|vintage|retro|antique|aged|sepia|nostalgic)", EFFECT = "(?:filter|effect|look|tone|style|tint)";
const SLIDERS = [[/bright|light|expos/i, "light"], [/contrast/i, "contrast"], [/warm|temperature|balance/i, "warm"], [/./, "color"]];

const CIRCLE = { crop: true, shape: "round" };
/** What is said of a photo (P stands for it), and what it asks for. */
const forms = P => [
  [`(?:crop|trim) ${P}(?: down)?`, () => ({ crop: true })], [`(?:crop|trim|cut|make|turn) ${P} (?:down )?(?:(?:in)?to |as )?(${SHAPE})`, ([, words]) => { const shape = shapeIn(words); return shape && { crop: true, shape }; }],
  [`(?:cut|trim|crop) (?:off )?(?:the |some )?(?:edges?|sides?|borders?|top|bottom)(?: off)?(?: of| off| from| on)? ${P}`, () => ({ crop: true })],
  [`(?:rotate|turn)(?: around)? ${P}${ROUND}`, () => ({ turn: 2 })], [`(?:rotate|turn) ${P}${LEFT}`, () => ({ turn: 3 })], [`rotate ${P}${RIGHT}?|turn ${P}${RIGHT}`, () => ({ turn: 1 })], [`flip ${P}(?: upside ?down| over)`, () => ({ turn: 2 })],
  [`flip ${P} vertically`, () => ({ turn: 2, mirror: true })], [`(?:flip|mirror) ${P}(?: horizontally| sideways| left to right| around)?`, () => ({ mirror: true })],
  [`${P}(?:'s| is| came out) upside ?down`, () => ({ turn: 2 })], [`${P}(?:'s| is| came out) sideways|(?:rotate|turn) ${P}`, () => ({ turn: 1 })],
  [`(?:straighten|level)(?: out| up)? ${P}(?: out| up)?|make ${P} straight|${P}(?:'s| is) (?:crooked|tilted|not straight|slanted)`, () => ({ lean: true })],
  [`(?:resize|scale|shrink|reduce|make|change|set) ${P} (?:down )?(?:to )?(?:be )?${NUMBER}${PX}?(?: wide)? ?(?:x|×|by) ?${NUMBER}${PX}?(?: high| tall)?`, ([, a, b]) => sized(whole(a), whole(b))],
  [`(?:resize|scale|shrink|reduce|make|change|set) ${P} (?:down )?(?:to )?(?:be )?${NUMBER}${PX}? (wide|high|tall|in width|in height)`, ([, n, way]) => ({ size: /wide|width/i.test(way) ? { wide: whole(n) } : { high: whole(n) } })],
  [`(?:resize|scale|shrink|reduce|make|change|set) ${P} (?:down )?(?:to )?(?:be )?${NUMBER}${PX}`, ([, n]) => ({ size: { long: whole(n) } })],
  [`(?:compress|shrink|reduce|resize|make|get|squeeze) ${P} (?:down )?(?:to )?(?:be )?(?:under |below |less than |smaller than |at most |max(?:imum)? )?(\\d{1,4}(?:[.,]\\d+)?) ?(kb|mb|kilobytes?|megabytes?|megs?)`, ([, n, unit]) => { const under = bytes(n, unit); return under >= 2e4 && { under }; }],
  [`(?:compress|shrink|resize|downsize|squeeze|reduce) ${P}(?: down)?${WHY}|(?:make|get) ${P} (?:smaller|small)${WHY}|make ${P} take (?:up )?less space|(?:reduce|shrink|lower|decrease) (?:the )?(?:file )?sizes? of ${P}${WHY}|(?:reduce|shrink|lower|decrease) ${P} (?:file )?size${WHY}|scale ${P} down|scale down ${P}|${P} (?:is|are) (?:way |much |a (?:bit|little) )?too (?:big|large)${WHY}`, () => ({ under: 1e6 })],
  [`(?:make|turn|change|convert) ${P} (?:in)?(?:to )?(?:a )?${GRAY}(?: (?:photo|picture|image))?|(?:remove|take) the colou?rs? (?:from|out of) ${P}`, () => ({ gray: true })],
  [`(?:put|add|apply|use) (?:an? |the )?${GRAY} ${EFFECT} (?:on|onto|to|over) ${P}`, () => ({ gray: true })],
  [`(?:brighten|lighten)(?: up)? ${P}(?: up)?|make ${P} (?:look )?(?:brighter|lighter|less dark)|${P}${LOOKS}(?: a (?:bit|little))? (?:too|so|very|really|way too|much too) (?:dark|dim)|(?:increase|raise|turn up|boost|add) (?:the |more |some )?(?:brightness|light|exposure) ${AT} ${P}`, () => ({ light: 25 })],
  [`darken ${P}|make ${P} (?:look )?(?:darker|less bright)|${P}${LOOKS}(?: a (?:bit|little))? (?:too|so|way too|much too) (?:bright|light)|(?:reduce|lower|decrease|turn down) the (?:brightness|light|exposure) ${AT} ${P}`, () => ({ light: -20 })],
  [`(?:increase|raise|boost|turn up|add|improve|enhance) (?:the |more |some )?contrast ${AT} ${P}|(?:give|add) ${P} more contrast|make ${P} (?:more contrasty|punchier)|${P}${LOOKS} ${AMOUNT}low contrast|${P} (?:has|have) (?:too little|no|not enough) contrast`, () => ({ contrast: 25 })],
  [`(?:reduce|lower|decrease|turn down|soften) the contrast ${AT} ${P}|(?:give|make) ${P} less contrast(?:y)?|${P} (?:has|have) too much contrast`, () => ({ contrast: -25 })],
  [`(?:make|let) (?:the )?colou?rs? ${AT} ${P} (?:more )?(?:pop|stand out|stronger|brighter|richer|deeper|livelier|vivid|vibrant|intense|saturated|colou?rful)(?: more| out)?|make ${P} (?:look )?(?:more )?(?:pop|vivid|vibrant|saturated|colou?rful)(?: more)?|(?:boost|increase|raise|turn up|intensify|strengthen|bring out|pump up|enhance) the (?:colou?rs?|saturation|vibrancy|vibrance) ${AT} ${P}|saturate ${P}|add more colou?r to ${P}|give ${P} more colou?r`, () => ({ color: 35 })],
  [`(?:tone down|mute|soften|reduce|lower|decrease|turn down) the (?:colou?rs?|saturation) ${AT} ${P}|desaturate ${P}|make ${P} less (?:colou?rful|saturated|vivid)|make the colou?rs? ${AT} ${P} (?:softer|weaker|paler|less (?:strong|vivid|bright|intense))|${P}${LOOKS} (?:way |a (?:bit|little) )?too (?:colou?rful|saturated|vivid)`, () => ({ color: -30 })],
  [`warm(?: up)? ${P}(?: up)?|make ${P} (?:look )?warmer|make the colou?rs? ${AT} ${P} warmer|${P}${LOOKS} (?:way |a (?:bit|little) )?too (?:blue|bluish|cold|cool)|make ${P} (?:look )?less (?:blue|cold)`, () => ({ warm: 25 })],
  [`cool(?: down)? ${P}(?: down)?|make ${P} (?:look )?(?:cooler|colder)|make the colou?rs? ${AT} ${P} (?:cooler|colder)|${P}${LOOKS} (?:way |a (?:bit|little) )?too (?:yellow|yellowish|orange|warm)|make ${P} (?:look )?less (?:yellow|orange|warm)`, () => ({ warm: -25 })],
  [`(?:make|turn|change|convert) ${P} (?:look )?(?:like )?(?:in(?:to)? |to )?(?:an? |something )?(?:it(?:'s| is| was) )?(?:${OLDEN}|(?:from |taken in )?the (?:past|old days|\\d{4}s|\\d0s))(?: (?:photo|picture|${EFFECT}))?|(?:put|add|apply|use|give) (?:an? |the |some )?${OLDEN}(?: ${EFFECT})? (?:on|onto|to|over) ${P}|give ${P} (?:an? )?${OLDEN} ${EFFECT}`, () => ({ old: true })],
  [`(?:put|add|apply|use|try) (?:an? |some |the |another )?(?:(?:nice|cool|pretty|good|photo|colou?r|instagram) )?(?:filters?|effects?) (?:on|onto|to|over) ${P}|filter ${P}`, () => ({ tune: "look" })],
  [`(?:enhance|improve|fix|retouch|touch up|correct|auto[- ]?(?:fix|enhance|correct|adjust))(?: up)? ${P}(?: up| automatically)?|make ${P} (?:look )?(?:much |a lot )?(?:better|nicer|nice|good|great|beautiful|amazing|professional)|${P}${LOOKS} ${AMOUNT}(?:(?:dark|${PALE}),? and (?:too )?(?:dark|${PALE})|${PALE})|(?:fix|improve|correct|enhance) (?:the )?${LIGHTING}(?: (?:and|&) (?:the )?${LIGHTING})? ${AT} ${P}`, () => ({ better: true })],
  [`(?:adjust|change|edit|set|control|play with) (?:the )?(brightness|light(?:ing)?|exposure|contrast|colou?rs?|saturation|warmth|(?:colou?r )?temperature|white balance|tones?)(?: (?:and|&) (?:the )?${LIGHTING})? ${AT} ${P}`, ([, what]) => ({ tune: SLIDERS.find(([words]) => words.test(what))[1] })],
  [`(?:convert|change|turn|make|save|export) ${P} (?:in)?(?:to |as )?(?:an? )?${KIND}`, ([, kind]) => ({ type: kindOf(kind) })],
  // Whatever is saved here is drawn anew, so nothing hidden in the file goes along.
  [`(?:remove|delete|strip|take|get rid of|clear|erase|wipe|clean)(?: out| off)? (?:the |all (?:the )?|any |my )?${HIDDEN}(?:,? (?:and|or) (?:the )?${HIDDEN})* (?:from|out of|off(?: of)?|in|on|of) ${P}${WHY}|strip ${P} of (?:the |all )?${HIDDEN}`, () => ({ clean: true })],
  [`(?:crop|cut|trim|make|turn|resize|convert|change|prepare|use|get) ${P} (?:down )?(?:in)?(?:to |as |for )?(?:an? |my |the )?${OFFICIAL}`, () => ({ crop: true, passport: true })],
  [`(?:crop|cut|trim|make|turn|shape) ${P} (?:out )?(?:(?:in)?to |in |as )?(?:an? )?(?:perfect )?(?:round|circle|circular|oval)(?: (?:shape|frame|photo|picture))?`, () => ({ ...CIRCLE })], [`(?:cut|crop|make) (?:an? )?(?:circle|round (?:photo|picture|cut ?out)) (?:out of|from|of|in) ${P}`, () => ({ ...CIRCLE })],
  [`(?:put|add|insert|place|stick) (?:the |an? |my |our |some )?(?:\\p{L}+ )?(?:logos?|stickers?) (?:on|onto|to|in|into|over|under) ${P}`, () => ({ cannot: "logo" })],
  [`(?:turn|make|convert|change) ${P} (?:look )?(?:(?:in)?to |like |as )?(?:an? |the )?(?:\\p{L}+ )?(?:cartoons?|paintings?|drawings?|sketch(?:es)?|anime|comics?|caricatures?|line art|pixel art|watercolou?rs?)(?: (?:style|character|version))?|cartooni[sz]e ${P}`, () => ({ cannot: "redraw" })],
  [`${P} (?:needs?|could use|wants?|has too little) (?:some |a (?:bit|little) )?(?:more )?(light|brightness|contrast|colou?r|warmth)`, ([, what]) => ({ light: { light: 25 }, contrast: { contrast: 25 }, color: { color: 35 }, warm: { warm: 25 } })[SLIDERS.find(([words]) => words.test(what))[1]]],
  // What this page cannot do is said, before her model promises it.
  [`(?:sharpen|unblur|deblur|de-blur|upscale|enlarge|colou?ri[sz]e|animate) ${P}|make ${P} (?:bigger|larger|sharper|clearer|less (?:blurry|fuzzy|grainy)|(?:in )?(?:hd|high(?:er)? (?:resolution|quality|res)))|${P} (?:is|are|came out) (?:too |so |all )?(?:blurry|fuzzy|grainy|out of focus)|(?:increase|improve|raise) the (?:resolution|quality|sharpness) of ${P}|(?:remove|fix|get rid of|take out) (?:the |my |our )?red[- ]?eyes? (?:from|in|on|out of) ${P}`, () => ({ cannot: true })],
];
function sized(wide, high) {
  if (Math.max(wide, high) / Math.min(wide, high) > 4) return null;
  // Eight hundred by six hundred is a shape and a size at once.
  let a = wide, b = high; while (b) [a, b] = [b, a % b]; const x = wide / a, y = high / a, shape = shapeIn(`${x}:${y}`) ?? `${Math.max(x, y)}:${Math.min(x, y)}`;
  return { crop: true, shape, size: { long: Math.max(wide, high) } };
}
const made = P => forms(P).map(([words, wish]) => [new RegExp(`^(?:${words})$`, "iu"), wish]);
const ASKS = [...made(NAMED),
  [new RegExp(`^(?:convert|change|turn|save) (?:an? |the |my |this |that |these |all (?:of )?(?:(?:the|my|these) )?)?(?:jpe?gs?|pngs?|webps?)(?: (?:files?|photos?|pictures?|images?))? (?:in)?(?:to |as )(?:an? )?${KIND}$`, "i"), ([, kind]) => ({ type: kindOf(kind) })], [/^(?:png|webp) to jpe?g(?: converter)?$/i, () => ({ type: "jpg" })], [/^(?:jpe?g|webp) to png(?: converter)?$/i, () => ({ type: "png" })],
  [new RegExp(`^(?:(?:make|create|prepare|crop|cut|get|i need|i want)(?: me)? )?(?:an? |my |some )?(?:passport|visa|id)(?:[- ]sized?)? (?:photos?|pictures?|pics?)(?: (?:maker|(?:from|out of|of|with) ${NAMED}))?$`, "iu"), () => ({ crop: true, passport: true })], [/^(?:remove|fix|get rid of|take out) (?:the |my )?red[- ]eyes?$/i, () => ({ cannot: true })],
  [new RegExp(`^(?:(?:make|create|cut|get|give)(?: me)? )?(?:an? |my )?(?:round|circular|circle) (?:\\w+ )?(?:photo|picture|pic|image|avatar)(?: (?:maker|cropper|(?:from|out of|of|with) ${NAMED}))?$`, "iu"), () => ({ ...CIRCLE })],
  [new RegExp(`^(?:edit|adjust) ${NAMED}$|^(?:(?:open|start|use) (?:the |your |a )?)?(?:photo|picture|image) (?:editor|cropper|resizer)$`, "iu"), () => ({ crop: true })]];
// PHOTO-WORDS-1: words or the date on the photo. Where, how large and in which color may follow.
const INK = { white: "white", black: "black", gold: "gold", golden: "gold", yellow: "gold", orange: "gold", red: "red", pink: "pink", purple: "pink", blue: "blue", green: "green" }, INKED = Object.keys(INK).join("|");
const PLACE = "(?:the |its )?(?:very )?(top|bottom|upper|lower|middle|cent(?:er|re)|left|right|corner)(?:[- ]?(?:hand[- ]?)?(left|right|middle|cent(?:er|re)))?(?:[- ]hand)?(?: (?:corner|side|edge))?";
const TAILS = [[new RegExp(`[ ,]+(?:at|in|on|to|near|along) ${PLACE}$`, "i"), ([, ...where]) => ({ at: placeOf(where) })], [new RegExp(`[ ,]+in (?:(big|large|huge|bold|small|tiny|little) )?(${INKED})(?: (?:letters?|text|ink|writing|words|colou?r|font))?$`, "i"), ([, size, ink]) => ({ ink: INK[ink.toLowerCase()], ...(size && { size: sizeOf(size) }) })], [/[ ,]+in (big|large|huge|bold|small|tiny|little) (?:letters?|text|writing|words|font)$/i, ([, size]) => ({ size: sizeOf(size) })]];
const OF = new RegExp(` (?:at|in|on|to) ${PLACE} of (?=(?:\\S+ ){0,3}(?:photo|pic|image|selfie|portrait|it$|this$)\\S*$)`, "i");
const sizeOf = word => /small|tiny|little/i.test(word) ? "small" : "big";
/** "bottom", "right": shares of the width and the height, null for what was not said. */
function placeOf(words) {
  const said = words.filter(Boolean).join(" ").toLowerCase(); if (/corner/.test(said)) return [1, 1];
  const x = /left/.test(said) ? 0 : /right/.test(said) ? 1 : /^(?:top|bottom|upper|lower|middle|cent)/.test(said) ? .5 : null, y = /top|upper/.test(said) ? 0 : /bottom|lower/.test(said) ? 1 : /middle|cent/.test(said) ? .5 : null; return [x, y];
}
/** Takes "at the top", "in red" and "in big letters" off the end. @returns {[string, {at?: number[], ink?: string, size?: string}]} */
export function withoutTail(text) {
  let rest = text; const more = {};
  for (let round = 0; round < 3; round++) for (const [form, read] of TAILS) { const hit = form.exec(rest); if (hit) { Object.assign(more, read(hit)); rest = rest.slice(0, hit.index); } }
  return [rest, more];
}
const TEXTY = "(?:own |small |little |short |nice |funny )*(?:texts?|words?|writing|lettering|captions?|names?|titles?|messages?|greetings?|quotes?|watermarks?|emojis?|something|anything)", ON = "(?:on|onto|on top of|to|in|into|over|under)", OVER = "(?:on|onto|on top of|over|under)", A = "(?:the |an? |my |our |some |its |their )?", QUOTED = "[\"“”](?<text>[^\"“”]+)[\"“”]|'(?<single>.+)'", SAYING = "(?:,? ?(?:that says|which says|saying|that reads|reading|with(?: the words)?)[: ]+| ?: ?| - )";
const wordsForms = P => [
  [`(?:put|add|write|stamp|print|type|insert|place|set) (?:in )?(?:(?<today>today's|todays|the current|current)|the|an?|its|their|my|our|some)? ?(?:small |little |right |correct |original )?(?<date>(?:time ?stamps?|date[- ]stamps?|dates?(?: (?:and|&) times?)?|times?(?: (?:and|&) dates?))(?: stamps?)?|day)(?:(?: (?:it|they|(?:the |this |that |these )?(?:photo|picture)s?))?(?: (?:was|were))? (?:taken|made|shot))? ${ON} ${P}|(?<stamp>date[- ]?stamp|time ?stamp|date) ${P}`, "date"],
  [`(?:put|add|write|stamp|print|type|insert|place) ${A}(?:${TEXTY} )?(?:${QUOTED}) ${ON} ${P}|(?:put|add|write|type|insert) ${A}${TEXTY} ${ON} ${P}${SAYING}(?:${QUOTED.replaceAll("<text>", "<later>").replaceAll("<single>", "<last>")})`, "text"],
  [`(?:put|add|write|stamp|print|type|insert|place) (?:in )?${A}${TEXTY} ${ON} ${P}|(?:write|type|draw) ${OVER} ${P}|(?:caption|watermark|label) ${P}`, "empty"],
  [`(?:put|add|write|type|insert) ${A}${TEXTY} ${ON} ${P}${SAYING}(?<text>.+)|(?:caption|watermark|label|sign) ${P}(?:${SAYING}| (?:as|with) )(?<later>.+)`, "text"],
  [`(?:write|type|print) (?<text>.+?) ${OVER} ${P}|(?:put|add|stamp|insert|place) (?:the )?(?:texts?|words?|captions?|titles?|messages?|greetings?) (?<later>.+?) ${ON} ${P}|(?:put|add) (?<last>(?:happy|merry|congrat\\p{L}*|i love|we love|thank|good (?:morning|night|luck|bye)|best|welcome|get well|rest in peace|in (?:loving )?memory|season's|love,?|greetings)\\b.*?) ${ON} ${P}`, "loose"],
].map(([words, kind]) => [new RegExp(`^(?:${words})$`, "iu"), kind]);
/** Something she should write about a photo, or for it, is not written on it. */
const ABOUT = /^(?:about|down|up|what|who|where|when|why|how|which|whatever|everything|all|an? \p{L}+|code|and|or|of|from|for|to|in|on|off|it|them|this|that)(?: |$)|\b(?:poems?|story|stories|essays?|descriptions?|posts?|letters?|reports?|articles?|reviews?|paragraphs?|summar(?:y|ies)|songs?|e-?mails?|scripts?|blogs?|notes?|code|captions?|based|works?|runs?|depending|feedback|information)$/iu;
const WORDS = { named: wordsForms(NAMED), here: wordsForms(HERE) };
/** @returns {{words: {text?: string, date?: "day" | "time", today?: true, at?: number[], ink?: string, size?: string}} | null} */
function wordsAsked(plain, here) {
  const [rest, more] = withoutTail(plain), core = rest.replace(OF, (_, ...where) => { more.at = placeOf(where.slice(0, 2)); return " on "; });
  for (const [form, kind] of here ? [...WORDS.named, ...WORDS.here] : WORDS.named) {
    const hit = form.exec(core); if (!hit) continue; const { today, date, stamp, text, single, later, last } = hit.groups ?? {};
    if (kind === "date") return { words: today ? { today: true, ...more } : { date: /time/i.test(date ?? stamp) ? "time" : "day", ...more } };
    if (kind === "empty") return { words: { text: "", ...more } };
    const said = (text ?? single ?? later ?? last).trim(); if (kind === "loose" && ABOUT.test(said) && !/^[A-Z]/.test(said)) return null;
    return { words: { text: kind === "loose" && /^(?:something|anything)\b/i.test(said) ? "" : kind === "loose" ? said.replace(/^\p{Ll}/u, one => one.toUpperCase()) : said, ...more } };
  }
  return null;
}
/** "Make it better" may be about anything she wrote, so a photo must be what the chat is about. */
const ofPhotos = wish => wish.better || wish.old || wish.tune || wish.color || wish.warm || wish.contrast;
/** "My photo is too dark, can you fix it?" and "fix my photo, it's too dark" are one wish. */
const FIX_IT = /(?<=(?:'s|'re| is| are| came out| turned out| looks?| has| have) .+?)[,.;!?]* (?:so |and |but )?(?:(?:can|could|would|will) you (?:please )?)?(?:fix|correct|improve|help|brighten|edit|change)(?: me)?(?: with)?(?: (?:it|that|this|them))?$/i;
const IT_IS = new RegExp(`^(?:fix|improve|correct|edit|help(?: me)? with) (${NAMED})(?:[,.;:]+| -| because| since|) (?:because |since )?(?:it|they|this)((?:'s|'re| is| are| came out| turned out| looks?) .+)$`, "i");
const SHORT = [...made(HERE), [new RegExp(`^edit ${HERE}$|^crop$`, "i"), () => ({ crop: true })]];
// What cannot be opened is said, not promised.
const HEIC = /^(?:(?:convert|change|turn|open|save|make) .{0,30})?\bhei[cf]s?\b.{0,30}\b(?:to|into|as) (?:an? )?(?:jpe?gs?|pngs?)(?: files?| photos?| pictures?)?$/i;

// The five other languages of the app, in their short forms.
const PLURAL = "(?:las|mis|estas|todas (?:las|mis)) (?:fotos|imágenes)|(?:les|mes|ces|toutes (?:les|mes)) (?:photos|images)|(?:die|meine|diese|alle|alle meine) (?:fotos|bilder)|(?:le|queste|le mie|tutte le|tutte le mie) (?:foto|immagini)|(?:as|minhas|as minhas|estas|essas|todas as|todas as minhas) (?:fotos|imagens)";
const TONGUES = [
  ["(?:recorta|recortar) P|(?:recadre|recadrer|rogne|rogner) P|schneide? P zu|P zuschneiden|(?:ritaglia|ritagliare) P|(?:corte|cortar|recorte|recortar) P", { crop: true }],
  ["(?:gira|girar|rota|rotar) P|(?:tourne|tourner|pivote|pivoter) P|drehe? P|P drehen|(?:ruota|ruotare|gira|girare) P|(?:gire|girar|rode|rodar) P", { turn: 1 }],
  ["(?:pon|poner|haz|pasa|pasar) P (?:en|a) blanco y negro|(?:mets|mettre|passe|passer) P en noir et blanc|mache? P schwarz-?weiß|(?:metti|mettere|fai|rendi) P in bianco e nero|(?:deixe|deixar|coloque|colocar|ponha) P em preto e branco", { gray: true }],
  ["(?:reduce|reducir|achica|achicar|comprime|comprimir) P|haz P más pequeñas?|(?:réduis|réduire|compresse|compresser) P|(?:verkleinere|verkleiner|komprimiere) P|mache? P kleiner|P verkleinern|(?:riduci|ridurre|rimpicciolisci|comprimi) P|(?:reduza|reduzir|diminua|diminuir|comprima|comprimir) P", { under: 1e6 }],
  ["(?:pon|poner|añade|añadir|escribe) la fecha (?:en|a|sobre) P|(?:mets|mettre|ajoute|ajouter|écris) la date (?:sur|à) P|(?:setze?|schreibe?|mache?|füge?) das datum (?:auf|in) P(?: ein)?|(?:metti|mettere|aggiungi|scrivi) la data (?:su P|(?:sulla|alla|sulle|alle) (?:mia |mie )?(?:foto|immagin[ei]))|(?:coloque|colocar|ponha|põe|adicione|escreva) a data (?:em P|nas? (?:minhas? )?(?:fotos?|imagem|imagens))", { words: { date: "day" } }],
  ["(?:recorta|recortar|haz) P (?:en círculo|en redondo|redonda)|(?:recadre|recadrer|découpe|découper|mets) P en (?:rond|cercle)|schneide? P (?:rund|kreisförmig)(?: zu| aus)?|mache? P rund|P rund (?:zuschneiden|machen)|(?:ritaglia|ritagliare|fai|rendi) P (?:in cerchio|rotonda|tonda)|(?:recorte|cortar|corte|deixe) P (?:em círculo|redonda)", CIRCLE],
  ["(?:mejora|mejorar|arregla|arreglar) P|(?:améliore|améliorer|corrige|corriger|arrange|arranger) P|(?:verbessere|verbesser|korrigiere) P|P verbessern|(?:migliora|migliorare|sistema|sistemare|correggi) P|(?:melhore|melhorar|corrija|corrigir) P", { better: true }],
  ["(?:aclara|aclarar) P|(?:éclaircis|éclaircir) P|mache? P heller|(?:schiarisci|schiarire) P|(?:clareie|clarear) P", { light: 25 }],
].map(([words, wish]) => [new RegExp(`^(?:${words.replaceAll("P", "(?:(?:la|mi|una|esta) (?:foto|imagen)|(?:la|ma|une|cette) (?:photo|image)|l'image|(?:das|mein|ein|dieses) (?:foto|bild)|(?:la|una|questa|la mia) (?:foto|immagine)|(?:a|minha|a minha|uma|esta|essa) (?:foto|imagem)|" + PLURAL + ")")})$`, "iu"), wish]);
const MANY_IN = /(?:^| )(?:sulle|alle|nas) /iu, MANY_THERE = new RegExp(`(?:^| )(?:${PLURAL})(?: |$)`, "iu");

// CUE-FIRST-1: without a photo in the chat, none of these does without one of these words, and building them all takes a phone more than half a second.
const PHOTO_CUE = /phot|pic|image|selfie|portrait|snapshot|screenshot|jpe?g|png|webp|hei[cf]|foto|imagen|imágen|imagem|bild|immagin|passport|visa|\bid\b|red[- ]eye|avatar|^crop/iu;
export const cuedPhotos = () => [...ASKS, ...WORDS.named, ...TONGUES].map(([form]) => [PHOTO_CUE, form]);

/**
 * @param photo whether a photo is attached to the chat
 * @param next whether that photo is what was spoken of last
 * @param region the owner's, such as "en-US", for the shape of a passport picture
 * @returns {{many?: true, clean?: true, passport?: string, cannot?: true | "logo" | "redraw", words?: object, crop?: true, shape?: string, turn?: number, mirror?: true, lean?: true, light?: number, contrast?: number, color?: number, warm?: number, gray?: true, old?: true, better?: true, tune?: string, size?: object, under?: number, type?: string, heic?: true} | null}
 */
export function parseFixRequest(content, { photo = false, next = false, region = "" } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, ""), bulk = text.replace(WISH, ""), one = bulk.replace(BULK, ""), plain = one.replace(FIX_IT, "").replace(IT_IS, "$1$2").replace(/ (?:a (?:little|bit)|slightly|much|way) (?=(?:bright|light|dark|small|warm|cool|cold|more|less|better|nicer))/i, " ");
  if (!photo && !PHOTO_CUE.test(text)) return null;
  if (HEIC.test(plain)) return { heic: true };
  for (const [form, wish] of [...ASKS, ...(photo ? SHORT : [])]) { const hit = form.exec(plain), found = hit && wish(hit.filter((part, at) => at === 0 || part !== undefined)); if (!found || photo && !next && ofPhotos(found) && !PHOTO_CUE.test(plain)) continue;
    // "Make the picture bigger" may be about anything on screen.
    if (found.cannot && !photo && /\bthe (?:picture|image)\b.*\b(?:bigger|larger)$|^enlarge the (?:picture|image)$/i.test(plain)) return null;
    if (found.passport) [found.shape, found.passport] = passportShape(region);
    return !found.cannot && (one !== bulk || MANY.test(plain) && !/\bone (?:of|my)\b/i.test(plain)) ? { ...found, many: true } : found; }
  const words = wordsAsked(plain, photo); if (words) return one !== bulk || MANY.test(plain.replace(/["“”].*["“”]/g, "")) && !/\bone (?:of|my)\b/i.test(plain) ? { ...words, many: true } : words;
  for (const [form, wish] of TONGUES) if (form.test(text)) return MANY_THERE.test(text) || MANY_IN.test(text) ? { ...wish, many: true } : { ...wish };
  return null;
}
/** What she says. `here` is true when the photo in the chat is opened. */
export function fixAnswer(wish, here) {
  if (wish.heic) return "I can't open HEIC photos yet. Open it in your photo app, save it as JPG, and choose that one.";
  if (wish.cannot === "logo") return "I can write words on a photo, but I can't put a logo or a sticker on it. A poster can carry both: say “make a poster”, and put your photo and your logo on it.";
  if (wish.cannot === "redraw") return "I can't redraw a photo as a cartoon or a painting. I can paint a new picture from your words, such as “paint a cartoon dog on a beach”.";
  if (wish.cannot) return "I can't sharpen a photo, make it larger, color a black and white one or take out red eyes. I can improve its light and colors, crop it, turn it, or make it smaller.";
  if (wish.words) return wordsAnswer(wish, here);
  if (wish.shape === "round" && !wish.many) return here ? "Here is your photo in a circle. Move the circle to where you want it, then save it. Your own photo stays as it is." : "Here are your photos. Choose one, and it opens in a circle with clear corners. If a site makes the circle itself, take Square instead.";
  if (wish.many && !here) return "Here are your photos. Choose all of them, set the first one, and Save all does the same to the rest. Your own photos stay as they are.";
  if (wish.better) return here ? "Here is your photo. I set its light and colors from what is in it. The sliders do more or less. Your own photo stays as it is." : "Here are your photos. Choose one, and I set its light and colors from what is in it. Your own photo stays as it is.";
  return here ? "Here is your photo, ready to change. Save it when it looks right. Your own photo stays as it is." : "Here are your photos. Choose one, and it opens ready to change. Your own photo stays as it is.";
}
function wordsAnswer({ words, many }, here) {
  if (words.date) return here ? "Here is your photo. I look for the day it was taken and write it on. Drag it where you like, then save it." : many ? "Here are your photos. Choose all of them. Each one gets the day it was taken, where the photo says it, and Save all makes the new pictures." : "Here are your photos. Choose one, and I write on it the day it was taken, where the photo says it. Your own photo stays as it is.";
  if (words.today) return here ? "Here is your photo with today's date on it. Drag it where you like, then save it." : "Here are your photos. Choose one, and today's date is on it. Your own photo stays as it is.";
  if (!words.text) return here ? "Here is your photo. Write your words beside it, and they appear on it." : "Here are your photos. Choose one, then write your words beside it, and they appear on it. Your own photo stays as it is.";
  return here ? "Here is your photo with your words on it. Drag them where you like, then save it." : "Here are your photos. Choose one, and your words are on it. Drag them where you like, then save it. Your own photo stays as it is.";
}
