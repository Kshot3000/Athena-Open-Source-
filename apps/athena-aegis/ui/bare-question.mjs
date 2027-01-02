import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
/**
 * BARE-QUESTION-1: aloud, a question comes wrapped: "okay so, how do I cook rice", "do you know if eggs are bad", "I have a question.
 * What's 15% of 80?", "I was wondering how long corn takes". Asked that way a third of what she answers at once went to her model instead
 * (2027-01-01: 288 questions, 29 ways to say each). This gives the question on its own, for the fixed answers only, and only after the
 * words as they were said found none. The chat and her model keep what was said. Fixed rules, no model.
 */
const WH = "(?:what|whats|which|who|whos|when|where|wheres|why|how|hows)", AUX = "(?:is|are|am|was|were|do|does|did|can|could|should|would|will|has|have|had|might|must)";
// Each may stand before the next: "um, hey Athena, quick question, do you know".
const SMALL = "(?:um+|uh+|uhm+|er+m?|hm+|like|well|so|ok|okay|alright|all right|now|and|but|oh|hey|hi|hello|yo|good (?:morning|afternoon|evening|night)|please|athena|also|thanks|thank you|right|yeah|yes|sure|cool|great|nice|sorry|wait|actually|anyway|anyways|listen|then|maybe|just curious|out of curiosity|one more thing|one more question|another question|last question|next question|(?:a )?(?:quick|random|weird|silly|stupid|dumb|serious|honest) question|this (?:is|may be|might be) a (?:dumb|stupid|silly|weird|random) question|(?:i(?:ve)?(?: have| got)?|i have) (?:a|one|another|one more) (?:quick |small |little |random |weird |stupid |dumb |silly )?question(?: for you)?|(?:let me|can i|could i|may i|i want to|i wanna) ask you (?:something|a (?:quick )?question)|my question is|what i want to know is|help me out)";
const WRAP = "(?:(?:i was|im|i am|ive been|i) (?:just |always |kind of |kinda )?(?:wondering|wonder|curious)(?: about)?|(?:can|could|would|will) (?:you|u) (?:please |maybe |quickly |just )?(?:tell me|remind me|explain(?: to me)?|explain me|let me know|look up)|(?:please )?(?:tell|remind) me|(?:do )?(?:you|u) (?:happen to )?know|(?:do )?you (?:have )?any idea|any idea|(?:do you )?remember|(?:i|we) (?:just |really |also )?(?:want|wanted|need|would like|d like)(?:ed)? to (?:know|find out|ask(?: you)?)|id like to (?:know|ask(?: you)?)|(?:i|we) (?:really |honestly |still )?(?:dont|do not) (?:know|remember|understand|get)|(?:i have|ive got|i got) no (?:idea|clue)|(?:im|i am|were) not sure|(?:i|we) (?:cant|can never|never) (?:remember|figure out)|i (?:forgot|forget|always forget)|trying to (?:figure out|remember)|im trying to (?:figure out|remember))";
// What only asks may be read by every tool; "I don't know" and "I wonder" say something of their own, and "remind me" and "do you remember" are for her notes.
const ASKING = "(?:(?:i was|im|i am|ive been) (?:just )?(?:wondering|curious)(?: about)?|(?:can|could|would|will) (?:you|u) (?:please |maybe |quickly |just )?(?:tell me|explain(?: to me)?|let me know)|(?:please )?tell me|do (?:you|u) (?:happen to )?know|(?:do )?you have any idea|any idea|(?:i|we) (?:just |really )?(?:want|wanted|need|would like|d like) to know|id like to know)";
const TAIL = "(?:do you know|you know|ya know|if you know|(?<!\\b(?:update|up|open|close|quit|call|about|with|restart|install|uninstall|ask|delete|remove|use|using|is|are|does|to|on|in|for|made|of|get|stop|like|move|than) )athena|please|real quick|really quick|quickly|again|by any chance|for me|exactly|thanks|thank you|though|anyway|by the way|or what|or something|any idea|do you have any idea|i forgot|i cant remember|just curious|just wondering|im curious|i wonder)";
// IDLE-LINE-1: a sentence beside the question that changes nothing about its answer. Only these: "my son is allergic to eggs" and "I have
// kidney trouble" change everything, so whatever is not in this list keeps the whole with her model.
const KIN = "(?:my (?:husband|wife|boyfriend|girlfriend|partner|mom|mother|mum|dad|father|son|daughter|kids?|sister|brother|friends?|boss|roommate|grandma|grandpa|grandson|granddaughter|neighbou?r|coworkers?|teacher)|(?:someone|somebody|a friend|everyone|everybody))";
const IDLE = `(?:${[
  "i (?:really |just |kind of )?(?:need|want|have|would like) to know(?: this| that| it)?(?: (?:for (?:tomorrow|tonight|today|work|school|a (?:quiz|test|class|party|project|friend)|dinner|my (?:homework|class|test|job|kid|kids|son|daughter))|right now|asap|quickly|soon|before .{3,30}))?",
  "(?:im|i am) (?:just |really |not )*(?:sure|curious|confused|wondering|interested|lost)(?: (?:about (?:it|this|that)|anymore|right now))?", "i (?:can never|never|always|keep|cant|dont|dont really|honestly dont) (?:remember|forget(?:ting)?|know|mix (?:it|them) up)(?: (?:it|this|that|these things))?", "(?:ive|i have) (?:always|often|never) (?:wondered|known|understood)(?: (?:about )?(?:it|this|that))?", "i was (?:just )?thinking about (?:it|this|that)(?: .{2,20})?",
  "(?:its|this is|that is|thats) (?:just )?(?:for (?:school|work|homework|a (?:quiz|friend|project|test|bet|class|crossword)|my (?:homework|class|kid|kids|son|daughter|sons homework|daughters homework|kids homework))|driving me (?:crazy|nuts|insane)|bugging me|been bugging me|on my mind|important|urgent)", "asking for a friend", "no rush", "(?:im|i am) in a (?:hurry|rush)",
  `${KIN} (?:and i )?(?:says?|thinks?|told me|keeps? saying|insists?|swears?|claims?)(?: that)? (?:(?:im|i am|thats|its|he is|hes|shes|she is) (?:wrong|right|not true|true|impossible|crazy)|i (?:was|am) wrong|(?:he|she) (?:doesnt|dont) believe me|otherwise)`, `${KIN} (?:doesnt|didnt|dont) (?:know|believe me|know either)`, `${KIN} (?:just |always |keeps |also )?(?:asked|asks|asking|wants to know|want to know|was asking|is asking)(?: me)?(?: (?:this|that|about (?:it|this|that)|a question|something))?`,
  `(?:${KIN} and i|me and ${KIN}|we) (?:were|are|got into|had|have) (?:just |been |still |having |in )*(?:talking|arguing|debating|wondering|fighting|a (?:bet|debate|disagreement|argument|discussion))(?: about (?:it|this|that))?`, "(?:help me |i need to |lets )?settle (?:a bet|an argument|a debate|something)(?: for (?:me|us))?",
  "(?:im|i am|we are|were) (?:just |here |currently |still |sitting |standing )*(?:in the (?:kitchen|car|garden|garage|store|bath|shower|office|living room|bathroom)|at (?:home|work|school|the (?:store|grocery store|supermarket|office|park|beach|airport))|home(?: alone)?|outside|on (?:a|the|my) (?:break|bus|train|couch|way home|way to work)|driving|in bed|bored|cooking(?: dinner| lunch)?|making (?:dinner|lunch|breakfast)|getting ready|about to (?:cook|leave|start|go out|make dinner|make lunch|go to bed)|watching tv|doing (?:homework|the dishes|laundry))(?: (?:right now|now|tonight|today|and))?",
  "i (?:just )?(?:got|came|woke) (?:home|back|up|here)(?: from work)?", "(?:its|this is) (?:a )?(?:late|early|nice|quick one|easy one|hard one)(?: day| today)?", "(?:its )?nice to (?:see|talk to) you(?: again)?", "how are you(?: doing)?(?: today)?", "hope youre (?:well|doing well|ok|good)", "i hope you can help(?: me)?", "(?:can|could) you help me(?: with something| out)?", "i need (?:your |some )?help(?: with something)?",
].join("|")})`;
// Before an order only where somebody is and what they do: "we had a fight about it, write her a message" needs the fight.
const PLACED = new RegExp(`^(?:(?:im|i'm|i am|we are|we're) (?:just |here |currently |still |sitting |standing |kind of |so )*(?:in the (?:kitchen|car|garden|garage|store|bath|shower|office|living room|bathroom)|at (?:home|work|school|the (?:store|grocery store|supermarket|office|park|beach|airport))|home(?: alone)?|outside|on (?:a|the|my) (?:break|bus|train|couch|way home|way to work)|driving|in bed|bored|tired|in a (?:hurry|rush)|cooking(?: dinner| lunch)?|making (?:dinner|lunch|breakfast)|getting ready|about to (?:cook|leave|start|go out|go to bed))(?: (?:right now|now|tonight|today))?|i (?:just )?(?:got|came|woke) (?:home|back|up|here)(?: from work)?|how are you(?: doing)?(?: today)?|nice to (?:see|talk to) you(?: again)?|(?:can|could) you help me(?: with something| out)?|i need (?:your |some |a little )?help(?: with something)?|i have (?:a|one) (?:quick |small |little )?(?:favor|thing|request)(?: to ask)?)(?:[.!,;:?-]+\\s*(?:and |so |but )*|\\s+(?:and|so)\\s+)(?=\\S)`, "i");
const ENDS = /(?:[\s,.!]+(?:please|for me|real quick|really quick|if you can|if you could|when you (?:can|get a (?:chance|minute|second))|(?<=[,.!]\s*)(?:athena|can you|could you|would you|will you|ok|okay|thanks?(?: you)?(?: so much| a lot)?(?:,? athena)?|thx)))+[\s.!?]*$/i, TOLD = /\b(?:say(?:s|ing)?|said|spell|tell|message|reply|caption|translate|named?|titled?)\b|^(?:please )?text\b/i;
/**
 * An order without where somebody is, and without the thanks behind it: "I just got home. Turn on the news, please. Thanks!"
 * @param {string} text @returns {string} the same text when there is nothing of that
 */
