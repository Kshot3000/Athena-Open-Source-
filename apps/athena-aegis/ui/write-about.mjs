/**
 * WRITE-ABOUT-1: "help me write a text to my landlord", with no word about what it should say.
 *
 * The real 4B made something up ("I'm planning to be home late tonight, could we reschedule the inspection"),
 * and the next line, "the heater is broken", brought a repair list instead of the text. The phone's 2B sent the
 * landlord a question about the rent (both 2027-01-01). So she asks first, the next line is what it should say,
 * and a detail after that ("since monday") goes into the same text.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isFirstName } from "./proper.mjs";
import { asksForText } from "./write-it.mjs";

const flat = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|now|please|pls|athena)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?|i (?:need|want|have|would like|'d like) (?:you )?to |i(?:'m| am) trying to )?(?:please )?(?:help me (?:to )?)?(?:please )?/i;
const ROLE = "(?:teacher|boss|friend|landlord|doctor|coach|principal|school|manager|parents?|office|company|mom|mum|dad|mother|father|sister|brother|wife|husband|son|daughter|neighbou?rs?|girlfriend|boyfriend|in-law|lawyer|agent|team|supervisor|professor|therapist|dentist)";
// "To my landlord" and "to my son's teacher". "To my landlord heater broken" says already what it is about.
const WHO = `(?:(?:my|our|the|his|her|a|an) )?(?!(?:self|myself|me|santa|god)\\b)(?:[\\p{L}][\\p{L}'-]* ${ROLE}|[\\p{L}][\\p{L}'-]*)`;
const BARE = new RegExp(`^(?:write|draft|compose|word|type up|do|send|shoot)(?: me| up)? (?:(?:an?|my|the|this|one) )?(?:(?:quick|short|little|nice|polite|friendly|formal|good|kind|long|professional) )*(text message|text|e-?mail|message|letter|note)(?: to (${WHO}))?[.!? ]*$`, "iu");
const VERB = new RegExp(`^(?:text|message|write(?: to)?) (${WHO})[.!? ]*$`, "iu"), MAILS = new RegExp(`^e-?mail (${WHO})[.!? ]*$`, "iu"), HELPED = /\bhelp me\b/i;
const PERSON = /^(?:(?:my|our|his|her) (?:\w+ )?[\p{L}'-]+|the (?:landlord|school|teacher|bank|doctor|boss|neighbou?rs?|insurance|company|hoa|principal|coach|super|manager)(?: [\p{L}'-]+)?)$/iu;
const OF_KIN = /\b(son|daughter|kid|mom|mum|dad|wife|husband|sister|brother|friend|boss|girlfriend|boyfriend)s (?=\p{L})/giu;
const yours = who => (isFirstName(who) ? who[0].toUpperCase() + who.slice(1) : who).replace(/^(?:my|our)\b/i, "your").replace(OF_KIN, "$1's ");

/** What is to be written and to whom, when that is all they said: { kind, to } or null. */
function bareOrder(text) {
  const said = flat(text); if (!said || said.length > 120) return null;
  const core = said.replace(LEAD, ""), found = BARE.exec(core);
  if (found) return { kind: /mail/i.test(found[1]) ? "email" : /text/i.test(found[1]) ? "text" : found[1].toLowerCase(), to: found[2] ?? "" };
  const post = MAILS.exec(core)?.[1]; if (post && (PERSON.test(post) || isFirstName(post))) return { kind: "email", to: post };
  const to = HELPED.test(said) ? VERB.exec(core)?.[1] : ""; return to && PERSON.test(to) ? { kind: "text", to } : null;
}
const asks = ({ kind, to }) => to ? `Sure. What should the ${kind} to ${yours(to)} say? Tell me the way you'd tell a friend, and I'll put it into good words.`
  : `Sure. Who is the ${kind} for, and what should it say?`;
/** Her question back, or "". `talk`: what was said before in this chat, or only whether there was something. */
export const askWhatAbout = (text, talk = false) => {
  const order = bareOrder(text), lines = Array.isArray(talk) ? talk.map(flat) : [], told = lines.filter(line => line.split(" ").length >= 3 && !/\?\s*$/.test(line)), before = Array.isArray(talk) ? talk.length > 0 : talk;
  const the = /\b(?:write|draft|compose|do)(?: me| up)? (?:the|that|this) /i.test(flat(text));
  // "Can you write the text", two lines after "I forgot my friend's birthday": that is what it is about.
  if (order && before && the && (!order.to || told.length)) return "";
  // "My son can't read well" and then "write a letter to his teacher", or the landlord was just talked about: nothing has to be asked.
  if (order?.to && told.length > 1) { const who = order.to.toLowerCase().split(" ").at(-1); if (told.some(line => line.toLowerCase().includes(who))) return ""; }
  return order ? asks(order) : "";
};

