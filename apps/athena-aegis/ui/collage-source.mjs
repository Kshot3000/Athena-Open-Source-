/**
 * COLLAGE-1: when a collage is asked for, and what she says. Whole sentences
 * only. "Combine these photos into a PDF" is for the PDF pages, and "ideas for
 * a collage" is for her model.
 */
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|for us|together|today|now|real quick|quickly))*[.?!\s]*$/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?(?:help me )?(?:to )?|(?:i|we)(?:'d like| would like| want| wanna| need|'d love)(?: you)?(?: to)? |help me (?:to )?|let's |let us |let me |how (?:do|can|would) i |please )+/i;
const DO = "(?:make|making|create|creating|build|do|start|open|design|give|get|show|put together|bring up|pull up)(?: (?:me|us))?";
const KIND = "(?:(?:new|nice|good|fun|quick|little|small|big|simple|beautiful|pretty|cute|cool|family|christmas|holiday|birthday|wedding|vacation|travel|baby|memory|instagram|square|wide|photo|picture|pic|image|photos|pictures) )*";
const PHOTOS = "(?:(?:all|some|a few|a couple|a bunch|several|two|three|four|five|six|seven|eight|nine|ten|twelve|\\d{1,2}) )?(?:of )?(?:(?:my|our|these|those|the) )?(?:(?:two|three|four|five|six|seven|eight|nine|ten|\\d{1,2}) )?(?:(?:own|family|favou?rite|best|christmas|holiday|vacation|wedding|baby|birthday|trip) )*(?:photos|pictures|pics|images|selfies)(?: (?:of|from) [\\p{L}\\d' -]{2,40}?)?";
const ONE = "(?:(?:(?:one|a|a single|the same|a big|one big) )(?:single |big |nice )?(?:picture|photo|image|pic|collage|frame|grid)|(?:one|a single one))", SIDE = "side by side|next to each other|beside each other";
const ASKS = [
  `(?:${DO} )?(?:(?:a|an|the|another|my|our|your) )?${KIND}(?:photo)?collages?(?: (?:maker|tool|page|picture|photo))?(?<rest> .{2,80})?`,
  `(?:put|combine|join|merge|arrange|place|stitch|turn|make|fit|lay) ${PHOTOS}(?: (?:together|(?<side>${SIDE})))?(?: (?:all )?(?:in|into|to|on|as) ${ONE})(?<rest> for .{2,40})?`,
  `(?:put|combine|join|merge|arrange|place|stitch) ${PHOTOS} (?<side>${SIDE})(?<rest> for .{2,40})?`,
  `(?:put|join|stitch) ${PHOTOS}(?= together$) together`,
  `(?:combine|merge|stitch) ${PHOTOS}(?: together)?`,
  `(?:${DO} )?(?:a |an |my )?(?<side>before[- ]and[- ]after) (?:photo|picture|image|pic|collage)(?<rest> .{2,60})?`,
].map(words => new RegExp(`^${words}$`, "iu"));
/** What may follow the word: whose photos, or what it is for. */
const REST = /^(?:(?:of|from|with|out of|using) (?!(?:words?|text|paper|magazines?|scratch|code|python|canva|css|html)\b)[\p{L}\d'&, -]{2,60}?)?(?: ?for (?:my |our |the |a |an )?[\p{L}\d'& -]{2,40})?(?: ?to (?:print|share|send|post)(?: [\p{L}' -]{2,30})?)?$/iu;
const NOT = /\b(?:pdf|ideas?|words|website|homework|powerpoint|slides?|canva|photoshop|word document|video|movie|slideshow|essay|class project|glue|scissors|paper|poster board|magazines?)\b/i;
const SHAPES = [["story", /\b(?:stor(?:y|ies)|status|tiktok|reels?|lock ?screen|phone(?:'s)?|snapchat)\b/], ["wide", /\b(?:desktop|computer|laptop|pc|tv|youtube|banner|cover|wide|screensaver)\b/], ["print", /\b(?:print|printing|4 ?x ?6|6 ?x ?4|frame|wall|mantel)\b/], ["post", /\b(?:instagram|insta)\b/], ["square", /\bsquare\b/]];
// The five other languages of the app, in their short forms.
const TONGUES = [
  /^(?:quiero |quisiera |puedes |podrías |vamos a )?(?:haz(?:me)?|hacer(?:me)?|hagamos|crea[r]?|abre|abrir) (?:un|el|otro) (?:collage|colaje)(?: (?:de fotos|(?:con|de) (?:mis|las|estas|nuestras) (?:fotos|imágenes)))?$/iu,
  /^(?:je veux |je voudrais |peux-tu |tu peux )?(?:fais(?:-moi)?|faire|faisons|crée[r]?|ouvre) (?:un|le|autre) (?:collage|pêle-mêle|photomontage)(?: (?:photo|de photos|(?:de|avec) (?:mes|les|ces|nos) (?:photos|images)))?$/iu,
  /^(?:lass uns |ich möchte |ich will |kannst du |bitte )?(?:mach(?:e|en)?|erstell(?:e|en)?|öffne)?(?: ?mir)? ?(?:eine|die|noch eine) (?:foto-?|bilder-?)?collage(?: (?:aus|mit|von) (?:meinen|den|diesen|unseren) (?:fotos|bildern))?(?: (?:machen|erstellen))?$/iu,
  /^(?:voglio |vorrei |puoi )?(?:fare|farmi|fa(?:i|mmi)|facciamo|crea(?:re)?|apri) (?:un|il|un altro) collage(?: (?:di foto|(?:con le|delle|con queste) (?:mie |nostre )?(?:foto|immagini)))?$/iu,
  /^(?:quero |queria |você pode |pode |vamos )?(?:fazer|faça|faz|criar?|crie|abra|abrir) (?:uma?|a|o|outra) (?:colagem|collage)(?: (?:de fotos|(?:com|das) (?:as )?(?:minhas |nossas |estas )?(?:fotos|imagens)))?$/iu,
];

// CUE-FIRST-1: none of these patterns does without one of these words, and building them takes time.
const CUE = /coll?a[gj]|photo|pic|image|selfie|snapshot|p[êe]le|montage|colagem/iu;
export const cuedCollages = () => [...ASKS, ...TONGUES].map(form => [CUE, form]);

/** @param photo whether a photo is attached to the chat, which is then the first one
 *  @returns {{shape?: string, side?: true, here?: true} | null} */
export function parseCollageRequest(content, { photo = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160 || /\n/.test(raw)) return null;
  const text = raw.replace(START, "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, "");
  if (!CUE.test(text) || NOT.test(plain)) return null;
  // "Put my photos together" ends in a word that is dropped from other sentences.
  const whole = `${plain}${/\btogether[.?!\s]*$/i.test(raw) && !/together$/i.test(plain) ? " together" : ""}`;
  let hit = null; for (const form of ASKS) if (hit = form.exec(plain) ?? form.exec(whole)) break;
  if (hit?.groups?.rest && !REST.test(hit.groups.rest.trim())) return null;
  if (!hit && !TONGUES.some(form => form.test(text))) return null;
  const wish = {}, shape = SHAPES.find(([, words]) => words.test(plain.toLowerCase())); if (shape) wish.shape = shape[0]; if (hit?.groups?.side) wish.side = true; if (photo) wish.here = true; return wish;
}
/** @param begun how many photos the collage already holds */
export function collageAnswer({ here, side } = {}, { begun = 0 } = {}) {
  if (begun) return here ? "Your photo is added to the collage you began." : "Here is the collage you began. Start again empties it.";
  if (here) return "Your photo is in. Add more, and I put them together in one picture.";
  return side ? "Choose two photos, and I put them side by side. They stay on this device." : "Choose your photos, and I put them together in one picture. They stay on this device.";
}
