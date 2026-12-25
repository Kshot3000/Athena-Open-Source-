/**
 * PHOTO-FIX-1: when somebody wants a photo cropped, turned, straightened,
 * brightened, made smaller or saved as another kind, and what she says. Pure
 * words, no DOM. Whole sentences only, and a photo must be named, unless one
 * is attached to the chat: "turn it around" may be about anything.
 */
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need| have)(?: you)? to |help me (?:to )?|let's |let me |(?:how (?:do|can|would) i|is there a way to) |please )+/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|for us|on my (?:phone|pc|computer)|a (?:bit|little)(?: bit)?|slightly))*[.?!\s]*$/i;
const NAMED = "(?:(?:a|an|the|my|our|this|that|these|those|some|one of my|his|her|their) )?(?:(?!and\\b|or\\b|into\\b)\\w+ )?(?:photos?|pictures?|pics?|images?|selfies?|portraits?|snapshots?|screenshots?)", HERE = "(?:it|this|that|this one)";
const KIND = "(jpe?gs?|pngs?)(?: (?:file|photo|picture|image|format))?", GRAY = "(?:black (?:and|&|n) white|b ?& ?w|gr[ae]y ?scale|gr[ae]y|monochrome)";
const RIGHT = "(?: (?:to the )?right| clockwise| (?:by )?90(?: ?degrees|°)?(?: (?:clockwise|(?:to the )?right))?| sideways)", LEFT = "(?: (?:to the )?left| (?:counter|anti)[- ]?clockwise| (?:by )?90(?: ?degrees|°)? (?:(?:counter|anti)[- ]?clockwise|(?:to the )?left)| (?:by )?270(?: ?degrees|°)?)", ROUND = "(?: upside ?down| around| (?:by )?180(?: ?degrees|°)?| (?:the )?right (?:way|side) up)";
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
const SHAPE = "(?:a |an )?(?:square|wide ?screen|profile (?:photo|picture|pic)|avatar|\\d{1,2} ?(?::|x|×|by) ?\\d{1,2})(?: (?:inches|shape|format|ratio|print|photo|picture))?";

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
  [`(?:compress|shrink|resize|downsize|squeeze|reduce) ${P}(?: down)?(?: (?:for|to) (?:an |the |my )?e-?mail(?: it)?)?|make ${P} (?:smaller|small enough (?:for|to) (?:an )?e-?mail(?: it)?|take (?:up )?less space)|(?:reduce|shrink|lower|decrease) (?:the )?(?:file )?size of ${P}|scale ${P} down|scale down ${P}`, () => ({ under: 1e6 })],
  [`(?:make|turn|change|convert) ${P} (?:in)?(?:to )?(?:a )?${GRAY}(?: (?:photo|picture|image))?|(?:remove|take) the colou?rs? (?:from|out of) ${P}`, () => ({ gray: true })],
  [`(?:brighten|lighten)(?: up)? ${P}(?: up)?|make ${P} (?:brighter|lighter|less dark)|${P}(?:'s| is| came out)(?: a (?:bit|little))? too dark`, () => ({ light: 25 })], [`darken ${P}|make ${P} darker|${P}(?:'s| is| came out)(?: a (?:bit|little))? too (?:bright|light)`, () => ({ light: -20 })],
  [`(?:convert|change|turn|make|save|export) ${P} (?:in)?(?:to |as )?(?:an? )?${KIND}`, ([, kind]) => ({ type: kindOf(kind) })],
];
function sized(wide, high) {
  if (Math.max(wide, high) / Math.min(wide, high) > 4) return null;
  // Eight hundred by six hundred is a shape and a size at once.
  let a = wide, b = high; while (b) [a, b] = [b, a % b]; const x = wide / a, y = high / a, shape = shapeIn(`${x}:${y}`) ?? `${Math.max(x, y)}:${Math.min(x, y)}`;
  return { crop: true, shape, size: { long: Math.max(wide, high) } };
}
const made = P => forms(P).map(([words, wish]) => [new RegExp(`^(?:${words})$`, "iu"), wish]);
const ASKS = [...made(NAMED),
  [new RegExp(`^(?:convert|change|turn|save) (?:an? |the |my |this |that )?(?:jpe?g|png|webp)(?: (?:file|photo|picture|image))? (?:in)?(?:to |as )(?:an? )?${KIND}$`, "i"), ([, kind]) => ({ type: kindOf(kind) })], [/^(?:png|webp) to jpe?g(?: converter)?$/i, () => ({ type: "jpg" })], [/^(?:jpe?g|webp) to png(?: converter)?$/i, () => ({ type: "png" })],
  [new RegExp(`^(?:edit|retouch|touch up|adjust) ${NAMED}$|^(?:(?:open|start|use) (?:the |your |a )?)?(?:photo|picture|image) (?:editor|cropper|resizer)$`, "iu"), () => ({ crop: true })]];
