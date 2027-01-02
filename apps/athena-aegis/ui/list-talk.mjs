/**
 * LIST-TALK-1: the rest of what people say about a list. "Running low on dish
 * soap", "don't forget the butter", "never mind the ham", "make that 3", "I got
 * everything". lists.mjs asks here last, so nothing it already understands can
 * change. Without a list in the last answer only what is surely about a list
 * counts; the other words stay talk, and her model answers them.
 */
import { RegExp } from "./kept-pattern.mjs";
import { flat, noAmount, sameThing, splitItems, stems } from "./list-words.mjs";
import { isGrocery } from "./list-aisles.mjs";
import { withoutPeriod } from "./track-words.mjs";
import { SMALL } from "./reminder-times.mjs";

const SHOPPING = "shopping", TODO = "todo";
const NUMBER = "(?:\\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|a dozen|half a dozen|two dozen|a couple(?: of)?)";
const PACKED = "(?:packs?|packets?|bags?|box(?:es)?|cans?|bottles?|cartons?|jars?|loa(?:f|ves)|bunch(?:es)?|gallons?|pounds?|lbs?|ounces?|oz|kilos?|kg|lit(?:er|re)s?|dozen|rolls?|bars?)";
/** Only how much: "3", "two bags". */
const ONLY_AMOUNT = new RegExp(`^(${NUMBER})(?: (${PACKED}))?(?: of)?$`, "i");
// Things that are counted one by one: two apples, but two milk.
const COUNTED = /\b(?:egg|banana|apple|orange|lemon|lime|onion|potato|tomato|carrot|cucumber|avocado|peach|pear|plum|mango|melon|pineapple|zucchini|bagel|muffin|bun|tortilla|steak|burger|pizza|cake|pie|cookie|cupcake|candle|card|battery|bulb|sponge|notebook|pencil|pen|flashlight|lamp|tent|bag|box|toy|book|shirt|towel|blanket|chair|plate|cup|bottle|jar|candy bar)$/i;
const many = word => /[^su]s$/i.test(word) ? word : /[^aeiou]y$/i.test(word) ? `${word.slice(0, -1)}ies` : /(?:ch|sh|x|s|potato|tomato)$/i.test(word) ? `${word}es` : `${word}s`;
/** "2" for milk is "2 milk", "two bags" are "two bags of milk", three for an apple "3 apples". */
export function withAmount(amount, thing) {
  const m = ONLY_AMOUNT.exec(flat(amount)); if (!m) return "";
  // "2 gallons of milk", and then "make it 3": gallons still.
  const was = !m[2] && readCount(thing); if (was?.pack && !/^(?:half )?an? |couple/i.test(m[1])) return writeCount({ ...was, many: /^\d/.test(m[1]) ? Number(m[1]) : /^an?$/i.test(m[1]) ? 1 : SMALL[m[1].toLowerCase()] ?? was.many, twelve: false });
  // "A rope" is one of several, "rope" may be a length.
  const single = COUNTED.test(noAmount(thing)) || /^(?:an?|one|1) (?!.* of )/i.test(flat(thing));
  const name = noAmount(thing).replace(/^\p{Lu}(?=\p{Ll})/u, letter => letter.toLowerCase()), one = /^(?:1|an?|one)$/i.test(m[1]);
  return `${m[1].replace(/ of$/i, "")}${m[2] ? ` ${m[2]}${/^dozen$/i.test(m[2]) ? "" : " of"}` : /^a couple/i.test(m[1]) ? " of" : ""} ${!one && single && (!m[2] || /^dozen$/i.test(m[2])) ? many(name) : name}`;
}

