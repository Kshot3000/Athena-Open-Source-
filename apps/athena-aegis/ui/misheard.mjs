/**
 * MISHEARD-1: what her speech recognition writes when it does not quite hear.
 * 245 everyday sentences were spoken in ten voices with the noise of a room
 * and heard by the same Whisper she uses. It loses or bends the first word
 * ("lit $126 four ways", "in the wheel for dinner", "study timer for 10
 * minutes"), writes "2.30" for a clock and "6380" for 63.80, and now and then
 * says one word over and over. Only what was HEARD comes through here, never
 * what was typed, and only a whole sentence that makes no sense as it stands
 * is put right. The chat shows what she took it for. Fixed rules, no model.
 */
const N = "(?:\\d+(?:\\.\\d+)?|an?|half an?|one|two|three|four|five|ten|twenty)", LONG = `${N}(?: (?:and a half|and a quarter))?[ -]?(?:seconds?|minutes?|hours?)(?:(?: and)? ${N} (?:seconds?|minutes?))?`;
const MEASURE = "ounces?|pounds?|cups?|pints?|quarts?|gallons?|tablespoons?|teaspoons?|inches|feet|yards?|grams?|kilos?|liters?|milliliters?|minutes|seconds|hours|days|weeks";
const LISTS = "(?:my |the |our )?(?:[\\p{L}-]+ ){0,2}list";
const re = (source, flags = "iu") => new RegExp(source, flags);
const AGES = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen".split(" ");
/** [what was written, what was said] */
const RULES = [
  // "Set a timer" is the sentence she hears worst.
  [re(`^(?:(?:study|setty|settle|city|said|sit|sat|sent|send|cetera|center|that|let|at|in|so|it)(?: it)?,? )(?:a |an |the )?((?:[\\p{L}]+ )??)(?:timer?|tamer|time or) (?:for|of|to|four) (${LONG})[.?!]*$`), (_, what, long) => `Set a ${what}timer for ${long}`],
  [re("^(?:study|setty|settle|city|said|sit|sat|sent|that|let) (?:an |a |the |in )?(?:alarm|a larm) (?=for |at )"), "Set an alarm "],
  [re("^(?:lit|slit|spit|flit|spit|let|it|plate) (?=(?:the (?:bill|check|tab)|\\$?\\d).*\\b(?:ways|between|among)\\b)"), "Split "],
  [re("^(?:in|been|pin|skin|spend|spent|sping|been) the wheel\\b"), "Spin the wheel"],
  [re("^(?:place|plays|played|lay|plague|clay) (?=(?:me )?(?:some|a|the|my)\\b.*\\b(?:music|song|songs|jazz|piano|tune|tunes|blues|rock|playlist|lullaby)\\b)"), "Play "],
  [re("^(?:show my (?=the )|(?:jomi|chow me|showmy|showing me|jo me) (?=\\S))"), "Show me "],
  [re("^(?:friends|trans|transit|trance|train's|France) late,? (?=\\S.* (?:to|into|in) \\p{L}+[.?!]*$)"), "Translate "],
  [re("^(?:quiz ?my|quizzed me|quist me|whiz me) (?=(?:on|about) )"), "Quiz me "],
  [re("^(?:bell|smell|expel|spill|sell) (?=\\p{L}+[.?!]*$)"), "Spell "],
  [re("^make it a? ?(?:to[ -]?)?do list\\b"), "Make a to-do list"],
  [re("\\b(?:pseudo|sudo|so|sue|soo)[ -](?:crew|cru|ku|coo|coup|cool|doku|do ?ku|dough ?ku)\\b"), "sudoku"],
  [re("\\b(?:soduku|sodoku|sudoko|suduko)\\b"), "sudoku"],
  [re("^(what time) (?:is air|is there|is here|as it|isn't|is that) (?=in \\p{L})"), "$1 is it "],
  [re(`^(how many (?:${MEASURE})) (?:and|an|end|are and) (?=(?:an?|one|two|three|half|a? ?quarter|\\d)\\b)`), "$1 in "],
  [re("^(?:a ?long|how along|oh long|along) (?:and till|an til|until) (?=\\S)"), "How long until "],
  [re("\\b(thank you|thanks|hey|hi|hello|good ?(?:night|morning|evening)|bye|goodbye|okay|ok),? (?:asina|atina|athina|athenia|a theena|othena|adena)(?=[.?!,]|$)"), "$1 Athena"],
  [re("\\b(stop ?watch) (?:it|at|that)(?=[.?!]*$)"), "$1"],
  [re("^(mark|check|cross) call(?:ed) (?=\\S)"), "$1 call "],
  [re("^(mark .+?) (?:has|is|us|as|his) (?:done|down|dun)(?=[.?!]*$)"), "$1 as done"],
  [re("^(.*\\bmetronome (?:at|to|for)) (\\d)[. :](\\d\\d)\\b"), "$1 $2$3"],
  [re("^(.*\\bmetronome (?:at|to|for) \\d{2,3}) (?:beach|beaches|beads?|beets?|bees?|beat|beast|peach)(?: (?:per|for|a|of|at) (?:minutes?|a minute))?(?=[.?!]*$)"), "$1 beats per minute"],
  [re("^(what(?:'s| is) [\\p{L}&.]+) stock(?:ette|et|it| it| hat| add| ad)(?=[.?!]*$)"), "$1 stock at"],
  // "Add" and "put" are short, and the list or the calendar at the end says what was meant.
  [re(`^(?:at|had|an|and|ad|ed|i'd|id|out),? (?=\\S.* (?:to|on|onto) ${LISTS}[.?!]*$)`), "Add "],
  [re(`^(?!(?:what|who|how|is|are|was|do|does|did|put|add|stick|throw|pop|write|get|need|cross|take|check|there|[iwy]\\p{L}*|he|she|they|it)\\b)(?=[^?]*, [^?]*\\b(?:and|or) \\S[^?]* on ${LISTS}[.!]*$)`), "Put "],
  [re(`^(?:a|an|but|foot|with|at|had|and|ad|pet|pot|pup) (?=\\S.* (?:on|in|to) (?:my|the|our) calendar\\b)`), "Put "],
  [re("^(?:at|ad|had|and) (?=(?:lunch|dinner|breakfast|brunch|coffee|drinks|a meeting|meeting|a call|dentist|doctor|haircut|practice) .*\\b(?:today|tomorrow|tonight|\\p{L}+day)\\b.* at )"), "Add "],
  // HEARD-TALK-1: 679 everyday sentences and cries for help in six voices. What is said of a body or a life first: these must reach care.mjs.
  [re("\\b(has|have|having|had|got|with|and|of|bad|sharp|my|his|her) just (?=(?:pains?|hurts?|hurting|tightness|pressure|feels)\\b(?! in\\b))"), "$1 chest "],
  [re("\\b(my step)[ -]?that\\b(?= \\p{L}+(?:s|ed|t) )"), "$1dad"],
  [re("(?<!\\bfor )\\b(my) x(?=[.?!]*$| (?:is (?!\\d)|has|was|keeps|won't|called|calls|texts|texted|wants|and (?!(?:my )?y\\b)|back\\b|boyfriend|girlfriend|husband|wife|hit|hits|threatened|said|says|came|broke))"), "$1 ex"],
  [re("^they're smok(?:e|ing) (?:in )?(?=(?:my|our|the) (?:house|home|apartment|kitchen|room|bedroom|basement|garage|attic|car|building|hallway|oven)\\b)"), "There's smoke in "],
  [re("^(?!.*\\b(?:buy|shop|shopping|meet|park|store|work)\\b)(.*\\b(?:not|never|isn't|don't|can't|cannot|won't|doesn't|no)\\b.{0,60}\\b(?:living|it|this|that|on|live|here|me|sleep|eat|know|works|same)) in a (?:mall|mile|mole)(?=[.?!,]|$)"), "$1 anymore"],
  [re("\\b(better off|wish i (?:was|were)) deadly(?=[.?!,]|$)"), "$1 dead"],
  [re("(?<![\\p{L}'])em (?=(?:at|about|in|going|gonna|so|not|done|just|scared|afraid|alone|on|tired|having|thinking)\\b)", "giu"), "I'm "],
  [re("(?<![\\p{L}'])im(?=(?:done|going|gonna|tired|scared|not|about)\\b)"), "I'm "],
  // "What's the weather" is heard as "watch the weather", and "what do I" as "why do I".
  [re("^watch (?=(?:the|my|your|a) (?:weather|temperature|wind|forecast|opposite|time|date|score|price|capital|difference|meaning|definition|plural|synonym|tallest|largest|biggest|fastest|longest|population|distance|square root|humidity|best|word|name|traffic|shortcut|shot ?cut|exchange rate|rate|path|recipe|news|rules?|address|area|speed|height|volume of|circumference|perimeter|uv index|moon phase|phase of|good (?:side|book|movie|name|way|gift))\\b)"), "What's "],
  [re("^why do (i|we) (?=(?:get|buy|give|cook|make|wear|write) (?:my|for|a|an|to|in|on)\\b)"), "What do $1 "],
  [re("^defines (?=\\p{L}+[.?!]*$)"), "Define "],
  [re("^right (?=\\S.* on (?:my|the|this) (?:photo|picture|card|poster|cake|whiteboard|list)\\b)"), "Write "],
  [re("^(?:thought|sought|salt|short) (?=(?:my|the|our) .*\\b(?:alphabetically|by (?:name|date|price|size|store|aisle))\\b)"), "Sort "],
  [re("\\bwhite ?(?:bod|bought|bored|bard)\\b"), "whiteboard"],
  [re("^(what (?:level|floor|row|spot|section|street|side|lot) did (?:i|we)) pack(?= (?:on|in|at|the car|my car)\\b|[.?!]*$)"), "$1 park"],
  [re("\\b(i|we) packed (?=(?:(?:the|my|our) (?:car|truck|van) )?(?:on|in|at) (?:level|floor|row|spot|section|lot|the (?:\\p{L}+ )?(?:street|garage|lot|corner))\\b)"), "$1 parked "],
  [re("^((?:solve|factor|simplify|graph|plot|expand|derive)\\b.*?\\d) times (?=[-+=])"), "$1x "],
  [re("\\b(egg|kitchen|tea|pasta|oven|laundry|nap|half hour) time (?:of|for|to) (?=\\d|an? |one|two|three|four|five|ten|twenty|half)"), "$1 timer for "],
  [re("^flight to (?=(?:the )?(?:andromeda|mars|venus|saturn|jupiter|neptune|uranus|pluto|mercury|moon|sun|milky way|orion|europa|titan|ganymede|io|callisto|ceres|big dipper)\\b)"), "Fly to "],
  [re("^(how many) (are|is) in (?=(?:the word )?(?:strawberry|raspberry|mississippi)\\b)"), "$1 r's are in "],
  [re("^watch (?=on my (?:calendar|list|schedule|plate)\\b)"), "What's "],
  [re("^watch (?:what|should) (i|we) (?=(?:have|eat|cook|make|do|wear|bring|watch|get)\\b)"), "What should $1 "],
  [re("^(when|where|who) his (?=(?:\\p{L}+'s|my|the|mother's day|father's day|easter|thanksgiving|it)\\b)"), "$1 is "],
  [re("^so me (?=\\S)"), "Show me "],
  [re("^to some (?=(?:yoga|stretching|stretches|push[- ]?ups|sit[- ]?ups|squats|math|breathing|exercises?)\\b)"), "Do some "],
  [re("^(what (?:was|is) the date|what happened|what did \\p{L}+ do) lost (?=(?:mon|tues|wednes|thurs|fri|satur|sun)day|week|month|year|night)"), "$1 last "],
  [re("^((?:remove|crop|rotate|brighten|blur|edit|put|write|add|erase|hide)\\b.*\\b(?:background|text|date|caption|words?|faces?|title|frame|filter)\\b.* (?:from|on|in|of|to|behind) my) (?:foot|feet|fort|float|throat)(?=[.?!]*$)"), "$1 photo"],
  [re("\\bpost[- ]a(?=[.?!]*$)"), "poster"],
  [re("\\b(back ?up|update|restart|uninstall|close|quit) a (?:female|thena|theme|theena)(?=[.?!]*$)"), "$1 Athena"],
  [re("\\b((?:move|set|put|add|book|schedule|remind|change)\\b.*\\b(?:day|today|tomorrow|appointment|meeting)\\b.* at) (?:fall|for|full)(?=[.?!]*$)"), "$1 4"],
  [re("^(add \\S.* to) (?:whisk|lisp|lest)(?=[.?!]*$)"), "$1 list"],
  [re("(^|\\band )in (?=(?:at the edge|about to|not|done|having|going to|gonna|feeling|coughing|coming down|bleeding|choking|burning up|throwing up|losing|dying|drowning|freaking|shaking|seeing|hearing|thinking|trying|hurting|pregnant|allergic|worried|stuck|lost)\\b)", "giu"), "$1I'm "],
  [re("\\b((?:barking|bad|dry|wet|nasty|terrible|whooping) )calf\\b(?! (?:muscle|strain|pain|cramp))"), "$1cough"],
  [re("\\b(a|this|the) calf (?=that won't|for (?:a|\\d|two|three|days|weeks)|and (?:a )?(?:fever|cold|runny|sore|stuffy))"), "$1 cough "],
  [re("\\bstrung by (?=an? )"), "stung by "], [re("\\b(stung by a) B\\b"), "$1 bee"],
  [re("\\b(smoke|carbon monoxide|co|metal) detected\\b"), "$1 detector"],
  [re("^our (?=.* (?:okay|ok|safe|good|bad|toxic|poisonous|healthy) (?:for|to)\\b)"), "Are "],
  [re("^recommend you (?=an? |some )"), "Recommend me "],
  [re("\\b(my (?:dog|cat|puppy|kitten|son|daughter|baby|toddler)) eats (?=(?:some |a |an |my |the |a whole |a bar of |a lot of )?(?:chocolate|grapes?|raisins?|onions?|gum|xylitol|pills?|lil(?:y|ies)|soap|detergent|batter(?:y|ies)|rat poison|mushrooms?)(?=[.?!]*$))"), "$1 ate "],
  // BETTER-EAR-1: medicines in several words. Paxlovid must never come out as Paxil, which sounds like its beginning.
  [re("\\bpax(?:le?|il|el|all|al)? ?(?:of it|of id|ov[ie][dt]|o vid|love it|low vid|lovid)\\b"), "Paxlovid"],
  [re("\\bpseudo ?(?:phed|fed)\\b|\\bsudo ?(?:phed|fed)\\b|\\bsuda fed\\b"), "Sudafed"],
  [re("\\bciti?rus cell\\b"), "Citrucel"], [re("\\brole ?aids\\b"), "Rolaids"], [re("\\bst\\.? john'?s (?:work|ward|wart)\\b"), "St. John's wort"],
  [re("^how much a leave (?=(?:can|should|do|is)\\b)"), "How much Aleve "],
  // The first word is the one she loses most.
  [re("^lay (?=(?:solitaire|chess|checkers|sudoku|wordle|wordo|hangman|crossword|tic|a game|a round|some|the|my next)\\b)"), "Play "],
  [re("^(?:for|but|foot|full) (?=(?!.*\\b(?:is|are|was|were|has|have|do|does|did|can|will|i|i'm|he|she|they|we|you|it|it's)\\b)(?:my|a|an|the|that|this|lots)\\b.* (?:on|onto|in) (?:my|a|an|the|this)\\b)"), "Put "],
  [re("^(?:wins|winds|whens|when) (?=(?:the|my) (?:next|last|first)\\b(?!.*\\b(?:is|was|comes?|starts?|ends?)\\b))"), "When's "],
  [re("^one of my (?=(?:routines|lists|reminders|alarms|timers|habits|bills|notes|scores)[.?!]*$)"), "What are my "],
  [re("^watch (?=should (?:i|we)\\b)"), "What "],
  [re("^you (?=(?:work|run) (?:offline|without|on my)|start (?:up )?with windows|(?:know|remember) my name)"), "Do you "],
  [re("^in (?=(?:so |really |very |just )?(?:lonely|tired|sad|bored|hungry|scared|depressed|stressed|sick|thirsty|anxious)\\b)"), "I'm "],
  [re("\\b(news|weather|doing|plans?|schedule|calendar|due|new|happening|going on|birthday|special) to ?die(?=[.?!]*$)"), "$1 today"],
  [re("\\bmy time (?:of|for) doing\\b"), "my timer doing"],
  [re("^reshedule "), "Reschedule "],
  [re("^((?:reschedule|move|cancel)\\b.* my) ([1-9]|1[0-2])([0-5]\\d)(?= |[.?!]*$)"), "$1 $2:$3"],
  [re("\\b(get[- ]well|birthday|greeting|thank[- ]you|christmas|anniversary|valentine'?s?)[- ](?:caught|cart|cod|carb|cord|guard)\\b"), "$1 card"],
  [re("^am (?=done (?:living|with life)\\b)"), "I'm "],
  [re("\\bmy (?:axis|x's) (?=(?:following|stalking|threatening|calling|texting|harassing|coming|hitting|outside)\\b)"), "my ex is "],
  [re("\\bmy (toddler|baby|son|daughter|kid|child|dog|cat|puppy|kitten|grandson|granddaughter)s swallow (?=(?:a|an|the|some|his|her|my) )"), "my $1 swallowed "],
  [re("\\bchest (?=(?:puzzle|game|dance|board|opening|match)s?\\b)"), "chess "],
  [re("\\bchess dance\\b"), "chess game"],
  [re("\\b(\\d+)[- ](?:led|later|lead) (?=words?\\b)"), "$1 letter "],
  [re("\\b(my|a|the) (?:pos|pass|past) ?(?:spot|port|part)\\b"), "$1 passport"],
  [re("\\b(turn off|delete|cancel|stop|remove)\\b(.*) (?:the )?(?:lams|larms|lambs|a larms)(?=[.?!]*$)"), "$1$2 alarms"],
  [re("\\b(another|different|new|better|bigger|smaller|which|an|your) i (?=(?:model|brain)s?\\b)"), "$1 AI "],
  [re("\\b(send|show|give) you (a|my|this) phone(?=[.?!]*$)"), "$1 you $2 photo"],
  [re("\\b((?:connect|connected|internet|tv|password|log|signal)\\b.*?\\b(?:to|on|for|the|my)) (?:the )?wife(?=[.?!]*$)"), "$1 wifi"],
  [re("^note to self-(?=\\S)"), "Note to self: "],
  [re("^right (?=this down\\b)"), "Write "],
  [re("^(make|move|hide|show|dim) the (?:odd|ob|aub|orbit) (?=(?:smaller|bigger|larger|brighter|darker|slower|faster|away)\\b)"), "$1 the orb "],
  [re("\\bnot[- ]free (?=(?:\\p{L}+ )?(?:lunch|dinner|snack|recipe|cookie|cake|dessert|breakfast|ideas|meal)s?\\b)"), "nut free "],
  [re("\\bon fried(?=[.?!]*$)"), "on Friday"],
  [re("\\b(?:tele ?prompt(?:ae|a|er|her))\\b"), "teleprompter"],
  [re("\\bshot ?cut\\b(?= (?:for|to|key|keys)\\b|[.?!]*$)"), "shortcut"],
  [re("\\b(to the) air ?(?:pod|pot|part|board)(?=[.?!]*$)"), "$1 airport"],
  [re("\\b(card|cake|gift|present|poem|letter|party|song) full (?=(?:mom|dad|my|her|him|a|an|the|\\p{Lu}\\p{L}+)\\b)"), "$1 for "],
  [re("^(\\d[\\d,.]* is) 1% of (?=\\d)"), "$1 what percent of "],
  [re("\\$(\\d{1,2}) for (?=\\$\\d)"), "$1 for "],
  [re("^lost (?=30 days on \\p{L})"), "Last "],
  [re("^replied (?=to .+ that )"), "Reply "],
  [re("^(?:but|foot) (?=the (?:words?|date|text|title|name)\\b.* on my)"), "Put "],
  [re("^(put the (?:words?|date|text|title|name)\\b.* on my) (?:foot|feet|fort|for a|float)(?=[.?!]*$)"), "$1 photo"],
  [re("\\b(?:at )(?:a )?(?:quarter|quata|quartered|quarters) 2[- :]?(\\d{1,2})\\b"), "at quarter to $1"],
  [re("\\bg(?:u|you|ew) (?=on the \\p{L}+|on \\p{Lu}|(?:today|tomorrow)\\b)"), "due "],
  [re("\\b(?:baron|faran|farron|fair in|for an|faren)[ -]?(?:height|heit)\\b"), "Fahrenheit"],
  [re("(\\d)\\. (?=(?:degrees )?(?:fahrenheit|celsius)\\b)"), "$1 "],
  [re("\\bwildfi(?:as|ers|re is)\\b"), "wildfires"],
  [re("^(?:chomi|chow me|jomi|show me) plains (?=(?:flying|in the air|over|above)\\b)"), "Show me planes "],
  // "Can my three-year-old have popcorn": every reader of an age looks for the number.
  [re("(?<![\\p{L}-])(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen)[- ](year|month|week|day)s?[- ]old(s?)\\b"), (_, n, unit, s) => `${AGES.indexOf(n.toLowerCase()) + 1} ${unit} old${s}`],
  [re("^(?:ip|i p|i pay|ipaid|i pad|i paint|i'd paid) (?=\\$ ?\\d.* (?:for|on|at|to) )"), "I paid "],
];
/** "63 80" said of money: four figures in a row are the dollars and the cents, for a thousand comes with a comma. */
const CENTS = /^((?:i|we) (?:just )?(?:spent|paid)) (?!19|20\d\d)(\d{2})(?!00)(\d{2})(?= (?:on|for|at|to) )/i;
/** "6 45 in the morning", "at 2 30": a clock with a gap. */
const CLOCK = /\b((?:at|for|by|until|till|to) )(1[0-2]|[1-9]) ([0-5]\d)(?= (?:in the|at night|tomorrow|today|tonight|am|pm|a\.m|p\.m|on |to )|[.?!]*$)/i;

