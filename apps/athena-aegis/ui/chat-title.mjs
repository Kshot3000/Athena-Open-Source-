// CHAT-TITLE-1: the name a chat gets under Recent chats.
//
// It comes from the owner's own words, by rules, at once and on this device.
// The model is not asked: it holds one conversation at a time, and naming a
// chat would push the open one out of its memory and slow the next answer.
// "can you please help me plan a trip to denver" becomes "Trip to Denver".
import { RegExp } from "./kept-pattern.mjs";

const LONGEST = 38;
const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
/** Slicing by UTF-16 code units can land between the halves of a surrogate
 *  pair. Drop the half character that would be left behind. */
export function wholeCharacters(text) {
  const last = text.charCodeAt(text.length - 1);
  return last >= 0xD800 && last <= 0xDBFF ? text.slice(0, -1) : text;
}

const DANGLING = /(?: (?:an?|the|and|or|of|to|for|in|on|with|at|by|from|my|is|then|this|that|und|der|die|das|et|le|la|les|de|y|el|il))+$/iu;
/** At most 38 characters, ending between two words. */
function short(text) {
  if (text.length <= LONGEST) return text;
  const cut = wholeCharacters(text.slice(0, LONGEST));
  // Between two words, unless that would leave almost nothing.
  const words = /\s/.test(text[LONGEST]) ? cut : cut.slice(0, cut.lastIndexOf(" ") + 1);
  if (words.length <= 20) return cut + "…";
  const tidy = words.replace(/[\s,;:.–-]+$/u, "");
  const whole = tidy.replace(DANGLING, "").replace(/[\s,;:.–-]+$/u, "");
  return (whole.length > 12 ? whole : tidy) + "…";
}

// Names a person types in small letters. Only names that are nothing else in
// English: "turkey", "polish", "nice" and "may" stay as they were written.
const NAMES = new Map(("I I'm I'd I'll I've Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February April June July September October November December "
  + "Christmas Thanksgiving Halloween Easter English Spanish French German Italian Portuguese Japanese Chinese Korean Russian Arabic Greek Latin Mexican Canadian American European Irish "
  + "America Europe Africa Asia Antarctica Canada Mexico Brazil Argentina England Scotland Ireland France Germany Spain Italy Portugal Switzerland Austria Belgium Netherlands Norway Sweden Denmark Finland Iceland Poland Greece Egypt Morocco Kenya Israel India China Japan Korea Thailand Vietnam Indonesia Australia Russia Ukraine "
  + "Alabama Alaska Arizona Arkansas California Colorado Connecticut Delaware Florida Georgia Hawaii Idaho Illinois Indiana Iowa Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana Nebraska Nevada Ohio Oklahoma Oregon Pennsylvania Tennessee Texas Utah Vermont Virginia Wisconsin Wyoming "
  + "Atlanta Austin Boston Chicago Cincinnati Cleveland Dallas Denver Detroit Houston Indianapolis Memphis Miami Milwaukee Minneapolis Nashville Orlando Philadelphia Phoenix Pittsburgh Sacramento Seattle Tampa Tucson Tulsa London Paris Berlin Rome Madrid Barcelona Amsterdam Vienna Prague Dublin Lisbon Athens Tokyo Kyoto Sydney Toronto Vancouver Moscow "
  + "Venus Jupiter Saturn Uranus Neptune Athena Olympus Google YouTube iPhone iPad Android Bitcoin Netflix Walmart Costco Python JavaScript WhatsApp Facebook Instagram NASA NFL NBA MLB NHL USA PDF TV DIY AI GPU CPU CV HTML CSS JSON API SQL SSD USB BBQ").split(" ").map(name => [name.toLowerCase(), name]));
for (const word of ["what's", "that's", "don't", "can't", "won't", "didn't", "doesn't", "isn't", "wasn't", "couldn't", "I'm", "I've"]) NAMES.set(word.toLowerCase().replace("'", ""), word);
const PAIRS = [["New York", "Los Angeles", "San Francisco", "San Diego", "San Antonio", "Las Vegas", "New Orleans", "New Jersey", "New Mexico", "New Zealand", "North Carolina", "South Carolina", "North Dakota", "South Dakota", "West Virginia", "Rhode Island", "Fort Worth", "Kansas City", "Salt Lake City", "United States", "United Kingdom", "South Korea", "South Africa", "Costa Rica", "Hong Kong", "Grand Canyon", "New Year", "Black Friday", "Super Bowl"]
  .map(name => name.replace(/ /g, "\\s")).join("|")].map(names => new RegExp(`\\b(?:${names})\\b`, "gi"))[0];
