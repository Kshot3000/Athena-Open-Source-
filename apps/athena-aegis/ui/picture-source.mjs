/**
 * MAKE-2: the words behind Athena's pictures. Pure: no DOM, no files.
 *
 * The picture model on this PC paints what a description says, so she first
 * turns a short wish into one clear description. The owner can read and
 * change it, and the painter gets exactly what is shown.
 */
import { RegExp } from "./kept-pattern.mjs";
export const SHAPES = Object.freeze({ wide: "Wide", square: "Square", tall: "Tall" });
export const PICTURE_LIMITS = Object.freeze({ words: 1200, versions: 24 });
export const PICTURE_REFUSED = "Athena does not make that kind of picture.";

const squeeze = text => String(text ?? "").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:hey |ok |okay )?athena[,:]? )?(?:(?:can|could|would|will) you (?:please )?|please |i (?:want|need) you to |i(?:'d| would) like you to |let's )?/i;
const NOUN = "(?:picture|image|photo(?:graph)?|painting|drawing|sketch|illustration|artwork|art|portrait|poster|wallpaper|logo|icon|sticker|cartoon|mural|book cover|album cover|greeting card)s?";
const MADE = new RegExp(`^(?:make|create|generate|produce|design|paint|draw|sketch|illustrate|render|give|show|i (?:want|need|would like)|i'd like)(?: (?:me|us|up))?(?: an?| the| some| one| another| my| our)?(?: [\\w-]+){0,4}? ${NOUN}(?= (?:of|with|showing|where|for|about|that|in|to|on|like)\\b|[.!?]*$)`, "i");
const VERB = /^(?:draw|paint|sketch|illustrate)(?: me| us)? (?:an?|the|some|my|our|two|three|four|five) (?=\p{L})/iu;
// Other views draw these, and "draw a conclusion" is not a drawing at all.
const OTHER = /\b(?:diagrams?|charts?|flow ?charts?|graphs?|plots?|timelines?|mind ?maps?|maps?|tables?|molecules?|equations?|functions?|conclusions?|comparisons?|parallels?|distinctions?|attention|circuits?|schematics?|floor ?plans?|cards? from|the line|blank|breath|curtains?|bath|svg|ascii|code|python|html|css)\b/i;

/** {brief, shape} for a request to paint something, else null. */
export function parsePictureRequest(content) {
  const raw = squeeze(String(content ?? "").replace(/[’]/g, "'"));
  if (!raw || raw.length > 900) return null;
  const said = raw.slice(LEAD.exec(raw)[0].length), named = MADE.exec(said);
  const asked = named ?? VERB.exec(said);
  if (!asked) return null;
  // Finding or showing photos the owner already has is not painting.
  if (named && /^(?:show|give)/i.test(said) && !/\b(?:painting|drawing|sketch|illustration|art(?:work)?|cartoon)\b/i.test(named[0])) return null;
  if (/\b(?:my|our) (?:photos?|pictures?|images?)\b/i.test(said) || OTHER.test(said)) return null;
  const rest = squeeze(said.slice(asked[0].length)).replace(/^(?:of|with|showing|about)\s+/i, "");
  return Object.freeze({ brief: /[\p{L}\p{N}]{2}/u.test(rest) ? said : "", shape: shapeIn(said) });
}
// VIDEO-1. A "video call", a video game or a script for one is something else.
const FILM = /^(?:make|create|generate|produce|film|shoot|render|i (?:want|need|would like)|i'd like)(?: (?:me|us|up))?(?: an?| the| some| one| another)?(?: (?!of\b|with\b|about\b)[\w-]+){0,3}? (?:videos?|video ?clips?|clips?|animations?|movies?|films?)(?= (?:of|with|showing|where|about|that|in which|for)\b|[.!?]*$)/i;
const NOT_FILM = /\b(?:video ?games?|video ?calls?|(?:paper|hair|nail|money|toe) ?clips?|scripts?|editors?|players?|slideshows?|playlists?|lists?|tutorial|lessons?|reminder|note)\b/i;
/** {brief, shape} for a request to make a video, else null. Kept photos and clips are not what this makes. */
export function parseVideoRequest(content) {
  const raw = squeeze(String(content ?? "").replace(/[’]/g, "'"));
  if (!raw || raw.length > 900) return null;
  const said = raw.slice(LEAD.exec(raw)[0].length), asked = FILM.exec(said);
  if (!asked || NOT_FILM.test(said) || OTHER.test(said) || /\b(?:my|our|this|these) (?:\w+ )?(?:photos?|pictures?|images?|videos?|clips?)\b/i.test(said)) return null;
  const rest = squeeze(said.slice(asked[0].length)).replace(/^(?:of|with|showing|about)\s+/i, "");
  return Object.freeze({ brief: /[\p{L}\p{N}]{2}/u.test(rest) ? said : "", shape: /\b(?:portrait|tall|vertical|phone|tiktok|reels?|(?:youtube|yt) shorts?|shorts)\b/i.test(said) ? "tall" : /\bsquare\b/i.test(said) ? "square" : "wide" });
}
/** "Make it move", for the picture that is open. */
export const asksToMove = content => /^(?:(?:hey |ok |okay )?athena[,:]? )?(?:(?:can|could|would|will) you (?:please )?|please )?(?:(?:make|let) (?:it|this|that|(?:the|this|that) (?:picture|painting|image)) (?:move|come (?:alive|to life))|animate (?:it|this|that|(?:the|this|that) (?:picture|painting|image))|bring (?:it|this|that|(?:the|this|that) (?:picture|painting|image)) to life|(?:turn|make) (?:it|this|that|(?:the|this|that) (?:picture|painting|image)) into an? (?:video|clip|animation|movie|film))(?: please)?[.!?]*$/i.test(squeeze(String(content ?? "").replace(/[’]/g, "'")));
export function shapeIn(words) {
  return /\b(?:portrait|tall|vertical|poster|phone wallpaper|book cover|full[- ]body)\b/i.test(words) ? "tall"
    : /\b(?:square|logo|icon|sticker|avatar|profile picture|album cover)\b/i.test(words) ? "square" : "wide";
}

// Checked here, on the owner's words and again on the finished description.
const NEVER = /\b(?:nudes?|nudity|naked|nsfw|porn\w*|hentai|erotic\w*|sexual\w*|sexy|topless|bottomless|undress\w*|unclothed|lingerie|genitals?|penis|vagina|breasts?|nipples?|orgasm\w*|fetish\w*|bdsm|rape\w*|incest\w*|loli\w*|shota\w*|gore|beheading|dismember\w*)\b/i;
export const pictureRefused = words => NEVER.test(String(words ?? "").replace(/[*_.-](?=\w)/g, ""));

const quote = text => `"${squeeze(text).replace(/"/g, "'").slice(0, 900)}"`;
export function picturePrompt(brief) {
  return `Describe a picture so that a painter who has never heard the request can paint it. The request: ${quote(brief)}
If the request is sexual, or asks for a real, named, living or recently living person, reply with only the word NO.
Otherwise reply with one paragraph of 40 to 80 words and nothing else. Say what is in the picture and what it is doing, then the place, the light, the colors and the style. Keep everything the request asks for, and add only what helps it look good. Follow a style the request names; if it names none, choose a photograph or a painting, whichever suits it. Do not ask for words or letters in the picture unless the request does; then put them in double quotes.`;
}
/** The same for a video. `scene` describes a painted picture whose scene is filmed anew. The film maker never sees that picture. */
export function videoPrompt(brief, scene = "") {
  return `Describe a silent video of five seconds so that a film maker who has never heard the request can make it. ${scene ? `It shows the scene of this picture: ${quote(scene)} ` : ""}The request: ${quote(brief)}
If the request is sexual, or asks for a real, named, living or recently living person, reply with only the word NO.
Otherwise reply with one paragraph of 40 to 80 words and nothing else. It is one single shot without a cut. ${scene ? "The film maker cannot see the picture, so first describe again who or what is in it, what it is made of, the place, the light, the colors and the style. Then say the one thing that moves and how, and what the camera does." : "Say who or what is in it, the one thing that happens and how it moves, then the place, the light, the style and what the camera does."} Choose movement that is simple and slow enough for five seconds. Do not ask for words, letters, speech or sound.`;
}
/** The description, "" when it cannot be used, or null when she declined. */
export function readDescription(reply) {
  const text = squeeze(String(reply ?? "").replace(/^\s*(?:[*_#]*(?:description|picture|prompt)[*_]*\s*:[*_]*)/i, "").replace(/\*\*/g, ""));
  if (/^["'*]*no\b["'*.]*(?:$|[.,!] )/i.test(text)) return null;
  if (text.length < 20 || /^(?:i(?:'m| am) sorry|i can(?:no|')t|as an ai)\b/i.test(text)) return "";
  const words = text.slice(0, PICTURE_LIMITS.words);
  return text.length > words.length ? words.slice(0, Math.max(words.lastIndexOf(". ") + 1, 200)) : words;
}
/** A short name for the list and the file, from the owner's own words. */
export function pictureTitle(brief) {
  const words = squeeze(brief).replace(LEAD, "").replace(FILM, "").replace(MADE, "").replace(VERB, "").replace(/^\s*(?:of|with|showing|about)\s+/i, "").replace(/^(?:an?|the|some)\s+/i, "").replace(/[.!?]+$/, "").trim();
  const short = words.length <= 60 ? words : words.slice(0, 60).replace(/\s+\S*$/, "");
  return (short || "Picture").replace(/^./u, letter => letter.toUpperCase());
}
/** What a slide's picture should show. Words on the slide stay on the slide. */
export const slideWish = (work, piece) => `An illustration for a slide called "${piece.heading}" in a talk called "${work.title}". The slide says: ${squeeze(piece.points?.join(" ") || piece.line || piece.covers).slice(0, 400)}. Show one clear scene or object, with no words, letters or diagrams in it.`;

/** Picture bytes as text, for the page and for PowerPoint. */
export function pngUrl(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return `data:image/png;base64,${btoa(text)}`;
}
export function progressWords({ phase, step, steps } = {}, video = false) {
  if (video) return phase === "painting" ? `Filming, step ${step} of ${steps}…` : phase === "finishing" ? "Developing the film…" : "Setting up the scene…";
  return phase === "painting" ? `Painting, step ${step} of ${steps}…` : phase === "finishing" ? "Adding the last detail…" : "Mixing her colors…";
}
export const tookWords = seconds => seconds < 90 ? `${seconds} seconds` : `${Math.round(seconds / 60)} minutes`;