const SHORT = [...made(HERE), [new RegExp(`^edit ${HERE}$|^crop$`, "i"), () => ({ crop: true })]];
// What cannot be opened is said, not promised.
const HEIC = /^(?:(?:convert|change|turn|open|save|make) .{0,30})?\bhei[cf]s?\b.{0,30}\b(?:to|into|as) (?:an? )?(?:jpe?gs?|pngs?)(?: files?| photos?| pictures?)?$/i;

// The five other languages of the app, in their short forms.
const TONGUES = [
  ["(?:recorta|recortar) P|(?:recadre|recadrer|rogne|rogner) P|schneide? P zu|P zuschneiden|(?:ritaglia|ritagliare) P|(?:corte|cortar|recorte|recortar) P", { crop: true }],
  ["(?:gira|girar|rota|rotar) P|(?:tourne|tourner|pivote|pivoter) P|drehe? P|P drehen|(?:ruota|ruotare|gira|girare) P|(?:gire|girar|rode|rodar) P", { turn: 1 }],
  ["(?:pon|poner|haz|pasa|pasar) P (?:en|a) blanco y negro|(?:mets|mettre|passe|passer) P en noir et blanc|mache? P schwarz-?weiß|(?:metti|mettere|fai|rendi) P in bianco e nero|(?:deixe|deixar|coloque|colocar|ponha) P em preto e branco", { gray: true }],
  ["(?:reduce|reducir|achica|achicar|comprime|comprimir) P|haz P más pequeña|(?:réduis|réduire|compresse|compresser) P|(?:verkleinere|verkleiner|komprimiere) P|mache? P kleiner|P verkleinern|(?:riduci|ridurre|rimpicciolisci|comprimi) P|(?:reduza|reduzir|diminua|diminuir|comprima|comprimir) P", { under: 1e6 }],
  ["(?:aclara|aclarar) P|(?:éclaircis|éclaircir) P|mache? P heller|(?:schiarisci|schiarire) P|(?:clareie|clarear) P", { light: 25 }],
].map(([words, wish]) => [new RegExp(`^(?:${words.replaceAll("P", "(?:(?:la|mi|una|esta) (?:foto|imagen)|(?:la|ma|une|cette) (?:photo|image)|l'image|(?:das|mein|ein|dieses) (?:foto|bild)|(?:la|una|questa|la mia) (?:foto|immagine)|(?:a|minha|a minha|uma|esta|essa) (?:foto|imagem))")})$`, "iu"), wish]);

/**
 * @param photo whether a photo is attached to the chat
 * @returns {{crop?: true, shape?: string, turn?: number, mirror?: true, lean?: true, light?: number, gray?: true, size?: object, under?: number, type?: string, heic?: true} | null}
 */
export function parseFixRequest(content, { photo = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, "").replace(/ (?:a (?:little|bit)|slightly|much|way) (?=(?:bright|light|dark|small))/i, " ");
  if (HEIC.test(plain)) return { heic: true };
  for (const [form, wish] of [...ASKS, ...(photo ? SHORT : [])]) { const hit = form.exec(plain), found = hit && wish(hit.filter((part, at) => at === 0 || part !== undefined)); if (found) return found; }
  for (const [form, wish] of TONGUES) if (form.test(text)) return { ...wish };
  return null;
}
/** What she says. `here` is true when the photo in the chat is opened. */
export function fixAnswer(wish, here) {
  if (wish.heic) return "I can't open HEIC photos yet, only JPEG, PNG and WebP.";
  return here ? "Here is your photo, ready to change. Save it when it looks right. Your own photo stays as it is." : "Here are your photos. Choose one, and it opens ready to change. Your own photo stays as it is.";
}
