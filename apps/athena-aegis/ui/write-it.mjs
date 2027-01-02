/**
 * WRITE-IT-1: "write my landlord a letter, the heating is broken" is an order
 * for a letter. The small model likes to answer with tips and an offer to
 * draft it, so a line goes along with such a message, to the model only.
 */
import { RegExp } from "./kept-pattern.mjs";
import { dayOf } from "./date-sums.mjs";
import { nextDate } from "./named-days.mjs";

const TEXT = "(?:letter|e-?mail|text(?: message)?|message|note|reply|response|post|caption|speech|toast|poem|story|review|invitation|invite|apology|complaint|thank[- ]you(?: note| card| letter)?|card|cover letter|resignation(?: letter)?|bio|essay|ad|listing|description|excuse|rules|agreement|contract|obituary|eulogy|vows)";
const ORDER = new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|now)[, ]+)*(?:athena[, ]+)?(?:(?:can|could|would|will) (?:you|u|ya) |i(?: (?:need|want|would like|have|gotta|got)|'d like) (?:you to |to )?|please |pls |help me (?:to )?)*(?:write|draft|compose|type up|word)\\b(?! (?:down|a (?:program|script|function)))(?=.{0,80}?\\b${TEXT}\\b)`, "i");
// These are answered with advice, or by something other than a text.
const ADVICE = /^(?:how|what|why|when|where|should|is|are|do|does)\b|\b(?:tips|advice|ideas|steps|outline|template|how to|code|python|javascript|html)\b/i;
// "Make a birthday card for my dad" and "card for my grandpa, he's 80 and loves
// fishing" are orders too. She answered that such a card is a lovely gift.
const KEEPSAKE = "(?:(?:birthday|christmas|holiday|get well|sympathy|thank[- ]?you|anniversary|wedding|graduation|valentine'?s?|love|farewell|retirement|baby|mothers? day|mother's day|father'?s day) )*(?:card|toast|poem|invitation|invite|speech|eulogy|vows|love letter)";
const MAKE = new RegExp(`^(?!.*\\b(?:credit|debit|gift|id|sim|sd|memory|graphics|video|library|report|playing|business|flash|index|score) ?cards?\\b)(?:(?:hey|hi|ok|okay|so|and|now)[, ]+)*(?:athena[, ]+)?(?:(?:can|could|would|will) you |i (?:need|want|would like|'d like) (?:you to |to )?|please |pls |help me (?:to )?|(?:make|create|do|give) (?:me |us )?|come up with )*(?:an? |some |my |the )?(?:\\w+ )?${KEEPSAKE}\\b(?: (?:for|to|about|from)\\b|,|$)(?!.{0,60}\\b(?:game|games|table|trick|store|shop|picture|image|slides?)\\b)`, "i");
// "Write to my landlord, heater broken 3 days" names no letter, and "sorry note to
// teacher, my son hit another kid" has no verb. One got a checklist, the other questions.
const WRITE_TO = /^(?:(?:hey|hi|ok|okay|so|and|now)[, ]+)*(?:athena[, ]+)?(?:(?:can|could|would|will) you |i (?:need|want) (?:you )?to |please |pls |help me )*(?:write|text|e-?mail|message) (?:something )?(?:to )?(?:my|our|the|his|her) (?:\w+ )?(?:landlord|land ?lady|boss|manager|supervisor|teacher|principal|school|coach|doctor|neighbou?rs?|hoa|bank|insurance|company|co-?workers?|team|professor|customer|client|contractor|landlord's office|super)\b.{8,}/i;
const NOTE = /^(?:(?:a|an|my|the|short|quick|nice|polite|little|kind) )*(?:sorry|apology|thank ?-?you|thanks|absence|sick|excuse|get well|sympathy|condolence|good ?bye|farewell|resignation|complaint|cover|reference|invitation|birthday) (?:note|letter|e-?mail|text|message|card) (?:to|for) .{3,}/i;
// "I need a resignation letter, my last day is the 22nd" and "send an email to sam@example.org that the party is at 6", with no email linked.
const NEEDS = new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|now)[, ]+)*(?:athena[, ]+)?(?:(?:i|we) (?:need|want)|i'd like|(?:can|could) (?:you|i|we) (?:send|get|have|do)|(?:please )?(?:send|shoot|give me|do)) (?:an? |my |the )?(?:(?!from\\b)[\\w'-]+ ){0,3}?(?!card\\b)${TEXT}\\b(?= (?:to|for|that|saying|asking|telling|about|because|explaining)\\b|, ?\\w)(?!.{0,50}\\b(?:from my|signed by|recipe|list|reminder)\\b)`, "i");
export const asksForText = text => { const said = String(text ?? "").replace(/[’]/g, "'").trim(); return (ORDER.test(said) || MAKE.test(said) || WRITE_TO.test(said) || NOTE.test(said) || NEEDS.test(said)) && !ADVICE.test(said) || IN_CARD.test(said) || ORDERED.test(said); };
// What write-about.mjs puts together, whatever the owner's own words in it are ("ask him how to reset it").
export const ORDERED = /^Write (?:an? [^.]{3,90} from me\b[^.]{0,80}\. I want to (?:tell them|say) this: |that \w+ again, whole)/;
const IN_CARD = /^(?:(?:hey|ok|so) )?what (?:do|should|can|could|would) (?:i|we) (?:write|put|say) (?:in|on|inside) (?:an? |my |the |our )?(?:[\w' -]{0,24} )?card\b/i;
// Who tells a story to whom. Her dragon was called Leo, and Leo was the boy.
const STORY = /\b(?:tell|read|write|make up|give|need|want)\b.{0,40}\bstor(?:y|ies)\b|\bbedtime story\b/i, CHILD = /\b(?:my|our|the) (?:\w+ )?(?:son|daughter|boy|girl|kid|child|grandson|granddaughter|nephew|niece|baby|toddler|little one)(?:'s)?(?:,? (?:is |he is |she is |he's |she's )?(?:called|named)|(?:'s)? name(?: is|'s)|,)\s+([A-Z][a-z]+|[a-z]{2,12})\b|\b(?:his|her) name(?: is|'s)\s+([A-Za-z]{2,12})\b/i;
const NO_NAME = /^(?:is|he|she|who|and|the|a|an|it|they|we|i|please|about|loves?|likes?|age|aged|now|not|was|has|but|with|for|to|so|called|named)$/i;
/** What this kind of text needs, besides being written. */
export function textKind(text) {
  const said = String(text ?? "").replace(/[’]/g, "'"), name = CHILD.exec(said)?.slice(1).find(Boolean), out = [];
  if (/\b(?:text|text message|sms|whatsapp|message)\b(?! (?:book|editor))/i.test(said) && !/\be-?mail|letter\b/i.test(said)) out.push("It is a text message on a phone: one to three short sentences the way a person types them, with no subject line and no letter greeting. Leave out what you do not know");
  else if (/\bcard\b/i.test(said)) out.push("These are the words inside a card: one warm line to open, then two to four sentences that use what they told you about the person, then a closing line with [your name], the only thing in brackets. If they told you nothing about the person, stay general and warm and leave no blanks. Nothing about you, and nothing about what a card is");
  else if (/\b(?:rules|agreement|contract)\b/i.test(said)) out.push("Address every line to the same reader, the one who has to keep to it, and keep each line short");
  // A letter for a bakery claimed "experience managing a busy morning rush", which nobody had told her (real 4B, 2027-01-01).
  if (/\b(?:cover(?:ing)? letter|motivation(?:al)? letter|application letter|letter of (?:application|interest|motivation)|job application|apply(?:ing)? for (?:a|an|the|this) (?:\w+ ){0,3}(?:job|position|role))\b/i.test(said)) out.push(/\b(?:i have|i've|ive|i worked|i was|i am|i'm|im a|my (?:experience|degree|background|last job)|years?|currently|degree|resume)\b/i.test(said) ? "Claim no job, place or skill that they did not tell you: write [something you do well] there" : "You do not know what work they have done, so do not make it up. Say it with this one sentence, brackets and all: \"In my work as [a job you had], I learned to [something you do well].\" Fill the rest with why this work and this place");
  if (STORY.test(said) && name && !NO_NAME.test(name)) out.push(`${name[0].toUpperCase()}${name.slice(1)} is the child and must be in the story as the hero who helps; every other being gets a different name`);
  return out;
}
// MADE-UP-1: a story, a poem or a song is made up, so nothing in it is unknown and nothing needs a
// source. With the letter's line about square brackets her small model looked a lighthouse keeper
// up and then said it may not make up facts, or that it is no creative writing assistant. And
// "about 300 words" stood beside the 1500 the owner had asked for.
const VERSE = "(?:poems?|haikus?|limericks?|sonnets?|(?:nursery )?rhymes?|lullab(?:y|ies)|songs?|lyrics|raps?|ballads?)";
const WRITES_VERSE = new RegExp(`\\b(?:write|compose|make up|come up with|invent|(?:give|make|do|tell|sing|rap) (?:me|us|him|her|them)|i (?:need|want|would like|'d like)|can (?:i|we) (?:have|get))\\b.{0,50}\\b${VERSE}\\b`, "i");
// What happened is not made up, a poem somebody else wrote is not hers to invent, and "play a song" is for the music.
const NOT_A_TALE = /\b(?:news|history|true story|story of my|movie|film|to story|(?:the|that|whole|real|full) story (?:of|behind|about how))\b/i, NOT_HERS = new RegExp(`\\b${VERSE} (?:by|from) \\w|\\blyrics (?:of|to|for)\\b|\\b(?:play|hear|listen|sing along|chords|who (?:wrote|sang|sings))\\b`, "i");
// "How do I write a poem" and "ideas for a story" are answered with advice.
const ASKS_HOW = /^(?:how|what|why|when|where|should|is|are|do|does)\b|\b(?:tips|advice|ideas|steps|outline|template|how to)\b/i;
/** "story" or "verse" when the owner orders a text that is made up, else "". */
export function madeUp(text) {
  const said = String(text ?? "").replace(/[’]/g, "'").trim();
  if (said.length > 600 || ASKS_HOW.test(said.replace(/^(?:how|what) about /i, ""))) return "";
  if (STORY.test(said) && !NOT_A_TALE.test(said)) return "story";
  return WRITES_VERSE.test(said) && !NOT_HERS.test(said) ? "verse" : "";
}
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20 }, EACH = { word: 1, page: 400, minute: 130, min: 130 };
/** How many words they asked for: "about 1500 words", "a thousand words", "two pages", "a five minute story". 0 when they named none. */
export function wordsAsked(text) {
  const said = String(text ?? "").toLowerCase();
  const digits = /(\d{1,3}(?:[,.]\d{3})+|\d+(?:\.\d+)?)\s?(k)?[- ]?(word|page|minute|min)s?\b/.exec(said), named = new RegExp(`\\b(${Object.keys(COUNT).join("|")})(?: (hundred|thousand))?[- ](word|page|minute|min)s?\\b`).exec(said);
  const count = digits ? Number(/[,.]\d{3}/.test(digits[1]) ? digits[1].replace(/[,.]/g, "") : digits[1]) * (digits[2] ? 1000 : 1) * EACH[digits[3]]
    : named ? COUNT[named[1]] * ({ hundred: 100, thousand: 1000 }[named[2]] ?? 1) * EACH[named[3]] : 0;
  return count >= 10 && count <= 20_000 ? Math.round(count) : 0;
}
const TALE = "(?:\\w+ ){0,2}(?:stor(?:y|ies)|tales?|fables?|" + VERSE.slice(3), LONG = new RegExp(`\\blong(?:er)? ${TALE}|\\b(?:make|keep) it (?:\\w+ )?long\\b|\\bas long as you can\\b`, "i"), VERY = /\b(?:very|really|super|extra|extremely) long\b|\bas long as you can\b/i, SHORT = new RegExp(`\\b(?:short|quick|brief|little|tiny) ${TALE}|\\b(?:make|keep) it (?:\\w+ )?(?:short|brief)\\b`, "i");
const NUMBER = ["", "", "two", "three", "four", "five", "six", "seven", "eight"];
/** One answer of hers holds about this many words on a PC; a longer text carries on with "Go on". */
export const ROOM_FOR_WORDS = 1600;
const storySize = said => wordsAsked(said) || (LONG.test(said) ? VERY.test(said) ? 1200 : 800 : SHORT.test(said) ? 150 : 300), SLEEPY = /\b(?:bed ?time|sleep|night)\b/i;
// LONG-STORY-1: told in one breath, 1,500 words came to 1,085 on a real PC, and the last third was 27
// sentences that all began "He thought of"; the next one stopped at 913 in the middle of a scene. Her
// small model holds about 250 words of a story together. So the app asks for a long story part by
// part, each with the story so far in front of it, and shows the parts as one answer.
const PART = 250, END_FROM = 550, MOST_IN_PARTS = 2000;
/** { size } when this story is long enough to be written part by part, else null. A phone writes short ones only. */
export function storyInParts(question, { room = ROOM_FOR_WORDS } = {}) {
  const said = String(question ?? "").replace(/[’]/g, "'");
  if (madeUp(said) !== "story" || room < 700) return null;
  const size = storySize(said);
  return size >= 700 ? { size: Math.min(size, MOST_IN_PARTS), sleepy: SLEEPY.test(said) } : null;
}
const wordsIn = text => String(text ?? "").trim().split(/\s+/).filter(Boolean).length;
const ONLY_STORY = "Write nothing but the story, with no title and no headings";
/**
 * What she is asked for next, after `parts` parts that came to `written`: `{ note, last, peak }`. She
 * cannot count words, so the app does: parts follow until the length asked for is near, and the one
 * after that is the end. The caller stops after the part that was asked for as the last, and says
 * with `peaked` that the hardest moment was already asked for.
 */
export function nextPart(tale, written, parts, { peaked = false } = {}) {
  const have = wordsIn(written), left = tale.size - have;
  if (parts < 1 || !have) return null;
  // Measured on her 4B: asked for three paragraphs of about 250 words she writes 275 to 430, now and then
  // 800, and an end comes out half as long again as asked. So the end is asked for while that much is left.
  const last = left <= END_FROM || parts >= Math.ceil(tale.size / PART) + 2, share = have / tale.size;
  // Asked for "about 250 words" alone she wrote 729 and 817: she counts paragraphs far better than words. And
  // words of the note came back in the story ("The trouble was settled, and the story came to its end.", "a
  // quiet picture of two men"), so it names nothing that would read badly there.
  const size = last ? Math.max(150, Math.min(300, Math.round(left * 0.7 / 50) * 50)) : PART, some = `${size < 200 ? "two" : "three"} paragraphs of the story now, about ${size} words in all`, on = "Carry on right after the last sentence above, with the same people and places, tell nothing again that is already told, and look nothing up";
  if (last) return { last, peak: false, note: `Write the last ${some}. In them ${tale.sleepy ? "everything turns out well, and the story closes on a calm last sentence that makes sleepy" : `${peaked ? "" : "the hardest moment comes and passes, "}everything is resolved, and the story closes on a calm last sentence`}. ${on}. ${ONLY_STORY}. ${FOR_HER}.` };
  const peak = !tale.sleepy && share >= 0.52, turn = tale.sleepy ? share < 0.5 ? "a small new thing happens on the way" : "a friend or a good idea helps a little"
    : share < 0.3 ? "things get worse in a new way" : !peak ? "the first try to put it right fails, or something nobody expected happens" : "the hardest moment comes, and then a first sign of a way out";
  return { last, peak, note: `Write the next ${some}. In them ${turn}. ${on}. Stop in the middle of things, because the story goes on after them. ${ONLY_STORY}. ${FOR_HER}.` };
}
const FOR_HER = "This note is for you alone: none of its sentences belong in the story";
const utf8 = new TextEncoder(), MOST_BYTES = 11_000;
/** The story so far as she reads it. One message holds 12,000 bytes, so of a longer one she gets the opening and the newest part. */
export function storySoFar(story) {
  if (utf8.encode(story).length <= MOST_BYTES) return story;
  const pieces = story.split(/\n{2,}/), head = pieces.shift(), tail = [];
  for (let room = MOST_BYTES - 1500 - Math.min(1500, utf8.encode(head).length); pieces.length; ) { const size = utf8.encode(pieces.at(-1)).length + 2; if (size > room) break; room -= size; tail.unshift(pieces.pop()); }
  return [utf8.encode(head).length > 1500 ? `${head.slice(0, 700)} […]` : head, "[…]", ...(tail.length ? tail : [story.slice(-4000)])].join("\n\n");
}
/** Tokens and speed of all the parts as one answer's; how full her window is comes from the last one. */
function joinedStats(all) {
  const had = all.filter(stats => stats && stats.output_tokens > 0 && stats.tokens_per_second > 0), last = had.at(-1);
  if (!last) return all.at(-1);
  const tokens = had.reduce((sum, stats) => sum + stats.output_tokens, 0), seconds = had.reduce((sum, stats) => sum + stats.output_tokens / stats.tokens_per_second, 0);
  return { ...last, output_tokens: tokens, tokens_per_second: tokens / seconds };
}
/**
 * Has the rest of a long story written, after `first`, her answer to its beginning. `ask(messages, plain,
 * onPart)` is one turn of hers, with `plain` one without her tools, and it may call `onPart` with what
 * she has of that part so far; `messages` is what she was asked before. `onStory(text)` gets the story
 * as it stands, before each part and while she writes it. Gives one answer that holds the whole story,
 * or null when `ask` did.
 */
export async function tellInParts(tale, first, messages, ask, { onStory = () => {}, stopped = () => false } = {}) {
  let story = partText(first.content), cut = first.cut === true, peaked = false;
  const stats = [first.stats];
  for (let parts = 1; story && !cut; parts++) {
    const next = nextPart(tale, story, parts, { peaked });
    if (!next) break;
    if (stopped()) throw new Error("Generation cancelled");
    onStory(`${story}\n\n`);
    const asked = [...messages, { role: "assistant", content: storySoFar(story) }, { role: "user", content: next.note }];
    const before = story, told = toldSoFar(story), fresh = (raw, done) => freshPart(partText(raw, next.last), told, done), show = raw => onStory(`${before}\n\n${fresh(raw, false)}`);
    let part;
    // A part that fails does not take the parts before it along: they stay, and "Go on" carries on.
    try {
      part = await ask(asked, false, show);
      // On her 4B one part was a search of Wikipedia for the pirates instead of the story. Such a part is asked for again, without tools.
      if (part?.tool_call) { if (stopped()) throw new Error("Generation cancelled"); onStory(`${story}\n\n`); part = await ask(asked, true, show); }
    } catch (error) { if (stopped()) throw error; part = { content: "" }; }
    if (!part) return null;
    const text = part.tool_call ? "" : fresh(part.content, true);
    if (text) { story += `\n\n${text}`; stats.push(part.stats); peaked ||= next.peak; }
    cut = !text || part.cut === true;
    if (next.last) break;
  }
  return { ...first, content: story || first.content, stats: joinedStats(stats), ...(cut ? { cut: true } : {}) };
}
// One part of the first six stories began by telling the part before it again, word for word, and only then
// went on: 14 sentences twice in a story of 2,087 words. In the stories she wrote, a new sentence shares under
// six in ten of its runs of three words with what is told, and one told again more than eight in ten.
const wordsOf = text => String(text).toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, " ").split(/\s+/).filter(Boolean), threes = words => words.slice(2).map((_, i) => `${words[i]} ${words[i + 1]} ${words[i + 2]}`);
const SENTENCES = /(?<=[.!?]["”’)]?)\s+/, asWhole = sentence => `=${wordsOf(sentence).join(" ")}`;
/** What the story has told: its runs of three words, and each sentence as a whole. */
export const toldSoFar = story => new Set([...threes(wordsOf(story)), ...String(story).split(/\n+/).flatMap(line => line.split(SENTENCES)).map(asWhole)]);
/**
 * A part without the sentences the story already has. A long sentence goes when most of it is told;
 * a short one only beside such a sentence, so a refrain stays. While she writes (`done` false), the
 * sentence she is in is left out until it has four whole words and most of its runs of three are
 * new, so that a sentence told again does not show up and go away.
 */
export function freshPart(text, told, done = true) {
  const paragraphs = String(text ?? "").split(/\n{2,}/).map((paragraph, at, all) => {
    const sentences = paragraph.split(SENTENCES).filter(Boolean), open = !done && at === all.length - 1 && !/[.!?]["”’)]?\s*$/.test(paragraph) ? sentences.pop() ?? "" : "";
    return { paragraph, sentences, open };
  });
  // Her newest word may be half there, and half a word is always new. Once it was new enough to show, it stays.
  let known = 0;
  const open = paragraphs.at(-1).open, shown = !!open && threes(wordsOf(open).slice(0, -1)).some((run, i) => { known += told.has(run); return i >= 1 && known < (i + 1) / 2; });
  // 2: told again. 1: a short one the story has, word for word.
  const marks = paragraphs.flatMap(each => each.sentences).map(sentence => { const words = wordsOf(sentence), runs = threes(words); return words.length > 8 ? runs.filter(run => told.has(run)).length >= runs.length * 0.7 ? 2 : 0 : words.length >= 3 && told.has(asWhole(sentence)) ? 1 : 0; });
  const gone = marks.map(mark => mark === 2);
  for (let i = 1; i < marks.length; i++) if (marks[i] === 1 && gone[i - 1]) gone[i] = true;
  for (let i = marks.length - 2; i >= 0; i--) if (marks[i] === 1 && gone[i + 1]) gone[i] = true;
  // What comes after the short ones at the end is not known yet, so they wait for it.
  if (!done && !shown) for (let i = marks.length - 1; i >= 0 && marks[i] === 1; i--) gone[i] = true;
  let at = 0;
  return paragraphs.map(each => {
    const kept = each.sentences.filter(() => !gone[at++]), tail = each.open && shown;
    if (kept.length === each.sentences.length) return tail || !each.open ? done ? each.paragraph : each.paragraph.trimEnd() : each.paragraph.slice(0, each.paragraph.length - each.open.length).trimEnd();
    return [...kept, ...(tail ? [each.open] : [])].join(" ");
  }).filter(paragraph => paragraph.trim()).join("\n\n");
}
/** One part as it joins the story: a heading or a line about the part that she put in front goes, and so does "The End" before the end. */
export function partText(text, last = false) {
  let part = String(text ?? "").trim().replace(HEADING, "");
  if (!last) part = part.replace(/\n+[*_ ]*(?:the end|to be continued)[.!…]*[*_ ]*$/i, "");
  return part.replace(/\n+[*_ ]*the end[.!]*[*_ ]*$/i, "").replace(/(?<=[.!?]["”]?)\s+[^.!?\n]*\bthe story (?:came|comes|had come|has come) to (?:its|an) end[^.!?\n]*[.!?]$/i, "").trim();
}
const HEADING = /^(?:(?:#{1,4} *|[*_]{1,3})?(?:(?:part|chapter) (?:\d+|[ivx]+|one|two|three|four|five|six|seven|eight|nine|ten)\b[^\n]{0,60}|(?:the )?(?:beginning|next part|last part|final part|end(?:ing)?)[:.]?)[*_]{0,3}[ \t]*\n+|(?:here(?: is|'s)|sure|certainly|okay|of course)\b[^\n]{0,80}:[ \t]*\n+|-{3,}[ \t]*\n+)+/i;
function madeUpHint(question, kind, room, whole = false) {
  const said = String(question ?? "").replace(/[’]/g, "'"), asked = wordsAsked(said), long = LONG.test(said), short = !long && SHORT.test(said);
  const child = textKind(said).find(line => / is the child /.test(line)), words = n => `about ${n.toLocaleString("en-US")} words`;
  const what = kind === "story" ? "story" : /\b(?:songs?|lyrics|raps?|lullab(?:y|ies)|ballads?)\b/i.test(said) ? "song" : "poem";
  // Her rule about short answers made her say that a long story is against her directive, so the note names it.
  const free = `It is made up, so use what they told you, invent the rest yourself${kind === "story" ? ", the people, the places and what happens," : ""} and look nothing up.`;
  if (kind === "verse") return `\n\n(A ${what} is not a short answer, so the rule about short answers is not for it: write ${what === "song" ? "all the words of the song" : "all of it"}${asked ? `, ${words(asked)}` : long ? ", a long one with at least six verses" : short ? ", a short one with four to eight lines" : ""}. ${free} Begin with its first line and write nothing but the ${what}.)`;
  const size = storySize(said), sleepy = SLEEPY.test(said), tale = whole ? null : storyInParts(said, { room });
  if (tale) return `\n\n(A story is a long text, so the rule about short answers is not for it. ${free} It will be a long story, and you write it three paragraphs at a time. Write only its first three paragraphs now, about ${PART} words in all: they show the place and who it is about, and ${sleepy ? "a small adventure begins" : "something goes wrong"}. Stop after the third paragraph, in the middle of things, because the story goes on after it.${child ? ` ${child}.` : ""} Begin with the first sentence of the story. ${ONLY_STORY}.)`;
  return `\n\n(A story is a long text, so the rule about short answers is not for it: write all of it, ${words(size)}${size >= 500 && size <= room ? ", and there is room for every one of them" : ""}. ${free} Give it a clear beginning, ${size > 400 && !sleepy ? "a problem that grows and an end that settles it" : `a small problem and a calm, happy end${sleepy ? " that makes sleepy" : ""}`}.${size >= 700 ? ` Tell it in ${size <= 2000 ? `${NUMBER[Math.round(size / 250)]} parts` : "parts"} of about 250 words each, with no headings: every part brings something new and says nothing twice${size <= room ? ", and the last part is the end" : ""}.` : ""}${child ? ` ${child}.` : ""} Begin with the first sentence of the story and write nothing but the story.)`;
}
export const WRITE_HINT = "\n\n(Write the whole text now, ready to use. Take in what was said above. Put anything you do not know in square brackets, such as [your name]. Give no tips, and do not ask first.)";
// "Make it sound like a kid wrote it", after her own essay. She said that she
// can't edit it and that the owner should open it where they made it.
const AGAIN = new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|now|then|great|thanks|nice|good)[,.!]* )*(?:athena[, ]+)?(?:(?:can|could|would|will) you |please |pls )*(?:now |just )?(?:make|rewrite|re-?write|redo|reword|rephrase|shorten|lengthen|simplify|change|improve|fix|polish|translate|turn) (?:it|that|this|(?:the|your|that|this|my) (?:whole |last )?${TEXT})\\b`, "i"), NOT_TEXT = /\b(?:reminder|timer|alarm|louder|quieter|bigger|smaller|picture|image|photo|graph|chart|map|slides?|dark|light|list|calendar)\b/i;
export const REWRITE_HINT = "\n\n(This is about the text you wrote above. Write the whole text again with that change, ready to use, and nothing before or after it.)";
export const asksForAgain = text => { const said = String(text ?? "").replace(/[’]/g, "'").trim(); return said.length <= 300 && AGAIN.test(said) && !NOT_TEXT.test(said) && !/\b\d{1,2}(?::\d\d)?(?: ?[ap]\.?m\.?)?(?: instead)?[.!]*$/i.test(said); };
const DAY = "(monday|tuesday|wednesday|thursday|friday|saturday|sunday)";
/** Which date "since friday" or "next tuesday" is. The small model works it out wrongly, and it ends up in a letter. */
export function daysMeant(text, now = new Date()) {
  const said = String(text ?? "").toLowerCase(), found = new Map();
  for (const [words, way, name] of said.matchAll(new RegExp(`\\b(since(?: last)?|(?:this )?(?:last|past)|next|by|until|till?|through|before) ${DAY}\\b`, "g"))) found.set(words, dayOf(name, now, /since|last|past/.test(way)));
  for (const [word] of said.matchAll(/\b(?:today|yesterday|tomorrow)\b/g)) found.set(word, dayOf(word, now, word === "yesterday"));
  // "Invite for New Year's Eve": her model put a Wednesday on it, and it is a Thursday.
  if (/\b(?:invit\w+|party|dinner|brunch|lunch|rsvp|schedule|closed|flyer|get ?-?together|potluck)\b/.test(said)) for (const [word] of said.matchAll(/\b(?:new year'?s? (?:eve|day)|christmas(?: eve| day)?|thanksgiving|easter|halloween|valentine'?s day|mother'?s day|father'?s day|memorial day|labor day|(?:the )?(?:4th|fourth) of july)\b/g)) { const date = nextDate(word.replace(/^the /, "").replace(/^(?:4th|fourth) of july$/, "july 4").replace(/^new year (?=eve|day)/, "new year's "), now); if (date) found.set(word, date); }
  const long = date => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(date);
  const days = [...found].filter(([, date]) => date).map(([words, date]) => `"${words}" is ${long(date)}`);
  // "Sick until Friday": back on Monday, not on Friday and not on a Saturday.
  const last = [...found].find(([words, date]) => date && /^(?:until|till?|through) /.test(words))?.[1];
  if (last && /\b(?:sick|ill|flu|out|off|away|home|absent|vacation|leave|gone)\b/.test(said)) { const back = new Date(last); do back.setDate(back.getDate() + 1); while (back.getDay() % 6 === 0); days.push(`the first school or work day after that is ${long(back)}`); }
  return days;
}
/** `whole`: the caller asks once and takes what comes, so a long story is asked for in one answer. */
export function withWriteHint(messages, question, now = new Date(), { room = ROOM_FOR_WORDS, whole = false } = {}) {
  const last = messages.at(-1);
  if (last?.role !== "user") return messages;
  const kind = madeUp(question);
  if (kind) return [...messages.slice(0, -1), { ...last, content: last.content + madeUpHint(question, kind, room, whole) }];
  if (!asksForText(question)) return asksForAgain(question) && messages.slice(-7, -1).some(m => m.role === "assistant" && m.content.length > 200) ? [...messages.slice(0, -1), { ...last, content: last.content + REWRITE_HINT }] : messages;
  const text = /a text message on a phone/.test(textKind(question)[0]);
  // "Since Monday, December 28, 2026" is how no one types a text. An invitation still gets its date.
  const days = text && !/\b(?:invit\w+|party|dinner|brunch|rsvp|potluck|flyer)\b/i.test(question) ? [] : daysMeant([...messages.filter(m => m.role === "user").slice(-3).map(m => m.content), question].join(". "), now);
  return [...messages.slice(0, -1), { ...last, content: last.content + (text ? WRITE_HINT.replace(/ Put anything[^.]*\./, "") : WRITE_HINT).replace(/\)$/, `${textKind(question).map(line => ` ${line}.`).join("")}${days.length ? ` In it, ${days.join(", and ")}.` : ""} Work out no other date yourself.)`) }];
}