const ENGLISH = /\b(?:hi|hey|hello|the|my|is|are|what|whats|how|for|and|of|with|you|about|this|that|make|get|find|best|trip|to|we|we're|were|i|i'm|im|write|plan|buy|fix)\b/i;
/** Names in small letters get their capital, in a text that is English or `known` to be. */
export function properNames(text, known = false) {
  if (!known && !ENGLISH.test(text)) return text;
  return text.replace(PAIRS, name => name.toLowerCase().replace(/(^|\s)\p{L}/gu, letter => letter.toUpperCase()))
    .replace(/(?<![\p{L}\p{N}.@/_-])[a-z]+(?:['’][a-z]+)?(?![\p{L}\p{N}@/_-]|\.\p{L})/gu, word => {
      const [stem, ending = ""] = word.split(/(?=['’]s$)/);
      return NAMES.has(word.replace("’", "'")) ? NAMES.get(word.replace("’", "'")) : NAMES.has(stem) ? NAMES.get(stem) + ending : word;
    });
}
export const capital = text => /^\p{Ll}+(?:\p{Lu}|\.\p{L})/u.test(text) ? text : text.replace(/^(["'“‘(¿¡]?)(\p{Ll})/u, (all, mark, letter) => mark + letter.toUpperCase());

// What people put in front of what they want. Each is taken off in turn.
const OPENINGS = [
  /^(?:hey|hi|hello|yo|hallo|hola|bonjour|salut|ciao|olá|oi)(?:(?: there)?,? athena| there)?[,.!]+\s*(?=\S)/iu,
  /^(?:(?:hey|hi|hello|yo|ok|okay|hallo|hola|bonjour|ciao|olá),? )?athena[ ,.!:]+(?=\S)/iu,
  /^(?:hey|hi|hello|yo|ok|okay|so|um+|uh+|and|now|well) (?=(?:can|could|would|will|what|whats|who|how|where|when|why|please|i|tell|show|give|do|is|are|let)\b)/i,
  /^(?:good (?:morning|afternoon|evening)|ok|okay|so|well|now|alright|also)[,.!]+ (?=\S)/i,
  /^(?:can|could|would|will) (?:you|u) (?:please |pls |kindly |maybe |just )?(?=\S)/i,
  /^(?:please|pls|just|go ahead and|let(?:'|’)?s) (?=\S)/i,
  /^i(?:(?:'|’)?d| would) (?:like|love) (?:you )?to (?=\S)/i,
  /^i (?:want|need)(?: you)? to (?=\S)/i,
  /^i(?:'|’)?m (?:trying|looking|hoping|planning) to (?=\S)/i,
  /^i(?:'|’)?m looking for (?=\S)/i,
  /^i (?:have|got|had) (?:a|another|one) (?:quick |small )?question (?:about|on|regarding|for you:?) (?=\S)/i,
  /^(?:i need (?:some |your )?help|(?:can i get|give me) (?:some )?help|help|help me)(?: me)?(?: to| with| on)? (?=\S)/i,
  /^(?:tell|teach) (?:me|us) (?:more )?(?:about )?(?=\S)/i,
  /^(?:explain|describe)(?: to me)? (?=\S)/i,
  /^(?:give|find) (?:me|us) (?=\S)/i,
  /^show (?:me|us) (?=(?:how|what|where|the|an?|some)\b)/i,
  /^(?:write|draft|create|make|compose|come up with|put together|plan|get)(?: me| us)? (?=(?:an?|some|\d+)\b)/i,
  /^do you know (?=\S)/i,
  // How long the answer should be is not what the chat is about ("In one sentence, why do cats purr?").
  /^(?:in (?:one|two|three|four|five|a few|a couple of|\d+) (?:short |brief |simple |plain )?(?:sentences?|words?|lines?|paragraphs?)(?: or (?:less|fewer|so))?[,:]?|(?:briefly|in short|in brief|in simple (?:words|terms)|in plain (?:words|english))[,:]) (?=\S)/i,
  /^(?:we(?:'|’)?re|we are|i(?:'|’)?m|i am) (?=\p{L}{2,}ing\b)/iu,
  /^having (?=(?:trouble|problems|issues)\b)/i,
  // The other five languages she speaks.
  /^(?:kannst|könntest|würdest) du (?:mir |uns )?(?:bitte )?(?=\S)/iu,
  /^bitte (?=\S)/i,
  /^(?:me |nos )?(?:puedes|podrías|puede) (?:por favor )?(?:decirme |ayudarme (?:a |con )?)?(?=\S)/iu,
  /^por favor,? (?=\S)/i,
  /^(?:(?:est-ce que )?tu (?:peux|pourrais)|peux-tu|pourrais-tu) (?:s(?:'|’)il te pla[iî]t )?(?:m(?:'|’)aider à )?(?=\S)/iu,
  /^(?:puoi|potresti|mi puoi) (?:per favore )?(?:aiutarmi a |dirmi )?(?=\S)/iu,
  /^(?:(?:você |voce )?(?:pode|poderia)) (?:por favor )?(?:me )?(?:ajudar a |dizer )?(?=\S)/iu,
];
// "What is the capital of France?" is about the capital of France. "What is
// this?" and "What's going on?" say nothing without their opening.
const OPEN = "(?!(?:it|this|that|these|those|you|your|my|our|his|her|their|he|she|they|we|i|there|wrong|up|new|next|left|on|better|worse|good|bad|like|called|meant|in|at|for|with|people|everyone|everybody)\\b|\\p{L}+ing\\b)(?![^,;]*\\b(?:at|of|for|like|about|from|worth|mean|called)[?.! ]*$)";
const QUESTIONS = [
  [new RegExp(`^(?:what|who)(?:(?:'|’)?s| is| are| was| were) ${OPEN}(?=\\S)`, "iu"), ""],
  [/^how (?:(?:do|would|should) (?:i|you|we|u)|(?:can|could) (?:i|we)) (?=\S)/i, "how to "],
  [/^(?:was|wer) (?:ist|sind|war) (?:der |die |das |ein |eine )(?=\S)/iu, ""],
  [/^(?:qué|que|quién|quien|cuál|cual) (?:es|son|era|fue) (?:el |la |los |las |un |una )(?=\S)/iu, ""],
  [/^(?:qu(?:'|’)est-ce que (?:c(?:'|’)est (?:que )?)?|c(?:'|’)est quoi |quel(?:le)? est )(?:le |la |les |l(?:'|’)|un |une )(?=\S)/iu, ""],
  [/^(?:che )?cos(?:'|’)?è (?:il |lo |la |i |gli |le |l(?:'|’)|un |una )(?=\S)/iu, ""],
  [/^(?:o que|quem|qual) (?:é|são|foi) (?:o |a |os |as |um |uma )(?=\S)/iu, ""],
];
const ARTICLE = /^(?:the|an?|some|any) (?=\S)/i;
// "Hi", "cancel it": words that name nothing. The next question does.
const SMALL = /^(?:hi|hey|hello|yo|ok|okay|yes|yep|yeah|no|nope|sure|thanks|thank you|thx|cancel|stop|undo|never ?mind|forget it|bye|good (?:morning|afternoon|evening|night)|how are you|how(?:'|’)?s it going|what(?:'|’)?s up|sup|test|testing|help|hallo|guten (?:morgen|tag|abend)|danke|ja|nein|hola|buenos d[ií]as|gracias|s[ií]|bonjour|salut|merci|oui|non|ciao|buongiorno|grazie|olá|oi|bom dia|obrigad[oa]|sim|não)(?: there| athena| it| that| this| today| doing| going| you| so much| again|[ ,.!?])*$/iu;

/** Whether a message says what the chat is about. */
export const names = content => { const text = flat(String(content ?? "").slice(0, 200)); return Boolean(text) && !SMALL.test(text); };

/** The sentence that says what he wants: "I have a puppy. What should he
 *  eat?" is about the food. */
function telling(text) {
  const parts = text.split(/(?<=[.!?])\s+(?=\S)/u);
  if (parts.length < 2) return text;
  const wants = parts.findIndex(part => names(part) && part.length > 7);
  if (wants < 0) return text;
  const asks = parts.findIndex((part, i) => i >= wants && part.endsWith("?") && part.length > 14);
  return asks > wants && /^(?:i|we|my|our|there|it|this|the|he|she|they)\b/i.test(parts[wants]) ? parts[asks] : parts[wants];
}

/** The name of a chat, from what the owner asked in it. */
export function conversationTitle(content) {
  // An address is known by its site. The first words are enough of a long text.
  const whole = properNames(flat(wholeCharacters(String(content ?? "").slice(0, 600))).replace(/https?:\/\/(?:www\.)?([^\s/?#]+)\S*/gi, "$1"));
  const sentence = telling(whole), asked = sentence.replace(/^[¿¡]\s*/u, "");
  let text = asked, was;
  do { was = text; for (const opening of OPENINGS) text = text.replace(opening, ""); } while (text !== was);
  for (const [question, instead] of QUESTIONS) text = text.replace(question, instead);
  // How it should be written is not what it is about.
  text = text.replace(/,? (?:with|using|as|in) (?:a )?(?:(?:tick|check) ?(?:box(?:es)?|list)|bullet points?|bullets)(?=(?:,? (?:please|pls|thanks|thank you))?[.!?]*$)/i, "");
  text = text.replace(/(?:,? (?:please|pls|thanks|thank you|thx|bitte|por favor|s(?:'|’)il te pla[iî]t|per favore))+[.!?]*$/iu, "");
  if (text === asked) text = sentence;
  else text = text.replace(ARTICLE, "").replace(/ for (?:me|us)[.!?]*$/i, "").replace(/^((?:weather|traffic|food|life)) like (?=in|on|at|today|tomorrow|this|next)/i, "$1 ").replace(/\?+$/, "");
  text = text.replace(/[\s.,;:!–-]+$/u, "");
  // "driving to Denver Friday what do we need": the matter, then the question.
  text = text.replace(/^(.{10,}?),? (?:what|how|where|which|when|why) (?:should|do|does|can|could|would|is|are) (?:i|we|you|he|she|it|they)\b.*$/iu, (all, matter) => matter.replace(DANGLING, "").replace(/ (?:gonna|going to) be$/i, ""));
  // A long question often ends where a second one begins.
  if (text.length > LONGEST) {
    const first = /^(.{14,38}?)(?:[,;]? (?:and )?then\b| and (?:also |please )?(?:tell|remind|put|give|show|explain|make|add|set|move|write)\b|, (?:and|but|or|so|because|which|i|we|it|please|if|when|while|also|how|what)\b|[;:](?= )| [–—-] | \()/iu.exec(text)?.[1];
    if (first) text = first;
  }
  if (!text || !names(text)) text = whole;
  return capital(short(text));
}

/** A name the owner gave himself stays his: only the length is kept in hand. */
export const givenTitle = title => capital(short(flat(title)));

// How a chat was named before CHAT-TITLE-1.
const before = content => {
  const text = String(content ?? "");
  if (text.length <= LONGEST) return [text.replace(/\s+/g, " ")];
  const cut = wholeCharacters(text.slice(0, LONGEST)).replace(/\s+/g, " "), words = /\s/.test(text[LONGEST]) ? cut : cut.slice(0, cut.lastIndexOf(" ") + 1);
  return [cut + "…", words.replace(/[\s,;:.–-]+$/u, "") + "…"];
};
/** The name a chat goes by now. One the owner or the app gave stays. One made
 *  from "hi" or "cancel it" gives way to the first question that tells more,
 *  and one from an older version is made again. */
export function chatName(title, messages) {
  const asked = messages.filter(m => m.role === "user" && m.content).slice(0, 8).map(m => m.content);
  if (!asked.length) return title;
  if (title !== "New conversation" && title !== conversationTitle(asked[0]) && !before(asked[0]).includes(title)) return title;
  return conversationTitle(asked.find(names) ?? asked[0]);
}
