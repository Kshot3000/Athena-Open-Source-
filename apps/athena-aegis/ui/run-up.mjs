/**
 * RUN-UP-1: people ask politely and in passing: "I was wondering if you could
 * set a timer for 10 minutes", "yo play some jazz", "do me a favor and open my
 * calendar", "I need you to add eggs to my list". Her tools read the order
 * itself, so everything before it is taken off here, for their reading only:
 * the chat and her model keep the owner's own words. Something is taken off
 * only where an order or a question follows, so "I want you to know that I am
 * sad" stays as it is. Fixed rules, no model.
 */
import { RegExp } from "./kept-pattern.mjs";
import { bareOrder, bareQuestion } from "./bare-question.mjs";
import { heardFigures } from "./reminder-times.mjs";
const ORDER = "add|book|brighten|build|calculate|cancel|change|check|clear|close|combine|compress|convert|copy|count|create|crop|cut|define|delete|design|draw|edit|email|erase|explain|extract|fill|find|flip|fly|generate|get|give|go|graph|hide|install|jot|keep|launch|list|log|look|make|mark|merge|move|mute|note|open|organi[sz]e|pause|pick|plan|play|plot|print|pull|put|quiz|read|record|remember|remind|remove|rename|resize|resume|roll|rotate|save|scan|schedule|search|see|send|set|show|shrink|shuffle|sign|skip|snooze|solve|spell|spin|split|start|stop|summari[sz]e|switch|take|teach|tell|time|track|translate|transcribe|tune|turn|unmute|update|wake|watch|write|zoom";
const ASKED = "what(?:'s|'re)?|when(?:'s)?|where(?:'s)?|who(?:'s)?|how(?:'s)?|which|is|are|do|does|did|will";
const orders = new RegExp(`^(?:(?:can|could|would|will) you (?:please )?)?(?:${ORDER})\\b`, "i"), asks = new RegExp(`^(?:${ASKED})\\b`, "i");
const MADE = "build|convert|create|design|draw|edit|fill|find|make|merge|open|organi[sz]e|plan|print|scan|set up|sign|start|track|translate|write";
const CAN = "(?:can|could|would|will) you";
/** Said before anything: an order, a question or "can you" may follow. */
const PASSING = /^(?:good (?:morning|afternoon|evening|night)(?: athena| sunshine)?|u+m+|u+h+|uh+m+|e+rm+|h+m+|yo|hiya|hello(?: there)?|hey(?: there)?|hi(?: there)?|(?:just )?(?:a )?(?:real )?quick(?: question| one| thing)?|(?:i have |i've got |i got )?(?:a |one )?(?:quick |small |little )question|real quick(?:ly)?|one (?:more|last|other) thing|sorry to bother you|excuse me|(?:and )?(?:while|since) (?:you're|you are) (?:at it|there)|when(?:ever)? you (?:get|have) a (?:chance|minute|second|moment)|if you (?:don't|do not) mind|you know what|yeah,? (?:so|and|also)|let me (?:think|see)|anyways?|by the way|btw|speaking of which|(?:cool|nice|great|awesome|perfect|got it|gotcha|fair enough|makes sense|thanks|thank you)(?= (?:add \w|(?!write up\b)(?:cancel|check|make|open|pause|play|put|remind|save|set|show|start|stop|tell|turn|write) (?:me|us|an?|the|my|our|it|that|this|some|up|on|off|down|\d+|all)\b|(?:what|whats|what's|when|where|who|how|can you|could you)\b|(?:and|so|then|now) ))|right(?= (?:so|then|now,|and|can you|could you) ))[,.:;!? ]+|^(?:like|actually|wait|yeah|yep|yup|anyway|anyways|right|good|great|cool|perfect|thanks|thank you|sorry|dude|bro|man|question|listen)[,.:;!]+ */i;
/** Small words before an order. Before a question they stay, and every tool knows them there. */
const SMALL = /^(?:ok|okay|alright|all right|so|well|now|please|athena|oh|and)[,.:! ]+/i;
/** "Could you maybe", "would you be able to", "I want you to": only an order may follow. */
const SOFT = "(?:please|maybe|possibly|perhaps|quickly|kindly|just|also|real quick)";
const POLITE = [
  `(?:i(?:'m| am| was)? (?:just )?(?:wondering|hoping|thinking)|i wonder) (?:if |that |whether )?(?:maybe )?you (?:could|can|would|might|may)(?: be able to| ${SOFT})*`,
  `(?:do|don't) you (?:think|suppose) (?:that )?you (?:could|can|might|would)(?: be able to| ${SOFT})*`,
  `${CAN} ${SOFT}(?: ${SOFT})*`, `${CAN} (?:(?:just |maybe )?like|kind of|sort of|sorta|kinda)(?: just)?,?`, `(?:are|would|will) you (?:be )?able to(?: ${SOFT})*`, `(?:would it be|is it) (?:at all )?possible for you to(?: ${SOFT})*`, "(?:is there )?(?:any|a) (?:way|chance) (?:that )?you(?: could| can| might)?",
  `(?:${CAN} )?(?:please )?do me a (?:big |huge |quick |small )?favou?r(?: and|,| please)?`, `(?:${CAN} )?(?:please )?go (?:ahead|on) and`,
  `(?:i|we)(?:'d| would)? (?:really |just )?(?:want|need|like|love)(?: for)? you to(?: ${SOFT})*`, `i(?:'d| would) (?:appreciate|love) it if you (?:could|would)(?: ${SOFT})*`,
  // Whoever asks whether something may be done, "is it okay to give my cat milk", wants an answer. Only where something is made is it an order.
  `(?:would it be|is it) possible to(?= (?:${MADE})\\b)`, `is there (?:any|a) way (?:to|i can|for me to)(?= (?:${MADE})\\b)`, `(?:i(?:'m| am| was)? (?:just )?wondering if|do you think) (?:i|we) (?:could|can)(?= (?:${MADE})\\b)`,
].map(words => new RegExp(`^(?:${words}) +(?=\\S)`, "i"));
/** "Can you help me make a budget", "I need help signing a PDF". */
const HELP = new RegExp(`^(?:(?:can|could|would|will) you (?:please |maybe |just )?|please )?help me (?:to |out and )?(?=(?:${MADE})\\b)`, "i"), HELPED = /^(?:i(?:'d like| would like| could use| need| want) |can i get |(?:can|could) you give me |give me )?(?:some |a little |a bit of |your )?help (?:with )?(building|converting|creating|designing|drawing|editing|filling|finding|making|merging|opening|organizing|planning|printing|scanning|setting up|signing|starting|tracking|translating|writing) (?=\S)/i;
const plainForm = word => ({ setting: "set", planning: "plan", scanning: "scan" })[word.toLowerCase().split(" ")[0]] ?? word.toLowerCase().replace(/ .*/, "").replace(/(build|sign|print|edit|fill|find|draw|convert|open|start|track|design)ing$/, "$1").replace(/ing$/, "e");
/** "Remind me to, uh, call Bob" and "remind me to, um call Bob". */
const MIDDLE = /,? +(?:u+m+|u+h+|uh+m+|e+rm+)(?:, *| +(?=(?:to|the|a|an|my|at|on|in|for|and)\b))|, *(?:u+m+|u+h+|uh+m+|e+rm+)\b,? +/gi;

/** @returns the sentence from its order on, or as it was said */
export function plainOrder(said) {
  const whole = String(said ?? ""); if (!whole || whole.length > 400 || /\n/.test(whole.trim())) return whole;
  let text = whole.trim().replace(/[’‘]/g, "'"); const before = text; let best = "";
  // BARE-ORDER-1: "I just got home. Open the globe, please. Thanks!" is "open the globe".
  const bare = bareOrder(text), trimmed = bare !== text; if (trimmed) text = bare;
  if (!/["“”]|\b(?:mean|word|say|spell)\b/i.test(text)) text = text.replace(MIDDLE, " ");
  if (trimmed ? orders.test(text) : text !== before) best = text;
  for (let turn = 0, ordered = false; turn < 8; turn++) {
    const start = text, passed = text.replace(PASSING, ""), small = text.replace(SMALL, ""), polite = POLITE.find(form => form.test(text));
    if (passed && passed !== text) { text = passed; if (orders.test(text) || asks.test(text)) best = text; }
    else if (small && small !== text) { text = small; if (orders.test(text)) best = text; }
    else if (polite) { text = text.replace(polite, ""); ordered = true; if (orders.test(text)) best = text; }
    else if (HELP.test(text)) { best = text = text.replace(HELP, ""); ordered = true; }
    else { const hit = HELPED.exec(text); if (hit) best = text = `${plainForm(hit[1])}${/ up$/i.test(hit[1]) ? " up" : ""} ${text.slice(hit[0].length)}`; }
    // "Could you maybe set a timer?" is an order, for all its question mark.
    if (ordered && best === text) best = text.replace(/[\s?]+$/, "");
    if (text === start) break;
  }
  // "Can you cancel the timer?": some tools know only the bare order.
  const order = (best || whole).replace(/^(?:can|could|would|will) you (?:please |just )*(?=(?:cancel|stop|snooze|pause|delete|remove|resume|clear|turn (?:off|on|up|down)|make) (?:the|my|our|that|this|all|every|it|both)\b)(.+?)[?\s]*$/i, "$1");
  // BARE-QUESTION-1: "okay so, do you know what's in the news" is that question, for every tool.
  return heardFigures(bareQuestion(order, { tools: true }) || order);
}
