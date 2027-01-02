/**
 * LEARN-REAL-1: what somebody says over their flash cards. A card asks, and the
 * answer comes by voice or typed: "Sacramento", "is it Paris", "fifty six". It is
 * held against the back of the card by fixed rules, never by her model. Beside it
 * the things people say while they learn: "I don't know", "next", "a hint",
 * "that was easy", "how many did I get right". Pure: no page, no clock.
 */
import { kept } from "./kept-pattern.mjs";
import { inFigures } from "./sum-words.mjs";

const squeeze = words => String(words ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
/** A sentence in small letters, without what people put around it. */
export const plain = said => squeeze(said).toLowerCase().replace(/[.!?,\s]+$/, "").replace(/^(?:(?:hey|hi|ok(?:ay)?|so|well|um+|uh+|hmm+|oh|athena|alright|all right|now|and|then|please)[, ]+)+(?=\S)/, "").replace(/^(?:(?:can|could|would|will) you (?:please )?|please |i(?:'d| would) like (?:you )?to |i want (?:you )?to |let's |lets |let us )/, "").replace(/(?<!^(?:close|quit|exit|leave|shut down|hide|minimi[sz]e))(?:,? (?:please|athena|thanks|thank you|now|for me|real quick))+$/, "").replace(/(?<=\b(?:enough|done|stop|all|it)) for$/, "").trim();

// ---- is that the answer ----
const ROUND = /^(?:(?:um+|uh+|hmm+|oh|ok(?:ay)?|well|so|yes|no|is it|is that|it is|it's|its|that's|thats|that is|that would be|it would be|it must be|i think|i believe|i guess|i mean|i meant|i'd say|i say|i'm going with|my (?:answer|guess) is|(?:the )?answer(?: is)?|maybe|probably|could it be|what about|how about|would it be|isn't it|wasn't it|was it|they are|they're|he was|he is|she was|the|a|an)[, ]+)+/;
const DOTS = { dot: ".", dit: ".", di: ".", dash: "-", dah: "-", "·": ".", "–": "-" };
/** One side of a card, or what was said, as it is compared: no accents, no marks, figures for number words. */
export function bare(words) {
  let text = squeeze(words).toLowerCase(); const beats = text.split(/[\s,]+/); if (beats.length && beats.every(beat => DOTS[beat] || /^[.-]+$/.test(beat))) return beats.map(beat => DOTS[beat] ?? beat).join("");
  text = inFigures(text).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").replace(/ł/g, "l").replace(/ø/g, "o").replace(/đ/g, "d").replace(/\bst\.? /g, "saint ").replace(/(\d),(?=\d{3})/g, "$1").replace(/&/g, " and ").replace(/['.]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return text.replace(/^(?:the|a|an|to|el|la|los|las|le|les|der|die|das|il|lo|o) (?=\S)/, "");
}
/** As it sounds, roughly: what a microphone writes is often another spelling. */
const sound = word => word.replace(/ph/g, "f").replace(/c(?=[eiy])/g, "s").replace(/[cq]/g, "k").replace(/kk?/g, "k").replace(/(.)\1/g, "$1").replace(/y/g, "i").replace(/h(?=\b|[^aeiou])/g, "");
/** How many letters stand otherwise. */
export function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, at) => at);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
const LIST = /^(?:name|list|say|what are|which are)\b|\bin order\b/i, SMALL = /^(?:and|or|of|the|a|an|in|to|is|are|at|on|for|with|by|from|it|its|that|which|as|be)$/;
/** Everything that counts as the answer of a card, as it is compared. */
export function answersOf({ front, back }) {
  const first = squeeze(String(back).split("\n")[0]), open = first.replace(/\s*\([^)]*\)/g, "").trim() || first, out = [first, open], parts = open.split(/\s*(?:\/|;|\bor\b)\s*/).filter(Boolean); if (parts.length > 1) out.push(...parts);
  const listed = open.split(/\s*,\s*/).filter(Boolean); if (listed.length > 1 && listed.length < 5 && !LIST.test(front)) out.push(...listed);
  // "Jefferson" is Thomas Jefferson, on a card that asks who it was.
  if (/^who\b/i.test(front) && /^\p{Lu}\S*(?: \p{Lu}\S*){1,3}$/u.test(open)) out.push(open.split(" ").slice(/^(?:jr|sr|ii|iii)\.?$/i.test(open.split(" ").at(-1)) ? -2 : -1).join(" "));
  return [...new Set(out.map(bare).filter(Boolean))];
}
const strip = said => { let text = squeeze(said).replace(/[?!.,\s]+$/, "").toLowerCase(); text = text.replace(ROUND, "") || text; return text.replace(/(?:,? (?:right|i think|i guess|i believe|maybe|final answer|isn't it|correct))+$/, ""); };
/** @returns "right", "near" (a letter or two otherwise), "most" (a long answer, mostly said), or "" */
export function held(said, card) {
  const answers = answersOf(card), whole = bare(said), front = bare(card.front.split("\n")[0]); let words = bare(strip(said)); if (!words) return "";
  // "Au is gold", "the capital of Texas is Austin", "7 times 8 is 56": the question said again before the answer.
  const after = / (?:is|are|was|means|makes|equals|stands for) (.+)$/.exec(words) ?? / (?:is|are|was|means|makes|equals|stands for) (.+)$/.exec(whole), tries = [words, whole, ...(after ? [bare(after[1])] : []), ...(front && words.startsWith(`${front} `) ? [words.slice(front.length + 1)] : []), ...(front && words.endsWith(` ${front}`) ? [words.slice(0, -front.length - 1)] : [])];
  if (tries.some(one => answers.includes(one))) return "right"; const tight = tries.map(one => one.replaceAll(" ", "")); if (tight.some(one => one.length > 1 && answers.some(answer => answer.replaceAll(" ", "") === one))) return "right";
  const near = answers.some(answer => !/\d/.test(answer) && answer.length > 3 && tries.some(one => { const gap = apart(one, answer); return gap <= (answer.length > 7 ? 2 : 1) || sound(one) === sound(answer); })); if (near) return "near";
  const wanted = [...new Set(answers[0].split(" ").filter(word => !SMALL.test(word)))]; if (wanted.length < 4) return ""; const given = new Set(words.split(" ")), hit = wanted.filter(word => given.has(word) || word.length > 4 && [...given].some(one => one.length > 3 && apart(one, word) < 2)).length;
  return hit / wanted.length >= (LIST.test(card.front) ? .99 : .6) ? hit === wanted.length ? "right" : "most" : "";
}
/** A back with so many words is known or not known; nobody says it letter by letter. */
export const wordy = card => squeeze(String(card.back).split("\n")[0]).split(" ").length > 4;

/** Words that begin something else, and so are no answer that was wrong. */
const ELSE = /\b(?:recipes?|tonight|tomorrow|timers?|alarms?|reminders?|weather|forecast|calendar|appointments?|meetings?|to-?do|shopping|playlist|volume|crossword|sudoku|chess|briefing|headlines|ideas)\b|^(?:whats|wheres|whos|hows|what|who|whose|when|where|why|how|which|can|could|would|will|do|does|did|are|am|should|shall|may|have|has|remind|set|open|close|show|play|call|text|email|send|add|make|create|write|tell|turn|start|stop|find|search|look|google|translate|help|give|put|remove|delete|cancel|change|save|read|explain|define|spell|check|i(?:'m| am| have| need| want| like| love| hate| feel| can't| cannot| don't| was| will|'ll|'ve)|we|you|you're|my|our|hello|hi|hey|thanks|thank|good (?:morning|night|evening|afternoon)|bye|sorry|wait|hold on|never ?mind|lol|haha|wow|cool|nice|great|that(?:'s| is| was)|this|there|but|because|if)\b/;
const long = text => text.split(" ").length;
/** The same with something behind them: "ask" alone can be an answer, "ask Sam about Friday" can't. */
const ORDER = /^(?:ask|remember|forget|pause|resume|take|divide|multiply|subtract|convert|count|order|buy|book|schedule|tick|check|cross|mark|move|log|track|record|draw|paint|sing|roll|pick|choose|compare|plan|list|watch|listen|say|repeat|talk|speak|wake|mute|unmute|dim|go|let's|lets|let|don't|dont|do not|im|ive|i|recipe|weather|news|directions|volume|brief|summari[sz]e|print|scan|share|post|message|bring|get|keep|use|try|run|pay|invite|rename|sort|undo|clear)\s/, TOLD = /^(?:he|she|they|it|the \w+|\w+) (?:is|are|was|were|has|had|likes?|loves?|hates?|wants?|needs?|said|signed|died|called|turns?) /;
/** "Is it safe to…" and "is it raining" ask about something else than the card. */
const WORLD = /^(?:(?:is|was) it|it's|it is) (?:(?:safe|ok|okay|normal|bad|dangerous|legal|illegal|possible|worth|better|healthy|free|cheaper|too late) (?:to|for|if|that)\b|(?:going to|gonna)\b|(?:raining|snowing|windy|sunny|cloudy|humid)\b|(?:cold|hot|warm|nice|dark|light) (?:out|outside|in)\b)/i;
/** What was tried, when it can be one: short, and no order or question. */
export function tried(said, { near = false, backs = [], phrases = false } = {}) {
  const text = squeeze(said).replace(/[?!.,\s]+$/, ""), words = strip(said); if (!words || text.length > 80) return ""; const other = bare(words); if (backs.some(back => bare(back.split("\n")[0]) === other)) return words;
  const asks = /^(?:is it|is that|was it|it's|it is|i think(?: it's| it is)?|maybe|(?:the |my )?answer is|i'd say|i guess)\b/i.test(text); return near && !WORLD.test(text) && (asks || !ELSE.test(words) && !ORDER.test(words) && (phrases || !TOLD.test(words))) && long(words) <= (asks ? 7 : Math.min(4, Math.max(2, ...backs.map(back => long(bare(back.split("\n")[0])) + (phrases ? 1 : 0))))) ? words : "";
}

// ---- what people say beside the answer ----
const IT = "(?:it|that|this|that one|this one|the card|this card|that card|the answer|the word)";
const ROWS = [
  ["sure", `(?:was |is |am i |did i get )(?:${IT} |i )?(?:right|correct|wrong)|did i (?:get|have) ${IT}(?: right| wrong| correct)?|was i right|is ${IT} (?:right|correct)`],
  ["pass", `i (?:really |honestly )?(?:don't|do not|dont|didn't|did not) (?:know|remember|recall)(?: ${IT})?|(?:i have )?no (?:idea|clue)|idk|dunno|i give up|i'm stuck|i am stuck|im stuck|not sure|i'm not sure|im not sure|beats me|i forgot(?: ${IT})?|just tell me(?: ${IT}| the answer)?|i can't remember(?: ${IT})?|i can't think of ${IT}|pass`],
  ["show", `(?:show|tell|give)(?: me)?(?: ${IT}| what it is)|(?:show|tell) me|(?:flip|turn|reveal|show)(?: ${IT})?(?: over| around)?|turn over ${IT}|what(?:'s| is| was) (?:the (?:right |correct )?answer|on the (?:back|other side))(?: again)?|what(?:'s| is| was) it(?: again)?|the answer|answer|other side|(?:show me )?the back|what did it say|what does (?:it|that|this) (?:mean|stand for)|what(?:'s| is) (?:the|its) (?:meaning|translation)`],
  ["easy", `(?:${IT} (?:was|is)|that's|thats|it's|its|way )?(?: ?(?:too|so|very|really|super|pretty))? ?easy(?: one)?|piece of cake|(?:i )?(?:already )?(?:know|knew) ${IT} (?:already|by heart)`],
  ["knew", `i (?:know|knew|had|got|did know|got) ${IT}(?: right)?|i knew(?: that)?|got it(?: right)?|(?:yes|yep|yeah|yup)(?:,? i (?:did|knew(?: ${IT})?|had it|got it))?|i was right|i (?:just )?said (?:that|it|so)|(?:that's|thats|that is) what i said|(?:i was |that's |that was )?(?:correct|right)|knew it|mark ${IT} (?:as )?(?:known|right|correct|learned|done)|i did`],
  ["hard", `(?:${IT} (?:was|is)|that's|it's|was|that one's)?(?: ?(?:too|so|very|really|a bit|kind of|kinda|pretty))? ?(?:hard|difficult|tricky|tough)(?: one)?|almost|nearly|close|so close|i (?:almost|nearly) (?:had|knew|got) ${IT}|it took me a (?:while|moment|second)|sort of|kind of|half`],
  ["again", `(?:i got ${IT} )?wrong|i (?:got|had) ${IT} wrong|i was wrong|(?:i )?missed (?:${IT})?|(?:no|nope|nah)(?:,? i (?:didn't|did not|don't)(?: know(?: ${IT})?)?)?|i (?:didn't|did not|dont|don't|didnt) (?:get|have|know) ${IT}(?: one)?|mark ${IT} (?:as )?(?:wrong|unknown)|(?:show|ask) me (?:${IT}) again(?: later)?|ask me again(?: later)?|incorrect`],
  ["skip", `(?:skip|next|another|continue|move on|go on|onward|next up|(?:what's|whats|what is|what comes) next|new one|another one|next one|next card|next question|another card|another question|(?:the )?next (?:card|one|question|word))|(?:skip|move past) (?:${IT})|(?:go|move|on) to the next(?: one| card| question| word)?|(?:give|show|ask) me (?:the next|another|a new)(?: one| card| question| word)?|keep going|(?:skip |come back to ){1,2}${IT}(?: later)?`],
  ["hint", `(?:(?:give|can i have|can i get|may i have|i need|i want)(?: me)? )?(?:a |another |one )?(?:little )?(?:hint|clue)(?: for ${IT})?|(?:what (?:letter )?does it (?:start|begin) with)|(?:what's |what is )?(?:the )?first letter|help me(?: out)?(?: with ${IT})?|how many letters(?: (?:does it have|are there|is it))?`],
  ["say", `(?:repeat|read|say|hear)(?: me| to me)?(?: (?:${IT}|the question|the front|them))?(?: again| out loud| aloud| to me| out loud to me| one more time| once more)*|(?:what was|what's|what is) the (?:question|word|card)(?: again)?|ask (?:me )?(?:that |it )?again|again|(?:quiz|test|ask|drill) (?:me|us)(?: (?:on|about|with) (?:it|this|that|these|those|them|this set|these cards|those cards))?|(?:start|begin|go)(?: (?:now|the quiz))?|come again|what|huh|sorry\\?*|one more time|read (?:me )?the (?:card|question|cards|questions)(?: to me| out loud| aloud)*|what does (?:it|the card) say|where were we|where are we|resume|i'm back|im back|i'm ready|ready|(?:read|say) them (?:all )?(?:out loud|aloud)(?: to me)?`],
  ["hear", `how (?:do|would) (?:you|i) (?:say|pronounce) ${IT}|(?:pronounce|hear) ${IT}|how is ${IT} (?:said|pronounced)|say ${IT} (?:in .+|slowly|slower)|let me hear ${IT}|what does ${IT} sound like`],
  ["score", `how many (?:did|have|do) i (?:get|got|gotten|have)(?: (?:right|correct|wrong|so far|know|known))*|how (?:am i doing|did i do|am i getting on|is it going|did it go)(?: so far| today| this time)?|(?:what's|what is|whats|tell me|show me) (?:my|the) (?:score|result|results|tally)(?: so far)?|(?:my )?score|how many (?:right|wrong|correct)(?: so far)?|how many have i (?:done|learned|gone over)(?: so far| today)?|am i (?:doing (?:well|good|ok(?:ay)?)|getting better)`],
  ["left", "how many (?:(?:more )?(?:cards |questions )?(?:are |is )?(?:left|to go|remaining|still to go|remain)|more(?: to go)?(?: cards| questions)?(?: are there| do i have)?|cards? (?:do i have )?left|do i have left|are there(?: left| still| more| in this set)?)|how much (?:is left|longer|more)|(?:are we |am i )?(?:almost|nearly) (?:done|there|finished)|how long (?:is this|does this take|will this take)"],
  ["missed", `(?:show|tell|read|give) (?:me )?(?:the ones|which ones|what|the cards|which cards|which) i (?:missed|got wrong|didn't know|keep missing)|(?:which|what)(?: ones| cards)? did i (?:miss|get wrong|not know)|what did i get wrong|my mistakes|show (?:me )?my mistakes|which ones were wrong`],
  ["deal", `(?=.*(?:missed|wrong|know|trouble|hard|mistakes|again))(?:(?:just|only|do|go over|practice|practise|repeat|again|try|redo|quiz me on|review|ask me|run through)(?: me)? )+(?:just |only |again )*(?:the ones|the cards|those|what|the hard ones|the wrong ones|the missed ones|my mistakes)(?: (?:that )?i (?:missed|got wrong|didn't know|don't know|had trouble with))?(?: again)?`],
  ["over", `(?:start|begin|do|go through|run through|play|try)(?: ${IT}| this set| the set| them)?(?: all| all of (?:it|them))? ?(?:over|again|from the (?:start|beginning|top)|once more|one more time)(?: again)?|restart|from the (?:top|beginning|start)|one more round|another round`],
  ["shuffle", `(?:shuffle|mix|scramble|randomi[sz]e)(?: (?:them|it|the cards|the deck|these|up|this))*(?: up)?|(?:in )?(?:a )?(?:random|different) order`],
  ["slow", "(?:go )?(?:slower|slow down|not so fast|too fast)|give me (?:a (?:second|minute|moment|sec)|more time|time)|(?:wait|hold on|hang on|one (?:second|moment|sec|minute)|just a (?:second|minute|moment|sec)|no wait|let me think|i'm thinking|im thinking|thinking|give me a sec)"],
  ["end", `(?:i'm|im|i am|we're|we are)? ?(?:done|finished|tired)(?: (?:for (?:today|now|tonight)|learning|studying|with (?:this|it|these|them)))*|(?:stop|quit|end|enough|exit|finish)(?: (?:it|this|now|here|learning|studying|the (?:quiz|cards|test|session)|for (?:today|now)|quizzing me))*|that's (?:enough|all|it)(?: for (?:today|now))?|thats (?:enough|all|it)(?: for (?:today|now))?|(?:let's |lets )?(?:take a break|stop here|call it a day)|i (?:need|want) a break|no more(?: cards| questions)?|later|pause`],
  ["slow", "slowly"], ["more", "(?:(?:give|show|ask|i want|do|let's do|learn|add)(?: me)? )?(?:some |a few |ten |10 |\\d+ )?more(?: (?:cards|new ones|new cards|questions|of (?:them|these|those)|please))*|i want more"],
];
/** What was meant, over a card that asks: a word of ROWS, or "". */
export function cardWord(text) { for (const [name, words] of ROWS) if (kept(`^(?:${words})$`, "i").test(text)) return name; return ""; }