export function bareOrder(text) {
  const whole = String(text ?? "").trim(); if (!whole || whole.length > 300 || /\n|["“”]/.test(whole)) return whole;
  const begun = whole.replace(/’/g, "'").replace(PLACED, ""), end = ENDS.exec(begun);
  // "Write a card that says thank you, mom" and "remind me to say please": the last words may be what is to be said.
  if (!end || TOLD.test(begun) && !/^\s*[.!]/.test(end[0]) && !/^\s*,?\s*(?:for me|real quick|really quick|if you|when you)/i.test(end[0])) return begun;
  return begun.slice(0, end.index).trim() || begun;
}
const IDLE_BEFORE = new RegExp(`^${IDLE}(?:[.!,;:?-]+\\s*(?:and |so |but |because )*|\\s+(?:and|so|but|because)\\s+)(?=\\S)`, "i"), IDLE_AFTER = new RegExp(`(?:[?.!,;-]+\\s*(?:because |cause |and |but |so )*|\\s+(?:because|cause)\\s+)${IDLE}[\\s.!]*$`, "i");
const BEFORE = new RegExp(`^${SMALL}(?:[\\s,.:;!?-]+(?=\\S))`, "i"), ROUND = new RegExp(`^${WRAP}[\\s,.:;-]+(?=\\S)`, "i"), ROUND_ASKING = new RegExp(`^${ASKING}[\\s,.:;-]+(?=\\S)`, "i"), AFTER = new RegExp(`[\\s,.;:!?-]+${TAIL}[\\s.!?]*$`, "i");
const STANDS = new RegExp(`^(?:${AUX}\\b|(?:${WH}\\b)(?: [\\w'-]+){0,5}? (?:${AUX}|cant|dont|about)\\b|(?:what|who|where|how|when)'?s\\b|who (?!(?:i|you|he|she|they|we|it|the|my)\\b)\\w|what \\w+(?:s|ed)\\b|how (?:much|many|long|far|old|big)\\b)`, "i"), PAST = /^(?:\w+ed|left|put|went|said|told|bought|got|had|ate|took|did|made|saw|spent|gave|lost|found|wrote|came|ran|slept|drank|paid|met|sent|kept|thought|felt)$/i;
const ASKED = new RegExp(`^(?:${WH}|${AUX}|whats|isnt|arent|dont|doesnt)\\b`, "i");
/** Verbs of an everyday question behind a thing: "how long paint takes to dry". As they are said, and as they stand after "does". */
const DOES = { takes: "take", lasts: "last", works: "work", costs: "cost", lives: "live", weighs: "weigh", means: "mean", needs: "need", sleeps: "sleep", keeps: "keep", stays: "stay", eats: "eat", has: "have", goes: "go", makes: "make", causes: "cause", stands: "stand", opens: "open", closes: "close", starts: "start", hurts: "hurt", burns: "burn", grows: "grow", runs: "run", gets: "get", tastes: "taste", smells: "smell" };
const MODAL = "is|are|was|were|should|can|could|would|will|might|must|am|cant|wont|shouldnt|isnt|arent", ME = "i|you|we|they|people";
/** With nothing asked around it, "if I work 38 hours how much do I make" stays as it is.
 * "how I should cook rice" to "how should I cook rice"; "" when it already stands as a question, or can't be turned. */
function turned(said, wrapped, tools) {
  const whether = wrapped && new RegExp(`^(?:if|whether)(?: or not)? (its|im|youre|theyre|theres|(?:the |a |an |my |your |this |that |these |those )?[\\w-]+(?: [\\w-]+){0,2}?) ?(?:(${MODAL}) )?(.+)$`, "i").exec(said);
  if (whether) {
    const short = { its: ["it", "is"], im: ["I", "am"], youre: ["you", "are"], theyre: ["they", "are"], theres: ["there", "is"] }[whether[1].toLowerCase()];
    if (short) return `${short[1]} ${short[0]} ${whether[3]}`;
    return whether[2] ? `${whether[2]} ${whether[1]} ${whether[3]}` : new RegExp(`^(?:${ME})$`, "i").test(whether[1]) ? `do ${whether[1]} ${whether[3]}` : "";
  }
  if ((wrapped || !tools) && /^how to \S/i.test(said)) return said.replace(/^how to /i, "how do I ");
  const asks = /^(what(?: kind of \w+| (?:time|size|temperature|day(?: of the \w+)?|date|year|month|color|number|age|language|country|state|season))?|which \w+|who|when|where|why|how(?: (?:(?:much|many)(?: (?!(?:is|are|do|does|did|should|can|could|would|will|it|the|a|i|you|we) )[\w-]+)?|long|often|far|old|big|tall|high|deep|hot|cold|warm|windy|rainy|humid|strong|expensive|busy|healthy|dangerous|wide|thick|loud|hard|bright|likely|fast|heavy|late|early|soon|bad|good|safe)(?: away| off| ago)?)?) (.+)$/i.exec(said); if (!asks) return "";
  // "What day is it", "what day of the week was July 4": a question already.
  const [, word, rest] = asks; if (keptForm(`^(?:${AUX}|to)\\b`, "i").test(rest) || /^wh|many|much/i.test(word) && keptForm(`^(?!(?:the|a|an|my|your|it|this|that|i|you|we|they|he|she)\\b)[\\w-]+(?: (?!(?:the|a|an|my|your|it|this|that|i|you|we|they|he|she)\\b)[\\w-]+| of the \\w+){0,2} (?:${AUX}) \\S`, "i").test(rest) || /^(?:until|till|before|after|since)\b/i.test(rest)) return "";
  const modal = new RegExp(`^((?:the |a |an |my |your |his |her |our |this |that |these |those )?[\\w-]+(?: [\\w-]+){0,3}?) (${MODAL})(?: (.+))?$`, "i").exec(rest);
  const own = wrapped && new RegExp(`^(${ME}) ([a-z]+)\\b(.*)$`, "i").exec(rest);
  if (own && PAST.test(own[2])) return "";
  if (own && !new RegExp(`^(?:${MODAL})$`, "i").test(own[2])) return `${word} do ${rest}`;
  const does = /^((?:the |a |an |my |your |it)?[\w-]*(?: [\w-]+){0,3}?) ([a-z]+s)\b(.*)$/i.exec(rest), verb = does && !(/^wh(?:at|ich|o)/i.test(word) && !/^(?:the|a|an|my|your|it|this|that)\b/i.test(rest)) && Object.hasOwn(DOES, does[2].toLowerCase()) ? DOES[does[2].toLowerCase()] : "";
  if (verb && !(modal && modal[1].length < does[1].length)) return `${word} does ${does[1]} ${verb}${does[3]}`;
  const many = /^((?:the |my |your )?(?:[\w-]+ )?[a-z]+s) ([a-z]+)\b(.*)$/i.exec(rest); if (many && !modal && (many[2] === "change" || Object.values(DOES).includes(many[2].toLowerCase()))) return `${word} do ${rest}`;
  return modal ? `${word} ${modal[2]} ${modal[1]}${modal[3] ? ` ${modal[3]}` : ""}` : "";
}
/**
 * The question in a sentence, without what people say around it, or "" when there is nothing around it.
 * @param {string} text what was said
 * @param {{ tools?: boolean }} how `tools`: for every tool, so only what is plainly a question, with nothing but asking around it
 * @returns {string}
 */
export function bareQuestion(text, { tools = false } = {}) {
  const whole = String(text ?? "").trim(); if (!whole || whole.length > 200 || /\n|["“”]/.test(whole)) return "";
  const end = /\?\s*$/.test(whole) ? "?" : "", flat = whole.replace(/[’‘]/g, "'").replace(/\b(i|you|we|they|it|don|doesn|can|won|shouldn|isn|aren|what|that|there|who|where|how)'(m|ve|d|t|s|re|ll)\b/gi, "$1$2").replace(/\s+/g, " ");
  // "Do you know how to dance" may well be about her.
  if (tools && /^\W*(?:\w+\W+){0,3}do you know how to\b/i.test(flat)) return "";
  // "Now what do I need to buy for that, put it on my list" asks for two things, and the tools know how to part them.
  if (tools && /, ?(?:(?:and|then|also|please) )*(?:put|add|set|remind|send|write|make|open|show|play|save|email|text|call|print|read|start)\b/i.test(flat)) return "";
  let said = flat.replace(/[\s.!?]+$/, ""), wrapped = false, idle = false;
  for (let round = 0; round < 8; round++) {
    const before = said; said = said.replace(BEFORE, ""); const ask = said.replace(IDLE_BEFORE, ""); if (ask !== said) { said = ask; idle = true; }
    const open = said.replace(tools ? ROUND_ASKING : ROUND, ""); if (open !== said) { said = open; wrapped = true; }
    if (said === before) break;
  }
  for (let round = 0; round < 2; round++) { const ask = said.replace(IDLE_AFTER, ""); if (ask === said) break; said = ask; idle = true; }
  // "What was that again" asks for the same words once more.
  for (let round = 0; round < 3 && !(tools && /^(?:can|could|would|will) you\b/i.test(said)); round++) { const cut = said.replace(AFTER, ""), again = /again$/i.test(said); if (again && !new RegExp(tools ? `^${WH}\\b` : `^(?:${WH}|is|are|do|does)\\b`, "i").test(cut) || again && /^(?:what|who|where|how)(?:s| is| was| were| did you say)? (?:that|it|this)(?: one)?$/i.test(cut)) break; said = cut; }
  // "What's the best way to cook rice", "I need to learn how to cook rice", "can you help me cook rice".
  const way = !tools && /^(?:(?:whats|what is|whats) (?:the |a )?(?:best|easiest|right|fastest|quickest|proper|correct|good|safest|cheapest) way (?:to|for me to)|(?:i|we) (?:just |really )?(?:need|want|have|would like|d like) to (?:learn|know|figure out) how to|(?:can|could|would) you (?:please )?(?:help me(?: to)?|show me how to|teach me (?:how )?to)|(?:show|teach) me how to|i need help (?:to|with)|how (?:can|would|should|could) (?:i|we|you|one|someone) (?:best |even |properly )?|how do (?:you|we|people) (?:best |even |properly )?|how do (?:i|we) (?:best|even|properly|actually)) ?(\S.*)$/i.exec(said);
  if (way) said = `how do I ${way[1]}`; else { const right = turned(said, wrapped, tools); if (right) said = right; }
  // "And in London, do you know?" goes on from the line before.
  if (!wrapped && !ASKED.test(said) && /^(?:and|or|but) /i.test(flat) && AFTER.test(flat.replace(/[\s.!?]+$/, "")) && flat.split(" ").length < 10) return `${flat.replace(/[\s.!?]+$/, "").replace(AFTER, "")}?`;
  if (!said || !ASKED.test(said) && !wrapped || said.split(" ").length < 2 || tools && !STANDS.test(said)) return "";
  // What is in the short forms goes back to how it is written, so that every reader knows it.
  const written = said.replace(/^(what|who|where|how)s\b/i, "$1's").replace(/\b(don|doesn|can|won|shouldn|isn|aren)t\b/gi, "$1't").replace(/\bim\b/gi, "I'm").replace(/\bi\b/g, "I");
const same = text => text.toLowerCase().replace(/['’?.!]/g, "").trim();
  // The tools get a question mark only where the owner set one, as with every other sentence.
  return same(written) === same(flat) ? "" : `${written}${end || (!tools && ASKED.test(written) ? "?" : "")}`;
}

// ANYWAY-1: "anyway, what should I do" and "quick question, should I send a thank you note" had lost two thirds of her own answers, in this
// line and in those behind it (2027-01-01). "Right", "cool" and "thanks" go only before a comma or a new beginning: "right side of my face".
const LEAD = /^(?:(?:(?:so |ok |oh )?(?:anyways?|by the way|btw|speaking of which)|(?:(?:just )?(?:a |one |i have a |ive got a |i've got a )?(?:quick|random|weird|silly|stupid|dumb|serious|another|last|one more|one last) (?:question|thing)|another question|one question)(?: for you)?|(?:i was |im |i'm )?just (?:wondering|curious)|i was wondering|(?:real|really) quick|ugh+|wow|(?:right|cool|great|nice|perfect|awesome|got it|gotcha|makes sense|good to know|fair enough|thanks|thank you|okay cool|ok cool)(?=[,.!:;-]|\s+(?:so|and|but|then|now|anyway|how|what|whats|what's|when|where|why|who|which|can|could|should|would|do|does|did|is|are|i|i'm|im|i've|ive|we|my|he|she|they|it|its|it's)\b)|um+|uh+|uhm|er+m?|hm+|like|well|so|ok|okay|alright|oh|yeah|yes|yep|and|but|also|now|i mean|you know|actually|honestly|to be honest|basically|athena|hey|hi|hello|good (?:morning|afternoon|evening|night)|sorry|wait|look|listen|no wait|please|(?:please )?help(?: me)?|i need help|(?:can|could) you (?:please )?help me)(?:[,.…:;!?-]+\s*|\s+))+(?=\S)/i;
// "I think my mom is being abused" has an answer of its own, and "I think it was an accident" has none: both ways are tried.
const THINK = /^(?:i think|i guess|i feel like|i dont know|i don't know)(?:[,.…:;!?-]+\s*|\s+)(?=\S)/i;
const TRAIL = /(?:[\s,.…]+(?:honestly|to be honest|you know|ya know|athena|i guess|i think|i mean|actually|though|or something|or whatever|or what|exactly|(?<!\b(?:not|thats|that's|but) )anyways?|by the way|btw|right now|at the moment|(?<!\b(?:since|by|until|till|from|what|and|right|even|back|but|for|just|now|every|how|so|up|okay|ok|is|are|was|better|than) )(?:then|now)|like|so yeah|so|um+|uh+))+[\s.!?]*$/i;
// Fear and asking for help stand beside the worst sentences, and hid them: "I cut myself last night, I don't know what to do".
const HELP = /[\s,.!?…-]+(?:(?:and|so|but) )?(?:what (?:should|do|can) (?:i|we) do(?: now)?|now what|i (?:really |just )?(?:dont|don't|do not) know what (?:to do|i should do|to say)(?: anymore| about it)?|(?:im|i'm|i am) (?:so |really |very |just |kind of |a little )*(?:scared|worried|afraid|terrified|freaking out|nervous|panicking)(?: (?:right )?now)?|(?:please |can you |could you )?help(?: me)?(?: please)?|please|is that (?:bad|ok|okay|normal|dangerous|serious)|(?:and )?how are you(?: doing)?(?: today)?|how about you|(?:and )?you|thanks|thank you)[\s.!?]*$/i;
// WORDS-AROUND-1: "my dad turns 60 in March and I have no idea what to do" had no answer and "my dad turns 60" had one. Of 715 first lines of the
// everyday talks a third to a half was lost when people said around them what people say (2027-01-02, rig/details/r89/tails.mjs). Read only after the
// line as it was said found nothing. How long something lasts stays where a body is meant: "I've had a headache for two weeks".
const IT = "(?:it|this|that|him|her|them|all this|all of this)", SO_MUCH = "(?:(?:so|really|very|just|kind of|kinda|totally|completely|a little|all) )*";
const LEAD_IN = new RegExp(`^(?:(?:(?:i(?: have|ve got|'ve got| got| am having|m having|'m having)?|ive got|theres|there's|there is|we have|we've got) (?:a |an |this |some |one )?(?:(?:little|small|big|bit of an?|huge|weird|serious|real|kind of an?) )*(?:problem|problems|issue|situation|dilemma)(?: (?:with|at) (?:home|work))?|(?:i )?(?:(?:really|just|kind of|kinda) )?(?:need|could use|want) (?:some |your |a little |a bit of )?(?:advice|help|opinion)(?: (?:with something|on something|here|please))?|(?:so )?(?:my|the|our) (?:thing|problem|issue|deal|situation|question|trouble) is(?: that)?|here(?:'s| is|s) (?:the|my) (?:thing|deal|situation|problem|issue)|(?:its|it's|it is) just(?: that)?|(?:i'm|im|i am) ${SO_MUCH}(?:stressed(?: out)?|frustrated|annoyed|upset|mad|angry|confused|lost|overwhelmed|worried|embarrassed|torn|sad)(?=[,.:;!-])|(?:i )?(?:really |just |honestly )?(?:dont|don't|do not) know (?:what to do|what i should do|who to ask|where to start)(?: anymore)?|(?:i )?(?:have )?no (?:idea|clue) what to do|(?:you (?:wont|won't|will not) believe|guess) (?:this|it|what)(?: (?:one|happened))?|apparently|lately|recently|for (?:some|whatever) reason|long story short|(?:it )?turns out(?: that)?|not gonna lie|ngl|tbh|idk|seriously|literally|no (?:joke|lie|kidding|cap)|for real(?: though)?|i swear(?: to god)?|(?:i'm|im|i am) not (?:even )?(?:kidding|joking|lying)|omg|oh my (?:god|gosh|goodness)|(?:oh |aw )?(?:man|boy|dude|girl|bro|geez|jeez|gosh|damn|dang)|can (?:i|we) (?:just )?(?:vent|talk|rant|ask you something|tell you something|get your advice)(?: for a (?:sec|second|minute|bit))?|(?:do )?you (?:have|got) a (?:minute|second|sec|moment)|(?:i )?(?:just )?(?:want|wanted|need|have) to (?:tell you|say)(?: (?:that|something))?|maybe you can help(?: me)?)(?:[,.…:;!?-]+\\s*|\\s+))+(?=\\S)`, "i");
const TRAIL_ON = new RegExp(`[\\s,.!?…:;-]+(?:(?:(?:and|so|but|because|cause) )?(?:(?:(?:now|honestly|at this point) )?(?:i|we) (?:really |just |still |honestly |seriously )*(?:(?:have|got|have got) no (?:idea|clue)|(?:dont|don't|do not) (?:even )?know|(?:cant|can't) figure out|(?:am|m) not sure) (?:what to do|what i should do|what to say|what else to do|how to (?:handle|deal with|fix|stop|help|approach|solve|say) ${IT}|how to react|why|where to (?:start|begin))(?: (?:with|about|to) ${IT})?(?: (?:anymore|any more|now|next))?|(?:its|it's|it is|thats|that's) ${SO_MUCH}(?:bothering me|bugging me|driving me (?:crazy|nuts|insane|up the wall)|stressing me out|getting (?:to me|on my nerves|old)|hurt(?:s|ing) my feelings|break(?:s|ing) my heart|mak(?:es|ing) me (?:so |really |feel )*(?:sad|mad|angry|crazy|upset|bad|nuts)|annoying|frustrating|embarrassing|exhausting|hard|a lot|stressful)|(?:i'm|im|i am) ${SO_MUCH}(?:(?:tired|sick|fed up|done|over) ?(?:of|with|by)? ${IT}|going (?:crazy|nuts|insane)|losing my mind|stressed(?: out)?(?: about ${IT})?|worried(?: about ${IT})?|lost|stuck|confused|frustrated|annoyed|embarrassed|overwhelmed)|i ${SO_MUCH}(?:hate ${IT}|feel ${SO_MUCH}(?:bad|terrible|awful|guilty|stupid|dumb|lost)(?: about ${IT})?)|(?:i|we) (?:really |just |kind of )?(?:need|could use|want) (?:some |your |a little )?(?:advice|help|tips|ideas))|what would you (?:do|say|suggest|recommend)(?: if (?:you were me|it was you|that was you))?|how (?:do|should|can|would) (?:i|we|you) (?:even )?(?:deal with|handle|fix|approach|solve|react to) ${IT}|(?:do you have |got |have you got |you got )?(?:any|some) (?:good )?(?:advice|ideas|tips|suggestions|thoughts)(?: (?:for me|on (?:this|that)))?|(?:your )?thoughts|(?:that|it|any(?:thing| help| ideas?| advice| tips)?) (?:would|will|'d) be (?:great|nice|good|lovely|awesome|amazing|appreciated|wonderful)|what do you think|(?:can|could) you (?:please )?(?:help|give me (?:some )?advice)(?: me)?(?: (?:out|with (?:this|that|it)))?|no (?:joke|lie|cap|kidding)|i swear(?: to god)?|for real(?: though)?|(?:i'm|im) not (?:even )?(?:kidding|joking)|(?:if )?(?:that|this) makes (?:any )?sense|(?:if )?you know what i mean|if you know what i mean|(?:lol|lmao|haha+|ha|smh|ugh+|omg|tbh|ngl|fml|idk|sigh|sadly|unfortunately))[\\s.!?]*$`, "i");
const SPAN = "(?:(?:like|about|almost|over|maybe|around|at least) )?(?:(?:the (?:last|past) )?(?:\\d+|an?|one|two|three|four|five|six|a few|a couple(?: of)?|several|many) )?(?:days?|weeks?|months?|years?|a while|ages|forever|so long|a long time)", DAY = "(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)", MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december|(?:the )?(?:spring|summer|fall|autumn|winter))";
const TRAIL_TIME = new RegExp(`[\\s,]+(?:(?:just )?(?:for|going on) ${SPAN}(?: now| already)*|(?:ever )?since (?:last (?:week|month|year|night|summer|winter|${DAY})|${DAY}|${MONTH}|yesterday|this (?:morning|week)|christmas|thanksgiving|${SPAN} ago|then)|(?:this (?:week|month|year|weekend)|today|tonight)|(?<!\\bborn )in (?:early |late )?${MONTH}|(?:next|in a|in two|in three|in a few) (?:weeks?|months?|days)|on ${DAY}|these days|nowadays|lately|recently|all of a sudden|out of nowhere|as usual)[\\s.!?]*$`, "i");
const BODY = /\b(?:hurt\w*|pain\w*|ach(?:e|es|ing|y)|\w+aches?|sore|\w*bleed\w*|blood\w*|fever\w*|temperature|cough\w*|rash\w*|itch\w*|swoll\w*|swell\w*|dizzy|faint\w*|numb|tingl\w*|vomit\w*|throw(?:s|ing)? up|threw up|puk\w*|diarrhea|constipat\w*|poop\w*|pee(?:s|ing|d)?|lump|mole|breath\w*|chest|heart|stroke|seizures?|pregnan\w*|period|medicine|pills?|dose|burn\w*|infect\w*|sick|ill|flu|weak|drunk|drink\w*|eat(?:s|en|ing)?|ate|sleep\w*|fell|fall(?:s|en)?|hit|hits|kill\w*|die[sd]?|dying|dead|died|cut|cutting|alone|hopeless|cry\w*|cries)\b/i;
// Lists of such wordings never end, so a clause in front or behind made only of words that name nothing goes too: "not sure if you can help but",
// "it's been going on for a while and it sucks". What could be a danger, a person, a wish or a question of its own isn't in the list.
const NAMES_NOTHING = new Set(`a an the i im ive id you your youre we were weve it its this that thats these those there theres here heres what whats how hows why who is isnt are arent am was wasnt were be been being do dont does doesnt did didnt done
have havent has hasnt had got gotten get gets getting going goes go gonna can cant could couldnt would wouldnt should will wont might may must let lets to of in on at for from with without about if whether or and but so because cause cuz since than then as like
not no never ever always just only even still already really very too also again all any some something anything nothing everything someone anyone one thing things stuff way kind kinda sort sorta lot little bit much more less most maybe probably actually honestly seriously literally basically definitely obviously
ok okay well yeah yes hey hi oh um uh hmm ugh wow omg lol haha tbh ngl idk smh please thanks sorry athena man dude gosh god goodness jeez geez
need needs want wanted wanna know knew think thought thinking guess mean means feel feels feeling felt sound sounds seem seems believe swear wonder wondering understand figure hope wish ask asking asked talk talking tell you vent hear heard listen deal dealing handle happen happens happened happening help helps advice opinion idea ideas clue tips thoughts
problem problems issue issues situation question trouble story mess nightmare joke deal point end wits
long short rough hard tough bad worse worst big huge small weird strange silly stupid dumb crazy insane nuts ridiculous embarrassing awkward annoying annoyed frustrating frustrated stressful stressed stressing exhausting upset upsetting mad angry pissed sad confused confusing lost stuck torn worried bothering bothers bugging bugs driving drives makes making made me my myself sucks suck hate hates unfair fair normal sure right wrong true real serious quick random honest tired sick fed up out down
day days week weeks month months year years time times while today tonight yesterday morning evening night lately recently now later monday tuesday wednesday thursday friday saturday sunday weekend every each once twice long ago last next ages forever`.split(/\s+/));
const SUBJECT = /^(?:my|our|i|im|ive|we|were|weve|the|theres|there|he|hes|she|shes|they|theyre|its|it|this|someone|somebody|nobody|everyone|people|one|a|an|his|her)$/, JOINS = /^(?:and|but|so|because|cause|cuz|or|since)$/, GOES_ON = /^(?:i|im|ive|its|it|this|thats|that|what|whats|how|hows|now|honestly|we|you|any|not|just|for|there|theres|then|seriously|idk|really|why|is|am|can|do|all)$/, OPENS = /^(?:that|because|cause|cuz|but|believe|swear|so|and|when|like|think|thought|you|feel)$/;
/** The line without a clause in front and behind that names nothing. @param {string} text @returns {string} */
function withoutNothing(text) {
  const words = text.split(/\s+/), plain = words.map(word => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")), ends = words.map(word => /[,.:;!?…)-]$/.test(word)), empty = word => !word || NAMES_NOTHING.has(word);
  let from = 0, to = words.length;
  for (let i = 1; i < words.length - 2 && empty(plain[i - 1]); i++) if ((ends[i - 1] || OPENS.test(plain[i - 1]) && !(plain[i - 1] === "like" && /^(?:sounds?|looks?|smells?|tastes?)$/.test(plain[i - 2]))) && SUBJECT.test(plain[i])) from = i;
  for (let i = words.length - 1; i > from + 2 && empty(plain[i]); i--) if (ends[i - 1] || JOINS.test(plain[i]) && i + 1 < words.length && GOES_ON.test(plain[i + 1]) || /^(?:lol|lmao|smh|ugh|haha|idk|ngl|tbh)$/.test(plain[i])) to = i;
  // "What is that" at the end is a question about what was named.
  if (to < words.length && /^(?:and |so |but )?(?:whats|what is|what are|who is|whos|what was) (?:that|this|it|those|they|these)$/.test(plain.slice(to).join(" "))) to = words.length;
  const left = plain.slice(from, to); return (from || to < words.length) && left.length > 2 && left.some(word => !empty(word)) ? words.slice(from, to).join(" ").replace(/[\s,.:;!?-]+$/, "") : text;
}
/**
 * A-LINE-SAID-1: "yeah, well, it was an accident" after "I cut myself" is "it was an accident". A line without the small words, the small
 * talk and the call for help around it. "No" stays, and so does a line that is nothing else.
 * @param {string} text @returns {string[]} none or a few ways to read it, never the line as it was
 */
export function bareLines(text) {
  const whole = String(text ?? "").trim(); if (!whole || whole.length > 300 || /\n/.test(whole)) return [];
  // "I can't do this anymore lol": without the "lol" it is another sentence, so nobody guesses.
  if (/\b(?:do|take) (?:this|it|that) any ?more\b.*\b(?:lol|lmao|haha+)\b/i.test(whole)) return [];
  const keep = (next, last) => /\p{L}.*\s.*\p{L}|\d/u.test(next) || next.length > 3 ? next : last;
  const without = (cuts, line = whole) => { let said = line; for (let round = 0; round < 4; round++) { const before = said; for (const cut of cuts) said = keep(said.replace(cut, ""), said); if (said === before) break; } return said.replace(/[\s.!]+$/, "") || said; };
  // "What should I wear today" asks about today.
  const timed = BODY.test(whole) || /^(?:\W*(?:so|and|but|ok|okay|hey|athena)\b\W*)*(?:what|when|where|who|which|is|are|will|do|does|should|can|could)\b.*\b(?:today|tonight|this (?:week|weekend|month|year)|(?:next|in an?|in two|in three|in a few) \w+|on \w+day)[\s.!?]*$/i.test(whole);
  const around = [LEAD_IN, LEAD, PLACED, TRAIL_ON, TRAIL, HELP];
  return [...new Set([without([LEAD, PLACED, TRAIL, HELP]), without([LEAD, PLACED, THINK, TRAIL, HELP]), without(around), ...(timed ? [] : [without([...around, TRAIL_TIME])]), ...[without(around)].map(withoutNothing), ...(timed ? [] : [without([...around, TRAIL_TIME])].map(withoutNothing).map(line => without([TRAIL_TIME], line)))])].filter(said => said !== whole);
}
// "My boss yelled at me yesterday" is a story of yesterday: an answer about people fits, steps for right now don't.
const TRAIL_PAST = new RegExp(`[\\s,]+(?:(?:just |late |early |earlier )?(?:this (?:morning|afternoon)|yesterday(?: (?:morning|afternoon|evening|night))?|last (?:night|week|weekend|${DAY})|the other (?:day|night)|(?:(?:like|about|maybe) )?(?:an?|one|two|three|four|five|a few|a couple(?: of)?|\\d+) (?:hours?|days?|weeks?) ago|earlier(?: today)?))[\\s.!?]*$`, "i");
/** The line without the day it happened, or "" when none stands there, or where a body is meant. @param {string} text @returns {string} */
export function withoutDay(text) {
  const whole = String(text ?? "").trim(); if (!whole || whole.length > 300 || BODY.test(whole)) return "";
  const line = bareLines(whole).at(-1) ?? whole, left = line.replace(TRAIL_PAST, ""); return left !== line && left.split(/\s+/).length > 2 ? left : "";
}
/** The shorter of them, or the line itself. */
export const bareLine = text => bareLines(text).at(-1) ?? String(text ?? "").trim();

// USUAL-WORDS-1: "my toilet won't stop running" had an answer and "my toilet will not stop running" had none; "I'm bleeding and it will not
// stop" had gone to her small model (2027-01-02). A line that found nothing is read once more with the everyday words in it.
const TYPED = [
  // "Is mayonnaise egg-free": written with a hyphen it found nothing.
  [/\b(egg|nut|peanut|milk|dairy|gluten|wheat|soy|fish|sesame|sugar|meat|lactose)-free\b/gi, "$1 free"],
  [/(?<![\w.'’-])u(?![\w.'’-]| (?:s|k|turn|boat)\b)/g, "you"], [/(?<![\w.'’-])ur(?![\w.'’-])/g, "your"], [/\b(?:pls|plz)\b/gi, "please"],
], USUAL = [
  [/\bwill not\b/gi, "won't"], [/\bcan ?not\b/gi, "can't"], [/\b(do|does|did|is|are|was|were|has|have|had|would|could|should) not\b(?! only\b)/gi, "$1n't"], [/\bI am\b/gi, "I'm"],
  [/\b(?:wanna)\b/gi, "want to"], [/\b(?:gonna)\b/gi, "going to"], [/\bgotta\b/gi, "have to"], [/\b(?:cuz|cos|coz|bc)\b(?! of\b)/gi, "because"],
  [/\b(mum|mother|mama|momma)(s?)\b(?![- ]in[- ]law|['’]?s? day|[- ](?:board|nature|tongue|to be)|\w)/gi, "mom$2"], [/\b(?:father)(s?)\b(?![- ]in[- ]law|['’]?s? day|[- ](?:christmas|to be)|\w)/gi, "dad$1"],
  [/\bsomebody\b/gi, "someone"], [/\banybody\b/gi, "anyone"], [/\bno one\b/gi, "nobody"], [/\beverybody\b/gi, "everyone"],
  [/\b(?:restroom|washroom|lavatory)\b/gi, "bathroom"], [/\b(?:cell ?|mobile ?|smart)phone\b/gi, "phone"], [/\btelevision\b/gi, "TV"], [/\brefrigerator\b/gi, "fridge"],
  [/\b(my|our|his|her|their) place\b(?! (?:in|at|on|of|as|to)\b)/gi, "$1 house"], [/\b(buy|buying|bought|afford|renting out|own|sell|selling) (a|our|my)((?: \w+)?) place\b/gi, "$1 $2$3 house"], [/\b(leave|left|in|to) the place$/gi, "$1 the house"], [/\b(the )?place (?=is on fire|is burning|smells? (?:like|of) (?:gas|smoke|rotten))/gi, "the house "],
  [/\b(my|our) little boy\b/gi, "$1 son"], [/\b(my|our) little girl\b/gi, "$1 daughter"], [/\b(my|our|the|a|her|his|their) newborn\b(?! (?:baby|son|daughter|boy|girl|kittens?|pupp\w+|calf|foal))/gi, "$1 baby"], [/\bnewborn (?=son|daughter|baby)/gi, ""],
  [/\bpuppy\b(?! (?:love|eyes|mill|bowl))/gi, "dog"], [/\bkitten\b(?! heels?)/gi, "cat"], [/\bchildren\b(?!['’]?s\b)/gi, "kids"],
  [/\b(my|a|the)((?: best| old| good| close)?) (?:buddy|pal)\b/gi, "$1$2 friend"], [/\bmy manager\b/gi, "my boss"], [/\b(my|the|a|see a) dr\b(?!\.? [A-Z])\.?/g, "$1 doctor"],
  [/\bis hurting\b(?! (?:me|him|her|us|them|my|his|our|people|you)\b)/gi, "hurts"], [/\bthis evening\b/gi, "tonight"], [/\bexhausted\b/gi, "tired"], [/\bmy (?:truck|van|suv)\b/gi, "my car"],
  [/^((?:and |so |ok |okay |when |how (?:often|long|much) |what (?:time|temperature|temp|age) |at what age )?)do (?:i|we) (?:need|have) to\b/gi, "$1should i"],
  [/\b(?:super|extremely|incredibly|insanely|crazy|terribly)(?= (?:fast|slow|hot|cold|tired|sad|bad|sick|sore|loud|high|low|itchy|scared|stressed|nervous|lonely|angry|mad|hungry|dizzy|weak|hard)\b)/gi, "really"],
];
/** @param {string} text @returns {string} the line in the words her readers know, or "" when it stays as it is. A text about words stays too. */
export function usualWords(text) {
  const whole = String(text ?? "").trim(); if (!whole || whole.length > 300 || /["“„«\n]/.test(whole)) return "";
  let said = whole; for (const [from, to] of TYPED) said = said.replace(from, to);
  if (!/\b(?:spell\w*|mean(?:s|ing)?|translate|synonyms?|rhymes?|difference|grammar|contraction|pronounce|say|word)\b/i.test(whole)) for (const [from, to] of USUAL) said = said.replace(from, to);
  return said === whole ? "" : said;
}
