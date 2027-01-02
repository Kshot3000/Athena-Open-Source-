/**
 * JUST-TALK-1: "I'm home", "guess what", "my husband forgot our anniversary".
 *
 * On a PC she thinks for a moment before every answer. Read side by side on the
 * real 4B (1,072 answers, 2026-12-31), that moment is what makes facts, sums
 * and how-to right. For somebody telling about their day it changed nothing for
 * the better, and cost about 110 words of thought before the first word of the
 * answer: 20 to 30 seconds on a PC without a graphics card. So she answers
 * plain talk straight away, and thinks first about everything else.
 *
 * Plain rules, as in quick-lane.mjs. When unsure it is not talk: thinking
 * where it was not needed costs seconds, not thinking where it was costs her
 * being right. Only the starting level is touched: a level the owner picked in
 * Settings always holds.
 */
import { RegExp } from "./kept-pattern.mjs";
import { helpKind } from "./everyday-help.mjs";
import { firstHelp } from "./first-help.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim()
  .replace(/^(?:(?:hey|hi|ok|okay|so|well|and|but|oh|ugh|wow|yay|no|nah|nope|yes|yeah|yep|yup|(?:ha)+h?|lol|eh|aww+|hmm+|um+|uh|man|damn|dang|then|honestly|i mean(?= (?:it'?s|i|he|she|they|we|that)\b)|good news|bad news|not much|nothing much|same old|athena)[,!.:]* )+/, "").replace(/[?!. ]+$/, "");

// Something about them or theirs, told and not asked.
const TOLD = /^(?:i|i'm|im|i've|ive|i'd|i'll|we|we're|we've|my|our|it's|its|it is|it was|that's|he|he's|she|she's|they|they're|his|her|their|the|today|tonight|yesterday|this morning|last night|finally|just|got|had|guess (?:what|who|where)|nobody|everyone|everybody)\b/;
// Said to her, about her: "do you ever get lonely", "you're annoying", "what's your favorite color".
const ABOUT_HER = /^(?:do you (?:ever |really |even )?(?:get|feel|like|love|dream|sleep|have feelings|miss|have (?:a )?(?:friends?|favou?rites?))|are you (?:ok|okay|happy|sad|bored|lonely|tired|real|a real person|there|alive|busy|mad|angry)|you're|you are|what's your favou?rite|what are you (?:up to|doing)|how was your|how are you|how'?s (?:it going|life|your (?:day|night|week|morning|evening))|how (?:have|'?ve) you been|how are things|(?:what'?s|whats) (?:up|new)$|sup$|(?:what|how) about you|so what else is new|what else is new|where were we|guess (?:how old|what|who|where|again)|take a guess|your turn|did you (?:sleep|miss me)|what do you do (?:all day|for fun|(?:when|while) (?:i'm|im|i am))|how do you feel (?:today|now|right now|about me)|how(?:'s| is| does) your (?:heart|soul|day))\b/;
const LITTLE = /^(?:(?:ha)+h?|lol|athena|hey(?: there)?|hi(?: there)?|hello(?: there)?|good (?:idea|one|morning|evening|afternoon)|nice|cool|ok(?:ay)?(?: cool)?|great|awesome|same|true|fair enough|good point|(?:that's |it's |sounds |looks )?(?:perfect|great|good|lovely|wonderful|amazing|better|much better)|(?:i )?love it|(?:sounds )?good to me|works for me|got it|makes sense|good to know|will do|sure|alright|all right|cheers|(?:ok(?:ay)? )?(?:thanks|thank you|thx)(?: so much| a lot)?|that's (?:funny|hilarious|cool|nice|great|good|true|awesome|so (?:cool|funny|nice))|no worries|never ?mind|forget it|whatever|sorry\b.{0,30}|yeah|yep|yes|no|nope|not (?:really|much)|nothing much|happy (?:new year|birthday|holidays|easter|thanksgiving)|merry christmas|good ?night|goodbye|bye|love you)(?:[, ]+(?:that's funny|athena|to you too|you too|then|thanks))*$/;
// Something is wanted, or has to be right.
const WANTS = /\b(?:need|want|wanna|looking for|would like|'d like|help|(?<!taught (?:me|us) )how|what(?!'s (?:left|his|her))|which|why|when's|where|whether|(?<!(?:say|says|said|think|thinks|told me|tells me) (?:that )?(?:i|we) )should|could you|can you|would you|please|tell me|show|find|write|make me|remind|remember|save|add|set|plan|idea|recipe|explain|translate|calculate|don't (?:understand|get|know (?:if|how|what))|trying to|wondering|wonder|supposed to|allowed|legal|lawyer|sue|plants?|leaves|engine|wrong|not (?:right|true|what i))\b|\bthe (?:first|second|third|last|other|next|same) one\b/;
const SERIOUS = /\b(?:kill|die myself|suicid\w*|hurt(?:ing)? myself|end it|don't want to (?:live|be here)|overdos\w*|pills?|dose|mg|pregnan\w*|bleeding|chest|breath\w*|allerg\w*|diabet\w*|medicine|medication|poison\w*|swallowed|hits? me|hit me|abus\w*|gun|police|fire|smoke|gas)\b/;
// A thing went wrong: the answer is what to do, not a kind word.
const TROUBLE = /\b(?:can't (?!stop thinking|wait|believe|stand)|cant (?!stop thinking|wait|believe|stand)|(?:won't|wont) (?!(?:even |ever |really )?(?:talk|speak|listen|call|text|visit|forgive|hug|look at me|answer me|play with|come (?:home|over|out of (?:his|her|their) room)|let me (?:help|in)))|aren't working|arent working|isn't working|not working|stuck|broke (?:my|his|her|the)|ate\b.{0,20}\b(?:chocolate|food|grapes|raisins|onions?|gum|plants?)|bit|stung|missing|leak\w*|flood\w*|frozen|lumpy|too much (?:salt|water|pepper|sugar|flour)|locked|lockdown|shocked|hit a|stepped on|fell (?:off|in|down)|knocked|lice|drunk|panic attack|gambl\w*|drinking|scam\w*|gift card|package|password|log ?in|lost my|stolen|out of tune|too (?:dark|fast|slow|loud|quiet)|laggy|don't have|dont have|forgot (?:to|my|the)|santa|toothache|fever|sick to|throwing up|infect\w*|swollen|poison\w*|posioning|super glue|left the)\b/;
const COUNTS = /\d\D+\d|\d{3}|[$€£%]|\b(?:percent|dollars|miles|kilometers|calories|error|code|file|folder|windows|excel)\b/;

// The question before it is done with: "I'll try that", "I'm gonna go to bed".
const DONE_WITH = /^(?:(?:i'll|i will|i'm gonna|im gonna|we'll) (?:try|do|give) (?:that|it|this|the \w+(?: thing)?|your \w+)\b|(?:i'm |im |i am |i )?(?:gonna|going to|gotta|got to|have to|off to|heading to) (?:go(?: to (?:bed|sleep|work))?|bed|sleep|work|run|get (?:some sleep|going|ready))(?: now| soon)?$)/;

// SMALL-TALK-1: "long day honestly", "slept like a baby", "work was crazy", "what a week". Of 195 such lines only 37 were known, and after
// "hey, how's it going" only 10: the other ones cost a minute of thought on a PC without a graphics card, for an answer of one line.
const VERBS = "had|went|made|ate|slept|woke|watched|saw|met|finished|started|took|played|cleaned|worked|came|talked|missed|burned|burnt|lost|spent|stayed|visited|drove|walked|cooked|bought|hung|called|sat|ran (?!out)|heard|felt|fell|left (?:work|home|early|the)|tried|won|baked|painted|fished|swam|danced|cried|laughed|went out|feeling|getting|heading|waiting|sitting|drinking|eating|lying|laying|watching|chilling|relaxing|cooking|driving (?!to|from)|working|cleaning (?!can)|hanging|resting|walking (?!directions)|thinking about you|going (?!to )";
const SCENE = "life|work|school|class|traffic|dinner|lunch|breakfast|church|practice|the (?:day|night|drive|trip|game|party|movie|food|weather|kids|wedding|weekend)|mom|dad|mama|papa|grandma|grandpa|grandson|granddaughter|everyone|everybody|everything|people|somebody|someone|kids|friday|monday|saturday|sunday";
const DID = "(?:is|was|are|were|isnt|isn't|wasnt|wasn't|says?|said|has|had|went|came|would|loves?|loved|turned|turns|keeps|kept|made|got|called|visited|drives|drove|took|seems|feels|felt)";
const SAYS = new RegExp(`^(?:${VERBS})\\b|^(?:${SCENE}) ${DID}\\b|^(?:barely|almost (?!out)|living the dream|still (?:at|awake|up|here|tired|hungry|raining|snowing|working|waiting|in bed|sick|single|alone|mad|sad|full)|home (?:alone|finally|now|sick|today|at last|from)|long (?:day|night|week|story|drive|shift|time|one)|friday (?:at last|finally)|(?:one|two|three|a few|a couple) more (?:days?|weeks?|months?|hours?|shifts?)|how (?:nice|sweet|funny|cute|sad|awful|lovely|kind|cool|annoying|weird)|what an? \\w+$|nothing (?:special|much|really|new|yet|exciting|to do|on tv|happened|fancy|major|big|crazy|interesting))\\b|^(?:this|these|those) (?:weather|heat|cold|rain|snow|traffic|kids?|dogs?|cats?|job|place|house|week|day|year|month|winter|summer|coffee|song|movie|book|game|neighbors?|people|boys?|girls?|guys?|(?:is|was|are|were) (?:so |really |very |just |too |kind of |kinda |pretty |such a )*(?:nice|fun|good|great|bad|awful|boring|weird|crazy|sad|perfect|amazing|wonderful|terrible|exhausting|ridiculous|lovely|hard|the (?:best|worst|life|dream)|my (?:favorite|happy)|days|mess))\\b|^(?:there|theres|there's) (?:is |was |were |are )?(?:so (?:much|many)|nothing (?:on|to do|better|like)|nobody|no one|always)\\b|^you (?:made|always|never (?!answer)|would|know|got me|get me|sound|seem|crack|understand|were|make me|really)\\b|^(?:that|those) (?:made|was|were|means?|sounds?|feels?|felt|helped|hurt|would have|must|really)\\b`);
const SAID_SO = /^(?:what an? (?:day|week|night|year|mess|life|relief|shame|surprise|game|morning|weekend|time|story|world|show|dream|trip)|how (?:nice|sweet|funny|cute|sad|awful|lovely|kind|cool|annoying|weird)(?: (?:of (?:you|him|her|them)|is that))?|why (?:not|me)|who knows|who cares|we'll see|we will see|i know,? right|you know (?:how it is|how it goes|me|what i mean)|(?:you have|i have|i've|you've) no idea|you wouldn't believe .{2,24}|tell me about it|let me tell you about (?:my|this|last) .{2,16}|let'?s (?:just )?(?:talk|chat)|that'?s what .{1,24} (?:said|thought|say|says)|no way|don'?t remind me|you (?:always|never) say that|you first|thank(?:s| you)(?:,? (?:i|for (?:listening|being|asking|saying|that|everything|the (?:talk|chat|laugh|company))|that (?:means|was|is|made|helps?|helped)|so much|a lot|athena|you|dear|my|again|all)\b.{0,36})|i needed that|if only|i wish|like always|as always|(?:like|as) usual|living the dream|same as (?:always|ever|usual)|crazy right|funny story|(?:great|good|best|worst|bad|nice|lovely|long|rough|hard|slow|quiet|weird|busy|crazy) (?:day|night|week|weekend|morning|evening|year|time)s?(?: (?:ever|today|so far|at work|though|lately))*|not (?:bad|too bad|great|so good|so great)(?:,? (?:you|and you|how about you|yourself))?|(?:can'?t|could be|couldn't be) (?:complain|better|worse))$/;
// An order at her, or something to look up: never small talk, whatever it begins with.
const ORDER = /^(?:(?:yes|no|nah|nope|yep|yeah|sure|ok|okay)$|thank(?:s| you),? (?:now|but|and|can|make|do|then)|like i'?m|open|play(?!ed)|turn(?!ed)|put|call|text|send|read|start(?: a| the| my| over)|stop|close|make (?!.*\b(?:today|yesterday|for the kids)\b)|take (?:a|me|that|this)|give|go (?:to|back|on)|skip|next|again|more|another|one more (?:time|joke|story|song|question|thing)|cancel|delete|change|move|mark|check|look|search|google|switch|set|run (?:a|the|it)|wake|in (?:english|spanish|german|french|short|a table|metric|miles|one sentence|celsius|fahrenheit)|for (?:example|instance)|shorter|longer|simpler|like (?:a|an) (?:five|kid|pirate)|with (?:sources|examples|emojis|a table)|without|do|say|tell|list|name|count|convert|translate|define|draw|write|create|build|find|get|book|buy|order|schedule|track|log|save|add|remove|copy|print|share|record|pause|resume|continue|keep|use|try|let|teach|help|describe|summarize|compare|pick|choose|guess|roll|flip|spin|sing|note|ping|email|undo|repeat|forget|remember|please|who|whose|what|when(?! (?:i|we|my)\b)|where|why|how|which|is|are|am|can(?!'?t)|could(?!'?(?:ve| have))|would|will|does|did|should(?!'?(?:ve| have))|may|has|have|whats|whos|hows|wheres|whens|proofread|check|fix|correct|double|halve|half of|roast|rate|solve|never mind)\b/;

// A figure to keep, something that isn't there, or a danger said in few words.
const UNLIKE = /\d|\b(?:intruders?|breaking|unconc\w*|unconsc\w*|another car|made (?:that|it|this) up|following|tylenol|advil|blood|fake|sound|working|ran out|run out|no \w+ left|(?:dentist|doctor|meeting|appointment)s?)\b/;

const ASKS_FOR = /^(?:in (?:simple|plain|other|a few) |for (?:the record|now on)|like that|never mind|(?:the )?best .{2,30} (?:in|for|near|under) |(?:great|good|perfect|nice), )|\b(?:ping|call|text|tell|put|sudoku|ideas?|tips|hotels|flights|lyrics|formula|things to do|note to|price of|recipe for|crossword|recipes?|meetings|restaurants?|near me|timer|list|chords|puzzle|photo|picture|poem|story|stories|movies|songs|table|chart|page)\b/;
// In the middle of plain talk, when she has just asked: "over at my sister's", "old westerns mostly", "depends on the day". Words can't be listed for
// that (of 84 new lines a list knew 37), so there everything is talk that wants nothing, orders nothing and holds no figure.
const talk = (said, within = false) => {
  if (SAID_SO.test(said)) return true;
  if (!said || said.length > 200 || COUNTS.test(said) || SERIOUS.test(said) || TROUBLE.test(said)) return false;
  if (LITTLE.test(said) || DONE_WITH.test(said) && !WANTS.test(said) || ABOUT_HER.test(said) && said.length < 80) return true;
  if (ORDER.test(said)) return false;
  if (!WANTS.test(said) && (SAYS.test(said) && !UNLIKE.test(said) || within && said.split(" ").length <= 12 && !/\d/.test(said) && !ASKS_FOR.test(said) && !UNLIKE.test(said))) return true;
  return TOLD.test(said) && (/^guess /.test(said) || !WANTS.test(said));
};

// OPENER-1: these open a talk (openers.mjs), so what follows is talk too.
const OPENS = /^(?:(?:let'?s|can we|could we|i (?:want|wanna|would like|feel like)(?: to)?) (?:just )?(?:talk|chat|talking)\b|what (?:should|shall|can|do) (?:we|you) (?:want to )?(?:talk|chat) about|(?:just )?talk (?:to|with) me\b|keep me company|ask me (?:something|anything|a question)|.{0,40} (?:talk to me|keep me company)$)/;

/** True when she can answer at once. `before`: what the owner said before this, the newest last. */
/** `asked`: one of her last two answers ended with a question, so "with my wife" and "in Ohio" answer it. */
export function justTalking(text, before = [], asked = false) {
  const raw = String(text ?? "").trim(), said = plain(raw);
  if (remarksOnWeather(raw) || asksHerTaste(raw)) return true;
  if (/[\r\n]/.test(raw) || /\?/.test(raw) && !ABOUT_HER.test(said) || ["fix", "abroad"].includes(helpKind(raw)) || firstHelp(raw)) return false;
  const near = before.slice(-2).map(plain), done = near.findLastIndex(line => DONE_WITH.test(line)), calm = near.slice(done + 1).every(line => talk(line, true) || OPENS.test(line) || remarksOnWeather(line) || asksHerTaste(line));
  // "I live in a small apartment", after "should I get a cat or a dog", belongs to the question.
  if (!said && /^(?:(?:oh|ugh|aww+|wow|man|damn|dang|lol|(?:ha)+h?|meh|eh|well|no|anyway)[,.! ]*)+$/i.test(raw) && !/^(?:no|well)\W*$/i.test(raw)) return true;
  // "Italy in 2019 with my wife" holds a year and no figure to keep.
  if (!talk(asked ? said.replace(/\b(?:back )?in (?:19|20)\d\d\b/g, "back then") : said, calm && asked && before.length > 0)) return false;
  if (LITTLE.test(said) || DONE_WITH.test(said) || ABOUT_HER.test(said)) return true;
  return calm;
}

// PLAIN-ADVICE-1: "is it rude to say no", "should I say something or let it go", "am I too old for this". Asked side by side on the real 4B,
// the thought before it made the answer vaguer as often as better, and cost a minute on a PC without a graphics card. Only between people and about
// oneself: whatever has a right answer (health, money, law, things, food, figures) is thought over as before.
const BETWEEN = new RegExp("(?:^|[,.!?;] ?|\\b(?:so|but|and|or|because|honestly) )(?:is (?:it|that|this) (?:too |so |really |even |just |kind of |such )*(?:rude|mean|weird|normal|bad(?: of me| idea)?|a bad (?:idea|sign|thing)|ok|okay|alright|boring|stupid|dumb|silly|crazy|selfish|wrong|late|early|soon|fair|strange|childish|cheesy|creepy|pathetic|how it starts)\\b"
  + "|am i (?:being |too |just |really |so |a |an |the )*(?:old|selfish|mean|crazy|wrong|weird|dramatic|sensitive|harsh|strict|jealous|lazy|bad|terrible|horrible|awful|asshole|only one|overreacting|stupid|paranoid)\\b|are we (?:crazy|too old|stupid|nuts|insane)|(?:what )?would you (?:do|say|go|tell|forgive|stay|allow|let|be|ever|want|have)\\b"
  + "|should i (?:just |even |really |maybe |still |have )*(?:say|said|tell|told|let|call|text|go|ask|apologi[sz]e|forgive|wait|leave|stay|quit|break|move|give|talk|write|invite|forget|feel|worry|try|confront|ignore|reach out|be (?:worried|mad|upset|honest|scared))\\b|do (?:i|we) (?:really |even |still )*have to (?:tell|say|go|apologi[sz]e|invite|forgive|talk|see)\\b"
  + "|do you (?:think|believe) (?:that )?(?:i|i'm|im|he|he's|hes|she|she's|shes|they|we|people|it's (?:my fault|over|too late|wrong|weird|stupid)|that's (?:stupid|crazy|weird|wrong|mean|normal))\\b|does (?:it|that) (?:ever )?(?:get (?:easier|better)|make me|sound (?:crazy|stupid|weird))|will (?:it|this) ever get (?:easier|better)|why am i (?:like this|so|always|such|never)\\b"
  + "|how do (?:you|i) (?:know if (?:he|she|they)|get over|forgive|move on|let go|stop (?:thinking about|missing|caring)|make (?:him|her|them) (?:understand|listen))\\b|what (?:would|do|should|could) i (?:even )?(?:say|tell)(?: to)? ?(?:him|her|them|my \\w+)?$)"
  // WHY-2: "how do I bring it up without a fight", "what if they get mad". Eight talks side by side on the real 4B (2027-01-02): thought about first, one flat sentence or
  // two after 49 to 106 seconds without a graphics card; at once, words one can really say after 17 to 67.
  + "|\\bhow (?:do|can|should|would|could) (?:i|we|you) (?:even |ever |best )?(?:bring (?:it|this|that) up|(?:say|tell|ask|explain) (?:it|this|that|him|her|them|my (?:\\w+ )?(?:mom|dad|boss|friend|wife|husband|partner|boyfriend|girlfriend|sister|brother|roommate|coworker|neighbor))|handle (?:it|this|that|him|her|them)|(?:turn|let) (?:him|her|them) down|ask for (?:it|them) back)\\b"
  + "|\\bwhat if (?:he|she|they)(?:'s| is| are)? (?:gets? (?:mad|angry|upset|offended|defensive|hurt)|mad|offended|says? no|laughs?|hates? (?:it|me)|(?:doesn't|dont|don't|doesnt) (?:care|listen|like it|want to|answer|come))\\b|\\bcan (?:you|i|we|people) (?:really |ever |still )?be friends with (?:an |my |your )?ex\\b");
const RIGHT = /\d{3}|[$€£%]|\b(?:doctors?|hospital|er|pain|flu|cold|cough\w*|contagious|fever|rash|sick|ill|symptoms?|virus|infection|tax(?:es)?|loans?|mortgage|invest\w*|stocks?|crypto|debts?|credit|insurance|contract|lease|landlord|rent|visa|police|car|truck(?! )|engine|tires?|oil|battery|phone|laptop|computer|app|account|password|email|files?|wifi|internet|eat|ate|cook\w*|freeze|food|meat|milk|eggs?|drink|weather|flights?|drive|lift|diet|calories|sleep|nap|dog|cat|puppy|baby|toddler|plants?|paint|roof|house|apartment|interview|raise|salary|contractor|ambulance|cops|oven|faucet|soup|fridge|scan|receipt|ozempic|store|bank|cards?|season|tooth|teeth|hurts?|swollen|lump|mole|numb|dizzy|throw\w*|threw|leak\w*|broken?|noise|smells?|test|exam|court|ticket)\b/;
// "What if he gets mad" from somebody who is afraid of him is no small matter.
const AFRAID = /\b(?:scared|afraid|terrified|frightened) (?:of|when|what|that) (?:my|him|her|them|he|she|they)\b|\b(?:threat\w*|violent|temper|hitting|punch\w*|slapped|throws things|grabbed)\b/;
/** A question between people, or about oneself, that has no right answer to work out. */
export function asksForAView(text, before = []) {
  const raw = String(text ?? ""), said = plain(raw);
  return said.length < 200 && !/[\r\n]/.test(raw) && BETWEEN.test(said) && !COUNTS.test(said)
    // "Is that bad?" after "my tooth broke" has a right answer.
    && [...before.slice(-3).map(plain), said].every(line => !SERIOUS.test(line) && !RIGHT.test(line) && !AFRAID.test(line));
}

// IDEAS-1: "my best friend is moving away and I want to give her a nice goodbye", "how do I get over being shy". 22 such lines side by side on the real 4B (2027-01-02):
// with the cut-off thought one flat sentence or a question back after 49 seconds without a graphics card, without it three ideas after 15. Nothing in them has to be looked
// up. What has a right answer (a body, an animal, a machine, food, law, money, a figure) is thought over as before.
const ABOUT_LIFE = /\b(?:surprise|special|celebrat\w*|birthday|anniversary|party|shower|game night|date (?:night|ideas?)|goodbye|farewell|moving away|weekend|saturday|sunday|day off|week off|time off|vacation|staycation|bored|boring|hobb(?:y|ies)|habits?|listener|shy|confiden\w*|friends?|roommates?|neighbou?rs?|coworkers?|colleagues?|boss|in-?laws|guests?|(?<!good )mornings?|(?<!good |this )evenings?|motivat\w*|procrastinat\w*|lazy|reading|journal\w*|cozy|cozier|speech|conversations?|compliments?|apologi[sz]e|small talk|grandkids|grandson|granddaughter|time with|first date|new year'?s resolution|goals?|routine|balance|stress\w*|nervous|lonely|happier|organized|productive|creative|new (?:city|town))\b/;
const FOR_IDEAS = /\b(?:how (?:do|can|could|should|would) (?:i|we|you)|what (?:can|could|should|do|would|are some|is a|'s a)|what's a|any (?:ideas?|tips|advice|suggestions)|ideas?|suggestions?|help me|no (?:idea|clue)|(?:i|we)(?:'d| would)? (?:really |just |also )?(?:want|like|need|love) to|i wanna|trying to|don't (?:want to waste|know (?:what|how|where))|i'm nervous|i need an?)\b/;
const LOOKED_UP = /\b(?:how (?:many|much|long|old|far|tall|big)|when (?:is|was|does|did)|who (?:is|was|invented|wrote)|what (?:is|does) (?:the|a|an|it)\b(?! good| nice| fun)|what time|which (?:day|year)|near me|nearby|open (?:today|now|on)|hours|tickets?|movies? (?:is|are|playing)|history|mean(?:s|ing)?|holiday|calendar|remind|schedule|appointment|add|email|print|photo|picture|video|slides?|website|spreadsheet|timer|alarm|playlist|music|song|translate|spell|code|headache|nails|touch\w*|threat\w*|hit|steal\w*|stole|bak(?:e|ing)|buy|list|piano|guitar|play(?! games)|in (?:spanish|french|german|italian|portuguese)|clean (?:the|my|a)|send|briefing|camera|teleprompter|screen|do i have (?!to)|have a meeting|poem|something i said|find)\b/;
/** Ideas and plain advice about one's days and the people in them, or something more told about it. @param {string} text @param {string[]} before */
export function asksForIdeas(text, before = []) {
  const raw = String(text ?? ""), said = plain(raw), asks = (/** @type {string} */ line) => ABOUT_LIFE.test(line) && FOR_IDEAS.test(line) && !LOOKED_UP.test(line) && !COUNTS.test(line);
  return said.length < 200 && !/[\r\n]/.test(raw) && (asks(said) || before.slice(-2).some(line => asks(plain(line))) && /^(?:he|she|they|it|we|i)\b/.test(said) && !ASKING.test(said) && !ORDER.test(said) && !COUNTS.test(said) && !BODILY.test(said))
    && [...before.slice(-3).map(plain), said].every(line => !SERIOUS.test(line) && !SORE.test(line)) && !RIGHT.test(said.replace(/\b(?:house|apartment|interview|dog|cat)\b/g, ""));
}

// ADDED-TALK-1: "she's 80 and really sweet", "my teenager wears five outfits a day", said after one of her own everyday answers. Nine such lines side by
// side on the real 4B: with the cut-off thought two flat sentences after 64 to 111 seconds without a graphics card ("You can't ask her to quit if she's eighty"),
// without it fuller and nearer to what was said after 20 to 54. Only what is told. A question, a body, a machine or a figure is thought over as before.
const BODILY = /\b(?:pain\w*|hurts?|hurting|fevers?|rash|swollen|swelling|lump|mole|numb|dizzy|faint\w*|vomit\w*|throw(?:s|ing)? up|threw up|symptoms?|infect\w*|hospital|er|surgery|stroke|seizures?|tooth|engine|oil|battery|brakes?|leak\w*|smells?|sparks?|outlet|breaker|ate|dose|drunk|drinks? (?:a lot|too much|every)|contract|lawyer|court|evict\w*|owe|taxes)\b/;
const ASKING = /\?|^(?:(?:and|but|so|well|ok|okay) )*(?:who|what|when|where|why|how|which|is|are|am|was|were|do|does|did|can|could|should|would|will|shall|may|has|have (?:you|i)|tell me|give me|show me|explain|help|any|suggest|write|find|look)\b/;
const ADDED_NOTE = "They add something to what the two of you are talking about. Show that you got it, with a word of your own about exactly this, and go on from there in two or three sentences, as a friend at the table. Only advice you are sure of, and nothing you said before.";
// Somebody in pain of that kind wants no advice at all.
const SORE = /\b(?:cry(?:ing)?|cried|died|dead|death|passed away|funeral|cancer|divorc\w*|cheat\w*|alone|lonely|sad|depress\w*|hate (?:myself|my life)|worthless|hopeless|scared|afraid|ashamed|miss (?:him|her|them)|fired|laid off|give up|can(?:'t|t) (?:do|take) (?:this|it))\b/;
/** One line beside such an addition: with her tools in the prompt she only nodded ("That makes it harder, and I'm sorry"). */
export function withAddedNote(messages, text, inside) {
  const last = messages.at(-1);
  return last?.role === "user" && addsToTalk(text, inside) && !SORE.test(plain(text)) ? [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${ADDED_NOTE})` }] : messages;
}
/** Something more told inside one of her everyday talks (`inside`), where a thought before the answer makes it no better. */
export function addsToTalk(text, inside) {
  const raw = String(text ?? "").trim(), said = plain(raw);
  return !!inside && said.length > 0 && said.length <= 200 && !/[\r\n]/.test(raw) && !ASKING.test(raw.toLowerCase()) && !ASKING.test(said) && !ORDER.test(said) && !SERIOUS.test(said) && !COUNTS.test(said) && !BODILY.test(said);
}

// SHORT-WORDS-1: a poem for a dog, a toast, a text to the landlord, a name for a cat. With the thought before it the poem had two lines and the riddle
// made no sense; without it they are fuller. Nothing long, nothing that has to hold facts, no food (somebody may be allergic), no code.
const PIECE = "(?:poem|song|limerick|haiku|rhyme|lullaby|toast|caption|(?:birthday|christmas|anniversary|wedding|retirement|thank ?-?you|sympathy|get ?-?well|love|apology|farewell|goodbye|welcome) (?:message|wish|wishes|card|text|note|letter|poem|song)|message|text|note|card|riddle|pick ?-?up line|compliment|invitation|nicknames?|names?|slogan|motto|bedtime story)";
const WORDS_FOR = new RegExp(`^(?:(?:can|could|would) you (?:please )?|please |help me (?:to )?|i need you to )?(?:(?:write|compose|make up|come up with|think of|give|tell|suggest|i need|i want)(?: me| us)? (?:a|an|some|another|two|three|five|my \\w+ a|her a|him a) |what(?:'s| is| are|s)? (?:a |some )(?=good |nice |cute |funny |cool |better )(?!\\w+ (?:song|text|card|letter|poem)\\b))(?:(?:short|quick|funny|nice|sweet|cute|good|great|simple|little|silly|romantic|heartfelt|warm|kind|friendly|polite|better|fun|cool|creative) ?,? ?(?:and )?)*${PIECE}\\b`
  + "|^(?:give me |i need |any |some |got any |do you have (?:any )?)?(?:(?:some|a few|\\d|three|five) )?(?:(?:good|fun|cute|cheap|creative|easy|romantic) )?(?:\\w+ )?ideas for (?:a (?:date|party|birthday|game night|surprise|gift|present|costume|halloween|nursery|bedroom|name)|decorating|date night|my (?:living room|bedroom|kids? room|balcony|porch|yard|bakery|shop|store|birthday|anniversary)|the (?:living room|bedroom|party|porch))\\b|^what (?:should|can|do|could) i (?:write|put|say) (?:in|on) (?:a|the|my|her|his|their) (?:\\w+ )?(?:card|note|cake)\\b");
const NOT_WORDS = /\d{3}|\b(?:long|pages?|essay|report|article|lawyer|court|contract|resume|cover letter|python|code|script|function|eulogy|recipes?|food|dinner|meal|snacks?|allerg\w*|lyrics|chords|in (?:spanish|german|french|italian|portuguese|japanese|chinese)|facts?|history|science|project|save|print|file|(?:my|this|that|the) (?:notes|photo|picture)|(?:about|on) it)\b/;
/** Short words of her own, where nothing has to be right but the tone. */
export const asksForWords = text => { const raw = String(text ?? ""), said = plain(raw); return said.length < 220 && !/[\r\n]/.test(raw) && WORDS_FOR.test(said) && !NOT_WORDS.test(said) && !SERIOUS.test(said); };

/** How long she thinks before this answer: the owner's own pick, or no thinking for plain talk. */
export const thinkingFor = (talks, { level, picked = false } = {}) => talks && !picked && level === "low" ? "off" : level;

// "It's snowing here" got "Where are you? I need the city and state": her instructions for the weather tool speak louder than any example.
const SKY = "snowing|raining|pouring|hailing|storming|drizzling|sunny|windy|foggy|humid|muggy|cloudy|gloomy", FELT = "hot|cold|chilly|freezing|warm|gorgeous|beautiful|nice|lovely|miserable|gr[ae]y|dark";
const PLACE = "(?: (?:out|outside|here|there|out there|today|tonight|again|now|right now|already|this (?:morning|afternoon|evening)|like crazy|cats and dogs))";
const WEATHER = new RegExp(`^(?:it's|its|it is|it was|still) (?:(?:so|really|finally|still|very|pretty|too|super|just|absolutely) )*(?:(?:${SKY})${PLACE}*|(?:${FELT})${PLACE}+)$`
  + `|^it (?:won't|wont|will not|just won't|doesn't) stop (?:snowing|raining|pouring)$|^(?:(?:it's|its|what) (?:such )?an? )?(?:beautiful|gorgeous|lovely|nice|miserable|gloomy|rainy|snowy|sunny) (?:day|morning|evening|night)${PLACE}*$|^(?:the )?(?:snow|rain) is (?:beautiful|lovely|pretty|coming down)${PLACE}*$`);
export const remarksOnWeather = text => !/\?/.test(String(text ?? "")) && WEATHER.test(plain(text));

// TASTE-1: "cats or dogs?" got "Tell me." or a lecture on both. Only small matters of taste are named here:
// on parties, faiths, countries, brands and people she takes no side.
const TASTE = "(?:cats?|dogs?|kittens?|pupp(?:y|ies)|birds?|horses?|coffee|tea|cocoa|hot chocolate|lemonade|water|juice|soda|milk|beach(?:es)?|mountains?|ocean|sea|lakes?|forests?|city|country(?:side)?|summer|winter|spring|autumn|fall|rain|sun(?:shine|ny days?)?|snow|sunrises?|sunsets?|mornings?|nights?|evenings?|early bird|night owl|pancakes?|waffles?|pizza|pineapple(?: on pizza)?|tacos?|burgers?|pasta|sushi|soup|salad|chocolate|vanilla|strawberry|cake|pies?|cookies?|ice cream|ketchup|mustard|butter|jam|honey|bacon|eggs?|cheese|fries|chips|sweet|salty|savory|spicy|mild|crunchy|smooth|baths?|showers?|books?|movies?|films?|music|puzzles?|chess|board games?|camping|hotels?|hiking|swimming|gardening|dancing|red|blue|green|yellow|purple|pink|orange|black|white|roses?|tulips?|flowers?|stars?|moon|silence|poems?|poetry|jokes?|riddles?|stories)";
const PICK = new RegExp(`^(?:(?:ok|okay|so|quick question|would you rather have|do you (?:like|prefer)|are you (?:more of )?an?|which is better|what's better),? )?(?:the |a )?${TASTE}(?: person)?,? or (?:the |a )?${TASTE}(?: person)?$`
  + `|^(?:so |and )?do you (?:really |even )?(?:like|love|enjoy|prefer) (?:the |a )?${TASTE}$`
  + `|^(?:so |and )?(?:what is|what's|whats) your fav(?:ou?rite|e)? (?:colou?r|movie|film|food|meal|dish|dessert|drink|season|animal|song|book|flower|tree|ice cream(?: flavou?r)?|flavou?r|time of (?:the )?(?:day|year)|game|planet|star|poem|joke|instrument|weather|fruit|vegetable)$|^do you have a favou?rite (?:colou?r|movie|film|food|season|animal|song|book|flower)$`);
/** "Cats or dogs?", "do you like pineapple on pizza", "what's your favorite color". */
export const asksHerTaste = text => PICK.test(plain(text));

const NOTES = [
  [remarksOnWeather, "They are only remarking on the weather. Say something about it, the way a friend does. No forecast, and do not ask where they are."],
  [asksHerTaste, "They want to know what you like, as a friend asks. Pick one side and say why in a few words, in one or two sentences, then ask what they like. Do not explain both sides, and do not say that you have no preferences."],
];
// LOSS-1: the phone's 2B took a dog that had been put down for a lost or a sick one: "call the shelter if you need help
// finding him", "let me know if he is eating". The PC's 4B understands it, and gets no line.
const WHO = "(?:(?:best|good|old|dear|poor|sweet|little|older|younger|baby) )*(?:wife|husband|partner|girlfriend|boyfriend|son|daughter|child|baby|mom|mum|mother|dad|father|sister|brother|twin|grandma|grandmother|nana|granny|grandpa|grandfather|aunt|uncle|cousin|niece|nephew|friend|neighbou?r|coworker|boss|teacher|dog|cat|puppy|kitten|horse|rabbit|bunny|hamster|guinea pig|parrot|bird|pet)";
const PET = "(?:(?:old|poor|sweet|little|dear) )*(?:dog|cat|puppy|kitten|horse|rabbit|bunny|hamster|pet|boy|girl)";
const LOST = new RegExp(`\\b(?:my|our) ${WHO}(?:,? \\p{L}+,?)? (?:(?:just|has|had|have|sadly|suddenly) )*(?:died|passed(?: away| on)?(?! (?:the|his|her|a|my|all|out|me)\\b)|is dead|is gone forever)\\b|\\b(?:he|she|they) (?:just )?(?:died|passed away)\\b`
  + `|\\bput (?:my|our) ${PET}(?: \\p{L}+)? (?:down|to sleep)\\b|\\blost (?:my|our) (?:wife|husband|son|daughter|child|baby|mom|mum|mother|dad|father|sister|brother|grandma|grandmother|grandpa|grandfather|best friend)(?! (?:at|in) the)\\b|\\bwe lost the baby\\b|\\bmiscarr(?:iage|ied)\\b|\\b(?:my|our) ${WHO}'s funeral\\b`, "u");
const LOSS_NOTE = "They lost someone they love. That one is dead and is not coming back. Say one or two warm sentences about what they just told you. Give no advice and no steps, and do not ask how the one who died is doing.";
/** Does this line, or one of the last three before it, tell of a death? */
export const lostSomeone = (text, before = []) => [...before.slice(-3), text].some(line => LOST.test(plain(line)));
/** For the phone's small brain, while they tell about somebody who died. */
export function withLossNote(messages, text, before = []) {
  const last = messages.at(-1);
  return last?.role === "user" && onlyTold(text) && lostSomeone(text, before) ? [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${LOSS_NOTE})` }] : messages;
}

/** A line that goes along with a remark on the weather or a question of taste, to the model only. */
export function withTalkNote(messages, question) {
  const last = messages.at(-1), note = last?.role === "user" && NOTES.find(([fits]) => fits(question))?.[1];
  return note ? [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${note})` }] : messages;
}
const DOUBTS = /^(?:(?:hmm+|um|uh|wait|but|no|ok|okay|so|really|seriously) )*(?:(?:are|r) (?:you|u) (?:really |absolutely |100 |100% |completely |quite |very |so )?(?:sure|certain|positive)(?: (?:about|of) (?:that|this|it))?|is that (?:really )?(?:right|true|correct)|(?:that|this)(?:'s| is|s) (?:wrong|not right|not true|incorrect)|you(?:'re| are|re) wrong|(?:i )?(?:don't|dont) think (?:so|that's right|thats right)|really|seriously|says who)$/;
/** "Are you sure?" and "that's wrong", with nothing else said. */
export const onlyDoubts = text => DOUBTS.test(plain(text).replace(/,/g, ""));
// OWN-LIFE-1: "what do you know about my job" asked to search the web for "nurse job 2026".
const OWN_LIFE = /\b(?:(?:what|how much|anything|everything)(?: else| all)? (?:do|did|can) you (?:still )?(?:know|remember|recall)|do you (?:still )?(?:know|remember|recall)(?: (?:anything|something|much|what i (?:said|told you)))?) (?:about |of |on )?(?:me|my|us|our|what i)\b|\b(?:what|when|where|who|which \w+) did i (?:tell|say|mention)\b|\b(?:have|did) i (?:ever )?(?:told|tell|mention(?:ed)?) you\b/;
// DRESS-FOR-1: "what should I wear", right after "the interview tomorrow", is about the interview. She read out the weather.
const OCCASION = /\b(?:interview|wedding|funeral|wake|date|party|ceremony|graduation|church|gala|prom|meeting|court|baptism|baby shower|bridal shower|reunion|recital|opera|theater|theatre|concert|cruise|conference|presentation|first day|new job|in-?laws|her parents|his parents|gym|yoga)\b/;
export const dressingFor = (text, lines = []) => /^(?:what|how) (?:should|do|can|would) (?:i|we) (?:wear|dress)(?: (?:today|tonight|tomorrow|then|for it|to it|for that|to that|there))?$/.test(plain(text))
  && lines.slice(-4).some(line => OCCASION.test(plain(line))) && !lines.slice(-2).some(line => /\b(?:weather|forecast|cold out|hot out|rain(?:ing)?|snow(?:ing)?)\b/.test(plain(line)));
/** Is something only told here, with nothing asked and nothing wanted? */
export const onlyTold = text => !/[?\r\n]/.test(String(text ?? "")) && talk(plain(text));
/** "What do I tell him": a short line that means something only with what was said before it. */
export const leansBack = text => { const said = plain(text); return said.split(" ").length <= 9 && /\b(?:he|him|his|she|her|hers|it|that|this|they|them|their|those|these|one|there)(?:'s|'ll|'d|'re)?\b/.test(said); };
/** Is this about the owner's own life, which stands in no web page? */
export const asksOwnLife = text => OWN_LIFE.test(plain(text));