const SHORT = /^(?:(?:almost|nearly|all|completely|just about|about) )*(?:out of|(?:running |getting )?(?:low|short) on|running out of) (.+)$/i, RAN_OUT = /^(?:i|we) (?:just |almost |nearly |have |'ve )*(?:ran|run) (?:out of|low on) (.+)$/i;
const GONE = /^(?:the |our )?(.+?) (?:is|are|has|have) (?:all |almost |nearly |just )*(?:gone|run out)$|^(?:the |our )?(.+?) (?:just )?ran out$|^there(?:'s| is| are|'re) no(?: more)? (.+?) left$|^there(?:'s| is| are) no more (.+)$|^(?:i|we) (?:have no|don't have any|haven't got any|are down to no) (?:more )?(.+?) left$|^no more (.+?) left$/i;
const MORE = "(?:some more |a few more |more |some |any more |another |extra |a few )", GET = new RegExp(`^(?:go )?get (?:me |us )?((?:${MORE}|${NUMBER} (?:${PACKED} )?(?:of )?).+)$`, "i"), GET_BARE = /^(?:go )?get (?!me |us )(.{3,60})$/i;
const NEED = new RegExp(`^(?:(i|we)(?:'ll| will|'re going to| are going to|'m going to)?(?: still| also| really| do| probably)* )?need(?: to have)? (${MORE})?(.+)$`, "i"), USE = new RegExp(`^(?:i|we) could (?:use|do with) (${MORE})(.+)$`, "i");
/** "I need to figure out what to cook with rice" and "I need an idea for chicken" ask her something. */
export const NOT_THE_THING = /^to (?!(?:buy|get|grab|pick up|order)\b)|\b(?:what|how|which|whether) (?:to|i|we|can|should|do|goes)\b|^(?:an? |some |any |the |your |more |new |good |easy |quick )*(?:ideas?|help|advice|tips?|recipes?|suggestions?|ways?|inspiration)\b/i;
/** "Need coffee" is a sigh, "need milk" is an errand. */
const LONGING = /^(?:some )?(?:coffee|tea|chocolate|wine|beer|water|pizza|ice cream|candy|snacks?|cake)$/i;
const FORGET = /^(?:and )?don't (?:(?:let (?:me|us)|you) )?forget (?:about )?(?:to (?:buy|get|grab|pick up) )?(?:the |some |any |my |our |more )?(.+)$/i, TIMED = /\b(?:at|by|on|in|tomorrow|tonight|today|when|before|after|until|next|every)\b/i;
const CLEAR_GOT = /^(?:clear|remove|delete|hide|take|erase|cross|drop|get rid of)(?: out| away| off)? (?:all )?(?:(?:(?:the|those) )?(?:ones|things|items|stuff|food|groceries)|what(?:ever)?|everything|anything|all)(?: that)?(?: (?:i|we)(?:'ve| have)?(?: already| just)* (?:got|bought|have|picked up|did|done|finished|(?:checked|ticked|crossed)(?: off)?)| (?:is |are |'s )?(?:already )?(?:done|bought|finished|(?:checked|ticked|crossed)(?: off)?))(?: already)?(?: off| (?:from|on) (?:my|the|our) (?:(shopping|grocery|to-do) )?list)?$/i;
const GOT_ALL = /^(?:(?:i|we)(?:'ve| have|'m| am|'re| are)?(?: just| already| finally| now)* )?(got|bought|picked up|did|done with|finished|done)(?: with)? (?:everything|it all|all of (?:it|them|that|those)|them all|all|the whole (?:list|lot|thing)|the lot)( done)?(?: (?:on (?:(?:my|the|our) (?:(shopping|grocery|to-do) )?list|there)))?$/i;
const GOT = /^(?:(?:i|we)(?:'ve| have)?(?: just| already| finally| now)* )?(?:got|bought|picked up|grabbed) (?:the |some |my |our )?(.+?)(?: already| now)?$/i;
const EMPTY = /^(?:clear|empty|wipe|delete|remove|erase|take)(?: out| off)? (?:it out|them all|all of (?:it|them)|everything|it all|all)(?: out| off)?$/i;
/** "Undo", "scratch that", "oops, put it back": the last change of a list. */
const BACK = /^(?:(?:oops|whoops|wait|no|sorry|oh|oh no|uh oh|my bad|never ?mind|actually|ok(?:ay)?|please)[,.!]* )*(?:undo(?: (?:that|it|this))?|scratch that|take (?:that|it) back|(?:put|bring) (?:that|it|them|those) back)[.!?]*$/i;
// "What did I add to my list yesterday", "what's the oldest thing on my to-do list": a list knows when each thing came on it.
const KIND_ON = /^(?:what|which) (\p{L}{3,20}) (?:are|is|do (?:i|we) have) (?:on|in) (?:(?:my|our|the) )?(.{2,40}?)(?: list)?$/iu, CAME_ON = /^what (?:all )?(?:did (?:i|we)|have (?:i|we)) (?:add(?:ed)?|put|write|written) (?:to|on|onto|down on) (?:(?:my|our|the) )?(.{2,40}?)(?: list)?$/i, AGE_OF = /^(?:what(?:'s| is)|which (?:one )?is) the (oldest|newest|latest) (?:thing|item|task|to-?do|one) (?:on|in) (?:(?:my|our|the) )?(.{2,40}?)(?: list)?$|^what(?:'s| is| has) been (?:on|in) (?:(?:my|our|the) )?(.{2,40}?)(?: list)? (?:the )?longest$|^what did (?:i|we) (?:add|put) (?:to|on) (?:(?:my|our|the) )?(.{2,40}?)(?: list)? (?:last|most recently)$/i;
export const undoes = raw => BACK.test(flat(String(raw ?? "").replace(/[’]/g, "'")));
/** Words for the thing her last answer named. */
export const IT = /^(?:it|that|this|them|those|these|(?:that|this) one|both(?: of (?:them|those))?)$/i;
const TAKES_IT = /^(?:(?:remove|delete|drop|erase|lose|get rid of) (?:it|that|this|that one|this one|them|those|both(?: of (?:them|those))?)(?: (?:off|out|away))?|(?:take|scratch) (?:it|that|this|that one|this one|them|those|both(?: of (?:them|those))?) (?:off|out|away))(?: (?:from )?(?:my|the|that) list| there)?(?: again)?$|^(?:i|we) (?:don't|do not|no longer) need (?:it|that|them|those|that one)(?: any ?more)?$/i;
export const takesIt = text => TAKES_IT.test(text);
const HAVE_IT = /^(?:i|we)(?:'ve| have)?(?: already| just)* (?:got|have|bought|picked up|grabbed|found|did) (?:it|that|them|those|that one|both(?: of (?:them|those))?)(?: already)?$/i;
/** What a thing to do begins with. */
export const CHORE = /^(?:to )?(?:call|phone|ring|text|email|write|send|mail|post|pay|buy|get|pick up|drop off|return|bring|take|clean|wash|vacuum|dust|sweep|mop|scrub|wipe|tidy|organi[sz]e|sort|fold|iron|cook|bake|feed|walk|water|mow|rake|weed|plant|trim|paint|fix|repair|replace|change|charge|fill|empty|book|schedule|cancel|renew|sign|print|finish|start|do|make|plan|pack|unpack|visit|meet|ask|learn|study|read|practice|practise|find|order|cut|move|set up|put away|wrap|build|install|update|back up) (?=\S)/i;
const NEVER_MIND = /^(?:(?:oh|ok(?:ay)?|actually|wait|no|well)[, ]+)*never ?mind (?:about )?(?:the |that |those )?(.+?)[.!?]*$/i, LEAVE_OUT = /^(?:forget|leave out|cancel|skip|lose)(?: about)? (?:the |that |those )?(.+)$/i, WITHOUT = /^(?:(?:i|we)(?: don't|n't| do not)(?: really)? (?:want|need)(?: any)?|(?:don't|do not|no longer|won't|didn't) need(?: any)?|(?:there's )?no need (?:for|to (?:buy|get)))(?: any| more)* (?:the |that |those )?(.+?)(?: (?:any ?more|after all|this time|today|now))?$|^(?:i|we) changed my mind about (?:the )?(.+)$/i;
const HAVE = /^(?:(?:i|we)(?: actually| do| just)* (?:have|found|'ve got|have got|got)|there(?:'s| is| are)) (?:the |a |some |enough |plenty of |lots of |a lot of |more )*(.+?) (?:already|at home|left|(?:here|on hand)|in the (?:fridge|freezer|pantry|cupboard|cabinet|house|basement|garage))+$|^(?:i|we) (?:still have|have enough|have plenty of|have lots of) (?:the |some |enough )*(.+)$|^(?:i'm|i am|we're|we are) (?:all )?(?:good|fine|set|stocked)(?: up)? (?:on|for|with) (?:the )?(.+)$/i;
const NONE = /^(?:i|we) (?:have no|don't have any|haven't got any) (?:more )?(.+)$/i, BOUGHT = /^(?:did|have|has) (?:i|we)(?: already)? (?:get|got|gotten|buy|bought|pick(?:ed)? up) (?:the |any |some |my )?(.+?)(?: already| yet)?$/i;
const HAS = /^(?:did|have|has) (?:i|we|you|she|he|anyone|someone)(?: already)? (?:put|add(?:ed)?|write|written|include[d]?|got)(?: down)? (?:the |any |some )?(.+?)(?: down)?(?: already| yet)?(?: (?:on|to|in) (?:(?:my|our|the) (?:(shopping|grocery|to-do) )?list|there|it))?(?: already| yet)?$/i, HOW_MANY = /^how (?:many|much) (.+?) (?:do|did|should) (?:i|we) (?:still )?(?:need|get|buy|have to get|have to buy|say|put)(?: on (?:there|the list|my list))?$/i;
const TO_BUY = /^what(?:'s| is)(?: still)? (?:left|still) to (?:buy|get|pick up)$|^(?:is there )?anything (?:else )?(?:left )?(?:to (?:buy|get)|(?:i|we) (?:still )?need)(?: to (?:buy|get))?$|^what do (?:i|we) still need(?: to (?:buy|get))?$|^what are we (?:out of|missing)$/i, TO_DO = /^what(?:'s| is)(?: still)? (?:left|still) to (?:do|be done|get done)$|^(?:is there )?anything (?:else )?left to do$/i, WHAT_ELSE = /^what (?:else )?(?:do (?:i|we) need|(?:am i|are we) missing)$|^what's missing$/i;
const NAME_ONLY = /^(?:my |the |our )?(?:(grocer(?:y|ies)|shopping)|(to-dos?|to do|tasks?))$/i, THE_LIST = /^(?:(?:show|see|view|open)(?: me)?(?: (?:it|that|them|(?:my|the|our) list))?|let me see(?: (?:it|that))?|(?:my|the|our) list)$/i;
// ---- How many: "3 more apples", "take 2 off the eggs", "double the pears" ----
const PACKS = `${PACKED}|pints?|quarts?|cups?|ounces?|grams?|g|tins?|tubs?|sticks?|heads?|slices?|cases?|trays?|tubes?|sacks?|pairs?`, COUNTS = "\\d{1,3}(?:\\.\\d{1,2}| \\d/\\d)?|\\d/\\d|half a|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|another";
const READ = new RegExp(`^(${COUNTS})(?: (${PACKS})(?: of)?(?= ))? (.+)$`, "i");
const singular = word => (/(?:oaves|alves)$/i.test(word) ? word.replace(/ves$/i, "f") : /[^aeiou]ies$/i.test(word) && !/^(?:cookies|brownies|smoothies|pies)$/i.test(word) ? word.replace(/ies$/i, "y") : /(?:ch|sh|x|ss|to)es$/i.test(word) ? word.replace(/es$/i, "") : word.replace(/(?<=[^su])s$/i, ""));
const count = word => (/\//.test(word) ? word.split(" ").reduce((sum, part) => sum + (/\//.test(part) ? part[0] / part[2] : Number(part)), 0) : /^\d/.test(word) ? Number(word) : /^half/i.test(word) ? .5 : /^(?:an?|another)$/i.test(word) ? 1 : SMALL[word.toLowerCase()]);
/** "2 gallons of milk" as 2, gallon, milk; a dozen counts as twelve. */
function readCount(text) { const m = READ.exec(flat(text)); if (!m || !(count(m[1]) > 0)) return null; const pack = (m[2] ?? "").toLowerCase(), twelve = pack === "dozen"; return { many: count(m[1]) * (twelve ? 12 : 1), pack: twelve ? "" : /^(?:lbs|oz|kg|g)$/.test(pack) ? pack.replace("lbs", "lb") : singular(pack), name: m[3], twelve }; }
function writeCount({ many: n, pack, name, twelve }) {
  const few = Number(n.toFixed(2)), one = few <= 1, plain = name.replace(/^\p{Lu}(?=\p{Ll})/u, letter => letter.toLowerCase());
  if (pack) return `${few} ${one || /^(?:lb|oz|kg|g)$/.test(pack) ? pack : pack === "loaf" ? "loaves" : many(pack)} of ${plain}`;
  if (twelve && few % 12 === 0) return `${few === 12 ? "a" : few / 12} dozen ${plain}`;
  const words = plain.split(" "), last = words.pop(), base = singular(last); return `${few} ${[...words, one ? base : COUNTED.test(base) || base === last && !/s$/i.test(last) && n !== 1 && COUNTED.test(last) ? many(base) : last].join(" ")}`;
}
const AMT = `(${COUNTS})(?: (${PACKS})(?: of)?)?`, LISTED = "(?: (?:to|on|from|off|in) (?:my|the|our) (?:(?:shopping|grocery|groceries) )?list)?", both = words => new RegExp(`^(?:(?:ok|okay|actually|no|oh|and|also|well|wait)[, ]+)*(?:${words})${LISTED}$`, "i");
const MORE_OF = both(`(?:(?:add|put|get|buy|(?:i|we)(?:'ll| will)? (?:need|want)) )?${AMT} more(?: (.+?))?|(?:add|put|get|buy|(?:i|we) (?:need|want)) (another)(?: (${PACKS})(?: of)?(?= ))? (.+?)`);
const MORE_PACK = new RegExp(`\\bmore (${PACKS})(?: of)?(?= |$)`, "i");
const LESS_OF = both(`(?:take|remove|drop|cut)(?: off)? ${AMT} (?:off|from|of|off of|out of) (?:the |my )?(.+?)|(?:(?:make (?:it|that)|i need|we need|i want|we want|get|buy) )?${AMT} (?:less|fewer)(?: (.+?))?|(?:i|we) need ${AMT} (\\S+(?: \\S+)?) (?:less|fewer)|(?:take|remove|drop)(?: off)? ${AMT}(?: ((?!(?:off|away|out)\\b)\\S+(?: (?!(?:off|away|out)\\b)\\S+)?))?(?: off| away| out)?`);
const TIMES = both("(double|triple|halve|half|cut) (?:up )?(?:on )?(?:the |my |that |those |it)?(?:amount of |number of )?(.*?)(?: in half)?|(?:twice|two times) as (?:many|much) (.+?)");
/** @param rows what the list holds, @param just the one thing she named last @returns {{ id, text } | { id, none } | null} */
export function countChange(said, rows, just = null) {
  // "One more box of crackers" is one box more of them.
  const text = said.replace(MORE_PACK, "$1 more");
  const find = name => { const words = flat(name ?? "").replace(/^(?:the|my|our|of) /i, ""); if (!words || /^(?:it|that|this|them|those|of (?:it|them|those|that))$/i.test(words)) return just; const hits = rows.filter(row => sameThing(noAmount(row.text), noAmount(words))); return hits.find(row => row === just) ?? hits.reduce((a, b) => (!a || b.at > a.at ? b : a), null); };
  const change = (name, turn, pack) => {
    const row = find(name); if (!row) return null; const plain = flat(row.text), was = readCount(plain) ?? (/^[\d¼-¾]/.test(plain) || /\d/.test(plain) ? null : { many: 1, pack: "", name: plain, twelve: false, loose: true }); if (!was) return null;
    const asked = pack && pack.toLowerCase() !== "dozen" ? /^(?:lbs|oz|kg|g)$/i.test(pack) ? pack.toLowerCase().replace("lbs", "lb") : singular(pack.toLowerCase()) : ""; if (asked && was.pack !== asked) return null;
    const now = turn(was.many, /^dozen$/i.test(pack ?? "") ? 12 : 1, was); return now === null ? null : now <= 0 ? { id: row.id, none: true } : { id: row.id, text: writeCount({ ...was, many: now }) };
  };
  let m = MORE_OF.exec(text); if (m) { const by = count(m[1] ?? m[4]); return by ? change(m[3] ?? m[6], (has, dozen, was) => (was.loose && !COUNTED.test(singular(was.name)) ? null : was.loose && /s$/i.test(was.name) ? null : has + by * dozen), m[2] ?? m[5]) : null; }
  if (m = LESS_OF.exec(text)) { const at = m[1] ? 1 : m[4] ? 4 : m[7] ? 7 : 10, by = count(m[at]); return by ? change(m[at + 2], (has, dozen, was) => (was.loose ? null : has - by * dozen), m[at + 1]) : null; }
  if (m = TIMES.exec(text)) { const way = (m[1] ?? "double").toLowerCase(); if (way === "cut" && !/in half/i.test(text) || way === "half" && !/^half the /i.test(text)) return null; return change(m[2] ?? m[3], (has, _, was) => (was.loose && !COUNTED.test(was.name) ? null : way === "triple" ? has * 3 : way === "double" ? has * 2 : was.pack ? has / 2 : Math.ceil(has / 2))); }
  return null;
}
const COUNT_IT = new RegExp(`^(?:actually |no )?(?:make|change) (?:it|that|those|them|this) (?:to )?(${NUMBER}(?: ${PACKED})?)$|^(?:(?:actually|no|wait|sorry|oh)[, ]+)*(?:(?:only|just|i need|we need|i want|we want|i meant|i mean|make)(?: only| just)? )(${NUMBER}(?: ${PACKED})?)$|^(?:(?:actually|no|wait|sorry|oh)[, ]+)+(${NUMBER}(?: ${PACKED})?)$|^(?:(?:i|we) (?:need|want) )?(${NUMBER}(?: ${PACKED})?) of (?:it|that|those|them|these)$`, "i"), COUNT_NAMED = new RegExp(`^(?:make|change) (?:the |my )?(.+?) (?:to |into )?(${NUMBER}(?: ${PACKED})?)$`, "i");
const RATHER = /^(?:actually |no )?(?:make|change) (?:it|that|this|those|them) (?:to |into )?(?:an? |some |the )?(.+)$|^(?:i|we) (?:meant|mean)(?: to say)? (?:an? |some |the )?(.+)$|^(?:not .+?, )(?:but )?(.+)$|^(.+?),? instead$/i;
const PAST = /^(?:\p{L}{2,}ed|paid|sent|did|made|took|got|went|wrote|bought|brought|swept|fed|ran|built|hung|found|told|gave|met|picked)\b/iu, IS_DONE = /^(?:the |my |our )?(.+?) (?:is|are|has been|have been|got) (?:all |now |already |finally )*(\p{L}{2,}ed|paid|sent|made|bought|swept|fed|done|finished)$/iu, DONE_WITH = /^(?:(?:i'm|i am|we're|we are|i|we)(?: all| just)? )?(?:done|finished|did|through)(?: with)? (?:the |my |our )?(.+)$/i, NEXT = /^(?:and )?what(?:'s| is)? (?:first|next|the (?:first|next) (?:thing|one|task|item))(?: on (?:it|there|the list|my list))?$|^what should i do (?:first|next)$/i, THAT_DONE = /^(?:(?:that|it)(?:'s| is)(?: all| now)? (?:done|finished)|(?:i )?did (?:it|that)|done|finished|(?:i'm |all )done)$/i;
/** Words that make it a sentence about the milk, and not the milk. */
const SENTENCE = /^(?:the|my|our|that|this|no|not)\b|\b(?:i|we|you|he|she|they|it|is|are|was|were|am|be|have|has|had|do|does|did|will|can|could|would|should|don't|isn't|not|good|bad|like|love|hate|want|need|make|cook|bake|eat|drink|tell|show|what|how|why|when|where|who|which|about|than|because|if|or|vs|versus|the|with|without|for|from|on|in|to|at)\b|'(?:s|re|m|ve|ll|d)\b/i;
const START = /^(?:(?:i (?:want|need|would like|'d like)|let's|let me)(?: to)? ?)?(?:make|create|write|start|have)?(?: me| us)? ?a(?: new)? list$/i, RENAME = /^(?:rename|call) (?:my |the |our )?(.+?) (?:to |as |into )(.{1,60})$/i, RENAME_IT = /^(?:rename (?:it|that|this|that list|this list)(?: to| as)?|call (?:it|that list|this list)) (?!an? |off\b|quits\b)(.{2,40})$/i, SORT = /^(?:sort|order|organi[sz]e|arrange|group|tidy(?: up)?) (?:(it|this|that)|(?:my|the|our) (?:(shopping|grocery|to-do) )?(?:list|groceries))(?: (?:by|in) (?:the )?(?:aisles?|sections?|shel(?:f|ves)|store|shop|category|type|departments?)(?: order)?)?$/i, DROP = /^(?:delete|trash|throw away|get rid of|remove) (?:my |the |our )?(.+)$/i;

/**
 * @param {string} raw what was typed or said @param {string} text the same, as lists.mjs reads it
 * @param {{ book: object, last: string|null, parse: (words: string) => object|null, put: Function, pick: Function }} on
 */
export function listTalk(raw, text, { book, last, those = [], known = false, calledIt = words => words, now = new Date(), parse, put, pick }) {
  const said = flat(String(raw ?? "").replace(/[’]/g, "'")), asks = /\?\s*$/.test(said); let m;
  const things = words => /^(?:my |the )?battery$/i.test(words) ? [] : splitItems(words, true).map(each => each.replace(/^(?:some |more |any |the )+(?=\S)/i, "")), shop = words => { const items = things(words); return items.length > 0 && items.every(isGrocery); }, first = groups => groups.slice(1).find(Boolean) ?? "";
  const buy = words => shop(words) ? put(things(words).join(", "), { list: SHOPPING }) : null;
  /** What a list holds of it, only when that is clear. */
  const held = (words, list) => { const got = pick(words, list); return got.ids.length && !got.missing.length && !got.unsure.length ? got.ids : null; };
  const open = list => book.open(list), newest = list => open(list).reduce((a, b) => !a || b.at > a.at ? b : a, null);

  // Before "never mind" is taken off the front, and the ham goes on the list a second time.
  // "Leave out the eggs" is a change to her recipe, unless a list was just talked about.
  if (m = NEVER_MIND.exec(said) ?? WITHOUT.exec(text) ?? (last && LEAVE_OUT.exec(text))) { const words = m[1] ?? m[2]; if (IT.test(words)) return null; const list = last ?? SHOPPING, ids = held(words, list) ?? held(words, SHOPPING); return ids ? { do: "remove", list: null, ids, lost: [], unsure: [] } : null; }

  // It is running out.
  if ((m = SHORT.exec(text) ?? RAN_OUT.exec(text) ?? GONE.exec(text)) && shop(first(m))) return buy(first(m));
  if (last === SHOPPING && (m = NONE.exec(text)) && shop(m[1])) return buy(m[1]);
  // Something to get. One thing alone is only talk ("I need coffee"), unless a list is open or it is "more" of it.
  if (!asks && (m = GET.exec(text)) && shop(noAmount(m[1])) && !(!last && /^(?:go )?get (?:me|us) an? /i.test(text) && LONGING.test(noAmount(m[1])))) return buy(m[1]);
  if (!asks && (m = GET_BARE.exec(text)) && shop(m[1])) return buy(m[1]);
  if (!asks && (m = NEED.exec(text)) && !NOT_THE_THING.test(m[3]) && shop(m[3]) && (last || things(m[3]).length > 1 || !LONGING.test(m[3]) && (!m[1] || /^we$/i.test(m[1]) || /more/i.test(m[2] ?? "")))) return buy(m[3]);
  if (!asks && (m = USE.exec(text)) && (/^we/i.test(text) || /more/i.test(m[1]))) return buy(m[2]);
  if ((m = FORGET.exec(text)) && !TIMED.test(m[1])) { const got = buy(m[1]); if (got) return got; }

  // What is on it already.
  // Food is looked for on the shopping list, also right after the to-dos.
  if ((m = KIND_ON.exec(text))) { const list = book.find(m[2]), words = ` ${list ? book.nameOf(list).toLowerCase() : ""} `; if (list && list !== SHOPPING && list !== TODO && words.includes(m[1].toLowerCase().replace(/s$/, ""))) return { do: "read", list }; }
  if (m = AGE_OF.exec(text)) { const list = book.find(m[2] ?? m[3] ?? m[4]); if (list) return { do: "aged", list, newest: !!m[4] || /^(?:new|lat)/i.test(m[1] ?? "") }; }
  if (/^what .*(?:add|put|writ)/i.test(text)) { const { rest, period } = withoutPeriod(text, now), list = period && (m = CAME_ON.exec(rest)) && book.find(m[1]); if (list) return { do: "came", list, period }; }
  if (m = HAS.exec(text)) { m[1] = calledIt(m[1]); if (!m[1]) return null; const list = m[2] ? book.find(m[2]) : last || /\blist\b/i.test(text) ? isGrocery(m[1]) && (!last || last === TODO) ? SHOPPING : last ?? TODO : isGrocery(m[1]) && open(SHOPPING).length ? SHOPPING : null; if (list) return { do: "has", list, item: m[1] }; }
  const crossed = words => pick(words, SHOPPING, true).ids.length > 0;
  if ((m = BOUGHT.exec(text)) && isGrocery(m[1]) && (held(m[1], SHOPPING) || crossed(m[1]))) return { do: "has", list: SHOPPING, item: m[1], packed: true };
  if (last === SHOPPING && (m = HOW_MANY.exec(text)) && shop(m[1])) return { do: "has", list: SHOPPING, item: m[1], much: true };
  // "Do I have to call the bank": only where the to-do list says so.
  if ((m = /^(?:do|did) (?:i|we)(?: still)? (?:have|need) to (.{3,80})$/i.exec(text)) && held(m[1], TODO)) return { do: "has", list: TODO, item: m[1] };
  if ((m = /^(?:what(?:'s| is| was)?|which)(?: was)? the (last|newest|latest|most recent|first|top)(?: thing| item| one| task| to-?do)?(?: that)?(?: (?:i|we) (?:added|put|wrote)(?: (?:on|to|in|down))?)?(?: (?:on|to|in)?(?: (?:my|the|our) (?:(.+?) )?list| there| it))?$/i.exec(said.replace(/\?$/, "").replace(/\bto do\b/i, "to-do"))) && (last || /\blist\b/i.test(said)) && /\b(?:added|put|wrote|list|there|it)\b/i.test(said)) {
    const list = m[2] ? book.find(m[2]) : last; if (list && book.things(list).length) return /^(?:first|top)$/i.test(m[1]) ? { do: "read", list, top: true } : { do: "newest", list };
  }
  // "I only need 1 milk", with 2 milks on the list.
  if (last === SHOPPING && (m = /^(?:i|we) only (?:need|want) (.{2,60})$/i.exec(text)) && noAmount(m[1]) !== flat(m[1]).toLowerCase() && held(noAmount(m[1]), SHOPPING)) { const fixed = parse(`change ${noAmount(m[1])} to ${m[1]}`); if (fixed) return fixed; }
  if (TO_BUY.test(text) || last === SHOPPING && WHAT_ELSE.test(text)) return { do: "read", list: SHOPPING };
  if (TO_DO.test(text)) return { do: "read", list: TODO };
  if (last && last !== SHOPPING && NEXT.test(text)) return { do: "read", list: last, top: true };
  if ((m = SORT.exec(text)) && (last || !m[1])) return { do: "place", list: m[2] ? book.find(m[2]) : /groceries/i.test(text) ? SHOPPING : last ?? (open(SHOPPING).length ? SHOPPING : TODO), ids: [], spot: { sort: true }, lost: [], unsure: [] };
  if (m = NAME_ONLY.exec(text)) return { do: "read", list: m[1] ? SHOPPING : TODO };
  if (THE_LIST.test(text) && (last || /\blist$/i.test(text))) return { do: "read", list: last, ...(/^(?:show|see|view|open|let)/i.test(text) ? { open: true } : {}) };

  // Done with it. "I got it" can also mean that something is understood, so there it takes an "already" or what was bought.
  if (those.length && HAVE_IT.test(text) && (/\b(?:already|bought|picked up|grabbed|one|them|those|both)\b/i.test(text) || last === SHOPPING && /\bhave (?:it|that)$/i.test(text))) { const ids = open(last).filter(i => those.includes(i.id)).map(i => i.id); if (ids.length) return { do: "done", list: last, ids, lost: [], unsure: [] }; }
  if ((m = CLEAR_GOT.exec(text)) && (last || m[1] || /\blist$/i.test(text))) return { do: "clear", list: m[1] ? book.find(m[1]) : last, only: "done" };
  if ((m = GOT_ALL.exec(text)) && (last || /\blist$/i.test(text))) {
    const bought = /^(?:got|bought|picked)/i.test(m[1]) && !m[2], list = m[3] ? book.find(m[3]) : bought && last === TODO ? SHOPPING : last ?? (bought ? SHOPPING : TODO);
    return open(list).length ? { do: "done", list, ids: open(list).map(i => i.id), lost: [], unsure: [] } : null;
  }
  // "Got the milk, eggs and bread" with oat milk on the list.
  if ((m = GOT.exec(text)) && shop(m[1]) && (last === SHOPPING || things(m[1]).length > 1)) { const got = pick(things(m[1]).join(", "), SHOPPING); if (last === SHOPPING || got.ids.length && !got.missing.length && !got.unsure.length) return { do: "done", list: SHOPPING, ids: got.ids, lost: got.missing, unsure: got.unsure }; }
  if (last && EMPTY.test(text)) return { do: "clear", list: last };
  if (m = HAVE.exec(text)) { const words = first(m), ids = isGrocery(words) && held(words, SHOPPING); if (ids) return { do: "done", list: null, ids, lost: [], unsure: [] }; }
  // "Called mom", "the electric bill is paid": said without an "I", and exactly what stands on a list.
  const exactly = words => { const got = parse(`I ${words}`); return got?.do === "done" && got.ids.length ? got : null; };
  if (PAST.test(text)) { const got = exactly(text); if (got) return got; }
  if (m = IS_DONE.exec(text)) { const got = exactly(`${m[2]} the ${m[1]}`) ?? exactly(`${m[2]} ${m[1]}`); if (got) return got; if (last && last !== SHOPPING) { const ids = held(m[1], last); if (ids?.length === 1) return { do: "done", list: last, ids, lost: [], unsure: [] }; } }
  if (last && last !== SHOPPING) {
    if (THAT_DONE.test(text)) { const rows = those.length ? open(last).filter(i => those.includes(i.id)) : open(last); return rows.length === 1 ? { do: "done", list: last, ids: [rows[0].id], lost: [], unsure: [] } : null; }
    if (m = DONE_WITH.exec(text)) { const ids = held(m[1], last); if (ids?.length === 1) return { do: "done", list: last, ids, lost: [], unsure: [] }; }
  }

  // Another amount or another thing, for what stands there.
  if (last && last !== TODO && (m = COUNT_IT.exec(text) ?? (/^(?:actually|wait|sorry)\b/i.test(flat(raw)) ? COUNT_IT.exec(`no ${text}`) : null))) {
    // What she named last; without that, what was put there last.
    const rows = open(last).filter(i => those.includes(i.id)), row = rows.length === 1 ? rows[0] : known ? null : newest(last), words = row && withAmount(m.slice(1).find(Boolean), row.text);
    return words ? { do: "change", list: last, id: row.id, text: words } : known && open(last).length ? { do: "which", list: last, ids: those, like: flat(m.slice(1).find(Boolean)) } : null;
  }
  if (m = COUNT_NAMED.exec(text)) { const list = last ?? SHOPPING, ids = held(m[1], list), row = ids?.length === 1 && open(list).find(i => i.id === ids[0]), words = row && withAmount(m[2], row.text); if (words) return { do: "change", list, id: row.id, text: words }; if (last === SHOPPING && known && !ids && isGrocery(m[1])) return { do: "lost", list: last, lost: [m[1]] }; }
  if (last === SHOPPING && !asks && (m = RATHER.exec(text)) && things(first(m)).length === 1 && isGrocery(first(m))) {
    // "I meant oat milk" is about the milk; else about what was put there last.
    const words = first(m), head = stems(noAmount(words)).at(-1), rows = open(last).filter(i => stems(noAmount(i.text)).at(-1) === head), row = rows.length === 1 ? rows[0] : rows.length ? null : those.length === 1 ? open(last).find(i => i.id === those[0]) : !known && book.canUndo ? newest(last) : null;
    if (row && !sameThing(row.text, words)) return { do: "change", list: last, id: row.id, text: words };
    if (known && !row && open(last).length) return { do: "which", list: last, ids: those, like: `to ${words}` };
  }

  // The lists themselves.
  if (START.test(text)) return { do: "start", name: "", items: [] };
  const mine = name => { const list = book.find(name); return list && list !== SHOPPING && list !== TODO ? list : null; };
  if ((m = RENAME.exec(text)) && mine(m[1])) return { do: "rename", list: mine(m[1]), name: m[2] };
  if (last && (mine(book.nameOf(last)) || /^rename/i.test(text)) && (m = RENAME_IT.exec(text))) return { do: "rename", list: last, name: m[1] };
  if ((m = DROP.exec(text)) && mine(m[1])) return { do: "drop", list: mine(m[1]) };

  // Right after the shopping list, the thing alone is enough: "cheese", "milk eggs bread", "apples too".
  if (last === SHOPPING && !asks && text.split(" ").length <= 14 && !SENTENCE.test(text)) return buy(text);
  return null;
}

const NO = /^(?:no(?:pe)?|no,? thank(?:s| you)|never ?mind|forget(?: about)? it|don't(?: bother)?|leave it|not now|cancel|nothing|(?:i'm |all )?(?:done|finished))$/i;
const YES = /^(?:(?:yes|yeah|yep|yup|sure|ok(?:ay)?|of course|absolutely|definitely|go ahead|do it|do that)(?:,? (?:please|thanks|thank you|do|do it|do that|go ahead))*|(?:(?:yes|yeah|yep|sure|ok(?:ay)?|then),? )?(?:please )?(?:add|put) (?:it|that|them|those)(?: (?:on|to|in|down))?(?: (?:it|there|(?:my|the|our) (?:[\p{L}-]+ )?list))?(?: (?:then|too|please))?|please(?: do)?)$/iu;
const THAT_IS_ALL = /^(?:(?:and )?(?:that's|that is|that'll be|that will be) (?:all|it|everything|enough)(?: for now| thanks| thank you)?|(?:i'm |all )?(?:done|finished)|no(?:thing)? (?:more|else)|nothing(?: else)?|no|nope|stop|enough)$/i;
/** Orders to other tools, money spent and news: never a thing for the list that is open. */
export const NOT_FOR_A_LIST = /^(?:take (?:a |some )?(?:notes?|memo)|(?:make|start|create|begin|give|get|draw) (?:me |us )?(?:an?|another|the same|a copy|my|some) (?:\w+ ){0,3}(?:lists?|notes?|cards?|flyer|poster|invoice|resume|letter|e-?mail|story|poem|song|timer|picture|chart|quiz|sign)|schedule (?:.* )?(?:at|on|for|tomorrow|today)|quiz me|calculate|convert|(?:scan|log|track|play) (?:my|the|an?|some|this|that|it|me)|(?:i|we|he|she|they)(?:'ve| have| just)* (?:spent|paid|weigh|weighed|slept|ran|walked|took|feel|felt|was|were|think|thought|said|went|drove|parked|forgot|hate|love|like)|(?:the|my|our|his|her|\p{L}+'s) (?:[\p{L}'-]+ ){1,3}(?:is|are|was|were|comes?|came|starts?|ends|leaves|left|arrives?|called|said|says|wants|broke|has)(?! for))\b/iu;
/** Small talk, which is nothing for a list. */
const CHAT = /^(?:thanks?|thank you|thx|ok(?:ay)?|cool|great|nice|perfect|awesome|good|fine|alright|all right|got it|yes|yeah|yep|sure|hi|hello|hey|bye|goodbye|good (?:morning|night|evening)|wow|lol|haha|hm+|um+|uh+|sorry|please|wait|help|athena|undo|oops|stop|tell|let|let's|give|check|ping|buzz|skip|rename|delete|remove|open|close|play|pause|clear|show|search|google|look|scratch|turn|draw|list|translate|explain|define|remind|set|start an?|make (?:an? |me )?(?:list|poem|story|picture|song|table)|get (?:me|us|out|some (?:sleep|rest)|more done))\b|\b(?:it|that|this|them|those|these|instead|recipe)\b|^(?:\p{L}{3,}ed|paid|sent|did|went|got|had|was)(?: (?:an?|my|the|out|up|off|to)\b.*| great| well)?$/iu;
/** "A scarf for mom" is a thing and no sentence. */
const FOR_ONE = /(?<=\p{L}) for (?:my |the |our )?[\p{L}'-]+(?= *(?:,|$|and ))/giu;
const NAMED = /^(?:(?:maybe|just|how about|um+|uh+|well),? )?(?:(?:call|name) it |(?:it's|let's call it|i'd call it|the name is) )?(?:my |the )?(.{2,40}?)(?: list)?(?: with (.+))?$/i;

/** "That's all", before "done" is heard as one of the things being done. */
export const thatIsAll = (text, asking) => THAT_IS_ALL.test(text) ? { do: "filled", list: asking.list } : null;

/**
 * What was said to an offer of hers: "yes" to "Shall I put it there?", a name to
 * "What shall I call it?", and the things themselves after "Tell me what to add".
 * @param {{ offer: string, list?: string, items?: string[] }} asking @param {(words: string) => object|null} parse
 */
export function answerOffer(text, asking, parse) {
  if (asking.offer === "fill") {
    if (NO.test(text)) return { do: "filled", list: asking.list };
    if (!text || CHAT.test(text) || NOT_FOR_A_LIST.test(text) || text.split(" ").length > 24 || /^(?:add|put|and|also|plus)\b/i.test(text) || parse(text) || SENTENCE.test(text.replace(FOR_ONE, "")) && !CHORE.test(text)) return null;
    return { do: "add", list: asking.list, items: splitItems(text, !CHORE.test(text)), filling: true };
  }
  if (NO.test(text)) return { do: "none", list: asking.list ?? null };
  if (asking.offer === "add") return YES.test(text) ? { do: "add", list: asking.list, items: asking.items } : null;
  // "Add a tent" before the list has a name.
  const capital = words => words.replace(/^\p{Ll}/u, letter => letter.toUpperCase()), first = /^(?:add|put)(?: on)? (.+?)(?: on it| there)?$/i.exec(text);
  if (first && !IT.test(first[1])) return { do: "start", name: "New list", items: splitItems(first[1], true) };
  const m = NAMED.exec(text), name = m?.[1] ?? "";
  return !name || CHAT.test(text) || CHORE.test(name) || name.split(" ").length > 5 || SENTENCE.test(name) && !/^\p{L}+ (?:for|to|from|in|at) (?:the |my |our )?\p{L}+$/iu.test(name) || parse(text) ? null : { do: "start", name: capital(name), items: m[2] ? splitItems(m[2], true) : [] };
}
