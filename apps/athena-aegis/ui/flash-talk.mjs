/**
 * FLASH-TALK-1: flash cards the way people talk about them. "Quiz me on my
 * Spanish cards", "add a card: perro = dog", "10 more for my planets set",
 * "delete my biology deck", "undo that", and a list typed into the chat. The
 * plain sentences are read in flash-source.mjs. Without the word "flash card",
 * almost all of this counts only while there is a set it fits, so talk about
 * other cards stays talk. Fixed rules, no model.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { CARDS, END, MOST, NOT_A_KIND, NUMBERS, START, USUAL, WISH, flashAnswer, halves, parseFlashRequest as parsePlain, readList } from "./flash-source.mjs";
import { readyFor } from "./flash-ready.mjs";
import { LIMITS, hardest, nextDay, practice, todays, whole } from "./flash-store.mjs";

const squeeze = words => String(words ?? "").replace(/\s+/g, " ").trim();
const FLASH = new RegExp(`\\b${CARDS}\\b`, "i"), KIND_OF_SET = "(?:(?:flash ?-?|study |index )?(?:cards?|decks?|sets?|stacks?)(?: (?:decks?|sets?|stacks?|cards?))?)", TIME = /(?:,? (?:today|tonight|now|right now|for today|again|then|first))+$/i;
/** Cards of other kinds, unless somebody says "flash cards". */
const OTHER = /^(?:debit|christmas|report|trading|baseball|football|pok[eé]mon|magic|tarot|score|gym|id|library|graphics|video|sound|valentine'?s|thank you|bank|visa|sim|yellow|red)$/i;
const first = (forms, text) => { for (const form of forms) { const hit = form.exec(text); if (hit) return hit; } return null; };

// ---- which set ----
const wordsOf = said => String(said).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").split(/[^\p{L}\p{N}]+/u).filter(word => word && !/^(?:the|my|our|a|an|of|and|about|in|for|on)$/.test(word)).map(word => word.length > 3 ? word.replace(/(?<!s)s$/, "") : word);
/** The sets a name means: the one that is called so, else those that hold all its words. `loose` also takes a name with more words than the set has. */
export function meant(said, sets, loose = true) {
  const words = wordsOf(said), key = words.join(" "); if (!key) return [];
  const all = sets.map(set => ({ set, words: wordsOf(set.name) })), same = all.filter(one => one.words.join(" ") === key), holds = (some, every) => every.length && every.every(word => some.includes(word));
  const found = same.length ? same : all.filter(one => holds(one.words, words)); return (found.length || !loose ? found : all.filter(one => holds(words, one.words))).map(({ set }) => set);
}
/** "My Spanish cards", "the set about the planets", as {name, kind}: `kind` is the word for a set, "" when nobody said one. */
function called(said) {
  const text = squeeze(said).replace(/^(?:all |every )?(?:of )?(?:(?:my|the|our|this|that|these|those|some|a|an) )?(?:whole )?/i, "");
  const about = new RegExp(`^(${KIND_OF_SET})(?: of (?:flash ?)?cards)? (?:called|named|about|on|for|of|from|in|with) (.+)$`, "i").exec(text); if (about) return { name: about[2], kind: about[1] };
  const plain = new RegExp(`^(.*?)(?:^| )(${KIND_OF_SET})$`, "i").exec(text); return plain ? { name: plain[1], kind: plain[2] } : { name: text, kind: "" };
}
const THAT_SET = /^(?:it|that|this|them|those|these|(?:this|that|the) (?:set|deck|one)|(?:those|these|the) (?:cards|ones))$/i, EVERY_SET = /^(?:all|every(?:thing)?|all (?:of )?(?:my |the |them))$/i;

// ---- a card, or several ----
const bare = side => squeeze(side).replace(/^["“”']+|["“”']+$/g, "").replace(/^(?:the )?word /i, "").trim();
const STRONG = [/\s*=\s*/, /\s*(?:->|→|\||;)\s*/, /\s+[–—-]{1,2}\s+/, /:\s+/, /\s+(?:means|meaning|stands for|translates to|translates as)\s+/i];
const SPELLED = [/^(?:that says |saying |which says |with )?(.+?) (?:on|for|as) (?:the |one )?(?:front|side)[,;]?(?: and| with)? (.+?) (?:on|for|as) (?:the )?(?:back|other(?: side)?)$/i, /^(?:with )?(?:the )?front(?: is| says)?:? (.+?)[,;.]? (?:and )?(?:(?:the|on the) )?back(?: is| says)?:? (.+)$/i, /^(?:with )?(?:the )?question(?: is)?:? (.+?)[,;]? (?:and )?(?:the )?answer(?: is)?:? (.+)$/i];
const sides = (front, back) => { const pair = { front: bare(front), back: bare(back) }; return pair.front && pair.back && pair.front.length <= LIMITS.side && pair.back.length <= LIMITS.side ? pair : null; };
/** The two sides that were said, or null. `sure` takes no comma and no "is", which are in every other sentence. */
export function readPair(said, { sure = false } = {}) {
  const text = squeeze(said), spelled = first(SPELLED, text); if (spelled) return sides(spelled[1], spelled[2]);
  const asked = /^([^?]{3,}\?)\s*(?:[-–—:=|,]\s*)?(?:(?:and )?(?:the )?answer(?: is|:)? )?([^?]+)$/i.exec(text); if (asked) return sides(asked[1], asked[2]);
  for (const mark of STRONG) { const parted = halves(text, mark); if (parted) return sides(...parted); }
  if (sure) return null;
  if (text.split(",").length === 2) return sides(...text.split(","));
  const is = /^(.{2,60}?) (?:is|are|was|were) (.{2,})$/i.exec(text); return is && !/^(?:what|who|when|where|how|why|which|it|this|that|there|he|she|they|we|i)\b/i.test(is[1]) ? sides(is[1], is[2]) : null;
}
/** "perro - dog, gato - cat", or one on each line, as cards; [] when it is not a list of pairs. */
export function readPairs(body) {
  const text = String(body ?? "").trim(), lines = text.split("\n").filter(line => line.trim());
  if (lines.length > 1) { const cards = readList(text); return cards.length > 1 && cards.length >= lines.length * .7 && cards.every(({ front }) => front.length <= 120 && !/[.!] \S/.test(front)) && (lines.filter(line => /[\t?|;]/.test(line) || readPair(line, { sure: true })).length >= lines.length * .7 || cards.every(({ front }) => front.split(" ").length < 7)) ? cards : []; }
  for (const mark of [/\s*;\s*/, /\s*,\s*(?:and\s+)?/, /\s+and\s+/i]) {
    const parts = text.replace(/[.\s]+$/, "").split(mark).filter(Boolean); if (parts.length < 2) continue;
    const pairs = parts.flatMap(part => { const both = readPairs(part); return both.length ? both : [readPair(part, { sure: true })]; }); if (pairs.every(Boolean)) return pairs;
  }
  return [];
}

// ---- the sentences ----
const N = `\\d{1,3}|${Object.keys(NUMBERS).join("|")}|a few|some`, countOf = (said, usual) => { const number = Number(said) || NUMBERS[String(said ?? "").toLowerCase()] || usual; return Math.max(1, Math.min(MOST, number)); };
const MAKING = `(?:make|create|write|build|prepare|generate|get|give|do|add|put|start)(?: me| us)?`;
const LIST_HEAD = new RegExp(`^(?:${WISH})?(?:${MAKING} )?(?:(?:some|a few|new|a set of|a deck of|a|my|the|these|${N}) )*(?:(?<kind>\\p{L}[\\p{L} ]{1,30}?) )??(?<cards>${CARDS}|cards|(?:flash ?card )?(?:set|deck))(?: (?<how>from|with|of|for|out of|about|on|using|to|in|into|called|named) (?<rest>.+))?$`, "iu");
const TURN_HEAD = new RegExp(`^(?:${WISH})?(?:turn|make|change|convert|put) (.+?) (?:in)?to (?:(?:a set of|a deck of|some|my) )?${CARDS}$`, "i");
const POINT = /^(?:this|these|that|those|the following|the|my|a|it)(?: (?:following ))?(?: ?(?:list|words?|terms?|pairs?|vocab(?:ulary)?|notes?|text|article|paragraph|passage|cards|sentences|facts|definitions|phrases|questions(?: and answers)?|chapter|page))?(?: below| here)?$/i;
const ONE = new RegExp(`^(?:(?:add|make|create|write|put(?: in)?|give|save|new)(?: me)? )?(?:(?:a|an|another|one more|one|new|this) )*(?:(?<kind>\\p{L}[\\p{L} ]{1,30}?) )??(?<card>(?:flash ?-?|study |index )?card)(?: (?:to|in|into|for|on) (?<to>[^:=?]{2,70}?))?(?:: ?|, ?| [-–—] | (?=(?:that says|saying|which says|with|for|where) ))(?:(?:that says|saying|which says|with|for|where) )?(?<body>.+)$`, "iu");
const ONTO = /^(?:add|put|save|write|include) (?:(?:the )?(?:word|card) )?(.+) (?:to|in|into|on|onto) (.+?)$/i, INTO = /^(?:add|put|save|write)(?: (?:this|these|it))? (?:to|in|into) ([^:=?]{2,70}?)[:,] ?(.+)$/i;
const MORE = [new RegExp(`^(?:${MAKING}|i want|i need) (?:(?<count>${N}) )?(?:more|extra|additional)(?: (?<count2>\\d{1,2}))?(?: (?:new|of (?:my|the|those|these)))?(?: (?<name>\\p{L}[\\p{L} ]{1,40}?))?? (?<cards>(?:flash ?-?)?cards?)(?: (?:to|for|in|about|on|from) (?<to>.+))?$`, "iu"), new RegExp(`^(?:add|write) (?<count>${N}) (?:new )?(?<cards>(?:flash ?-?)?cards) (?:to|in|into|for) (?<to>.+)$`, "iu"), new RegExp(`^(?:${MAKING}|i want|i need) (?<count>${N}) (?:more|extra) (?:to|for|in) (?<to>.+)$`, "iu")];
const MORE_OF_IT = new RegExp(`^(?:(?:${MAKING}|i want|i need) )?(?:(?<count>${N}) )?more(?: (?:of (?:them|those|these)|cards|flash ?cards|like (?:that|those)))?$`, "i");
const DROP = /^(?:delete|remove|get rid of|throw (?:away|out)|erase|trash|clear|drop) (.+)$/i, ONE_CARD = /^(?:(?:the|that|this|my) )?(?:(last|latest|newest) )?(flash ?-?)?card(?: (?:i (?:just )?(?:added|made)|you (?:just )?(?:added|made)))?(?: (?:about|for|with|that says|saying|on|called|of) (.+?))??(?: (?:from|in|out of) (?:my |the )?(.+))?$/i;
const RENAME = [/^(?:rename|retitle) (.+?) (?:to|into|as) (.+)$/i, /^change the name of (.+?) to (.+)$/i, /^(?:call|name) (it|that|them|these|those|this|(?:my |the |this |that ).+? (?:set|deck|cards)|this set|that set) (.+)$/i];
const RESET = [/^(?:start|begin|learn|do) (.+?) (?:all )?(?:over(?: again)?|(?:again )?from (?:scratch|the (?:beginning|start)|zero))$/i, /^(?:start|begin) (?:over|again|from scratch) (?:with|on|in) (.+)$/i, /^(?:reset|restart) (?:(?:my|the) progress (?:on|in|of|with|for) )?(.+)$/i, /^(?:forget|clear|erase|delete) (?:my|the) progress (?:on|in|of|with|for) (.+)$/i];
const STUDY = [/^(?<quiz>quiz|test|drill) (?:me|us) (?:on|with|about|from|in) (?<what>.+)$/i, /^(?<quiz>practi[cs]e|study|review|revise|go over|go through|run through|work on|learn from) (?:with )?(?<what>.+)$/i, /^(?<loose>do|start|open|continue|learn|show me|go on with|let's go with) (?:with )?(?<what>.+)$/i];
const HARD_ONES = /^(?:(?:only |just )?(?:my |the |on )?(?:(?:hard(?:est)?|difficult|tricky|weak(?:est)?|worst) (?:ones|cards|flash ?cards)|(?:ones|cards|flash ?cards) (?:that )?i (?:keep getting|get|got|always get) wrong|(?:ones|cards|flash ?cards) (?:that )?i (?:don't|do not|didn't) know(?: well)?|mistakes)|(?:those|them|these)(?: ones)?)$/i;
const TAIL = "(?: (?:still|due|left|waiting|open|there|coming up|to (?:learn|study|review|practi[cs]e|do|go over|go through|revise)))+", DUE = [new RegExp(`^(?:which|what|how many)(?: of)?(?: my| the)?(?: (?<name>.+?))?? ?(?<cards>(?:flash ?-?|study |index )?cards) (?:are|is|do i have|have i got|need)(?: still| there)*${TAIL}(?: (?:in|for|from|on) (?<to>.+))?$`, "i"), new RegExp(`^(?:do i have|have i got|are there|are)(?: any| some| more| my)*(?: (?<name>.+?))?? ?(?<cards>(?:flash ?-?|study |index )?cards)${TAIL}(?: (?:in|for|from|on) (?<to>.+))?$`, "i"), /^(?:what|how much)(?:'s| is| do i have)?(?: still)? (?:due|left|to (?:study|review|learn))(?: to (?:study|review|learn))? (?:in|for|from|on|with) (?<to>.+)$/i];
const TO_STUDY = "(?:study|review|learn|practi[cs]e|go over|go through|revise|do)", STUDY_WHAT = new RegExp(`^(?:(?:which|what|how many)(?: of my)? (?:(?:flash ?-?|study |index )?(cards))|what) (?:should|must|do|can|shall) i(?: (?:have|need|want|ought))?(?: to)? ${TO_STUDY}(?: next)?$`, "i"), NAMED_MANY = new RegExp(`^how many (?:of my )?(.{2,60}?) (?:cards )?(?:do i (?:have|know)|are(?: there)?)(?: (still|left|due|to ${TO_STUDY}|left to ${TO_STUDY}|still to ${TO_STUDY}))?$`, "i");
const COUNT = [new RegExp(`^(?:how many|what|which)(?: (?<name>.+?))?? ?(?<cards>${KIND_OF_SET})(?: of (?:flash ?)?cards)? (?:do i have|have i got|i have|do i own|are there|did i make|have i made)(?: (?:in|on|about|for) (?<to>.+?))?(?: (?:so far|in total|altogether|now))*$`, "i"), new RegExp(`^how many (?<cards>(?:flash ?-?)?cards) (?:are|is)(?: there)? in (?<to>.+)$`, "i"), new RegExp(`^(?:list|name|tell me|what are) (?:all )?(?:my|the) (?<cards>(?:flash ?-?card|card) (?:sets|decks)|sets of (?:flash ?)?cards|decks)$`, "i"), /^how (?:big|long) is (?<to>.+)$/i];
const WHEN = [/^when (?:do|should|can|must) i (?:(?:have to|need to|next) )?(?:study|review|learn|practi[cs]e|do|go over) (.+?)(?: (?:next|again))*$/i, /^when (?:do|will|are|is) (.+?)(?: (?:come|coming|be|show up))?(?: (?:back|due|up|next|again))+$/i, /^when(?:'s| is) (?:my |the )?next (?:flash ?-?card )?(?:review|study day|session|cards?)(?: (?:due|for|of|in|on) ?(.+)?)?$/i];
const FARE = [/^how (?:am i doing|far am i|far along am i|well am i doing|is it going|well do i know|is my progress)(?: (?:with|on|in|for))? (.+)$/i, /^(?:show me |what(?:'s| is) )?(?:my |the )?progress (?:with|on|in|for|of) (.+)$/i, /^how (?:many|much)(?: of)? (.+?) (?:have i|did i|do i)(?: already)? (?:learn(?:ed|t)?|know|study|studied|done|begun|started|mastered)(?: (?:so far|already|well|by now))*$/i];
const HARD = /^(?:which|what|show me|tell me|list)(?: of)?(?: (?:my|the|are|are the|are my))* ?(?:(.+?) )??((?:flash ?-?)?cards|ones) (?:do i |(?:that )?i |are |give me |am i )(?:keep getting wrong|always get wrong|get wrong(?: most| the most)?|got wrong|getting wrong|have trouble with|struggle with|(?:the )?(?:hardest|most difficult)(?: for me)?|the most trouble|trouble|not know|don't know)(?: (?:most|the most|most often))?$|^(?:which|what)(?: are|'re)? (?:are )?my (?:hardest|weakest|worst|most difficult) ()((?:flash ?-?)?cards)$/i;
const UNDO = /^(?:deshacer|deshaz(?:lo)?|annule[rz]?|rückgängig(?: machen)?|annulla|desfa(?:z|zer|ça)|undo|undo (?:that|it|this)|take (?:that|it) back|never mind,? undo(?: that)?|that was wrong|bring (?:it|them|that) back|put (?:it|them|that) back)$/i, YES = /^(?:sí|si|sì|oui|ja|sim|yes|yeah|yep|yup|sure|ok|okay|do it|go ahead|please do|yes,? (?:do it|do that|go ahead|delete (?:it|them)(?: all)?|write (?:it|them)))$/i, NO = /^(?:non|nein|não|no|nope|nah|don't|no,? (?:thanks|thank you|don't|keep (?:it|them))|keep (?:it|them)|cancel|never ?mind|forget it|leave it)$/i;
const ORDER = { first: 0, second: 1, third: 2, last: -1 };

/** Who the page could not say more about than a name somebody typed: "Cell biology", not "cell biology". */
const asName = said => { const name = squeeze(said).replace(/^["“'](.+)["”']$/, "$1"); return (name.charAt(0).toUpperCase() + name.slice(1)).slice(0, LIMITS.name); };
/** A long ask with its material behind it: "make flash cards from this list:" and the list. */
function readGiven(raw, sets) {
  const parted = /^([^\n:]{4,160}?)\s*(?::\s*\n|\n|:\s+)([^]+)$/.exec(raw); if (!parted) return null;
  const head = squeeze(parted[1]).replace(START, "").replace(END, "").replace(new RegExp(`^${WISH}`, "i"), ""), body = parted[2].trim(), turned = TURN_HEAD.exec(head), hit = turned ? null : LIST_HEAD.exec(head);
  if (!turned && !hit) return null; const flash = FLASH.test(head), { kind = "", how = "", rest = "" } = hit?.groups ?? {}; if (turned && !POINT.test(turned[1]) || NOT_A_KIND.test(kind) || !flash && !(sets.length && how)) return null;
  const points = !rest || POINT.test(rest) || !!turned, cards = readPairs(body);
  if (/^(?:to|in|into)$/i.test(how)) { const { name, kind: word } = called(rest), found = meant(name || rest, sets); return cards.length && (found.length || flash && word) ? { do: "put", cards, ids: found.map(({ id }) => id), name: asName(name || rest) } : null; }
  if (!flash) return null; const name = points ? kind : rest;
  if (!turned && /card$/i.test(hit.groups.cards) && cards.length < 2) return null;
  if (cards.length) return { do: "list", cards, name: name ? asName(called(name).name || name) : "" };
  if (!points) return null;
  const items = body.split(/\n|[,;]/).map(squeeze).filter(Boolean);
  if (items.length > 1 && items.length <= MOST && items.every(item => item.length <= 40 && item.split(" ").length < 5) && items.join(", ").length <= 150) return { action: "make", topic: `these words: ${items.join(", ")}`, count: items.length, title: asName(kind || items.join(", ")) };
  return body.length >= 80 ? { action: "text", text: body, count: USUAL, title: kind ? asName(kind) : "" } : null;
}
/** A question with its answer, or "perro = dog": that is a flash card, whatever it was called. */
const TWO_SIDES = /^[^?]{3,}\? ?\S|\S ?= ?\S/;
const JOINED = / (?:means|stands for|translates (?:to|as)) | ?= ?/i, POINTS = /^(?:it|this|that|what|which|he|she|they|who|i|we|you|there|x|y|z)\b/i;
/** "Adios means goodbye and perro means dog" as cards; [] for anything else. */
function moreCards(said) {
  const words = said.replace(/^(?:(?:add|put in|include|and|also|plus|write)[,:]? )+/i, ""); if (!JOINED.test(words) || POINTS.test(words) || ONTO.test(said) || /\bcards?\b/i.test(words)) return [];
  const many = readPairs(words), one = many.length ? null : readPair(words, { sure: true }), cards = one ? [one] : many; return cards.every(({ front }) => front.split(" ").length < 6 && !/\d/.test(front)) ? cards : [];
}
/** One card said in a sentence. */
function readOne(said, sets, lately) {
  // "Add another one: …" is a card right after an answer about cards.
  const text = lately ? said.replace(/^((?:(?:add|make|create|write|put in|save) )?(?:another|one more|a new|a)) one(?=[:,]? )/i, "$1 card") : said;
  const into = INTO.exec(text); if (into) { const { name, kind } = called(into[1]), found = meant(name || into[1], sets), many = readPairs(into[2]), pair = many.length ? null : readPair(into[2]); if (kind && found.length && (many.length || pair)) return { do: "put", cards: many.length ? many : [pair], ids: found.map(({ id }) => id), name }; }
  // FLASH-ADD-1: "add adios means goodbye", "and perro = dog" right after she made cards.
  const more = lately ? moreCards(text) : []; if (more.length) return { do: "put", cards: more, ids: [], name: "" };
  const hit = ONE.exec(text);
  if (hit) {
    let { kind = "", card, to = "", body } = hit.groups; const flash = FLASH.test(card); if (NOT_A_KIND.test(kind) || !flash && !sets.length && !lately && !(!kind && !to && TWO_SIDES.test(body) && /^(?:add|new)\b/i.test(text))) return null;
    // "For my Spanish set: perro = dog": where it goes stands in front of the card.
    const ahead = to ? null : /^([^:,=?]{2,60})[:,] (.+)$/.exec(body); if (ahead && meant(called(ahead[1]).name, sets).length && readPair(ahead[2])) { to = ahead[1]; body = ahead[2]; }
    const place = to ? called(to) : { name: kind, kind: "" }, found = place.name ? meant(place.name, sets) : [], many = readPairs(body), pair = many.length ? null : readPair(body, { sure: !flash && !found.length && !/^(?:add|new)\b/i.test(text) });
    // "Make a card that says happy birthday" is for somebody's birthday.
    if (!flash && !found.length && (to && !place.kind || kind || !/^(?:add|new|put|save)\b/i.test(text))) return null;
    if (pair || many.length) return { do: "put", cards: pair ? [pair] : many, ids: found.map(({ id }) => id), name: place.name };
    return flash && /^(?:add|new|put|write|save)\b/i.test(text) ? { do: "half" } : null;
  }
  if (/^add (?:a |another |a new )?flash ?-?card$/i.test(text)) return { do: "half" };
  const onto = ONTO.exec(text); if (!onto) return null;
  const { name, kind } = called(onto[2]), many = readPairs(onto[1]), pair = readPair(onto[1], { sure: true }); if (!pair || !kind && !sets.some(set => set.name.toLowerCase() === name.toLowerCase()) || NOT_A_KIND.test(name)) return null;
  const found = meant(name, sets); return found.length || FLASH.test(onto[2]) || sets.length && name && /cards|deck/i.test(kind) && !OTHER.test(name) ? { do: "put", cards: many.length ? many : [pair], ids: found.map(({ id }) => id), name: /^(?:a|new|another)?$/i.test(name) ? "" : name } : null;
}
/** What fits the answer she gave last. */
function readFollow(plain, lately, flash) {
  if (UNDO.test(plain)) return lately.undo && JSON.stringify(flash.sets) === lately.undo.now ? { do: "undo", was: lately.undo.was, set: lately.set ?? lately.undo.was[0]?.id } : null;
  if (lately.sure) { if (YES.test(plain)) return lately.sure; if (NO.test(plain)) return { do: "no" }; }
  // "Quiz me on my Spanish cards" is no answer to "which set does it go in".
  if (!lately.wish || plain.length > 70 || /^(?:quiz|test|drill|practi[cs]e|study|review|delete|remove|rename|how|make|create) /i.test(plain)) return null; if (NO.test(plain)) return { do: "no" };
  const { wish, among, cards } = lately, at = /^(?:the )?(first|second|third|last)(?: one)?$/i.exec(plain), pick = list => at ? list.at(ORDER[at[1].toLowerCase()]) : null;
  if (cards) { const found = pick(cards) ?? cards.find(({ front }) => wordsOf(front).join(" ") === wordsOf(plain).join(" ")); return found ? { do: "dropcard", cards: [found] } : null; }
  const said = plain.replace(/^(?:i mean(?:t)? |it's |just |put it |add it )?(?:to |in |into )?/i, "").replace(/ (?:one|please)$/i, "");
  const fresh = wish.do === "put" && /^(?:an? )?(?:new|another)(?: (?:one|set|deck))?(?:,? (?:called|named) (.+))?$/i.exec(said); if (fresh) return { ...wish, ids: [], fresh: true, name: fresh[1] ? asName(fresh[1]) : "" };
  const found = pick(among.map(id => flash.get(id)).filter(Boolean)) ?? meant(called(said).name, among.map(id => flash.get(id)).filter(Boolean)); const ids = [found].flat().map(({ id }) => id); return ids.length === 1 ? { ...wish, ids } : null;
}

/** What was asked of the flash cards: {do} is answered below, {action} is one of the page's own.
 * @param flash from createFlash(), or null where no sets are known  @param lately what her last answer was about, if that was one about flash cards */
export function parseFlashRequest(content, own = "en", { flash = null, lately = null } = {}) {
  const raw = String(content ?? "").trim().replace(/[’‘]/g, "'"), sets = flash?.sets ?? []; if (!raw || raw.length > 20_000) return null;
  const given = readGiven(raw, sets); if (given) return given; if (raw.length > 400 || /\n/.test(raw)) return null;
  const text = squeeze(raw).replace(START, "").replace(END, ""), plain = text.replace(kept(`^${WISH}`, "i"), ""), flashy = FLASH.test(text);
  const follow = lately && flash ? readFollow(plain, lately, flash) : null; if (follow) return follow;
  const last = lately ? flash?.get(lately.set) ?? (typeof lately.made === "string" && sets[0]?.id !== lately.made ? sets[0] : null) ?? null : null, ids = list => list.map(({ id }) => id);
  const pair = readOne(plain, sets, lately); if (pair) return pair.do !== "put" || pair.ids.length || !last ? pair : pair.name ? { ...pair, near: last.id } : { ...pair, ids: [last.id] };
  /** The sets of "my Spanish cards", "all my cards" or "it"; null when nothing here is called so. */
  const which = said => {
    if (THAT_SET.test(said) && last) return { ids: [last.id] };
    // "My biology notes" are no cards, but "my biology exam cards" are those about biology.
    const { name, kind } = called(said), titled = / (?:set|deck)$/i.test(said) && sets.find(set => set.name.toLowerCase() === said.toLowerCase().replace(/^the | (?:set|deck)$/g, "")), found = titled ? [titled] : meant(name, sets, !!kind); if (found.length) return { ids: ids(found), kind, name };
    if (kind && (!name || EVERY_SET.test(name)) && !/^(?:set|deck|stack)$/i.test(kind)) return sets.length ? { ids: ids(sets), every: true, kind } : null;
    return name && kind && !NOT_A_KIND.test(name) && (FLASH.test(said) || sets.length && /card|deck/i.test(kind) && !OTHER.test(name)) ? { ids: [], kind, name } : null;
  };

  if (sets.length) {
    const many = MORE_OF_IT.exec(plain); if (many && (last || flashy && sets.length === 1)) return { do: "more", ids: [(last ?? sets[0]).id], count: countOf(many.groups.count, 10) };
    const more = first(MORE, plain); if (more) { const { count, count2, name = "", to = "" } = more.groups, found = to ? which(to) : name ? which(`${name} cards`) : null; if (found?.ids.length && !found.every) return { do: "more", ids: found.ids, count: countOf(count ?? count2, 10) }; }
  }
  // The cards she was asked for are not written yet, or that did not work out.
  if (!sets.length && lately && flash && (/^(?:quiz|test|drill|ask) me(?: (?:on|with|about) (?:it|them|those|these|that))?$/i.test(plain.replace(TIME, "")) || /^(?:delete|remove|study|practi[cs]e|review|learn|open|show me) (?:it|them|those|these|that)(?: all)?$/i.test(plain))) return { do: "early" };
  const reset = first(RESET, plain); if (reset) { const found = which(reset[1]); if (found && (found.kind || THAT_SET.test(reset[1]) || /over/i.test(plain))) return found.ids.length ? { do: "reset", ids: found.ids, every: found.every } : { do: "none", name: found.name }; }
  const named = first(RENAME, text); if (named) { const found = which(named[1]) ?? (meant(named[1], sets).length ? { ids: ids(meant(named[1], sets)), kind: "" } : null); if (found && !found.every && (found.kind || last && THAT_SET.test(named[1]))) return found.ids.length ? { do: "rename", ids: found.ids, name: asName(named[2]) } : { do: "none", name: found.name }; }
  // "Change dog to puppy", "fix the spelling of gato to gatto": one side of a card, where just that stands.
  const turn = last && /^(?:change|correct|fix|replace)(?: the spelling of)? (?:the )?(.{1,80}?) (?:to|with|into) (.{1,120})$/i.exec(plain);
  if (turn) { const same = side => squeeze(side).toLowerCase() === turn[1].toLowerCase(), at = last.cards.findIndex(card => same(card.front) || same(card.back)); if (at >= 0) return { do: "mendcard", set: last.id, at, side: same(last.cards[at].front) ? "front" : "back", to: turn[2] }; }
  const drop = DROP.exec(plain);
  // "Delete dog", right after her cards: the card with just that on one side.
  const side = (plain.match(/^take (?:the )?(.+?)(?: card)? out$|^take out (?:the )?(.+?)(?: card)?$/i) ?? []).slice(1).find(Boolean) ?? drop?.[1].replace(/^(?:the |my )?(?:card )?(?:(?:for|about|with|saying) )?|(?: flash ?-?)? card$/gi, "").trim(), hold = places => places.flatMap(set => set.cards.filter(one => [one.front, one.back].some(text => wordsOf(text).join(" ") === wordsOf(side).join(" ") && wordsOf(side).length)).map(({ front }) => ({ set: set.id, front }))), here = side && last ? hold([last]) : [];
  // The set she spoke of last comes first; with the word card in it, the others are looked through too.
  const sided = here.length || !side || !/ card$|^(?:the |my )?card /i.test(drop?.[1] ?? "") ? here : hold(sets);
  if (sided.length && !THAT_SET.test(side)) return { do: "dropcard", cards: sided, about: side };
  if (drop) {
    const card = ONE_CARD.exec(drop[1]);
    if (card && sets.length) {
      const [, newest, says, about, from] = card, place = from ? meant(called(from).name || from, sets) : sets;
      if (!about) { const it = lately?.card && !from ? lately.card : (newest && (last || says || from)) ? { set: (from ? place[0] : last ?? sets[0])?.id, at: -1 } : null, set = it && flash.get(it.set), one = set?.cards.at(it.at); return one ? { do: "dropcard", cards: [{ set: set.id, front: one.front }] } : null; }
      const words = wordsOf(about), hits = place.flatMap(set => set.cards.filter(one => { const has = wordsOf(`${one.front} ${one.back}`); return words.length && words.every(word => has.includes(word)); }).map(({ front }) => ({ set: set.id, front }))), exact = hits.filter(({ front }) => wordsOf(front).join(" ") === words.join(" "));
      if (hits.length) return { do: "dropcard", cards: exact.length === 1 ? exact : hits, about }; if (says || last) return { do: "nocard", about };
      return null;
    }
    const found = which(drop[1]); if (found && (found.kind || THAT_SET.test(drop[1]))) return found.ids.length ? { do: "drop", ids: found.ids, every: found.every } : { do: "none", name: found.name };
  }
  // "What should I study today", and "how many French verbs do I have to learn" with a set of that name.
  if (sets.length) {
    const ask = plain.replace(TIME, ""), study = STUDY_WHAT.exec(ask); if (study && (study[1] || /(?:study|review|revise)(?: next)?$/i.test(ask) && flash.sets.some(set => set.cards.some(card => card.plan)))) return { do: "due", ids: ids(sets), every: true };
    const many = NAMED_MANY.exec(ask), own = many && sets.find(set => set.name.toLowerCase() === many[1].toLowerCase()); if (own) return { do: many[2] ? "due" : "count", ids: [own.id] };
  }
  const due = first(DUE, plain.replace(TIME, "")); if (due) { const { name = "", to = "", cards = "" } = due.groups, about = to || name, found = about && !/^(?:flash|any|more|new)$/i.test(about) ? which(to || `${name} cards`) : null; if (found?.ids.length) return { do: "due", ids: found.ids, every: found.every }; if (!about && (sets.length || FLASH.test(cards))) return sets.length ? { do: "due", ids: ids(sets), every: true } : { action: "due" }; }
  const hard = HARD.exec(plain); if (hard && sets.length && (hard[2] ?? hard[4]) && (/card/i.test(hard[2] ?? hard[4]) || last)) { const found = hard[1] ? which(`${hard[1]} cards`) : null; if (!hard[1] || found?.ids.length) return { do: "hard", ids: found?.ids ?? ids(sets) }; }
  const count = first(COUNT, plain); if (count) { const { name = "", to = "", cards = "" } = count.groups, about = to || name, found = about ? which(to || `${name} ${cards}`) : null; if (found?.ids.length && !found.every && (found.kind || cards)) return { do: "count", ids: found.ids }; if ((!about || found?.every) && (FLASH.test(cards) || (sets.length || lately) && /card|deck|set/i.test(cards))) return sets.length ? { do: "count", ids: ids(sets), every: true } : { action: "open" }; }
  if (sets.length) {
    const when = first(WHEN, plain); if (when) { const found = when[1] ? which(when[1]) : null; if (found?.ids.length && found.kind) return { do: "when", ids: found.ids, every: found.every }; if (!when[1] && (flashy || last)) return { do: "when", ids: last ? [last.id] : ids(sets), every: !last }; }
    const fare = first(FARE, plain); if (fare) { const found = which(fare[1]); if (found?.ids.length && (found.kind || last)) return { do: "fare", ids: found.ids, every: found.every }; }
  }
  if (last && /^(?:quiz|test|drill|ask) me$/i.test(plain)) return { do: "study", ids: [last.id], quiz: true };
  const learn = first(STUDY, plain.replace(TIME, ""));
  if (learn) {
    const { quiz, loose = "", what } = learn.groups, looks = /^show/i.test(loose); if (sets.length && HARD_ONES.test(what) && (/card/i.test(what) || lately) && (lately?.hard || !/^(?:those|them|these)/i.test(what))) return { do: "study", hard: true, ids: lately?.ids ?? ids(sets), quiz: true };
    const all = /^(?:all|every|everything)\b/i.test(what), found = which(what);
    // "Practice Spanish" is about the cards while there is a set of that name; "open Spanish" is not.
    if (found?.ids.length && found.every && /^(?:open|show)/i.test(loose)) return { action: "open" };
    if (found?.ids.length === 1 && found.kind && looks) return { do: "look", ids: found.ids };
    if (found?.ids.length && (found.kind || quiz || THAT_SET.test(what))) return { do: "study", ids: found.ids, every: found.every, all: all && !found.every, quiz: !!quiz };
    if (found && !found.ids.length && (FLASH.test(what) || quiz && /card|deck/i.test(found.kind))) { const ready = readyFor(found.name, own); return ready ? { action: "ready", ready } : { do: "none", name: found.name, offer: true }; }
  }
  return parsePlain(content, own);
}

// ---- what is done, and what she says ----
const clip = words => { const line = squeeze(words); return line.length > 70 ? `${line.slice(0, 67).trimEnd()}…` : line; }, side = words => clip(String(words).split("\n")[0]);
/** Does what was said. @returns {{text, lately, open}} `open` is what the page is opened with, null when it stays closed; `lately` is what the next sentence may be about. */
export function answerFlash(wish, flash, { now = new Date(), listed = names => names.join(", "), words = text => text, from = "", name = "" } = {}) {
  const sets = (wish.ids ?? []).map(id => flash.get(id)).filter(Boolean), [one] = sets, ids = sets.map(({ id }) => id), was = flash.sets, noRoom = { text: "Your flash cards are full. Delete a set you no longer need, and ask me again.", open: {} };
  const some = names => names.length > 6 ? `${names.slice(0, 5).join(", ")} …` : listed(names), either = names => names.length > 6 || names.length < 2 ? some(names) : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`, size = list => list.reduce((sum, set) => sum + set.cards.length, 0), waiting = list => { const { due, fresh } = todays(list, now); return due.length + fresh.length; };
  const done = (text, more = {}) => ({ text, open: null, ...more, lately: { ...more.lately, undo: { was, now: JSON.stringify(flash.sets) } } }), choose = act => ({ text: `${act.do === "put" ? "Which set does it go in" : "Which set do you mean"}: ${either(sets.map(set => set.name))}?`, open: null, lately: { wish: act, among: ids } });
  if (wish.action) {
    const plain = wish.action === "text" ? { ...wish, action: "from" } : wish, waits = waiting(flash.sets), text = flashAnswer(plain, { due: waits, sets: flash.sets.length, full: flash.full, from: wish.action === "text" ? "your text" : from, name });
    return { text, open: plain, lately: ["make", "from", "ready"].includes(plain.action) ? { made: flash.sets[0]?.id ?? "" } : {} };
  }
  if (wish.do === "no") return { text: "Okay, everything stays as it is.", open: null, lately: {} };
  if (wish.do === "undo") return flash.restore(wish.was) ? { text: "Done, your flash cards are as they were.", open: null, lately: flash.get(wish.set) ? { set: wish.set } : {} } : noRoom;
  if (wish.do === "early") return { text: flashAnswer({ action: "open" }), open: { action: "open" }, lately: {} };
  if (wish.do === "half") return { text: "Tell me both sides of the card, for example: add a flash card, perro = dog.", open: null, lately: {} };
  if (wish.do === "none") return wish.offer ? { text: `You have no set called ${asName(wish.name)}. Shall I write cards about it?`, open: null, lately: { sure: { action: "make", topic: wish.name, count: USUAL } } } : { text: `You have no set called ${asName(wish.name)}.${flash.sets.length ? ` Your sets: ${some(flash.sets.map(set => set.name))}.` : ""}`, open: null, lately: {} };
  if (wish.do === "nocard") return { text: `You have no card about this: ${clip(wish.about)}.`, open: null, lately: {} };
  if (wish.do === "list") { const set = flash.add({ name: wish.name || words("My cards"), cards: wish.cards }); return set ? done(`I made ${set.cards.length} cards from your list. Look them over, then learn them.`, { open: { action: "cards", id: set.id }, lately: { set: set.id } }) : noRoom; }
  if (wish.do === "put") {
    const room = flash.sets, places = sets.length ? sets : wish.fresh || wish.name || room.length > 1 && room.every(set => readyFor(set.name)) ? [] : room; if (places.length > 1) return { ...choose(wish), text: `Which set does it go in: ${either(places.map(set => set.name))}?`, lately: { wish, among: places.map(({ id }) => id) } };
    let [set] = places;
    // FLASH-NAME-1: "add one to my Spanish cards" right after cards that got no name: those are the Spanish ones.
    const nameless = !set && !wish.fresh && wish.name ? flash.get(wish.near) : null; if (nameless?.name === words("My cards") && flash.change(nameless.id, { name: asName(wish.name) })) set = flash.get(nameless.id);
    if (!set) set = flash.add({ name: wish.name ? asName(wish.name) : words("My cards") }); if (!set) return noRoom;
    const cards = [...set.cards], key = front => wordsOf(front).join(" ") || front, first = wish.cards[0], here = cards.findIndex(card => key(card.front) === key(first.front)), same = here >= 0 && squeeze(cards[here].back).toLowerCase() === first.back.toLowerCase();
    if (wish.cards.length === 1 && same) return { text: `That card is in ${set.name} already: ${side(first.front)}`, open: null, lately: { set: set.id } };
    let fresh = 0; for (const { front, back } of wish.cards) { const at = cards.findIndex(card => key(card.front) === key(front)); if (at < 0) { cards.push({ front, back, plan: null }); fresh++; } else if (squeeze(cards[at].back).toLowerCase() !== back.toLowerCase()) cards[at] = { front, back, plan: null }; }
    if (fresh > flash.room(set.id)) return { text: `There is no room left in this set: ${set.name}.`, open: null, lately: {} }; if (!flash.change(set.id, { cards })) { flash.restore(was); return noRoom; }
    if (wish.cards.length > 1) return done(`The cards are in ${set.name} now.`, { lately: { set: set.id } });
    return done(here >= 0 ? `I changed that card in ${set.name}: ${side(first.front)} = ${side(first.back)}` : `The new card is in ${set.name}: ${side(first.front)} = ${side(first.back)}`, { lately: { set: set.id, card: { set: set.id, at: here >= 0 ? here : cards.length - 1 } } });
  }
  if (wish.do === "mendcard") {
    const set = flash.get(wish.set), cards = set?.cards.map((card, n) => n === wish.at ? { ...card, [wish.side]: wish.to } : card); if (!set || !flash.change(set.id, { cards })) return noRoom; const card = flash.get(set.id).cards[wish.at];
    return done(`I changed that card in ${set.name}: ${side(card.front)} = ${side(card.back)}`, { lately: { set: set.id, card: { set: set.id, at: wish.at } } });
  }
  if (wish.do === "dropcard") {
    if (wish.cards.length > 1) return { text: `Which card do you mean: ${some(wish.cards.slice(0, 6).map(({ front }) => side(front)))}?`, open: null, lately: { wish, cards: wish.cards } };
    const [{ set: id, front }] = wish.cards, set = flash.get(id), at = set?.cards.findLastIndex(card => card.front === front) ?? -1; if (at < 0) return { text: `You have no card about this: ${side(front)}.`, open: null, lately: {} };
    flash.change(id, { cards: set.cards.filter((_, n) => n !== at) }); return done(`The card is gone from ${set.name}: ${side(front)}`, { lately: { set: id } });
  }
  if (!sets.length) return { text: flashAnswer({ action: "open" }), open: {}, lately: {} };
  if (wish.do === "drop") {
    if (sets.length > 1 && !wish.every) return choose(wish);
    if (sets.length > 1 && !wish.sure) return { text: `Shall I delete all of your ${sets.length} sets, with ${size(sets)} cards?`, open: null, lately: { sure: { ...wish, sure: true } } };
    if (!flash.restore(was.filter(({ id }) => !ids.includes(id)))) return noRoom; return done(sets.length > 1 ? "All your flash cards are gone. Say “undo” and they are back." : `The set ${one.name} is gone. Say “undo” and it is back.`);
  }
  if (wish.do === "reset") {
    if (sets.length > 1 && !wish.every) return choose(wish);
    for (const set of sets) if (!flash.change(set.id, { cards: set.cards.map(card => ({ ...card, plan: null })) })) { flash.restore(was); return noRoom; }
    return done(sets.length > 1 ? "All your sets start from the beginning again. Say “undo” to take that back." : `The set ${one.name} starts from the beginning again. Say “undo” to take that back.`, { lately: sets.length > 1 ? {} : { set: one.id } });
  }
  if (wish.do === "rename") { if (sets.length > 1) return choose(wish); return flash.change(one.id, { name: wish.name }) ? done(`The set ${one.name} is called ${wish.name} now.`, { lately: { set: one.id } }) : noRoom; }
  if (wish.do === "more") {
    if (sets.length > 1) return choose(wish); const count = Math.min(wish.count, flash.room(one.id)); if (!count) return { text: `There is no room left in this set: ${one.name}.`, open: null, lately: {} };
    return { text: `I am writing ${count} more for ${one.name}. Read them through before you learn them, because I can be wrong.`, open: { action: "more", id: one.id, count }, lately: { set: one.id } };
  }
  const single = sets.length === 1, about = { ids, ...(single && { set: one.id }) }, due = waiting(sets), back = () => { const days = nextDay(sets, now); return days === null || days < 1 ? "" : ` The next ones come back ${days === 1 ? "tomorrow" : days < 60 ? `in ${days} days` : `in ${Math.round(days / 30.4)} months`}.`; };
  const waits = () => single ? due === 1 ? `One card is waiting in ${one.name}.` : `${due} cards are waiting in ${one.name}.` : due === 1 ? "One card is waiting for you today." : `${due} cards are waiting for you today.`;
  if (wish.do === "due" || wish.do === "when") {
    if (!due) return { text: `Nothing is due today.${back()}`, open: null, lately: about }; const by = sets.map(set => [set, waiting([set])]).filter(([, n]) => n);
    return { text: `${waits()}${by.length > 6 ? `\n\n${by.map(([set, n]) => `- ${set.name} (${n})`).join("\n")}` : by.length > 1 ? ` By set: ${some(by.map(([set, n]) => `${set.name} (${n})`))}.` : ""}`, open: wish.do === "due" ? {} : null, lately: about };
  }
  if (wish.do === "count" || wish.do === "look") return { open: wish.do === "look" ? { action: "cards", id: one.id } : null, lately: about, text: single ? one.cards.length === 1 ? `There is one card in ${one.name}.` : `There are ${one.cards.length} cards in ${one.name}.` : sets.length > 6 ? `You have ${size(sets)} flash cards in ${sets.length} sets:\n\n${sets.map(set => `- ${set.name} (${set.cards.length})`).join("\n")}` : `You have ${size(sets)} flash cards in ${sets.length} sets: ${some(sets.map(set => `${set.name} (${set.cards.length})`))}.` };
  if (wish.do === "fare") {
    const cards = sets.flatMap(set => set.cards).filter(whole), begun = cards.filter(card => card.plan).length, well = cards.filter(card => card.plan?.[9] >= 21).length;
    return { text: `${single ? `You have begun ${begun} of the ${cards.length} cards in ${one.name}.` : `You have begun ${begun} of your ${cards.length} flash cards.`}${well ? ` You know ${well} of them well enough to rest for three weeks or more.` : ""}`, open: null, lately: about };
  }
  const tough = hardest(sets); if (wish.do === "hard") return tough.length ? { text: `These give you the most trouble: ${some(tough.slice(0, 5).map(({ set, at }) => side(flash.get(set).cards[at].front)))}`, open: null, lately: { ...about, hard: true } } : { text: "No card has given you trouble so far.", open: null, lately: about };
  // ---- learning ----
  if (wish.hard) return tough.length ? { text: "Here are the cards that give you the most trouble.", open: { action: "study", ids, picked: tough.slice(0, 20) }, lately: about } : { text: "No card has given you trouble so far.", open: null, lately: about };
  if (!sets.some(set => set.cards.some(whole))) return { text: `There are no cards to learn yet in this set: ${one.name}.`, open: { action: "cards", id: one.id }, lately: about };
  if (wish.all && size(sets) > 1) { const picked = practice(sets, now, { all: true }); return { text: `Here are all ${picked.length} cards of ${some(sets.map(set => set.name))}.`, open: { action: "study", ids, picked }, lately: about }; }
  if (due) return { text: waits(), open: { action: "study", ids }, lately: about };
  // Whoever asks to be quizzed is quizzed, also on a day with nothing due.
  const picked = practice(sets, now); return picked.length ? { text: "Nothing is due today, so here is some practice anyway.", open: { action: "study", ids, picked }, lately: about } : { text: "Nothing is due today.", open: { action: "study", ids }, lately: about };
}