const GIVES_UP = /^(?:(?:oh|ok|okay|no|actually|hmm|ah)[,. ]+)*(?:never ?mind|forget (?:it|that|about it)|nothing|cancel|stop|no|nope|not now|later|no thanks|no thank you|leave it|don't bother)\b/i;
const UNSURE = /^(?:(?:hmm|um|uh|well|oh)[,. ]+)*(?:i (?:really )?(?:don't|dont|do not) know|idk|not sure|i'?m not sure|no idea|you (?:decide|choose|pick)|anything|whatever|what (?:do you think|should (?:i|it) say|would you (?:say|write)))\b/i;
// Another wish altogether, and no words for the text. "When can he come and fix it" is for the landlord.
const ELSEWHERE = /^(?:(?:hey|ok|okay|athena|wait|actually|first)[,. ]+)*(?:play|open|show|set|start|turn|remind me|look up|google|search|call|tell me|translate|calculate|write|draft|help me|who|whos|who's|(?:can|could|do|are|did|will) you|what|whats|what's|how|when|where|why|which|is it)\b/i;
const FOR_THEM = /\b(?:he|she|they|him|her|them|his|their)\b/i, NAMES_ONE = /^(?:(?:it'?s |its |it is )?(?:to|for) )?(.{2,40}?)[.! ]*$/i;
const SAY_HOW = "Just tell me what happened, or what you'd like";
const userLines = messages => messages.filter(m => m?.role === "user" && typeof m.content === "string").slice(-5);
/** The order she asked back about, when her last line is that question. */
function openOrder(messages) {
  const last = messages.at(-1); if (last?.role === "assistant" && last.content?.startsWith(SAY_HOW)) return openOrder(messages.slice(0, -2));
  const lines = userLines(messages).map(m => m.content); if (last?.role !== "assistant" || !/^Sure\. (?:What should|Who is) the /.test(last.content ?? "")) return null;
  const first = bareOrder(lines.at(-1)); if (first && asks(first) === last.content) return first;
  const before = bareOrder(lines.at(-2)), who = before && !before.to && person(lines.at(-1)); return who ? { ...before, to: who } : null;
}
const person = text => { const who = NAMES_ONE.exec(flat(text))?.[1] ?? ""; return PERSON.test(who) ? who : ""; };

const DETAIL = /^(?:(?:and|also|oh|but|plus|ok|okay|yes|yeah)[,. ]+)*(?:(?:it'?s |its |it is |it's been |that'?s )?since (?!when\b)|because |cause |cuz |for (?:the (?:last|past) |about |over |almost )?(?:\d+|an?|two|three|four|five|six|ten|a few|several) (?:minutes?|hours?|days?|nights?|weeks?|months?|years?)\b|(?:tell|ask|thank|remind) (?:him|her|them)\b|(?:say|mention|write|put in|include)(?: in)? (?!(?:it|that|this) (?:again|louder|slower|once)\b|hi\b|goodbye\b)|add (?:that|how|when|i|i'm|im|we|he|she|they|please|sorry|thank)\b|(?:don't|dont|do not) (?:say|mention|tell|write)\b|leave out (?:the|that|my)\b|(?:and|also) (?:i|i'm|im|i'll|my|we|he|she|it|the|there|if|when)\b)/i;
// "Write an email to the school that ..." right behind a letter is a new letter, not something for the old one (2027-01-01).
const NEW_ONE = /^(?:(?:and|also|oh|but|plus|ok|okay|yes|yeah|now)[,. ]+)*write (?:me |us |up |out )?(?:an?|another|one|some|two|three|my|the) (?!(?:line|sentence|part|bit|word|paragraph|ps|p\.s)\b)/i;
const OF_HERS = /\b(?:timer|alarm|reminder|recipe|weather|song|music|playlist|my (?:list|calendar|notes))\b/i;
const SHAPED = /^(?:(?:ok|okay|and|but|now|please|can you|could you|nice|good|great|thanks)[,. ]+)*(?:make|shorter|longer|nicer|simpler|too|more|less|friendlier|firmer)\b/i;
const isAbout = text => asksForText(text) && /\b(?:text|message|e-?mail|letter|note)\b/i.test(text) && !/\b(?:poem|story|song|card|speech|essay)\b/i.test(text);
const kindOf = text => { const word = /\b(text|message|e-?mail|letter|note)\b/i.exec(text)?.[1].toLowerCase() ?? "text"; return /mail/.test(word) ? "email" : word; };
// "Tell her I'll take her to dinner" came back as "Tell her I'll take her to dinner".
const THEIRS = /^(?:(?:and|also|oh|but|plus|ok|okay|yes|yeah)[,. ]+)*(?:also )?(?:tell|ask|remind) (him|her|them) (?:that )?/i;
/** "I'll take her to dinner" as she reads it: "I'll take you to dinner". "Her mom" stays. */
const toThem = (words, them) => words.replace(/^((?:when|if|what|where|how|whether|what time|how long) )(?:he|she|they)\b/i, "$1you")
  .replace(them === "her" ? /\bher\b(?= (?:to|up|out|for|a|the|at|on|in|next|soon|tomorrow|today|tonight|when|if|and|but|back|later|so|very|again|that|then)\b|[.,!?]|$)/gi : new RegExp(`\\b${them}\\b`, "gi"), "you");
// "He can pick up the kids at 5", in a text to the ex, is "you can". In a letter to a teacher he is the son.
const SPEAKS_OF_ANOTHER = /\b(?:teacher|doctor|coach|principal|school|office|company|team|professor|therapist|dentist|lawyer)\b/i;
function meant(words, to) {
  const told = THEIRS.exec(words); if (told) return toThem(words.slice(told[0].length), told[1].toLowerCase());
  return SPEAKS_OF_ANOTHER.test(to) || !to ? words : words.replace(/^(?:he|she|they) (can|could|should|must|owes?|needs?|has|have|forgot|still|left)\b/i, (_, verb) => `you ${verb.toLowerCase() === "has" ? "have" : verb.replace(/^(owe|need)s$/i, "$1")}`)
    .replace(/^((?:when|what time|where|if|how soon) (?:can|could|will|would|should) )(?:he|she|they)\b/i, "$1you");
}
const COMPLETE = ({ kind, to }, words) => `Write ${kind === "email" ? "an email" : `a ${kind}${kind === "text" ? " message" : ""}`}${to ? ` from me to ${to}. I want to tell them this` : " from me. I want to say this"}: ${meant(words, to)}`;

/** What kind of text of theirs the last thing she wrote is, or "". */
function justWritten(messages) {
  const last = messages.at(-1); if (last?.role !== "assistant" || last.source || String(last.content ?? "").length < 20) return "";
  const lines = userLines(messages);
  for (let at = lines.length - 1; at >= 0; at--) {
    const said = lines[at].content, place = messages.indexOf(lines[at]);
    const open = place > 0 && openOrder(messages.slice(0, place)); if (open) return open.kind;
    if (isAbout(said)) return !askWhatAbout(said) || messages[place + 1]?.content !== askWhatAbout(said) ? kindOf(said) : "";
    if (!DETAIL.test(flat(said)) && !SHAPED.test(flat(said))) return "";
  }
  return "";
}

/**
 * What this line means while a text is being written. `messages`: the chat so far, without this line.
 * { reply } is her next question, { order } the whole order for her model, null everything else.
 */
export function aboutTheText(text, messages = []) {
  const said = flat(text); if (!said || said.length > 600) return null;
  const order = openOrder(messages);
  if (order) {
    if (GIVES_UP.test(said) || bareOrder(said)) return null;
    const who = !order.to && person(said); if (who) return { reply: asks({ ...order, to: who }) };
    if (UNSURE.test(said)) return { reply: `${SAY_HOW} ${order.to ? "them" : "the other one"} to do. A few words are enough, and it doesn't have to sound nice yet.` };
    return ELSEWHERE.test(said) && !FOR_THEM.test(said) ? null : { order: COMPLETE(order, said) };
  }
  const kind = said.length <= 200 && !OF_HERS.test(said) && !NEW_ONE.test(said) && DETAIL.test(said) ? justWritten(messages) : "", told = THEIRS.exec(said);
  return !kind ? null : { order: `Write that ${kind} again, whole, with this in it too${told ? `, said to ${told[1].toLowerCase()} directly` : ""}: ${told ? toThem(said.slice(told[0].length), told[1].toLowerCase()) : said}` };
}
