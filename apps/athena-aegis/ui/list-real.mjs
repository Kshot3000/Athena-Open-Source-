/**
 * LIST-REAL-1: lists as people live with them. "I got everything but the
 * eggs", "we're at Costco, what do I need", "the kids want cookies", "make
 * booking the flights the top priority", "delete everything that's done".
 *
 * Asked before the older readers of a list, and strict: it answers to what
 * stands on a list, or to a sentence that says "list" itself. What is only told
 * ("the kids want cookies") is offered, never written down by itself.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { AISLES, isGrocery } from "./list-aisles.mjs";
import { capital, flat, inWords, isPast, noAmount, sameThing, several, splitItems, stems } from "./list-words.mjs";
import { CHORE, NOT_FOR_A_LIST } from "./list-talk.mjs";

const SHOPPING = "shopping", TODO = "todo";
const plain = text => flat(String(text ?? "").replace(/[‘’]/g, "'")).replace(/^(?:(?:hey|hi|ok|okay|so|and|also|oh|wait|sorry|well|um+|uh+|athena|please|actually|oops|btw)[,.! ]+)+(?=\S)/i, "").replace(/(?:,? (?:please|thanks|thank you|for me))+[.!?]*$/i, "").replace(/[.!?\s]+$/, "")
  .replace(/^were (?=(?:at|in|on|off|going|headed|heading|stopping|all out|almost out|out of|low|running)\b)/i, "we're ").replace(/\b(what|where|when|who|that|it|there)s\b/gi, "$1's").replace(/\b(do|does|did|is|are|was|have|has|had|could|would|should|wo|ca)nt\b/gi, "$1n't").replace(/\bi(m|ve)\b/gi, "i'$1").replace(/\b(they|we|you)(ve)\b/gi, "$1'$2");
const LIST = "(?:my|the|our) (?:([\\p{L}\\d][\\p{L}\\d'& -]{0,30}?) )?list", WHEN = "(?:tonight|today|tomorrow|this (?:morning|afternoon|evening|weekend|week)|(?:on |next |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: (?:morning|afternoon|evening|night))?(?: at [\\d:]+ ?(?:[ap]m)?)?";
const rule = text => kept(`^(?:${text})$`, "iu"), lower = text => /^(?:I\b|\p{Lu}{2})/u.test(text) ? text : text.replace(/^\p{Lu}/u, letter => letter.toLowerCase());

// ── Said another way: the sentence the older readers know ──
const BOTH_LISTS = rule(`(?:add|put) (.+) (?:to|on) (?:both )?(?:my |the |our )?([\\p{L}' -]{2,24}?) (?:list )?and (?:my |the |our )?([\\p{L}' -]{2,24}?) lists?`);
const ON_LIST_PUT = rule(`(?:on|to|in) ${LIST},? (?:put|add|write) (.+)`), LIST_ADD = /^(?:my |the |our )?(shopping|grocery|to-?do) list,? (?:add|put) (.+)$/i;
const FOR_DISH = rule("(?:add|put|get)(?: me)? (?:the |all the |all )?(?:stuff|everything|things|ingredients|what (?:i|we) need|everything (?:i|we) need) (?:for|to make) (?:an? |the |some |my )?(.{3,40}?)(?: (?:to|on) (?:my|the|our) (?:shopping |grocery )?list)?");
const NO_DISH = new RegExp(`^(?:${WHEN}|(?:the )?(?:week|weekend|month|day)|me|us|it|that|this|work|school|later)$`, "i");
const INSTEAD = /^((?:add|put|get|we need|i need) )(.+?),? (?:(?:actually|no,? wait|wait,? no|no|sorry|scratch that|i mean)[, ]+(?:make (?:that|it) |i mean |i meant )?|make (?:that|it) )(.+?)( (?:to|on) (?:my|the|our) .{0,30}list)?$/i;
const FOR_WHEN = rule(`((?:add|put) .+ (?:to|on) (?:my|the|our) (?:[\\p{L}-]+ |to do )?list) for (${WHEN})`);
/** @returns {string|null} */
export function listWords(said, { book, last = null } = {}) {
  const text = plain(said); let m; if (!text || text.length > 200) return null;
  if (/^were /i.test(flat(said)) && /^we're .*(?:out of|low on) /i.test(text)) return text;
  if ((m = /^add (.{3,40}?) ?(?:x|times) ?(\d{1,2})$/i.exec(text)) && isGrocery(m[1])) return `add ${m[2]} ${m[1]}`;
  if ((m = /^((?:i|we)(?:'ve| have)?(?: just| already)* (?:got|bought|have|did|called|paid|found|packed) .+?),? (?:so|and) (?:please |you can |now )?(?:take|cross|check|tick|mark) (?:it|that|them|those)(?: off| done| as done)(?: (?:my|the|of my|of the) list)?$/i.exec(text))) return m[1];
  if ((m = /^(?:(?:we|i)(?:'ve| have)? )?(?:just )?(?:ran|run) out of (.+?)(?: (?:this morning|today|yesterday|last night|already|again|earlier|the other day))?$/i.exec(text))) if (isGrocery(m[1]) && !/medic|pills?\b|prescription|insulin/i.test(m[1])) return `we're out of ${m[1]}`;
  // "Put cheese instead of eggs on the list" is no thing called "cheese instead of eggs".
  if ((m = /^(?:add|put|get|buy|write)(?: down)? (.{2,40}?) instead of (?:the |some )?(.{2,40}?)(?: (?:on|to|onto|in) (?:it|there|(?:my|the|our) (?:(?:shopping|grocery) )?list))?$/i.exec(text)) && (last || /\blist$/i.test(text))) { const on = last ?? SHOPPING; return book.things(on).some(row => !row.done && sameThing(row.text, m[2])) ? `i meant ${m[1]} instead of ${m[2]}` : `add ${m[1]} to my ${book.nameOf?.(on)?.toLowerCase() || "shopping"} list`; }
  if ((m = ON_LIST_PUT.exec(text))) return `add ${m[2]} to my ${m[1] ? `${m[1]} ` : ""}list`;
  if ((m = LIST_ADD.exec(text))) return `add ${m[2]} to my ${m[1]} list`;
  if (/^(?:add|put) (?:the |that |this )?recipe(?:'s)?(?: (?:stuff|things|ingredients|items))? (?:on|to) (?:my|the|our) (?:shopping |grocery )?list$/i.test(text)) return "add the ingredients to my shopping list";
  if ((m = FOR_DISH.exec(text)) && !NO_DISH.test(m[1]) && !/\blists?$/i.test(m[1]) && !(/ingredients| need /i.test(text) && /\blist$/i.test(text))) return `What do I need to buy for ${m[1]}? Put it on my shopping list`;
  // "Add cheese, actually make that cheddar": the last thing is the other one.
  if ((m = INSTEAD.exec(text)) && m[3].split(" ").length < 6 && !/\?|^(?:don't|never|not|forget)\b/i.test(m[3]) && isGrocery(noAmount(m[3].replace(/,$/, "")))) { const all = splitItems(m[2], true); return `${m[1]}${inWords([...all.slice(0, -1), m[3].replace(/,$/, "")])}${m[4] ?? ""}`; }
  if (/^(?:add|get|put|we need|i need|we're out of) /i.test(text) && /,? (?:and|but|oh and)? ?don't forget (?:about )?(?:the |some |my )?/i.test(text)) return text.replace(/,? (?:(?:and|but|oh and) )?don't forget (?:about )?(?:the |some |my )?/i, " and ");
  if ((m = FOR_WHEN.exec(text))) return m[1].replace(/ ((?:to|on) (?:my|the|our) (?:[\p{L}-]+ |to do )?list)$/iu, ` ${m[2]} $1`);
  // "Move book flights to tomorrow": a list has no days, a reminder has.
  if (book && (m = rule(`(?:move|push|postpone|put off|do|reschedule) (.+?) (?:to|until|till|on|for)? ?(${WHEN})(?: instead)?`).exec(text))) { const row = finder(book)(m[1], [TODO], last === TODO); if (row) return `remind me ${m[2]} to ${lower(row.text)}`; }
  return null;
}

/** One open row of these lists that the words mean: the very same thing, or the only one with all the words in it. */
function finder(book) {
  return (words, lists = book.names().map(l => l.id), loose = true, done = false) => {
    const name = flat(words).replace(/^(?:the|my|our|that|this|some|any|all the|a|an) /i, ""), asked = stems(name); if (!asked.length) return null;
    const rows = lists.flatMap(list => book.things(list)).filter(row => !!row.done === done), hit = rows.filter(row => sameThing(row.text, name) || sameThing(noAmount(row.text), noAmount(name)) || sameThing(row.text.replace(/ for (?:my )?[\p{L}' ]{2,20}$/iu, ""), name));
    if (hit.length) return hit[0]; const some = loose ? rows.filter(row => { const own = stems(row.text); return asked.every(word => own.includes(word)); }) : []; return some.length === 1 ? some[0] : null;
  };
}

// ── What to get, and where ──
const SECTIONS = [[/^(?:dairy|milk|cheese|egg)$/i, "Milk, cheese and eggs"], [/^(?:meat|seafood|fish|deli|butcher|butcher's)$/i, "Meat and fish"], [/^(?:produce|fruit|vegetables?|veggies?|fruit and veg(?:etables?|gies)?)$/i, "Fruit and vegetables"], [/^(?:bakery|bread)$/i, "Bakery"], [/^(?:frozen|frozen foods?|freezer)$/i, "Frozen"], [/^(?:snacks?|candy|chips)$/i, "Snacks and sweets"], [/^(?:drinks?|beverages?|soda)$/i, "Drinks"], [/^(?:cleaning|household|paper)$/i, "Household"], [/^(?:pharmacy|health|beauty|drug)$/i, "Health and beauty"]];
const FROM_SECTION = /^(?:what(?: else)?(?: do (?:i|we)(?: still)? need| is on (?:my|the) list|'s on (?:my|the) list)?|(?:is there |do (?:i|we) need )?anything(?: else)?(?:(?: that)? (?:i|we) need| on (?:my|the) list)?) (?:from|in) the ([\p{L} ]{3,22}?) (?:section|aisle|department|dept|part|counter)$/iu;
const STORE = /^(?:(?:grocery |super ?|corner )?(?:store|shop|market)|grocery|groceries|supermarket)$/i, AT = "(?:i'm|i am|we're|we are)(?: just| now)? (?:at|in|going to|headed to|heading to|on (?:my|our) way to|off to|about to go to|stopping (?:at|by)) (?:the )?([\\p{L}'& ]{2,30}?)(?: now| today| later)?";
const WHAT_THERE = rule(`what(?: else)? (?:do|did|should|must) (?:i|we)(?: still)? (?:need|have|want|buy|get|pick up)(?: to (?:get|buy|pick up))? (?:at|from|in) (?:the )?([\\p{L}'& ]{2,30}?)`), THERE_WHAT = rule(`${AT}[,.]? (?:what do (?:i|we)(?: still)? need|what should (?:i|we) (?:get|buy|pick up)|what(?: do (?:i|we)|'s|) ?(?:need|have|got)? ?(?:to (?:get|buy)|on (?:my|the) list)|do (?:i|we) need anything|anything (?:i|we) need)(?: to (?:get|buy|pick up)| there| from there)?`);

// ── What people only tell ──
// "My husband wants green", about the bedroom walls, and "she wants pink" are no groceries.
const A_COLOR = /^(?:(?:a|an|it|them|dark|light|bright|pale|deep|navy|sky|sage|forest|olive|baby|hot|something|all) )*(?:green|blue|red|yellow|pink|purple|gr[ae]y|white|beige|black|brown|teal|turquoise|lavender|navy|gold|silver)(?: (?:one|ones|walls?|instead|too|again|i think))*$/i;
const WANTS = /^(?!Who\b|What\b|Nobody\b|Everyone\b)((?:my|our|the) (?!baby|dog|cat|puppy|kitten|doctor|vet|boss|teacher|customers?|clients?)\p{L}+(?: \p{L}+)?|\p{Lu}\p{Ll}+|he|she|they) (?:wants?|asked for|would like|'d like|is asking for|are asking for|ordered)(?: (?:some|more|a few|some more))? (?!to\b)(.+)$/u, SAYS_NEED = /^(?:(?:my|our|the) )?\p{L}+(?: \p{L}+)? (?:says?|said|thinks?|told me) (?:that )?(?:we|i|you)(?: still|'re| are)? (?:need|out of|low on)(?: (?:some|more|some more))? (.+)$/iu;
const GONE_BAD = /^(?:the|our|my) ((?:(?! (?:is|are|was|has)\b).)+?) (?:(?:went|has gone|have gone|is|are|'s|turned|got|gone) (?:bad|off|moldy|mouldy|rotten|sour|expired|spoiled|stale)|(?:just )?expired|spoiled)$/i;
const MUST_BUY = /^(?:(?:i|we)(?: still| also| really)? (?:need|have|got) to|(?:i|we) (?:must|should)|(?:i|we) ?(?:gotta|'ve got to)|need to) (buy|order|get|grab|pick up) (.+)$/i;
const GOODS = /\b(?:cards?|stamps|envelopes|shoes|boots|socks|shirts?|pants|jeans|jacket|coat|hat|gloves|dress|underwear|towels?|sheets|pillows?|blankets?|lamp|bulbs?|batter(?:y|ies)|filters?|paint|nails|screws|glue|tape|rope|hose|tools?|notebooks?|pens?|pencils?|folders?|backpack|ink|toner|charger|cable|cord|candles?|flowers|toys?|book|crayons|balloons|decorations|makeup|razors?|toothbrush|vitamins|leash|litter|food|seeds|soil|wrapping paper|gift wrap)\b/i, NOT_SHOP = /\b(?:house|home|condo|car|truck|property|stocks?|shares|business|tickets?|gifts?|presents?|time|job|haircut|divorce|help|rid|ready|back|out|up|going|started|over|better|sleep|kids?|mom|dad|him|her|them|it)\b/i;
const TIMED = /\b(?:at \d|by \d|tomorrow|tonight|today|when|before|after|until|next|every|because|but|so|if)\b|[?]/i;

// ── Who gets what, and who comes ──
const GETTING = /^what(?:'s| is| am i getting| are we getting| did (?:i|we) (?:put down|get|write down|buy)| do (?:i|we) have)(?: down)?(?: for)? (\p{L}+)(?: (?:getting|get))?(?: for \p{L}+)?$/iu, NOT_COMING = /^(\p{L}+(?: and \p{L}+)?) (?:can't|cannot|can not|won't|isn't|is not|aren't|are not|couldn't) (?:come|coming|make it|be there|able to (?:come|make it))(?: anymore| after all)?$|^(\p{L}+(?: and \p{L}+)?) (?:cancell?ed|backed out|dropped out)$/iu;
const GUESTS = /\b(?:guests?|invit\w*|party|people|rsvp|coming)\b/i;
const BUT = /^(?:(?:i|we)(?:'ve| have)?(?: just| already| now)* )?(got|bought|have|packed|did|finished|picked up|grabbed) (?:everything|it all|all of (?:it|them)|them all|all)(?: (?:on|from) (?:(?:my|the|our) (?:[\p{L} ]+ )?list|there|it))? (?:except|but|except for|apart from|besides|minus)(?: for)? (.+)$/iu;
const ONLY_KEEP = rule(`(?:(?:remove|delete|clear|take off|erase|drop) (?:everything|all|all of (?:it|them))(?: (?:from|on|off) ${LIST})? (?:except|but|except for|besides)(?: for)? (.+?)|(?:only keep|just keep|keep only) (.+?))(?: (?:on|from) ${LIST})?`);
const GOT_BUT = /^(?:(?:i|we)(?:'ve| have)?(?: just| already)* )?(?:got|bought|found|picked up|have) (.+?),? but (?:(?:they|the store|there) (?:were|was|are|is) (?:all )?(?:out of|no)|(?:they|i|we) (?:didn't|couldn't) (?:have|find|get)|not|no|couldn't find|forgot|i forgot|we forgot)(?: any| the)? (.+)$/i;
const ENDS = /^(?:take|remove|delete|drop|cross|scratch)(?: off)? the (first|last|top|bottom) (one|two|three|four|five|\d)?(?: (?:things?|ones?|items?))?(?: off)?(?: (?:from|on|off) (?:it|there|(?:my|the|our) (?:([\p{L} ]+) )?list))?$/iu, NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5 };
const NO_MORE_CHORE = /^(?:i|we) (?:don't|do not|no longer) (?:need|have|want) to (.+?)(?: any ?more| now| after all)?$|^(?:there's )?no need to (.+?)(?: any ?more| now| after all)?$/i, NO_MORE_THING = /^(?:don't|do not|no need to|stop) (?:buy(?:ing)?|get(?:ting)?) (?:any )?(?:more )?(.+?)(?: any ?more| again| this time)?$|^(?:i|we) (?:don't|do not) need (?:any )?(?:more )?(.+?) any ?more$/i;
const URGENT = /^(?:add|put|write down) (.+?)(?: (?:to|on) (?:my|the|our) (?:to-?do |to do )?list)?,? (?:and |- )?(?:it'?s|this is|that'?s|this one is) (?:really |very |super |kind of )?(?:urgent|important|a priority|(?:the |my )?top priority|high priority)$/i;
const PRIORITY = /^(?:make|mark|set|put|move) (.+?) (?:as |is |be |to )?(?:(?:the|my|a) )?(?:(?:very |absolute )?(?:top|highest|first|number one|#1|high|main) priority|most important(?: thing)?|urgent|as urgent)$/i;
const WHICH_FIRST = /^(?:what(?:'s| is)) (?:the |my )?(?:next|most (?:important|urgent)|top|first|number one)(?: thing| one| item| task| priority| to-?do)?(?: (?:to do|i have to do))?(?: (?:on|from) (?:my|the|our) (?:([\p{L}' -]+?) )?list)$/iu;
const DONE_IN = /^what (?:all )?(?:did (?:i|we) (?:get done|finish|accomplish|cross off|check off|complete)|have (?:i|we) (?:finished|gotten done|got done|accomplished|crossed off|completed))(?: so far)?(?: on (?:my|the) (?:[\p{L}-]+ |to do )?list)? ?(today|yesterday|this week|so far|this morning)?$/iu;
const SHOW_DONE = rule(`(?:clear|delete|remove|erase|take off|get rid of|clean up) (?:everything|all|anything|all the things|the things|whatever)(?: that)?(?:'s| is| are|'re| i've| i)? (?:already )?(?:done|finished|crossed off|checked off|completed?|did|bought|got)(?: (?:from|on|off) ${LIST})?`);
const THERE_LIST = /^(?:is there|do (?:i|we) have|have (?:i|we) got|did (?:i|we) (?:make|start)) (?:an?|any|the|my) (?:(?!shopping|grocery|to)([\p{L}' ]{2,24}?) list|list (?:for|called|of|with) (?:the |my |our )?([\p{L}' ]{2,24}))$/iu;
const STILL_TO = rule(`what(?:'s| is| do i have)?(?: still)? on ${LIST}(?: that)? (?:i|we) (?:haven't|have not|didn't|did not)(?: \\p{L}+)?(?: done| got| gotten| bought| get| do)?(?: yet)?`);
const START_OF = /^(?:(?:can you |could you )?(?:start|keep|begin|create|make)(?! me)|(?:i (?:want|need|would like|'d like)|let's)(?: to (?:start|make|keep|create|have|begin))?|(?:can you |could you )?(?:make|create) me) (?:an?|another)(?: new)? list (?:of|for|with) ((?:the |my |our )?(?:things|stuff|questions|people|places|names|chores|errands|books|movies|shows|songs|restaurants|ideas|goals|wishes|repairs|projects|gifts|presents)\b.{0,40}?)$/i, HERS = /^(?:make|create|(?:can|could) you (?:make|create))\b/i, OWN = /^(?:(?:the|my|our) )?(?:things|stuff|questions|people|places|names|chores|errands)\b.*\b(?:i|we|to|my|our|for)\b/i;
const MERGE = rule(`(?:combine|merge|join|put together) ${LIST} (?:and|with|into) ${LIST}(?: together| into one)?`), ALL_TO = rule(`(?:put|add|copy) (?:everything|all|all of it|all the things|whatever is|what's|the things) (?:on|from|that's on) ${LIST} (?:on|to|onto|in) ${LIST}`);
const PICK = rule(`(?:pick|choose)(?: me)? (?:one|something|an? (\\p{L}+)|one of them)(?: for (?:me|us|tonight|today))?(?: (?:from|on|off) ${LIST})?(?: for (?:me|us|tonight|today))?|(?:which|what)(?: one)? should (?:i|we) (watch|read|play|visit)(?: (?:first|next|tonight|today))?(?: (?:from|on) ${LIST})?`);
const NOT_AN_ITEM = /\?$|^(?:open|show|read|what|what's|how|who|whose|when|where|why|which|is|are|am|was|do|does|did|can|could|would|will|should|stop|undo|set an?|remind|tell|turn|pause|resume|cancel|delete|remove|clear|cross|check|rename|call it|never|no|nope|yes|yeah|ok|okay|thanks|thank|hi|hello|hey|bye|that(?! \p{L}+ )|that (?:is|was|will|would|one)|that's|this|it|it's|i'm|i am|i've|done|finished|nothing|everything|start over|take (?:it|that|the|off)|play (?:some|a|the|music)|add|put|and|also|plus|email|print|copy|translate|write|search|look up|google)\b/iu;
const BIG_ONE = /,? (?:\(|- )?(the (?:\p{L}+ ){1,2}(?:bag|box|one|ones|kind|size|pack|bottle|can|jar|tub|brand))$/iu, NOT_LIST = /\b(?:note|notes|calendar|reminder|alarm|timer|event|contact|song|photo|picture|slide|row|column|page|word|link|account|user|friend|them|it|that|this|these|those|up|together|another one|more|something|anything|tip|tax|percent)\b|\d+ (?:and|plus|to) \d|[+%=?]/i;

const HOUSE = /^(?:the )?(laundry|dishes|vacuuming|dusting|ironing|trash|recycling|groceries|homework|taxes|yard ?work|grocery shopping|cleaning|cooking|bills) and (?:the )?(laundry|dishes|vacuuming|dusting|ironing|trash|recycling|groceries|homework|taxes|yard ?work|grocery shopping|cleaning|cooking|bills)$/i;
/** "Call the bank and mow the lawn" is two things to do; "wash and fold the laundry" and "pick up mom and take her home" are one. */
function choresApart(item) {
  if (HOUSE.test(item)) return item.split(/ and /i);
  const parts = item.split(/,? and (?:then )?(?:also )?/i); if (parts.length < 2 || parts.length > 5) return [item];
  return parts.every((part, at) => CHORE.test(part) && part.split(" ").length > 1 && (at || !/^(?:go|run|drive|stop|head|swing|come)\b/i.test(part)) && (!at || !/\b(?:it|them|her|him|there|one|this|that)\b/i.test(part) && !/^(?:ask|tell|see|check|make sure|find out)\b/i.test(part))) ? parts : [item];
}
/** What the older reader understood, with every thing to do on a line of its own. */
export function listApart(ask) {
  if (ask?.do === "several") return { ...ask, asks: ask.asks.map(listApart) };
  if (ask?.do !== "add" || ask.list === SHOPPING || ask.remind || !ask.items) return ask;
  const items = ask.items.flatMap(choresApart); return items.length === ask.items.length ? ask : { ...ask, items };
}

/**
 * @param {string} said
 * @param {{ book: object, last?: string|null, named?: string[], asking?: object|null, fresh?: boolean, now?: Date, parse?: (words: string) => object|null }} on
 *   `last` is the list her last answer was about, `named` the rows it named, `parse` the older reader
 * @returns {object|null} a request for answerList
 */
export function listReal(said, { book, last = null, named = [], asking = null, fresh = false, now = new Date(), parse = () => null } = {}) {
  const text = plain(said); if (!text || text.length > 220) return null; let m;
  const find = finder(book), ids = book.names().map(l => l.id), own = ids.filter(id => id !== SHOPPING && id !== TODO), open = list => book.open(list), called = list => book.called(list);
  const tell = (say, list = null, more = {}) => ({ do: "told", say, list, ...more }), go = (what, rows, list = null) => ({ do: what, list, ids: rows.map(row => row.id), lost: [], unsure: [] });
  const offer = (words, list = SHOPPING) => { const items = splitItems(words, true).filter(item => !find(item, [list], false)); if (!items.length) return tell(`${capital(inWords(splitItems(words, true)))} ${several(splitItems(words, true)) ? "are" : "is"} on ${called(list)} already.`, list); return tell(`Shall I put ${inWords(items)} on ${called(list)}?`, list, { asking: { offer: "add", list, items } }); };
  const list = name => !name ? null : book.find(name), shop = words => { const items = splitItems(words, true); return items.length > 0 && items.every(isGrocery); };

  // While a list of the owner's own is being filled, a line is a thing for it: "see the northern lights", "call the vet".
  if (asking?.offer === "fill" && asking.list !== SHOPPING && !/^(?:i|we)(?:'ve| have)? (?:just |already |finally )*(?:[a-z]+ed|did|took|bought|got|paid|made|sent|wrote|went|cut|swept|fed)\b(?! to\b)/i.test(flat(said)) && book.nameOf(asking.list) && !NOT_AN_ITEM.test(flat(said)) && !NOT_FOR_A_LIST.test(flat(said)) && text.split(" ").length < 15) { const few = splitItems(text, true); return listApart({ do: "add", list: asking.list, filling: true, items: few.every(item => item.split(" ").length < 3) ? few : splitItems(text, false) }); }
  if (/^(?:add|create|make|start|new)(?: me)? (?:a |an |another |one more )?(?:new )?(?:task|to-?do|to do|chore|errand)(?: item)?$/i.test(text)) return tell("What is it? Say it like “call the vet”.", TODO, { asking: { offer: "fill", list: TODO } });

  // ── What to get, and where ──
  if ((m = FROM_SECTION.exec(text))) {
    const name = SECTIONS.find(([words]) => words.test(m[1]))?.[1], at = AISLES.findIndex(each => each.name === name); if (at < 0 || !open(SHOPPING).length) return null;
    const rows = book.walk(SHOPPING, open(SHOPPING)).filter(row => book.aisle(row) === at); return tell(rows.length ? `From the ${m[1].toLowerCase()} section: ${inWords(rows.map(row => lower(row.text)))}.` : `Nothing on your shopping list is from the ${m[1].toLowerCase()} section.`, SHOPPING, { ids: rows.map(row => row.id) });
  }
  if ((m = THERE_WHAT.exec(text) ?? WHAT_THERE.exec(text))) { const hit = list(m[1]), at = STORE.test(m[1]) ? SHOPPING : hit; if (at) return { do: "read", list: at }; if (THERE_WHAT.test(text) && !/\b(?:work|school|home|doctor|hospital|airport|gym|church|office|party|interview)\b/i.test(m[1]) && open(SHOPPING).length) return { do: "read", list: SHOPPING }; }
  if ((m = STILL_TO.exec(text))) return { do: "read", list: m[1] ? list(m[1]) ?? TODO : last ?? (open(SHOPPING).length && /got|bought|get/i.test(text) ? SHOPPING : TODO) };
  if (!last && /^(?:what's|what is|read(?: me)?|show me) (?:on )?the list$/i.test(text)) { const filled = ids.filter(id => open(id).length); return filled.length > 1 && filled.length < 4 ? { do: "every" } : filled.length === 1 ? { do: "read", list: filled[0] } : null; }
  if ((m = /^how long is (?:my|the|our) (?:([\p{L}' -]+?) )?list$/iu.exec(text))) { const at = m[1] ? list(m[1]) : last ?? null; if (at) return { do: "count", list: at }; }
  if ((m = WHICH_FIRST.exec(text))) { const at = m[1] ? list(m[1]) : last ?? TODO; if (at && open(at).length) return { do: "read", list: at, top: true }; }
  if ((m = THERE_LIST.exec(text))) { const name = m[1] ?? m[2], at = list(name); return at ? { do: "read", list: at } : /\b(?:price|wait(?:ing)?|play|mailing|guest|wine|black)\b/i.test(name) ? null : { missing: name.trim() }; }
  if ((m = /^(?:do|did) (?:i|we) (?:have|put|add|write) (.+?) (?:on there|on (?:my|the) list|down)(?: already| yet)?$/i.exec(text)) && shop(m[1]) && open(SHOPPING).length) return { do: "has", list: last ?? SHOPPING, item: m[1] };
  if ((m = /^when did (?:i|we) (?:add|put|write(?: down)?) (.+?)(?: (?:to|on) (?:it|there|(?:my|the|our) (?:[\p{L} -]+ )?list))?$/iu.exec(text))) { const row = find(m[1]); if (row) { const day = new Date(row.at), same = day.toDateString() === now.toDateString(); return tell(`${same ? "Today" : `On ${day.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}`} at ${day.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase()}. ${row.text} is on ${called(row.list)}.`, row.list, { ids: [row.id] }); } }
  if (/^(?:how much|what) (?:will|would|do|does|is) (?:my |the |our |all )?(?:groceries|shopping|shopping list|grocery list|all (?:this|that|of it))(?: going to)? cost(?: me| us)?$/i.test(text) && open(SHOPPING).length) return tell(`I don't know the prices in your shop, so I can't add it up. ${capital(called(SHOPPING))} has ${open(SHOPPING).length} ${open(SHOPPING).length === 1 ? "thing" : "things"}.`, SHOPPING);

  // ── Several lists at once ──
  if ((m = MERGE.exec(text))) { const to = list(m[1]), from = list(m[2]); if (to && to === from) return tell(`That is one and the same list: ${called(to)}.`, to); if (to && from) return open(from).length ? { do: "move", list: to, ids: open(from).map(row => row.id) } : tell(`${capital(called(from))} is empty.`, from); if (m[1] && m[2]) return { missing: to ? m[2] : m[1] }; }
  if ((m = ALL_TO.exec(text))) { const from = list(m[1]), to = list(m[2]); if (from && to && from !== to) return open(from).length ? { do: "copy", list: to, ids: open(from).map(row => row.id) } : tell(`${capital(called(from))} is empty.`, from); if (from && !to && m[2]) return open(from).length ? { do: "copy", list: null, fresh: m[2], ids: open(from).map(row => row.id) } : tell(`${capital(called(from))} is empty.`, from); }
  if ((m = BOTH_LISTS.exec(text)) && (/\bboth\b|lists$/i.test(text))) { const two = [m[2], m[3]].map(name => list(name) ?? name); if (!two.some(name => /\band\b/i.test(name))) return { do: "several", asks: two.map(name => ({ do: "add", ...(ids.includes(name) ? { list: name } : { list: null, fresh: name }), items: splitItems(m[1], true) })) }; }
  // "Put milk and call mom on my list": one to buy, one to do.
  if ((m = /^(?:add|put|write(?: down)?) (.+) (?:on|to) (?:my|the|our) lists?$/i.exec(text))) { const items = splitItems(m[1], true), buy = items.filter(isGrocery), act = items.filter(item => !isGrocery(item)); if (buy.length && act.length && act.every(item => CHORE.test(item) && item.includes(" "))) return { do: "several", asks: [{ do: "add", list: SHOPPING, items: buy }, { do: "add", list: TODO, items: act }] }; }
  if ((m = /^((?:add|put|get) .+?),? (?:and|then|but)(?: also| then)? ((?:take|remove|delete|cross|check|scratch|drop) .+)$/i.exec(text))) { const name = m[2].replace(/^(?:take|remove|delete|cross|check|scratch|drop)(?: off| out)? /i, "").replace(/ (?:off|out)$/i, ""), off = find(name), add = parse(m[1]); if (add?.do === "add" && (off || shop(name))) return { do: "several", asks: [add, { ...go(/^(?:cross|check)/i.test(m[2]) ? "done" : "remove", off ? [off] : []), lost: off ? [] : [name] }] }; }

  // "Take the car to the shop to my to-do list": the list is what stands last.
  if ((m = /^(?:add|put|write(?: down)?) (.+ (?:to|on) (?:the|my|our|a) .+) (?:to|on) (?:my|the|our) (?:to-?do|to do|tasks?) list$/i.exec(text)) && !/\blists?\b/i.test(m[1])) return listApart({ do: "add", list: TODO, items: splitItems(m[1], false) });

  // ── Done, not done, no longer ──
  if (last && named.length && /^(?:no,? )?(?:it's|that's|this is|it is|that one's|they're|i'm|i am) (?:actually )?not (?:actually |really )?(?:done|finished)(?: with (?:it|that))?(?: yet)?$|^(?:no,? )?(?:i|we) (?:haven't|didn't) (?:actually )?\p{L}+ (?:it|that|them)(?: yet)?$/iu.test(text)) { const rows = book.things(last).filter(row => row.done && named.includes(row.id)); if (rows.length) return go("undone", rows, last); }
  if ((m = /^(?:the )?(.+?)(?: thing| one| stuff)? (?:is|are|got|has been) (?:all |now |already |finally )*(?:done|finished|taken care of|handled|sorted|completed?)$/i.exec(text)) && !/^(?:it|that|this|what|everything|all|which|who)$/i.test(m[1])) { const row = find(m[1], [TODO, ...own], m[1].length > 3); if (row) return go("done", [row]); }
  if ((m = BUT.exec(text))) {
    const verb = m[1].toLowerCase(), pack = own.find(id => /\bpack/i.test(book.nameOf(id)) && open(id).length), at = last && open(last).length ? last : verb === "packed" ? pack : /^(?:did|finished)$/.test(verb) ? TODO : SHOPPING;
    const but = at && splitItems(m[2].replace(/^(?:the|my) /i, ""), true).map(item => find(item, [at])); if (at && but.every(Boolean)) { const rows = open(at).filter(row => !but.some(one => one.id === row.id)); if (rows.length) return go("done", rows, at); }
  }
  if ((m = ONLY_KEEP.exec(text))) { const name = m[1] ?? m[4], at = name ? list(name) : last ?? (/\blist\b/i.test(text) || fresh ? SHOPPING : null), keep = at && splitItems(m[2] ?? m[3], true).map(item => find(item, [at])); if (at && keep.every(Boolean)) { const rows = open(at).filter(row => !keep.some(one => one.id === row.id)); if (rows.length) return go("remove", rows, at); } }
  if ((m = GOT_BUT.exec(text))) { const got = splitItems(m[1], true).map(item => find(item, [SHOPPING])).filter(Boolean), not = splitItems(m[2].replace(/^(?:the|any) /i, ""), true).map(item => find(item, [SHOPPING]) ?? find(item, [SHOPPING], true, true)).filter(Boolean); if (got.length && not.length) { const back = not.filter(row => row.done), still = not.filter(row => !row.done); return { do: "several", asks: [go("done", got), ...(still.length ? [go("still", still)] : []), ...(back.length ? [go("undone", back)] : [])] }; } }
  if ((m = SHOW_DONE.exec(text)) && (m[1] || last || /\blist$|(?:checked|crossed) off$/i.test(text))) { const at = m[1] ? list(m[1]) : last ?? ids.find(id => book.things(id).some(row => row.done)) ?? TODO; if (at) return { do: "clear", list: at, only: "done" }; }
  if ((m = ENDS.exec(text)) && (last || /\blist$/i.test(text))) { const at = m[3] ? list(m[3]) : last ?? null, n = NUMBER[m[2]?.toLowerCase()] ?? (Number(m[2]) || 1), rows = at ? book.walk(at, open(at)) : []; if (rows.length) return go(/^cross/i.test(text) ? "done" : "remove", /first|top/i.test(m[1]) ? rows.slice(0, n) : rows.slice(-n), at); }
  if ((m = /^(?:take|cross|scratch) (.+?) off(?: (?:of )?(?:my|the|our) (shopping |grocery |to-?do |to do )?list)?$/i.exec(text)) && !/^(?:it|that|this|them|those|these|both|the (?:first|last).*)$/i.test(m[1])) { const at = (m[2] && list(m[2])) ?? last ?? SHOPPING, items = splitItems(m[1], true).flatMap(item => !find(item, [at]) && / and /i.test(item) ? item.split(/ and /i) : [item]), rows = items.map(item => find(item, [at], !!last)); if (rows.some(Boolean) && (last || m[2] || rows.every(Boolean)) || last === SHOPPING && shop(m[1])) return { ...go(/^cross/i.test(text) ? "done" : "remove", rows.filter(Boolean), at), lost: items.filter((_, i) => !rows[i]) }; }
  if ((m = NO_MORE_CHORE.exec(text))) { const row = find(m[1] ?? m[2], [TODO, ...own], true); if (row) return go("remove", [row]); }
  if ((m = NO_MORE_THING.exec(text)) && shop(m[1] ?? m[2])) { const name = m[1] ?? m[2], row = find(name, [SHOPPING]); return row ? go("remove", [row]) : last === SHOPPING || /more$|more /i.test(text) ? tell(`All right. ${capital(name)} ${several([name]) ? "are" : "is"} not on your shopping list.`, SHOPPING) : null; }
  if ((m = /^never ?mind (?:about )?(?:the )?(.+)$/i.exec(text)) && !/^(?:it|that|this)$/i.test(m[1])) { const row = find(m[1], undefined, !!last); if (row) return go("remove", [row]); }
  // "I watched Inception", "I bought the bike", "I paid the water bill yesterday": only for what stands on a list just so.
  if ((m = /^(?:(?:i|we)(?:'ve| have)?(?: just| already| finally| also| now)* )((\p{L}+) .+?)(?: (?:yesterday|today|this morning|this afternoon|last night|tonight|earlier|already|too|as well|on \p{L}+day|last week|this week))?$/iu.exec(text)) && (isPast(m[2]) || /^(?:read|watched|saw|seen|been|went|tried|got)$/i.test(m[2]))) { const row = find(m[1], [TODO, ...own], false) ?? find(m[1].replace(/^(?:watched|read|saw|seen|tried|visited|been to|went to|played|finished|bought|got|ordered|packed|picked up|found|ate at) /i, ""), own, false); if (row) return go("done", [row]); }

  // ── Which comes first ──
  if ((m = URGENT.exec(text))) { const items = splitItems(m[1], !CHORE.test(m[1])); return { do: "add", list: CHORE.test(m[1]) ? TODO : last ?? (shop(m[1]) ? SHOPPING : TODO), items, spot: { end: "first" } }; }
  if ((m = PRIORITY.exec(text))) { const it = /^(?:it|that|this)$/i.test(m[1]), row = it ? last && open(last).find(each => named.includes(each.id)) : find(m[1], [TODO, ...own], true); if (row) return { ...go("place", [row], row.list), spot: { end: "first" } }; }
  if ((m = DONE_IN.exec(text)) && (m[1] || last)) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()), way = (m[1] ?? "").toLowerCase(), from = way === "yesterday" ? +day - 864e5 : way === "this week" ? +day - ((day.getDay() + 6) % 7) * 864e5 : way && way !== "so far" ? +day : 0, to = way === "yesterday" ? +day : Infinity;
    const at = [TODO, ...own], rows = at.flatMap(id => book.things(id)).filter(row => row.done >= from && row.done < to && row.done).sort((a, b) => a.done - b.done), when = way && way !== "so far" ? ` ${way}` : "";
    if (rows.length) return tell(`Crossed off${when}: ${inWords(rows.map(row => `“${row.text}”`))}.`, rows[0].list, { ids: rows.map(row => row.id) }); if (at.some(id => book.things(id).length)) return tell(`Nothing on your to-do list was crossed off${when}.`, TODO);
  }

  // ── Put right ──
  if ((m = /^(?:make|change) (?:that|it|the [\p{L} ]+ to) (.+)$/iu.exec(text)) && noAmount(m[1]) !== flat(m[1]) && !last) { const row = find(noAmount(m[1]), [SHOPPING], true); if (row && shop(m[1]) && !sameThing(row.text, m[1])) return { do: "change", list: SHOPPING, id: row.id, text: m[1] }; }
  if ((m = /^(?:i (?:meant|mean|said|want(?:ed)?|need(?:ed)?)|it's|make it|it should (?:be|say)) (.+?),? (?:not|instead of) (.+)$/i.exec(text))) { const row = find(m[2], last ? [last] : [SHOPPING], !!last); if (row && m[1].split(" ").length < 7 && (last || shop(m[1]))) return { do: "change", list: row.list, id: row.id, text: m[1].replace(/^(?:the|some) /i, "") }; }

  // ── Who gets what, and who comes ──
  if ((m = GETTING.exec(text))) { const end = new RegExp(` for (?:my )?(${m[1]})$`, "i"), rows = own.flatMap(id => book.things(id)).filter(row => end.test(row.text)); if (rows.length) return tell(`For ${end.exec(rows[0].text)[1]}: ${inWords(rows.map(row => lower(row.text.replace(end, ""))))}. ${rows.length > 1 ? "They are" : rows[0].done ? "It is crossed off" : "It is"} on ${called(rows[0].list)}.`, rows[0].list, { ids: rows.map(row => row.id) }); }
  if (/^how many (?:people |guests )?(?:are|is) (?:coming|invited)$|^how many (?:people|guests) (?:are on (?:my|the|it)(?: .*list)?|(?:did|have) (?:i|we) invited?|(?:am i|are we) inviting)$/i.test(text)) { const at = last && GUESTS.test(book.nameOf(last)) ? last : own.find(id => GUESTS.test(book.nameOf(id)) && open(id).length), rows = at ? open(at) : []; if (rows.length) { const n = rows.reduce((sum, row) => { const more = / plus (one|two|three|\d)$/i.exec(row.text)?.[1]; return sum + 1 + (more ? NUMBER[more.toLowerCase()] ?? Number(more) : 0); }, 0); return tell(`${n}: ${inWords(rows.map(row => row.text))}.${rows.some(row => /^the |famil|kids/i.test(row.text)) ? " I counted each line as one." : ""}`, at); } }
  if ((m = NOT_COMING.exec(text))) { const guests = ids.filter(id => GUESTS.test(book.nameOf(id))), rows = (m[1] ?? m[2]).split(/ and /i).map(name => find(name, guests, true)); if (guests.length && rows.every(Boolean)) return go("remove", rows); }
  if ((m = /^(?:what|which) (\p{L}{3,20}) (?:do (?:i|we) have|have (?:i|we) got|are there|did (?:i|we) (?:add|put|write down))(?: (?:on|to) (?:my|the|our) (?:[\p{L} ]+ )?list| so far| down)?$/iu.exec(text))) { const word = m[1].toLowerCase().replace(/s$/, ""), hits = own.filter(id => ` ${book.nameOf(id).toLowerCase()}`.includes(` ${word}`)); if (hits.length === 1) return { do: "read", list: hits[0] }; }
  if ((m = PICK.exec(text))) { const name = m[2] ?? m[4], kind = m[1] ?? { watch: "movie", read: "book", play: "game", visit: "place" }[m[3]?.toLowerCase()], at = name ? list(name) : last && last !== SHOPPING && (!kind || book.nameOf(last).toLowerCase().includes(kind.toLowerCase())) ? last : null, rows = at ? open(at) : []; if (rows.length) return tell(`How about ${/^(?:movies?|books?|shows?)/i.test(book.nameOf(at)) ? rows[now.getSeconds() % rows.length].text : lower(rows[now.getSeconds() % rows.length].text)}?`, at, { ids: [rows[now.getSeconds() % rows.length].id] }); }
  if ((m = START_OF.exec(text)) && (!HERS.test(text) || OWN.test(m[1]) && !/^(?:the )?(?:things|places|stuff) to (?:do|see|visit|eat|go|try)\b/i.test(m[1])) && !/ me an? /i.test(text)) return { do: "start", name: m[1].replace(/^(?:the|my|our) /i, ""), items: [] };
  if (last && /^(?:that's|that is|that was) (?:everything|all|it|all of it)(?: for (?:now|today))?$/i.test(text) && !asking) return { do: "filled", list: last };

  // ── Put there ──
  if (last && (m = /^(?:add|and|also|put)(?: down)? ([\p{L}' ]+ plus (?:one|two|three|\d))(?: on (?:it|there|the list))?$/iu.exec(text))) return { do: "add", list: last, items: [m[1]] };
  if ((m = /^(?:add|put|get) (?:\d+|two|three|four|five|six|a few|some|these|the following|a couple(?: of)?) (?:things|items)(?: (?:to|on) (?:my|the|our) (?:([\p{L} -]+?) )?list)? ?[:,-] ?(.+)$/iu.exec(text))) { const at = m[1] ? list(m[1]) : last ?? SHOPPING; if (at) return { do: "add", list: at, items: splitItems(m[2], true) }; }
  if (/^add the usual(?: (?:stuff|things|groceries))?(?: (?:to|on) (?:my|the) (?:[\p{L}]+ )?list)?$/iu.test(text)) return tell("I don't keep a usual list. Tell me the things one after another, and I put them on your shopping list.", SHOPPING, { asking: { offer: "fill", list: SHOPPING } });
  if (!last && (m = /^add (.{2,90})$/i.exec(text)) && !/ (?:to|on|onto|in|into) (?:my|the|our|a|it|that|this|there|your)\b/i.test(text) && !NOT_LIST.test(m[1].replace(BIG_ONE, "")) && !CHORE.test(m[1])) {
    const words = m[1].replace(BIG_ONE, " ($1)").replace(/ for (?:this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day$| for (?:tonight|tomorrow|the weekend)$/i, ""), items = splitItems(words.replace(/ (?:again|too|as well|also)$/i, ""), true);
    if (!items.length || items.some(item => item.replace(/ ?\(.*\)/, "").split(" ").length > 7)) return null;
    // "Diapers size 4", "conditioner for dry hair": what it is stands before that.
    if (items.every(item => isGrocery(noAmount(item.replace(/ (?:size|for|with|from|in) .+$/i, ""))))) return parse(text)?.do === "add" && !BIG_ONE.test(m[1]) ? null : { do: "add", list: SHOPPING, items };
    return null;
  }
  // Only told: she offers.
  if (TIMED.test(text) || text.split(" ").length > 14) return null;
  if ((m = WANTS.exec(text)) && !A_COLOR.test(m[2]) && shop(m[2])) return offer(m[2]);
  if ((m = SAYS_NEED.exec(text)) && shop(m[1])) return offer(m[1]);
  if ((m = GONE_BAD.exec(text)) && shop(m[1])) return offer(m[1]);
  if ((m = MUST_BUY.exec(text)) && !shop(m[2]) && !NOT_SHOP.test(m[2].replace(/ for .*$/i, "")) && (GOODS.test(m[2]) || /^(?:buy|order)$/i.test(m[1]) && /^(?:an?|some|new|more) /i.test(m[2])) && !/^(?:buy|order)$/i.test(m[2])) return offer(m[2].replace(/^(?:some|more) /i, ""));
  return null;
}
