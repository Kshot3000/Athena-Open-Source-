/**
 * GAMES-REAL-1: the games, talked to the way people talk over a game: "you go
 * first", "I'm stuck on 3 down", "draw three", "what letters are left", "not
 * Ben". Only reads; games-does.mjs does it. Chess is read in games-chess.mjs and
 * the rules of the games are in games-facts.mjs.
 */
import { choices, optionsIn } from "./chance.mjs";
import { chessAlone, chessReal } from "./games-chess.mjs";
import { cardFacts, chessFacts, BORED, gamesAsked, missingGame, rulesOf, CARDS, SCORED } from "./games-facts.mjs";
import { PICTURES } from "./jigsaw-pictures.mjs";
import { guessNext } from "./press-next.mjs";
import { readNames } from "./scores-talk.mjs";
import { kept } from "./kept-pattern.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|um|uh|well|please|athena|now|then|no|yes|yeah|great|cool|nice|alright|all right|just|but|oh|hmm|actually|wait)[, ]+)+/, ASK = /^(?:(?:can|could|would|will) you (?:please |just |maybe )?|(?:i want you to|i'd like you to|go ahead and) )/, TAIL = /(?:,? (?:please|for me|thanks|thank you|athena|then))+$/;
export const plain = content => String(content ?? "").replace(/[’‘]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim().toLowerCase().replace(/[?.!\s]+$/, "")
  .replace(/^i(ll|m|ve)\b/, "i'$1").replace(/ i(ll|m|ve)\b/g, " i'$1").replace(/\b(what|who|where|how|that|it|let)s\b(?= )/g, (whole, word) => word === "it" ? "its" : `${word}'s`).replace(/^its(?= )/, "it's").replace(/\b(don|can|won|didn|doesn|isn|wasn)t\b/g, "$1't").replace(/\bcolour/g, "color");
const TOO = /^(?:(?:this|that|it)(?:'s| is) |it's )?(?:way |much |a bit )?too (?:hard|difficult|easy|simple),? (?:so |can (?:i|we|you) (?=have|get|do|make|give)|(?=give|make|try|do|let's))/;
const bare = text => { const less = text.replace(LEAD, "").replace(TOO, "").replace(ASK, "").replace(TAIL, "").trim(); return less || text; };

const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9 }, DIGIT = "([1-9]|one|two|three|four|five|six|seven|eight|nine)", NTH = "([1-9]|one|two|three|four|five|six|seven|eight|nine|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)", num = word => COUNT[word] ?? Number(word);
// What is said the same way to every one of them.
const HINT = "(?:(?:(?:can|could|may) i (?:have|get) |give me |i need |i want |show me |any |one |a |another |more |the )*(?:hints?|tip|clue|help|advice)(?: here)?|help(?: me)?(?: (?:out|here))?|(?:i'm |it's |this is )?(?:stuck|lost)(?: here)?|i (?:can't (?:see|find|figure) (?:it|this|anything|any|one|a move)(?: out)?|don't (?:get (?:it|this)|know(?: what to do| where to (?:go|look|start))?|see (?:it|anything|a move))|have no idea)|what(?:'s| is)? (?:next|the next (?:move|step|number|one))|where (?:do|should|can) i (?:look|go|start)(?: (?:now|next))?|what (?:should|can|do|could) i (?:do|play|try|move)(?: (?:here|now|next))?)";
const UNDO = "(?:undo(?: (?:it|that|this|the last (?:one|move|number)))?|take (?:it|that|this|the last one) back|go back(?: (?:one|a move|a step))?|take back(?: (?:that|the last one|my move))?|(?:oops|that was wrong|i didn't mean that|my mistake))";
const NEW = "(?:(?:(?:give me|start|deal|i want|play|try|do|open|show me|let's (?:do|play|try)|can (?:i|we) (?:have|get|do|play|try)) )?(?:another|(?:a )?(?:new|different|fresh)|one more|the next|next)(?: (?:one|game|puzzle|sudoku|crossword|word|hand|deal|round|picture|jigsaw))?|(?:deal|play)(?: (?:it|them))? again|(?:let's )?play again|redeal|reshuffle|skip(?: (?:it|this one|this))?)";
const LATER = "(?:(?:i(?:'ll| will)|let's|can (?:i|we)|i want to) (?:finish|continue|play|stop|pause|do|come back|go on)(?: (?:it|this|to (?:it|this)|the (?:game|puzzle)))?(?: (?:later|tomorrow|another time|for (?:now|today)|tonight|after (?:dinner|lunch|work)|in a bit))*|(?:save|keep)(?: (?:it|this|my (?:game|place)|the game))?(?: for (?:later|tomorrow))?|pause|stop|quit|close(?: (?:it|this|the (?:game|puzzle|page)))?|exit|enough(?: for (?:now|today))?|(?:i'm |i am |we're )?(?:done|finished)(?: (?:for (?:now|today)|playing|with (?:this|it)))?|later|put it away)";
const CHECK = "(?:check(?: (?:it|this|my (?:work|answers|letters|numbers)|them|the (?:letters|numbers|board)))?|(?:is|are|was|were) (?:it|this|that|these|they|those|my (?:numbers|answers|letters)|everything|all of it)(?: all)? (?:right|correct|ok|okay|wrong|good)(?: so far)?|(?:did i|have i) (?:get|got|do|make|made)(?: (?:it|that|them|this|any|a|all))*(?: (?:right|correct|wrong|mistakes?|errors?))?(?: so far)?|what(?:'s| is| did i (?:do|get))? wrong(?: (?:here|with (?:it|this)))?|what did i (?:do|get) wrong|any (?:mistakes|errors)|where(?:'s| is) (?:the|my) mistake|how (?:am i|does it look)(?: doing)?(?: so far)?|am i (?:doing (?:ok|okay|well|it right)|right|on the right track))";
const GIVE_UP = "(?:i (?:give up|quit|surrender|can't do (?:it|this))|give up|(?:just )?(?:solve|finish|complete|do)(?: (?:this|the (?:puzzle|rest|whole thing)|all of it))(?: for me)?|(?:solve|finish|complete) it(?: for me)?|do it for me|fill (?:it|them|the rest|everything) all (?:in|out)|fill (?:in|out) (?:the rest|everything|all of it|it all)|fill (?:it|them|the rest|everything) (?:in|out)|(?:show|give|tell) me (?:the )?(?:solution|answers|whole (?:solution|answer|thing))|(?:the )?(?:solution|answers)|what(?:'s| is| are) the (?:solution|answers)|(?:solve|finish) it)";
const CLEAR = "(?:let me |can i |i want to )?(?:clear(?: (?:it|all|this|everything|the (?:board|puzzle|letters|numbers)|my (?:letters|numbers)))*|empty it|(?:start|begin)(?: (?:it|this|this one|this puzzle))? (?:over|again|from (?:scratch|the beginning))|restart(?: (?:it|this|the puzzle))?|reset(?: (?:it|this|the (?:board|puzzle)))?|erase (?:everything|it all|all(?: of it)?|all my (?:letters|numbers))|delete everything)";
const TIME = "(?:what(?:'s| is| are) my (?:best|fastest|quickest|last) time|my (?:best|fastest) time|how long (?:have i been playing|did (?:it|that) take(?: me)?|am i playing)|how much time(?: (?:did i need|is left|do i have))?|what time did i (?:get|have)|(?:is there a|show the|where(?:'s| is) the) (?:timer|clock))";
const WON = "(?:how many(?: (?:times|games|puzzles|of (?:them|these)|words|crosswords|sudokus))?(?: (?:have|did|do) i)(?: (?:won|win|solved?|found|finished|played|done|got|get|finish|find))?(?: so far)?|what(?:'s| is| are) my (?:stats|statistics|score|record|streak|best(?: score)?|high score)|my (?:stats|record|streak))";
const PAPER = "(?:(?:can (?:i|you|we) )?print(?: (?:it|this|that|one|me|a few|some|out|sudokus?|a sudoku|puzzles))*|on paper|a paper version)";
const is = (form, text) => kept(`^(?:${form})$`).test(text);

const RANK = { ace: 0, two: 1, three: 2, four: 3, five: 4, six: 5, seven: 6, eight: 7, nine: 8, ten: 9, jack: 10, queen: 11, king: 12 }, FACES = Object.keys(RANK).join("|");
/** "Row 2 column 3", "the top left corner", "the middle": a square of a sudoku, from 0 to 80. */
function squareIn(text) {
  const line = name => (kept(`\\b${name} (?:number )?${NTH}\\b`).exec(text) ?? kept(`\\b${NTH} ${name}\\b`).exec(text))?.[1], row = line("row"), col = line("col(?:umn)?"); if (row && col) return (num(row) - 1) * 9 + num(col) - 1;
  const corner = /\b(top|upper|bottom|lower)[- ](?:(left|right)(?:[- ]hand)?)(?: (?:corner|square|one))?\b/.exec(text); if (corner && !/\bbox\b/.test(text)) return (/top|upper/.test(corner[1]) ? 0 : 72) + (corner[2] === "left" ? 0 : 8);
  const side = /\b(?:(top|upper|bottom|lower|left|right)[- ](?:middle|cent(?:er|re))|(?:middle|cent(?:er|re))(?: (?:of the|on the|at the))?[- ](top|bottom|left|right)(?: (?:row|column|side))?)\b/.exec(text)?.slice(1).find(Boolean); if (side && !/\bbox\b/.test(text)) return { top: 4, upper: 4, bottom: 76, lower: 76, left: 36, right: 44 }[side];
  return /\b(?:the )?(?:very )?(?:middle|cent(?:er|re))\b/.test(text) && !/\b(?:box|row|column)\b/.test(text) ? 40 : undefined;
}
function sudokuReal(text, { near = true } = {}) {
  const at = squareIn(text); let m;
  if (at !== undefined) {
    if (m = kept(`^(?:put|write|enter|place|try|set|add|type|i think(?: it's)?|it's|is it)?(?: in)? ?(?:a |an |the (?:number )?)?${DIGIT}(?: goes| is| belongs| fits)? (?:in|into|at|on|to)\\b`).exec(text) ?? kept(`^(?:i think |maybe |i guess )?(?:(?:the )?(?:row|column|top|bottom|upper|lower|middle|center|${NTH} row|${NTH} column)\\b.{0,40}?)(?: is| gets| should be|:|,|=)(?: an?)? ${DIGIT}$`).exec(text)) return { do: "put", at, number: num(m.at(-1) ?? m[1]) };
    if (/^(?:erase|clear|delete|remove|take (?:out|away)|empty)\b/.test(text)) return { do: "erase", at };
    if (/^(?:what(?:'s| is| goes| number| belongs| comes| should)?|which number|tell me)\b/.test(text)) return { do: "tell", at };
  }
  if (is("(?:erase|delete|remove|clear|empty)(?: (?:it|that|this|that one|this one|the number|the square|this square|that square|that number))|take (?:it|that|this)(?: one)? out|erase", text)) return { do: "erase" };
  if (is("(?:turn |switch )?(?:on |the )*(?:notes?|pencil(?: marks?)?)(?: mode)?(?: on)?|(?:how do i |can i |let me |i want to )?(?:make|take|write|add|use|put)(?: in)? (?:(?:small |little |tiny )?(?:notes?|pencil marks)|(?:small|little|tiny) numbers)", text)) return { do: "notes", show: true };
  if (is("(?:turn |switch )?(?:off )?(?:the )?(?:notes?|pencil(?: marks?)?)(?: mode)?(?: off)?|no (?:more )?notes|stop (?:the |taking )?notes", text) || near && is("turn (?:that|it|them) off", text)) return { do: "notes", show: false };
  if (is("why(?: (?:is|does|must|has)(?: (?:it|that|this|there))?(?: (?:go|be|have to be|got to be))?(?: (?:an? )?(?:[1-9]|there|right|true))?| there| that| not)?|how (?:do|did|can) you (?:know|tell)(?: that)?|explain(?: (?:that|it|why))?|i don't understand(?: (?:that|why|the hint))?", text)) return { asked: "hint" };
  if (m = kept(`^(?:show me )?(?:how many |where (?:(?:do|does|can|could|should|are|is) )?(?:the )?(?:other |missing )?|are there any (?:more )?)${DIGIT}(?:'?e?s)?(?: (?:are|do i|left|missing|to go|go|goes|belong|need|have|are there|is|still|to place))*$`).exec(text)) return { do: "left", number: num(m[1]) };
  if (is("how (?:much|many|far)(?: (?:more|numbers|squares|is|are|am|do|i|have|left|to|go|missing|there|still|until|i'm|along|need))*|am i (?:almost|nearly) (?:done|there)", text)) return { do: "left" };
  if (is("(?:fix|correct|remove|erase|delete|clear|take out)(?: (?:all|my|the|any|out))* (?:mistakes?|errors?|wrong (?:ones|numbers?))", text)) return { do: "fix" };
  if (m = kept("^(?:(?:give me|make it|make this|i want|can i have|do|try|have|get) )*(?:an? |something )?(?:bit |little )?(easier|harder|simpler|tougher)(?: (?:one|sudoku|puzzle))?$").exec(text)) return { old: /^(?:eas|simp)/.test(m[1]) ? "make it easier" : "make it harder" };
  if (is("(?:make|switch|change)(?: it| this)?(?: to)? (?:an? )?(?:easy|medium|hard|expert)(?: one)?", text)) return null;
  if (is(PAPER, text)) return { say: "I can't put a sudoku on paper. A crossword I can print: say “print a crossword”." };
  return null;
}
function solitaireReal(text) {
  let m; const fact = cardFacts(text); if (fact) return { say: fact };
  if (m = kept(`^(?:(?:where|what) (?:can|could|do|does|should|may|will)(?: (?:i|you|we))?(?: (?:put|move|place|play|lay))? |(?:can|could|may) (?:i|we) (?:put|move|place|play|use) |where to put |does )(?:the |my |this |that |a |an )?(${FACES}|[2-9]|10)s?(?: of (hearts?|diamonds?|clubs?|spades?))?(?: (?:go|goes|fit|somewhere|anywhere|on|now|here|to))*$`).exec(text)) return { do: "where", rank: RANK[m[1]] ?? Number(m[1]) - 1, suit: m[2]?.replace(/s?$/, "s") };
  if (is("how many(?: cards?)?(?: (?:are|is|left|still|there|do i have|remain|remaining))* (?:in|on) the (?:pack|deck|pile|stock)(?: (?:left|now|still))*|how (?:big|full) is the (?:pack|deck)", text)) return { do: "pack" };
  if (is("(?:i |did i |have i |i've |i have )(?:just )?(?:lose|lost)(?: (?:it|this|this one|the game|already))?|(?:is it|this is|it's) (?:over|hopeless|impossible|a dead end)|dead end|no way out", text)) return { do: "hint", first: "Every game I deal can be won, and this one isn't over. " };
  if ((m = kept("^(?:(?:can (?:i|we|you) |let me |i want to |let's |switch to |change to |change it to |switch it to |play |make it |go to |do |with )*(?:draw|drawing|turn(?: over)?|deal|flip)(?: me)? (three|3|one|1)(?: cards?)?(?: at (?:a time|once)| each time| instead| cards)*|(?:change|switch|set|make|turn) (?:it|this) to (three|3|one|1)(?: cards?)?(?: at a time)?|(three|3|one|1)[- ](?:cards?|card draw|at a time)(?: (?:at a time|draw|please))*)$").exec(text)) && !/^(?:draw|deal|flip|turn over|turn) (?:one|1)(?: card)?$/.test(text) || kept("^(?:draw|deal|turn|flip)(?: me)? (three|3)(?: cards?)?(?: at a time)?$").exec(text)) return { do: "turn", turn: /three|3/.test(m?.[1] ?? m?.[2] ?? m?.[3] ?? "three") ? 3 : 1 };
  if (is("(?:draw|deal|flip|turn(?: over)?|give me|show me|next)(?: me)?(?: (?:a|one|1|another|the|the next|a new|next))*(?: cards?)?(?: from the (?:pack|deck|pile))?|(?:turn|flip|go through) the (?:pack|deck|pile)(?: over)?|(?:the )?next card|hit me|draw", text)) return { do: "draw" };
  if (is("(?:any|are there any|do i have any|is there a|are there|have i got any)(?: (?:more|other|moves?|possible|legal|left|i can make|move left))+|(?:no|i have no|there are no) (?:more )?moves(?: left)?|(?:is|am) (?:it|i) (?:stuck|blocked)|what did i miss|did i miss (?:something|anything|one)|what can i move", text)) return { do: "hint", yes: /^(?:any|are there|do i have|is there|have i)/.test(text) };
  if (is("(?:play|do|make|take) (?:it|that|that move|the move)|(?:do|play) it for me|ok do it|go back (?:then|that far|those moves)", text)) return { do: "play" };
  if (is("auto ?(?:complete|finish|play)?|(?:finish|complete|end)(?: (?:it|this|the (?:game|rest)))(?: (?:off|up|for me))*|(?:play|bring|put)(?: (?:the rest|them all|everything))(?: (?:home|up|away|for me))*|finish", text)) return { do: "finish" };
  if (is("(?:did|have) (?:i|we) (?:win|won|finish|finished)(?: (?:yet|it|already))*|(?:is it|is the game|am i) (?:over|done|finished|won|almost done|close)|how (?:much|many)(?: (?:cards|more|is|are|left|to go|there|do i|have|home|need))*|how am i doing|who won", text)) return { do: "state" };
  if (is("(?:is|was|can) (?:this(?: game| one| deal)?|it|every game|the game) (?:even |always |still )?(?:be )?(?:winnable|possible|solvable|won|solved|impossible|rigged)(?: at all)?|can i (?:still |even |actually )?win(?: (?:this|it|this one|from here))?|is (?:it|this) (?:still )?possible to win", text)) return { do: "hint", first: "Every game I deal can be won. " };
  if (is("(?:(?:make (?:it|this)|play|something|a|an|give me|is there|do you have|much|can (?:we|you|i) (?:make it|have|play|deal)|deal(?: me)?)? ?)*(?:(?:an? )?(?:easier|simpler|easy))(?: (?:one|game|version|mode|way))?|(?:this is |it's |that's )?(?:way |much )?too (?:hard|difficult)(?: for me)?", text)) return { do: "ease", down: true };
  if (is("(?:(?:make (?:it|this)|play|something|a|an|give me|is there|do you have|much|can (?:we|you|i) (?:make it|have|play))? ?)*(?:(?:an? )?(?:harder|tougher|more difficult|hard))(?: (?:one|game|version|mode|way))?|(?:this is |it's |that's )?(?:way |much )?too easy(?: for me)?", text)) return { do: "ease", down: false };
  return null;
}
const WAY = "(across|down|horizontal|vertical)", at = (number, way) => ({ number: Number(number), ...(way && { down: /down|vert/.test(way) }) });
function crosswordReal(text, { near = true, own = false, busy = false, forming = false } = {}) {
  if (busy && !is(LATER, text)) return /^(?:add|take out|remove|drop|make|another|print|can (?:i|you) print|with|give me|solve|check|next|new)\b/.test(text) || is(HINT, text) ? { say: "I'm still writing it. Say that again when it is there." } : null;
  if (forming && /^(?:add|take out|remove|drop|make it|another|make another|print|can (?:i|you) print|with the answers|solve|check)\b/.test(text) && !/\b(?:about|from|of)\b/.test(text)) return { say: "There is no crossword yet. Say what it should be about, such as “a crossword about dogs”, or write your own words." };
  let m; const spot = kept(`(?:number |no\\.? |#)?\\b(\\d{1,2})[- ]?${WAY}\\b|\\b${WAY} (?:number )?(\\d{1,2})\\b`).exec(text), here = spot ? at(spot[1] ?? spot[4], spot[2] ?? spot[3]) : {}, rest = spot ? text.replace(spot[0], "@") : text;
  if (spot) {
    if (is("(?:what(?:'s| is| was)?|read(?: me)?|tell me|show me|go to|the)?(?: (?:the )?clue)?(?: (?:for|to|of))? ?@(?: (?:again|say|clue|please))*|(?:what does @ say)|(?:i'm |i am )?(?:stuck|working) (?:on|at|with) @|(?:help|hint|a hint|give me a hint)(?: me)?(?: (?:with|for|on))? @|let's (?:do|try) @|@", rest)) return { do: "read", ...here };
    if (is("(?:(?:what(?:'s| is| was)|show me|tell me|give me|i need|fill in|solve|reveal|do)(?: me)? )?(?:the )?(?:answer|solution|word)?(?: (?:to|for|of|in|at))? ?@(?: for me)?|i (?:give up on|don't know|can't get) @|put in @", rest)) return { do: "tell", ...here };
    if (is("(?:(?:what(?:'s| is)|give me|show me|tell me) )?(?:the |a )?(?:first|next|one|another|starting) letter (?:of|in|for|to) @|what (?:letter )?does @ (?:start|begin) with(?: what letter)?|(?:give me )?a letter (?:of|in|for) @", rest)) return { do: "letter", ...here };
    if (m = kept("^(?:(?:i think )?@ (?:is|=|:|must be|should be|has to be|could be|might be)|put|write|enter|try|fill in|type) (?:the word )?([a-z][a-z' -]{1,20}?)(?: (?:in|into|for|at|on|to) @)?$").exec(rest) ?? kept("^(?:is )?@ ([a-z]{2,15})$").exec(rest) ?? kept("^is @ ([a-z]{2,15})$").exec(rest)) return { do: "fill", text: m[1], ...here };
  }
  if (is("(?:what(?:'s| is| was)|read(?: me)?|tell me|say|repeat|show me)(?: me)? (?:the |this |that )?(?:current )?(?:clue|question)(?: again)?", text)) return { do: "read" };
  if (is("(?:(?:read|give|tell|show)(?: me)? |what(?:'s| is) |can i have )?(?:a|another|the next|next|one more|a different)(?: open| easy)? (?:clue|question|word)|next|skip(?: (?:it|this one|this))?|(?:read|tell) me (?:one|a few) clues?", text)) return { do: "read", next: true };
  if (near && (m = kept("^(?:is it|i think it's|it's|it is|try|put in|write|i(?:'ll)? say|maybe|could it be|fill in) (?:the word )?([a-z]{2,15})$").exec(text)) && !/^(?:is it|it's|it is) (?:right|correct|wrong|ok|okay|good|done|hard|easy|big|small|possible|too|me|you|to|back|up|time|fine|over|finished|nice|fun|boring|difficult|impossible|stuck)$/.test(text) && !/^(?:try|write|fill in) (?:it|one|again|them|this|that|another|harder|easier|all|everything|something)$/.test(text)) return { do: "fill", text: m[1] };
  if (is("how (?:much|many|far)(?: (?:more|words|letters|clues|is|are|am|do|i|have|left|to|go|missing|there|still|need|i'm|along))*|what(?:'s| is) (?:left|missing)|which (?:ones|words|clues) are (?:left|open|missing)", text)) return { do: "left" };
  if (is("(?:print it )?(?:with|and) (?:the )?(?:answers|solution|answer key|key)|(?:print|i need|give me|make) (?:the |an )?(?:answer key|key|answer sheet|solution sheet)", text)) return { print: true };
  if (is("(?:make |give me |do |try |i want |a |an |something |much |really |the )*(?:hard|difficult|tough|challenging|large|big)(?: (?:one|crossword|puzzle))?", text) && !own) return { kind: "large" };
  if (is("(?:make |give me |do |try |i want |a |an |something |much |really |the )*(?:easy|simple|quick|short|small|little)(?: (?:one|crossword|puzzle))?(?: for (?:kids|my kid|beginners|a beginner))?", text) && !own) return { kind: "small" };
  return null;
}
function guessReal(text, { near = true, whole = true, letters = 5 } = {}) {
  let m;
  if (m = kept("^(?:is|are|does it have|has it|does the word have|is there|are there)(?: there)?(?: (?:an?|any|the letter|the))* ([a-z])(?:'?s)?(?: (?:in (?:it|the word|there)))?$").exec(text) ?? kept("^(?:what about|how about|i (?:guess|say|pick)|the letter|letter|try)(?: (?:an?|the letter|letter))? ([a-z])$").exec(text) ?? /^([b-hj-z])$/.exec(text) ?? /^([ai])$/.exec(text)) return { do: "has", letter: m[1] };
  if (is("(?:what|which) letters?(?: (?:are|is|do|have|did|can|i|we|left|open|still|tried|try|used?|not|available|haven't))+(?: (?:left|tried|used|yet|possible|in it|there))*|(?:the |show me the )?(?:remaining|unused|other|used) letters|what(?:'s| is) left|what (?:have i tried|did i try|do (?:i|we) (?:know|have))(?: so far)?", text)) return { do: "letters" };
  if (is("how many(?: (?:more|guesses|tries|chances|attempts|turns|goes|do|i|have|left|are|there|get|still|until))+", text) && !/\b(?:letters|words)\b/.test(text)) return { do: "left" };
  if (is("how am i doing(?: so far)?|am i (?:close|warm|getting (?:close|warm|there|closer))|what do i have(?: so far)?|where am i|how (?:close|far) am i", text)) return { do: "doing" };
  if (is("(?:what(?:'s| is| would be) )?(?:a |the )?(?:good|best|smart|common)(?: (?:first|starting|opening|start))? (?:word|guess)(?: (?:to (?:start|begin|open)(?: with)?|first))?|what (?:word )?(?:should|do|would|can) i (?:start|begin|open)(?: with)?|(?:give me )?(?:a )?(?:first|starting) word", text)) return { say: letters === 4 ? "Words with common letters tell you the most. **REAL**, **TEAR** and **SALE** are good first ones." : letters === 6 ? "Words with common letters tell you the most. **SENIOR**, **ORIENT** and **STAPLE** are good first ones." : "Words with common letters tell you the most. **SLATE**, **CRANE** and **RAISE** are good first ones." };
  if (is("(?:it's )?(?:my turn|let me|i want|can i|i'll|i will|i)(?: to)?(?: (?:pick|choose|think of|have|hide|make|give you))+ (?:a|the|you a|my) word(?:.{0,30})?|(?:now )?(?:you|your turn to|can you) guess(?: (?:my word|one|now|mine|a word|it))*|(?:switch|swap)(?: (?:roles|sides))?|my turn|your turn", text)) return { say: "In this one I hide the word and you guess. I can't play it the other way around." };
  if (is("how many letters(?: (?:are|does|is|in|it|have|there|the word|has|do i need))*|how long is (?:it|the word)", text)) return { say: `It has ${["four", "five", "six"][letters - 4] ?? letters} letters. Say “make it harder” for longer words.` };
  if (is("what (?:do|does|are) (?:the|these|those|all the)? ?(?:colors?|gold|blue|dark|yellow|green|gr[ea]y|lights?)(?: (?:letters?|ones?|circles?|orbs?))?(?: (?:mean|stand for|for|say))?|what(?:'s| is) (?:the )?(?:gold|blue|dark|yellow|green|gr[ea]y)(?: (?:one|letter))?(?: (?:mean|for))?|why (?:is|are) (?:it|that|they|some|one|the letters?)(?: letters?)? (?:gold|blue|dark|yellow|green|gr[ea]y)", text)) return { say: "Gold: right letter, right place. Blue: it is in the word, but somewhere else. Dark: it is not in the word." };
  if (is("is (?:that|this|the) letter in (?:it|the word|there)|(?:what|which)(?: letters?)?(?:'s| is| are)? left to (?:try|guess|use)|(?:what|which) can i still (?:try|use)", text)) return { do: "letters" };
  if (is("(?:just |please )*(?:tell|show|give) me (?:the )?(?:word|answer|solution)|reveal(?: (?:it|the word|the answer))?|show (?:it|the word|the answer)|what (?:is|was) (?:it|the word)", text)) return { old: "i give up" };
  if (is(HINT, text)) return { press: "give me a letter" };
  const tried = (whole || / /.test(text)) && guessNext(text, letters)?.word; if (tried) return { do: "try", word: tried };
  if (is("(?:make (?:it|this) |give me |i want |do |try |something |a |an |much |really |one )*(?:hard|difficult|tough|long)(?: (?:one|word))?", text)) return { kind: "6" };
  if (is("(?:make (?:it|this) |give me |i want |do |try |something |a |an |much |really |one )*(?:easy|simple|short)(?: (?:one|word))?(?: for (?:kids|my kid|me))?|(?:this is |it's |that's )?(?:way |much )?too (?:hard|difficult)(?: for me)?", text)) return { kind: "4" };
  if (m = kept("^(?:make it |give me |do |try |let's do |a |an |with |word with |words with )*(four|five|six|4|5|6)[- ]letters?(?: (?:words?|one|ones))?$").exec(text)) return { kind: String(num(m[1])) };
  // A word of another length is a try too, and the page only takes one that fits.
  const other = near && whole && /^[a-z]{4,6}$/.test(text) && !CHAT.test(text) && guessNext(text, text.length)?.word; if (other) { const long = ["four", "five", "six"]; return { say: `${other.toUpperCase()} has ${long[other.length - 4]} letters, and this word has ${long[letters - 4]}. For the other kind, say “${long[other.length - 4]} letters”.` }; }
  return null;
}
/** Said over a game without being a guess at the word. */
const CHAT = /^(?:what|wait|good|fine|nice|cool|then|this|that|here|more|same|well|very|yeah|yes|really|pardon|please|athena|lovely|open|hide|over|stop|skip|like|just|only|long|four|five|zero|hold|hello|hola|faster|slower|louder|quiet|anyway|gladly|read|send|done|later|wrong|second|third|first|show|repeat|cancel|finish|resume|answer|ignore|weiter|gern|none|both|once|twice|easy|hard|harder|easier|short|mute|play|haha|okay|damn|shit|crap|oops|wow)$/;
const SEEN_AS = { sea: /\b(?:sea|ocean|beach|waves?|water)\b/, winter: /\b(?:winter|snow|snowy)\b/, olympus: /\b(?:olympus|mountains?|greek|landscape|temple)\b/, balloons: /\bballoons?\b/, flowers: /\b(?:flowers?|roses?|garden|nature)\b/, hearts: /\b(?:hearts?|love)\b/, galaxy: /\b(?:galaxy|space|planets?|universe)\b/, fireworks: /\bfireworks?\b/, stars: /\b(?:stars?|night sky)\b/ };
const SHELF = `${Object.values(PICTURES).slice(0, -1).map(({ name }) => name).join(", ")} and ${Object.values(PICTURES).at(-1).name}`;
const WHICH = "(?:what|which) (?:pictures?|ones?|photos?)(?: (?:do you have|are there|can i (?:choose|pick|have)|is there))*|what(?:'s| is) there";
function jigsawReal(text, { near = true, choosing = false } = {}) {
  let m;
  if (!/^(?:how do i |can (?:i|you) |i want to |let me )?(?:make|take) (?:an?|some|the) (?:photo|picture|pic)/.test(text) && !/^(?:how do i )?(?:make|take) (?:an? )?(?:photo|picture)/.test(text) && is("(?:(?:can|could|may) i |i want to |let me |how do i |i'd like to )?(?:use|upload|add|take|make|pick|choose|do|have|put in|with)(?: (?:it (?:with|from)|one (?:of|from|with)|a puzzle (?:of|from|with)))?(?: (?:my|our|a|an|one of my|some))*(?: own)? (?:photos?|pictures?|pics?|images?)(?: of (?:mine|my own|my .{2,20}))?(?: instead)?|(?:my|our|with my|from my)(?: own)? (?:photos?|pictures?)|(?:a |one )?(?:photo|picture) (?:of (?:mine|my .{2,20}|our .{2,20})|from my (?:phone|computer|gallery|pc))|my own", text)) return { do: "own" };
  if (is("how (?:much|many|far)(?: (?:more|pieces|is|are|am|do|i|have|left|to|go|missing|there|still|need|i'm|along))*|how many pieces(?: (?:is|are|does|has|do|in|there|it|that|this|have|of them))+|what(?:'s| is) left|(?:am i|is it|are we) (?:almost |nearly )?(?:done|there|finished|complete)(?: yet)?", text)) return { do: "left" };
  if (near && (m = kept("^(?:make (?:it|that)|do|try|i want|change (?:it )?to|with|cut it into) (12|18|24|30|35|40|48|60|70|100|\\d{2,3})(?: pieces)?$").exec(text))) return { do: "count", count: Number(m[1]) };
  if (is("where (?:does|do|should|can|could|would)(?: i put)? (?:this|that|the|it|a)(?: (?:one|piece|next one))?(?: (?:go|fit|belong))?", text) && !choosing) return { press: "give me a hint" };
  if (is("(?:show me |let me see |can i see )?(?:the )?(?:box|cover|lid|finished (?:picture|puzzle)|whole picture|original)", text) && !choosing) return { press: "show me the picture" };
  if ((near || /piece/.test(text)) && is("(?:can (?:i|you) |how do i |i want to |let me )?(?:turn|rotate|flip|spin)(?: (?:the|a|this|that|it|them|my))*(?: pieces?)?(?: (?:around|over))?|(?:are|do) (?:the )?(?:pieces|they)(?: (?:have to be|need to be|need|be))* (?:turned|rotated|upside down|turning)", text)) return { say: "You don't have to. Every piece lies the right way up already, so it only needs its place." };
  if ((near || /\b(?:piece|pieces|puzzle|together)\b/.test(text)) && is("(?:put|place|do|fit|set)(?: (?:it|one|them|that|this|a piece|that piece|the piece|that one|this one|the next one|the pieces))+(?: (?:in|there|together|down|where it (?:goes|belongs)|in its place|for me|again))*|(?:solve|finish|do|complete)(?: (?:it|this|the (?:puzzle|rest)))?(?: (?:together|for me))*|i give up|put (?:it|them|the pieces) together", text)) return { do: "place" };
  if (choosing && /^(?:show|let) me (?:see )?the (?:whole |finished )?picture$/.test(text)) return { say: "Choose a picture first." };
  if (is("(?:i (?:can't|don't) (?:find|see) |where are |find(?: me)? |show me |which (?:are|ones are) )(?:any |the |more |all the )*(?:edges?|edge pieces|corners?|corner pieces|border|sides|side pieces)(?: pieces)?|(?:only |just )?(?:the )?(?:edges|edge pieces|corners|border)(?: (?:only|first|please))?|start with the (?:edges|border|corners)", text)) return choosing ? { say: "Choose a picture first. Then I can show you only the edge pieces." } : { press: "only the edges" };
  if (is("all (?:the )?(?:pieces|of them)(?: again)?|show (?:me )?(?:all|everything|them all)(?: (?:the )?pieces)?(?: again)?|(?:not|no longer) only the edges", text)) return { press: "only the edges", off: true };
  if (is(CLEAR, text)) return { do: "again" };
  if (/\babout\b/.test(text) && !/^(?:how|what) about\b/.test(text) || /^(?:show|make|draw|find|take|crop|paint|print|send|create|edit|look|who|what|why|how do|asked|may|write)\b/.test(text) && !/^(?:make|show)\b.*\b(?:puzzle|jigsaw)\b|^what about\b/.test(text) || /\b(?:you|me|us|them) (?:love|like)\b/.test(text)) return is(WHICH, text) ? { say: `${SHELF}. Or a photo of your own.` } : null;
  m = kept("^(?:(?:can (?:i|we) (?:have|do|get) |do you have |have you got |i want |i'd like |give me |show me |make(?: me)? |let's do |do |take |use |pick |choose |how about |what about |with )*(?:a |an |the |one |some )?(?:(?:picture|photo|one|puzzle|jigsaw|image)s? (?:of|with) )?(?:a |an |the |some )?)([a-z][a-z ]{2,24}?)(?: (?:picture|one|puzzle|jigsaw|instead))*$").exec(text);
  const id = m && Object.keys(SEEN_AS).find(each => SEEN_AS[each].test(m[1])); if (id && m[1].split(" ").length < 4 && (choosing || /\b(?:picture|photo|one|puzzle|jigsaw|image|do|take|use|pick|choose|about)\b/.test(text))) return { do: "picture", picture: id };
  if (m && (near || choosing) && /\b(?:picture|photo|image|puzzle|jigsaw|one)s? (?:of|with) (?!(?:the|these|those|them|my|your)\b)/.test(text)) return { say: `I have no picture of that. Mine are ${SHELF}. Or say “use my own photo”, and I cut one of yours into pieces.` };
  return is(WHICH, text) ? { say: `${SHELF}. Or a photo of your own.` } : null;
}

const READERS = { sudoku: sudokuReal, solitaire: solitaireReal, crossword: crosswordReal, guess: guessReal, jigsaw: jigsawReal }, GAMES = ["chess", ...Object.keys(READERS)], TITLE = { sudoku: "sudoku", solitaire: "solitaire", crossword: "crossword", guess: "word game", jigsaw: "jigsaw" };
/** What every one of these games understands, after its own words. */
function commonReal(text, on, here) {
  if (on !== "jigsaw" && is(HINT, text)) return on === "sudoku" ? { asked: "hint" } : on === "solitaire" ? { do: "hint" } : on === "guess" ? { press: "give me a letter" } : { press: "give me a letter" };
  if (on === "jigsaw" && is(HINT, text)) return here.choosing ? { say: "Choose a picture first, or a photo of your own. Then I can show you where a piece goes." } : { press: "give me a hint" };
  if (is(CHECK, text) && /sudoku|crossword/.test(on)) return { do: "check" };
  if (is(GIVE_UP, text)) return on === "sudoku" ? { do: "reveal" } : on === "crossword" ? /^(?:i |give up)/.test(text) ? { old: "i give up" } : { do: "reveal" } : on === "solitaire" ? { do: /^(?:i |give up)/.test(text) ? "hint" : "finish" } : on === "guess" ? { old: "i give up" } : null;
  if (is(CLEAR, text) && /sudoku|crossword/.test(on)) return { do: on === "sudoku" ? "restart" : "clear" };
  if (on === "solitaire" && is(CLEAR, text)) return { do: "another" };
  if (is(UNDO, text)) return on === "sudoku" ? { asked: "undo" } : on === "solitaire" ? { do: "undo" } : on === "guess" ? { say: "A try counts once it is in. But each one tells you more." } : null;
  if (is(TIME, text)) return { say: "I don't keep the time here, so there is no hurry and no record to beat." };
  if (is(WON, text) && on !== "jigsaw") return { do: "won" }; if (is(NEW, text)) return on === "solitaire" ? { do: "another" } : on === "sudoku" ? { asked: "another" } : on === "jigsaw" ? { old: "another picture" } : { old: on === "guess" ? "another word" : "another crossword" };
  if (is(LATER, text)) return { do: "close" };
  return null;
}
export const closing = on => `All right. Your ${TITLE[on]} stays just as it is, whenever you want to go on.`;

/**
 * @param content what was said
 * @param here.on the game that is talked about, or that lies open; "" for none  @param here.near she spoke about it last
 * @param here.chess {mode, over}, here.crossword {own}, here.guess {letters}, here.jigsaw {choosing}
 * @param here.listed she just told which games there are
 * @returns {{on, ...wish}|null}
 */
export function gameReal(content, here = {}) {
  const full = plain(content); if (!full || full.length > 110) return null; const text = bare(full), { on = "", near = false } = here;
  const learning = here.lesson === "chess", fact = chessFacts(text, on === "chess" ? "game" : learning) ?? (on === "chess" || learning ? chessFacts(full, on === "chess" ? "game" : true) : null); if (fact) return { on: on === "chess" ? "chess" : "", say: fact, aside: true };
  const played = on === "chess" ? chessReal(text, { ...here.chess, near }) ?? (text !== full ? chessReal(full, { ...here.chess, near }) : null) : null; if (played) return { ...played, on };
  const rules = rulesOf(text, near || !/^(?:rules|explain|what do i)/.test(text) ? on : ""); if (rules) return { ...rules, on: on === rules.on ? on : "", aside: true };
  const missing = missingGame(text, /^(?:solitaire|chess)$/.test(on) || here.listed); if (missing) return { on, say: missing, aside: true };
  // "Well done" is praise, and "no milk" is no guess at the word.
  if (/^(?:and |oh |ok(?:ay)?,? )?well (?:done|played)$/.test(full)) return on ? { on, say: "Thank you, and so were you." } : null;
  const told = { near, whole: text === full || /^(?:ok|okay|um|uh|hmm|well|maybe|then|now|please|athena)[, ]+$/.test(full.slice(0, full.length - text.length)), ...here[on] };
  if (READERS[on]) { const wish = READERS[on](text, told) ?? commonReal(text, on, told); if (wish) return { ...wish, on }; }
  const fancy = kept("^(?:i(?:'m| am) )?(?:i )?(?:feel like|in the mood for|up for|fancy|(?:could|can) we (?:do|try)|how about|what about|let's (?:do|try|have)|i(?:'d| would) like)(?: (?:doing|playing|having|trying|to do|to play))? (?:a |an |some |another |a (?:game|round|bit) of )?(sudoku|solitaire|crossword|jigsaw|chess|word game)(?: (?:puzzle|game|together|now|today))*$").exec(text); if (fancy && !on) return { words: fancy[1] === "word game" ? "guess the word" : /sudoku|solitaire|chess/.test(fancy[1]) ? `play ${fancy[1]}` : `open a ${fancy[1]}${fancy[1] === "jigsaw" ? " puzzle" : ""}` };
  if (kept("^(?:i(?:'m| am) (?:so |really )?bored)[, ]+(?:can we |let's |i want to |want to |wanna )?(?:play|do) (?:something|a game|anything)(?: (?:fun|together|with me))*$").test(text)) return { on: "", say: BORED, listed: true };
  // "We're playing Yahtzee, me and Dave": told in passing, so she offers to keep the score.
  const table = near ? null : kept(`^(?:we(?:'re| are)?|were|i(?:'m| am)?) (?:(?:all |both )?(?:just |about to |going to |gonna )?(?:play|playing|started?|starting)) (?:a (?:game|round|hand) of |some )?(?:${SCORED}|${CARDS})\\b[,:]?(?: (?:it's |with |against |just )?(.{2,60}))?$`).exec(text); if (table) { const who = table[1]?.replace(/^(?:and )/, "") ?? "", more = who && !/\b(?:me|i)\b/.test(who) && / (?:with|against) /.test(text) ? `${who} and me` : who, named = more && readNames(more) ? ` for ${more}` : ""; if (!who || named) return { on: "", say: "Have fun. Shall I keep the score?", offer: `keep score${named}` }; }
  const alone = chessAlone(text); if (alone) return { on: alone.source === "" ? "" : "chess", ...alone };
  const which = gamesAsked(text, here.listed); return which && !(near && GAMES.includes(on) && /^(?:let's )?play(?: something)?$/.test(text)) ? { on: "", ...which } : null;
}

// ---- coins, dice and picks ----
const COUNTED = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** The names in "pick a name from this list Anna, Ben and Cara", "split Anna, Ben and Cara into two teams", or "pizza, burgers, salad". */
export function namesIn(content) {
  const asked = optionsIn(String(content ?? "").trim().replace(/[?.!\s]+$/, "")); if (asked) return asked;
  let cut = String(content ?? "").replace(/\s*\n\s*/g, ", ").replace(/[?.!\s]+$/, "").replace(/ (?:up )?(?:in|into|in to) (?:\w+ )?(?:random )?(?:teams|groups|pairs|order)\b.*$/i, "");
  // "Pick a name from this list Anna, Ben": whatever leads up to the first name goes, one piece after another.
  for (let turn = 0; turn < 6; turn++) { const less = cut.replace(/^[^,]{0,60}?(?::|\b(?:list|names|between|among|from|of|first|one|winner|someone|somebody|shuffle|split|divide|randomi[sz]e|who|these|this|following|the|an? (?=name|person|winner)|name|person)\b)[:,]? ?(?=\S)/i, ""); if (less === cut) break; cut = less; }
  return choices(cut);
}
/**
 * Words right after a flip, a roll or a pick, turned into a whole ask again, or answered.
 * @param last what she answered  @param names who or what was picked from  @param picked what came out of it
 * @param left who may still be picked, when somebody was left out
 * @returns {{ask: string, left?, gone?} | {say: (roll) => string} | null}
 */
export function luckNext(content, last, names = null, picked = [], left = names) {
  const text = bare(plain(content)); let m; const list = all => `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
  if (/^(?:Heads|Tails)\.(?: (?:You|I) win\.)?$|^(?:Heads|Tails), .+ That is /.test(last)) {
    if (is("(?:(?:flip|toss|throw|do|try)(?: (?:it|one|the coin|that))? )?(?:again|once more|another(?: (?:one|flip|toss))?|one more(?: (?:time|flip))?)|double or nothing|best of (?:one|two)", text)) return { ask: "flip a coin" };
    if (is("best (?:two |2 )?(?:out )?of (?:three|3)", text)) return { ask: "flip a coin three times" }; if (is("best (?:three |3 )?(?:out )?of (?:five|5)", text)) return { ask: "flip a coin five times" };
    const fell = /That is (\d+) heads? and (\d+) tails?\./.exec(last); if (fell && is("who (?:won|wins)|(?:what|which)(?: side| one)? (?:won|wins|is it)|so", text)) return { say: () => fell[1] === fell[2] ? "Nobody. It is a tie." : Number(fell[1]) > Number(fell[2]) ? `Heads, ${fell[1]} to ${fell[2]}.` : `Tails, ${fell[2]} to ${fell[1]}.` };
    if (is("(?:did )?i (?:win|won|lose|lost)|who won", text) && /win\.$/.test(last)) return { say: () => / You win/.test(last) ? "You did." : "I did, this time." };
    if (m = kept("^(?:(?:if it's |if )?(heads|tails)(?:,? | means )(i|you|we) (?:win|lose|go first|start|am first)|i (?:call|pick|say|take|want|choose) (heads|tails)|(heads|tails)|(?:i(?:'m| am|'ll be) )(heads|tails))(?:,? (?:and )?(?:heads|tails) (?:i|you) (?:win|lose|go first|start))?$").exec(text)) { const side = m[1] ?? m[3] ?? m[4] ?? m[5], mine = m[2] === "you" ? /lose/.test(text) : !/lose/.test(text); return { say: roll => { const up = roll(2) === 0 ? "heads" : "tails"; return `${up[0].toUpperCase()}${up.slice(1)}. ${(up === side) === mine ? "You win." : "I win."}`; } }; }
    if (m = kept("^(?:flip|toss|throw|do|try)?(?: it)? ?(two|three|four|five|ten|2|3|4|5|10)(?: (?:more )?(?:coins|times))$").exec(text)) return { ask: `flip a coin ${m[1]} times` };
  }
  if (/^(?:You|I) rolled \d|^You: \d/.test(last)) {
    const fell = /^You rolled ([\d, and]+)/.exec(last)?.[1].match(/\d+/g)?.map(Number); if (fell && is("(?:what(?:'s| is) )?(?:the |that )?(?:total|sum)(?: of (?:that|them))?|(?:what(?:'s| is| does) )?(?:that|it)(?: (?:add up to|make|come to|altogether|in all|all together))+|add (?:them|it)(?: up| together)?|how (?:much|many) is that(?: (?:in all|altogether))?", text)) return { say: () => `${fell.reduce((sum, one) => sum + one, 0)}.` };
    if (m = kept("^(?:now )?(?:roll |with |use |try |do |throw )?(two|three|four|five|six|2|3|4|5|6)(?: (?:dice|of them|at once|dies|die))?(?: this time)?$").exec(text)) return { ask: `roll ${m[1]} dice` };
    if (m = kept("^(?:now )?(?:roll |with |use |try |do |throw )?(?:an? )?(?:d(\\d{1,3})|(\\d{1,3})[- ]sided(?: (?:die|dice|one))?)$").exec(text)) return { ask: `roll a ${m[1] ?? m[2]}-sided die` };
    if (is("(?:now )?(?:your turn|you(?: roll| go| now)?|roll for you(?:rself)?|now you)", text)) return { say: roll => `I rolled ${roll(6) + 1}.` };
    if (is("(?:roll |one )?for (?:me and (?:for )?you|you and (?:for )?me|both of us|us both|each of us)|one for me(?:,)? (?:and )?one for you|(?:let's )?(?:see )?who (?:rolls |gets (?:the )?)?(?:higher|highest)|(?:whoever (?:is|rolls|has|gets) )?(?:the )?(?:highest|higher)(?: (?:number|one|roll))?(?: (?:wins|goes first|starts))|roll against me|you against me|me against you", text) || /^You: \d/.test(last) && is("again|once more|(?:let's )?(?:go|play|roll|try) again|rematch|another(?: (?:one|round))?|one more(?: time)?", text)) return { say: roll => { const you = roll(6) + 1, me = roll(6) + 1; return `You: ${you}. Me: ${me}. ${you === me ? "A tie." : you > me ? "You win." : "I win."}`; } };
  }
  const rolled = /^You: (\d)\. Me: (\d)\./.exec(last); if (rolled && is("who (?:won|wins)|did i win|who(?:'s| is) (?:the winner|ahead)", text)) return { say: () => rolled[1] === rolled[2] ? "Nobody. It was a tie." : Number(rolled[1]) > Number(rolled[2]) ? `You did, ${rolled[1]} to ${rolled[2]}.` : `I did, ${rolled[2]} to ${rolled[1]}.` };
  if (names?.length > 1) {
    const me = name => name === "you" ? "me" : name, among = names.map(me), rest = without => left.filter(name => !without.some(out => name.toLowerCase() === out.toLowerCase())), again = (few, gone) => few.length > 1 ? { ask: `pick one: ${few.map(me).join(", ")}`, left: few, gone } : few.length ? { say: () => `Then it is ${few[0]}.`, left: few, gone } : null, one = word => among.find(name => name.toLowerCase() === word);
    if (m = kept("^(?:(?:just |but )?(?:not|without|except|leave out|take out|remove|skip|anyone but|anybody but|no) )(.+?)(?: (?:again|this time|please|already went|can't|is out))*$").exec(text)) { const gone = one(m[1].trim()); if (gone) return again(rest([gone === "me" ? "you" : gone]), gone === "me" ? "you" : gone); }
    if (is("(?:no,? )?not (?:that|this|that one|him|her|them|it)(?: again)?|(?:someone|somebody|anyone|something|anything) else|(?:pick |choose |try )?(?:draw )?(?:another|a different|the next)(?: (?:one|name|person))?|(?:the )?next(?: one)?|(?:i )?don't (?:like|want) (?:that|it|that one)|(?:he|she|they) (?:already went|can't|isn't here|went already)|who(?:'s| is) next", text) && picked.length) return again(rest(picked));
    if (is("(?:(?:pick|choose|try|do it|draw|go|roll) )?(?:again|once more)|one more time|redo(?: it)?|(?:pick|choose|draw) (?:again )?(?:from|out of) (?:all(?: of them)?|everyone|the whole list)", text) && picked.length) return { ask: `pick one: ${list(among).replace(" and ", ", ")}`, left: names };
    if (m = kept("^(?:(?:now )?(?:make|split (?:them|it|us)?(?: up)?(?: into)?|divide (?:them|us)?(?: into)?|put (?:them|us) in(?:to)?|do|i need|give me)) ?(?:random )?(two|three|four|five|2|3|4|5) (?:random )?(?:teams|groups)$").exec(text)) return { ask: `split ${list(among)} into ${m[1]} teams` };
    if (m = kept("^(?:(?:now )?(?:make|split (?:them|it|us)?(?: up)?(?: into)?|divide (?:them|us)?(?: into)?|put (?:them|us) in(?:to)?|do|i need|give me))? ?(?:random )?(?:teams|groups) of (two|three|four|five|2|3|4|5)$").exec(text) ?? kept("^(?:(?:now )?(?:make|split (?:them|us)(?: up)?(?: into)?|put (?:them|us) in(?:to)?))? ?(pairs)$").exec(text)) { const size = m[1] === "pairs" ? 2 : num(m[1]), many = Math.round(among.length / size); return many > 1 && many <= 10 ? { ask: `split ${list(among)} into ${COUNTED[many]} teams` } : null; }
    if (is("who(?:'s| is| should be| goes| starts| plays| should go)? first|who starts|who (?:was|got|is it)(?: it)?(?: (?:picked|chosen|again))*|who did you (?:pick|say|choose)(?: again)?|(?:who|which|what) was (?:it|that)(?: again)?", text)) return /first$|starts$/.test(text) ? { ask: `pick one: ${list(among).replace(" and ", ", ")}`, left: names } : picked.length ? { say: () => last } : null;
    if (is("(?:now )?(?:shuffle|mix|randomi[sz]e)(?: (?:them|it|the names|the list))?(?: up)?|put them in(?: a| some)? (?:random )?order|(?:what|in what) order|who goes (?:when|second|next|last)|(?:give me )?(?:the|a) (?:whole |full )?order", text)) return { ask: `shuffle: ${list(among)}` };
    if (m = kept("^(?:now )?(?:pick|choose|draw|give me) (two|three|four|five|2|3|4|5)(?: (?:of them|names|people|winners|instead|more))*$").exec(text)) { const many = num(m[1]); return many < among.length ? { say: roll => { const pool = [...names], out = []; while (out.length < many) out.push(pool.splice(roll(pool.length), 1)[0]); return `${list(out)}. Picked at random from ${names.length} choices.`; } } : null; }
  }
  return null;
}