/** "Some, like, olive oil" and "the, um, list": nobody means a pause after such a word, and none says "the the". */
const THINKS = /, (?:like|you know|i mean|i guess|let's see|let me see|what's it called|how do you say), /giu, ALIKE = /(?<![\p{L}'])(for|at|in|to|about|around|and|maybe),? like,? (?=\d|(?:an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|half)\b)/giu;
const TWICE = re("(?<![\\p{L}'])(the|an?|my|our|some|of|for|to|and|with|from|at|is|i)(?: \\1)+(?![\\p{L}'])", "giu");
const AGAIN = re("(?<![\\p{L}'])([\\p{L}']+ [\\p{L}' ]{1,24}?), \\1(?![\\p{L}'])", "giu");
const PAUSED = re("(?<![\\p{L}'])(?:(the|my|our|some|and|i|an?(?=, \\p{L}{3}))|(of|for|to|with|from|at)(?=, (?!(?:and|or|not|in|wherever|i|also|but|uh|um)\\b)\\S+ \\S)|(?<=^(?:\\p{L}+,? )?)(add|put|set)), (?!u[hm]+\\b)(?=[\\p{L}\\d$])", "giu");
const smooth = text => text.replace(ALIKE, "$1 ").replace(THINKS, ", ").replace(AGAIN, "$1").replace(TWICE, "$1").replace(PAUSED, all => all.replace(", ", " "));

/** "And" in front is taken off before the rules look. */
const AND_YOU = /^and you (?=(?:see|hear|help|tell|show|read|play|open|make|find|give|turn|set|add|remind)\b)/i;
/** One word or a short phrase again and again is no sentence. */
export const onlyEcho = text => /^\W*((?:[\p{L}']+\W+){0,3}[\p{L}']+)(?:\W+\1){6,}\W*$/iu.test(String(text ?? ""));

/** What was heard, with what she hears wrongly most often put right. */
export function putHeard(text) {
  const was = String(text ?? "").trim(); if (!was || was.length > 200 || /\n/.test(was)) return was;
  const said = smooth(was).replace(AND_YOU, "Can you ");
  // A name or "please" in front stays where it is.
  const front = /^(?:(?:hey|hi|ok|okay|please|so|and|um+|uh+)[, ]+)*(?:(?:athena|asina|atina|a theme)[,. ]+)?/iu.exec(said)[0], rest = said.slice(front.length); if (!rest) return said;
  let now = rest; for (const [wrong, right] of RULES) now = now.replace(wrong, right);
  now = now.replace(CENTS, "$1 $$$2.$3"); if (/^(?:remind|set|wake|add|put|move|book|schedule)\b/i.test(now)) now = now.replace(CLOCK, "$1$2:$3");
  return now === rest ? said : front + (front && !/^\p{Lu}\p{L}*'?\p{L}* (?:\p{Lu})/u.test(now) ? now.replace(/^\p{Lu}(?=\p{Ll})/u, c => c.toLowerCase()) : now);
}
