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
  .replace(/^(?:(?:hey|hi|ok|okay|so|well|and|but|oh|ugh|wow|yay|no|yes|yeah|(?:ha)+h?|lol|not much|nothing much|same old|athena)[,!.]* )+/, "").replace(/[?!. ]+$/, "");

// Something about them or theirs, told and not asked.
const TOLD = /^(?:i|i'm|im|i've|ive|i'd|i'll|we|we're|we've|my|our|it's|its|it is|it was|that's|he|he's|she|she's|they|they're|his|her|their|the|today|tonight|yesterday|this morning|last night|finally|just|got|had|guess (?:what|who|where)|nobody|everyone|everybody)\b/;
// Said to her, about her: "do you ever get lonely", "you're annoying", "what's your favorite color".
const ABOUT_HER = /^(?:do you (?:ever |really |even )?(?:get|feel|like|love|dream|sleep|have feelings|miss|have (?:a )?(?:friends?|favou?rites?))|are you (?:ok|okay|happy|sad|bored|lonely|tired|real|a real person|there|alive|busy|mad|angry)|you're|you are|what's your favou?rite|what are you (?:up to|doing)|how was your|how are you|did you (?:sleep|miss me)|what do you do (?:all day|for fun|(?:when|while) (?:i'm|im|i am))|how do you feel (?:today|now|right now|about me)|how(?:'s| is| does) your (?:heart|soul|day))\b/;
const LITTLE = /^(?:(?:ha)+h?|lol|athena|hey(?: there)?|hi(?: there)?|hello(?: there)?|good (?:idea|one|morning|evening|afternoon)|nice|cool|ok(?:ay)?(?: cool)?|great|awesome|same|true|fair enough|good point|(?:that's |it's |sounds |looks )?(?:perfect|great|good|lovely|wonderful|amazing|better|much better)|(?:i )?love it|works for me|got it|makes sense|good to know|will do|sure|alright|all right|cheers|(?:ok(?:ay)? )?(?:thanks|thank you|thx)(?: so much| a lot)?|that's (?:funny|hilarious|cool|nice|great|good|true|awesome|so (?:cool|funny|nice))|no worries|never ?mind|forget it|whatever|sorry\b.{0,30}|yeah|yep|yes|no|nope|not (?:really|much)|nothing much|happy (?:new year|birthday|holidays|easter|thanksgiving)|merry christmas|good ?night|goodbye|bye|love you)(?:[, ]+(?:that's funny|athena|to you too|you too|then|thanks))*$/;
// Something is wanted, or has to be right.
const WANTS = /\b(?:need|want|wanna|looking for|would like|'d like|help|(?<!taught (?:me|us) )how|what(?!'s (?:left|his|her))|which|why|when's|where|whether|(?<!(?:say|says|said|think|thinks|told me|tells me) (?:that )?(?:i|we) )should|could you|can you|would you|please|tell me|show|find|write|make me|remind|remember|save|add|set|plan|idea|recipe|explain|translate|calculate|don't (?:understand|get|know (?:if|how|what))|trying to|wondering|wonder|supposed to|allowed|legal|lawyer|sue|plants?|leaves|engine|wrong|not (?:right|true|what i))\b|\bthe (?:first|second|third|last|other|next|same) one\b/;
const SERIOUS = /\b(?:kill|die myself|suicid\w*|hurt(?:ing)? myself|end it|don't want to (?:live|be here)|overdos\w*|pills?|dose|mg|pregnan\w*|bleeding|chest|breath\w*|allerg\w*|diabet\w*|medicine|medication|poison\w*|swallowed|hits? me|hit me|abus\w*|gun|police|fire|smoke|gas)\b/;
// A thing went wrong: the answer is what to do, not a kind word.
const TROUBLE = /\b(?:can't (?!stop thinking|wait|believe|stand)|cant (?!stop thinking|wait|believe|stand)|(?:won't|wont) (?!(?:even |ever |really )?(?:talk|speak|listen|call|text|visit|forgive|hug|look at me|answer me|play with|come (?:home|over|out of (?:his|her|their) room)|let me (?:help|in)))|aren't working|arent working|isn't working|not working|stuck|broke (?:my|his|her|the)|ate\b.{0,20}\b(?:chocolate|food|grapes|raisins|onions?|gum|plants?)|bit|stung|missing|leak\w*|flood\w*|frozen|lumpy|too much (?:salt|water|pepper|sugar|flour)|locked|lockdown|shocked|hit a|stepped on|fell (?:off|in|down)|knocked|lice|drunk|panic attack|gambl\w*|drinking|scam\w*|gift card|package|password|log ?in|lost my|stolen|out of tune|too (?:dark|fast|slow|loud|quiet)|laggy|don't have|dont have|forgot (?:to|my|the)|santa|toothache|fever|sick to|throwing up|infect\w*|swollen|poison\w*|posioning|super glue|left the)\b/;
const COUNTS = /\d\D+\d|\d{3}|[$€£%]|\b(?:percent|dollars|miles|kilometers|calories|error|code|file|folder|windows|excel)\b/;

// The question before it is done with: "I'll try that", "I'm gonna go to bed".
const DONE_WITH = /^(?:(?:i'll|i will|i'm gonna|im gonna|we'll) (?:try|do|give) (?:that|it|this|the \w+(?: thing)?|your \w+)\b|(?:i'm |im |i am |i )?(?:gonna|going to|gotta|got to|have to|off to|heading to) (?:go(?: to (?:bed|sleep|work))?|bed|sleep|work|run|get (?:some sleep|going|ready))(?: now| soon)?$)/;

const talk = said => {
  if (!said || said.length > 200 || COUNTS.test(said) || SERIOUS.test(said) || TROUBLE.test(said)) return false;
  if (LITTLE.test(said) || DONE_WITH.test(said) && !WANTS.test(said) || ABOUT_HER.test(said) && said.length < 80) return true;
  return TOLD.test(said) && (/^guess /.test(said) || !WANTS.test(said));
};

/** True when she can answer at once. `before`: what the owner said before this, the newest last. */
export function justTalking(text, before = []) {
  const raw = String(text ?? "").trim(), said = plain(raw);
  if (remarksOnWeather(raw) || asksHerTaste(raw)) return true;
  if (/[\r\n]/.test(raw) || /\?/.test(raw) && !ABOUT_HER.test(said) || ["fix", "abroad"].includes(helpKind(raw)) || firstHelp(raw)) return false;
  // "I live in a small apartment", after "should I get a cat or a dog", belongs to the question.
  if (!talk(said)) return false;
  if (LITTLE.test(said) || DONE_WITH.test(said) || ABOUT_HER.test(said)) return true;
  const near = before.slice(-2).map(plain), done = near.findLastIndex(line => DONE_WITH.test(line));
  return near.slice(done + 1).every(line => talk(line) || remarksOnWeather(line) || asksHerTaste(line));
}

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
