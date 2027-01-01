/**
 * PHOTO-FIX-1: when somebody wants a photo cropped, turned, straightened,
 * brightened, made smaller or saved as another kind, and what she says. Pure
 * words, no DOM. Whole sentences only, and a photo must be named, unless one
 * is attached to the chat: "turn it around" may be about anything.
 * PHOTO-MANY-1: "my photos" and "all of them at once" are for many of them.
 */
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
  [`(?:brighten|lighten)(?: up)? ${P}(?: up)?|make ${P} (?:brighter|lighter|less dark)|${P}(?:'s| is| came out)(?: a (?:bit|little))? too dark`, () => ({ light: 25 })], [`darken ${P}|make ${P} darker|${P}(?:'s| is| came out)(?: a (?:bit|little))? too (?:bright|light)`, () => ({ light: -20 })],
  [`(?:convert|change|turn|make|save|export) ${P} (?:in)?(?:to |as )?(?:an? )?${KIND}`, ([, kind]) => ({ type: kindOf(kind) })],
  // Whatever is saved here is drawn anew, so nothing hidden in the file goes along.
  [`(?:remove|delete|strip|take|get rid of|clear|erase|wipe|clean)(?: out| off)? (?:the |all (?:the )?|any |my )?${HIDDEN}(?:,? (?:and|or) (?:the )?${HIDDEN})* (?:from|out of|off(?: of)?|in|on|of) ${P}${WHY}|strip ${P} of (?:the |all )?${HIDDEN}`, () => ({ clean: true })],
  [`(?:crop|cut|trim|make|turn|resize|convert|change|prepare|use|get) ${P} (?:down )?(?:in)?(?:to |as |for )?(?:an? |my |the )?${OFFICIAL}`, () => ({ crop: true, passport: true })],
  // Sites draw the circle themselves, so the square is what they need.
  [`(?:crop|cut|trim|make|turn|shape) ${P} (?:out )?(?:(?:in)?to |in |as )?(?:an? )?(?:round|circle|circular|oval)(?: (?:shape|frame))?`, () => ({ crop: true, shape: "1:1", round: true })],
  [`(?:put|add|write|stamp|type|insert) (?:in )?(?:the |an? |my |our |some |today's )?(?:(?:current|small|short) )?(?:dates?|time ?stamps?|texts?|words?|writing|captions?|names?|titles?|logos?|watermarks?|stickers?|emojis?) (?:on|onto|to|in|into|over|under) ${P}|(?:caption|date[- ]stamp|timestamp|watermark) ${P}`, () => ({ cannot: "words" })],
  [`(?:turn|make|convert|change) ${P} (?:look )?(?:(?:in)?to |like |as )?(?:an? |the )?(?:\\p{L}+ )?(?:cartoons?|paintings?|drawings?|sketch(?:es)?|anime|comics?|caricatures?|line art|pixel art|watercolou?rs?)(?: (?:style|character|version))?|cartooni[sz]e ${P}`, () => ({ cannot: "redraw" })],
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
  [new RegExp(`^(?:edit|retouch|touch up|adjust|fix|fix up|improve|enhance|correct) ${NAMED}$|^(?:(?:open|start|use) (?:the |your |a )?)?(?:photo|picture|image) (?:editor|cropper|resizer)$`, "iu"), () => ({ crop: true })]];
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
  ["(?:aclara|aclarar) P|(?:éclaircis|éclaircir) P|mache? P heller|(?:schiarisci|schiarire) P|(?:clareie|clarear) P", { light: 25 }],
].map(([words, wish]) => [new RegExp(`^(?:${words.replaceAll("P", "(?:(?:la|mi|una|esta) (?:foto|imagen)|(?:la|ma|une|cette) (?:photo|image)|l'image|(?:das|mein|ein|dieses) (?:foto|bild)|(?:la|una|questa|la mia) (?:foto|immagine)|(?:a|minha|a minha|uma|esta|essa) (?:foto|imagem)|" + PLURAL + ")")})$`, "iu"), wish]);
const MANY_THERE = new RegExp(`(?:^| )(?:${PLURAL})(?: |$)`, "iu");

// CUE-FIRST-1: without a photo in the chat, none of these does without one of these words, and building them all takes a phone more than half a second.
const PHOTO_CUE = /phot|pic|image|selfie|portrait|snapshot|screenshot|jpe?g|png|webp|hei[cf]|foto|imagen|imágen|imagem|bild|immagin|passport|visa|\bid\b|red[- ]eye|^crop/iu;
export const cuedPhotos = () => [...ASKS, ...TONGUES].map(([form]) => [PHOTO_CUE, form]);

/**
 * @param photo whether a photo is attached to the chat
 * @param region the owner's, such as "en-US", for the shape of a passport picture
 * @returns {{many?: true, clean?: true, passport?: string, cannot?: true | "words" | "redraw", round?: true, crop?: true, shape?: string, turn?: number, mirror?: true, lean?: true, light?: number, gray?: true, size?: object, under?: number, type?: string, heic?: true} | null}
 */
export function parseFixRequest(content, { photo = false, region = "" } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, ""), bulk = text.replace(WISH, ""), one = bulk.replace(BULK, ""), plain = one.replace(/ (?:a (?:little|bit)|slightly|much|way) (?=(?:bright|light|dark|small))/i, " ");
  if (!photo && !PHOTO_CUE.test(text)) return null;
  if (HEIC.test(plain)) return { heic: true };
  for (const [form, wish] of [...ASKS, ...(photo ? SHORT : [])]) { const hit = form.exec(plain), found = hit && wish(hit.filter((part, at) => at === 0 || part !== undefined)); if (!found) continue;
    // "Make the picture bigger" may be about anything on screen.
    if (found.cannot && !photo && /\bthe (?:picture|image)\b.*\b(?:bigger|larger)$|^enlarge the (?:picture|image)$/i.test(plain)) return null;
    if (found.passport) [found.shape, found.passport] = passportShape(region);
    return !found.cannot && (one !== bulk || MANY.test(plain) && !/\bone (?:of|my)\b/i.test(plain)) ? { ...found, many: true } : found; }
  for (const [form, wish] of TONGUES) if (form.test(text)) return MANY_THERE.test(text) ? { ...wish, many: true } : { ...wish };
  return null;
}
/** What she says. `here` is true when the photo in the chat is opened. */
export function fixAnswer(wish, here) {
  if (wish.heic) return "I can't open HEIC photos yet. Open it in your photo app, save it as JPG, and choose that one.";
  if (wish.cannot === "words") return "I can't write on a photo itself. A poster can carry it: say “make a poster”, put your photo on it, and write the words where you like.";
  if (wish.cannot === "redraw") return "I can't redraw a photo as a cartoon or a painting. I can paint a new picture from your words, such as “paint a cartoon dog on a beach”.";
  if (wish.round) return here ? "I can't cut a photo round, but sites and apps make the circle themselves. Here is your photo as a square. Move the frame to where you want it, then save it." : "I can't cut a photo round, but sites and apps make the circle themselves. Choose your photo, and I give it the square they ask for. Your own photo stays as it is.";
  if (wish.cannot) return "I can't sharpen a photo, make it larger or take out red eyes. I can crop, turn, straighten and brighten it, or make it smaller.";
  if (wish.many && !here) return "Here are your photos. Choose all of them, set the first one, and Save all does the same to the rest. Your own photos stay as they are.";
  return here ? "Here is your photo, ready to change. Save it when it looks right. Your own photo stays as it is." : "Here are your photos. Choose one, and it opens ready to change. Your own photo stays as it is.";
}
