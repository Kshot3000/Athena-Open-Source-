/**
 * BARE-QUESTION-1: aloud, a question comes wrapped: "okay so, how do I cook rice", "do you know if eggs are bad", "I have a question.
 * What's 15% of 80?", "I was wondering how long corn takes". Asked that way a third of what she answers at once went to her model instead
 * (2027-01-01: 288 questions, 29 ways to say each). This gives the question on its own, for the fixed answers only, and only after the
 * words as they were said found none. The chat and her model keep what was said. Fixed rules, no model.
 */
const WH = "(?:what|whats|which|who|whos|when|where|wheres|why|how|hows)", AUX = "(?:is|are|am|was|were|do|does|did|can|could|should|would|will|has|have|had|might|must)";
// Each may stand before the next: "um, hey Athena, quick question, do you know".
const SMALL = "(?:um+|uh+|uhm+|er+m?|hm+|like|well|so|ok|okay|alright|all right|now|and|but|oh|hey|hi|hello|yo|please|athena|also|thanks|thank you|right|yeah|yes|sure|cool|great|nice|sorry|wait|actually|anyway|anyways|listen|then|maybe|just curious|out of curiosity|one more thing|one more question|another question|last question|next question|(?:a )?(?:quick|random|weird|silly|stupid|dumb|serious|honest) question|this (?:is|may be|might be) a (?:dumb|stupid|silly|weird|random) question|(?:i(?:ve)?(?: have| got)?|i have) (?:a|one|another|one more) (?:quick |small |little |random |weird |stupid |dumb |silly )?question(?: for you)?|(?:let me|can i|could i|may i|i want to|i wanna) ask you (?:something|a (?:quick )?question)|my question is|what i want to know is|help me out)";
const WRAP = "(?:(?:i was|im|i am|ive been|i) (?:just |always |kind of |kinda )?(?:wondering|wonder|curious)(?: about)?|(?:can|could|would|will) (?:you|u) (?:please |maybe |quickly |just )?(?:tell me|remind me|explain(?: to me)?|explain me|let me know|look up)|(?:please )?(?:tell|remind) me|(?:do )?(?:you|u) (?:happen to )?know|(?:do )?you (?:have )?any idea|any idea|(?:do you )?remember|(?:i|we) (?:just |really |also )?(?:want|wanted|need|would like|d like)(?:ed)? to (?:know|find out|ask(?: you)?)|id like to (?:know|ask(?: you)?)|(?:i|we) (?:really |honestly |still )?(?:dont|do not) (?:know|remember|understand|get)|(?:i have|ive got|i got) no (?:idea|clue)|(?:im|i am|were) not sure|(?:i|we) (?:cant|can never|never) (?:remember|figure out)|i (?:forgot|forget|always forget)|trying to (?:figure out|remember)|im trying to (?:figure out|remember))";
// What only asks may be read by every tool; "I don't know" and "I wonder" say something of their own, and "remind me" and "do you remember" are for her notes.
const ASKING = "(?:(?:i was|im|i am|ive been) (?:just )?(?:wondering|curious)(?: about)?|(?:can|could|would|will) (?:you|u) (?:please |maybe |quickly |just )?(?:tell me|explain(?: to me)?|let me know)|(?:please )?tell me|do (?:you|u) (?:happen to )?know|(?:do )?you have any idea|any idea|(?:i|we) (?:just |really )?(?:want|wanted|need|would like|d like) to know|id like to know)";
const TAIL = "(?:do you know|you know|ya know|if you know|(?<!\\b(?:update|up|open|close|quit|call|about|with|restart|install|uninstall|ask|delete|remove|use|using|is|are|does|to|on|in|for|made|of|get|stop|like|move|than) )athena|please|real quick|really quick|quickly|again|by any chance|for me|exactly|thanks|thank you|though|anyway|by the way|or what|or something|any idea|do you have any idea|i forgot|i cant remember|just curious|just wondering|im curious|i wonder)";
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
  const asks = /^(what(?: kind of \w+| (?:time|size|temperature|day(?: of the \w+)?|date|year|month|color|number|age|language|country|state|season))?|which \w+|who|when|where|why|how(?: (?:(?:much|many)(?: (?!(?:is|are|do|does|did|should|can|could|would|will|it|the|a|i|you|we) )[\w-]+)?|long|often|far|old|big|tall|high|deep|hot|cold|warm|windy|rainy|humid|strong|expensive|busy|healthy|dangerous|wide|thick|loud|hard|bright|likely|fast|heavy|late|early|soon|bad|good|safe)(?: away| off)?)?) (.+)$/i.exec(said); if (!asks) return "";
  // "What day is it", "what day of the week was July 4": a question already.
  const [, word, rest] = asks; if (new RegExp(`^(?:${AUX}|to)\\b`, "i").test(rest) || /^wh|many|much/i.test(word) && new RegExp(`^(?!(?:the|a|an|my|your|it|this|that|i|you|we|they|he|she)\\b)[\\w-]+(?: (?!(?:the|a|an|my|your|it|this|that|i|you|we|they|he|she)\\b)[\\w-]+| of the \\w+){0,2} (?:${AUX}) \\S`, "i").test(rest) || /^(?:until|till|before|after|since)\b/i.test(rest)) return "";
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
  let said = flat.replace(/[\s.!?]+$/, ""), wrapped = false;
  for (let round = 0; round < 8; round++) {
    const before = said; said = said.replace(BEFORE, "");
    const open = said.replace(tools ? ROUND_ASKING : ROUND, ""); if (open !== said) { said = open; wrapped = true; }
    if (said === before) break;
  }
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
