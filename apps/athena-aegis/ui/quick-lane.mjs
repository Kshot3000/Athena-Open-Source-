// QUICK-REPLY-1: which messages get a quick reply from the small model
// (the bundled Qwen3.5-4B, thinking off, no tools, a short prompt) and
// which get Athena's full brain.
//
// The choice is made here with plain rules, not by a model, so it takes
// no time and is the same every time. It is an allowlist: a greeting, a
// thank-you or a simple settled fact, asked in one of the forms below.
// Anything else, or anything that might need the conversation, her
// tools, the web, today's facts, a calculation or real thought, goes to
// the full brain. Taking the slow way with an easy question costs a few
// seconds; answering a hard one too quickly costs her being right.
//
// src-tauri/src/quick_lane.rs is the native half and re-checks the shape.

export const QUICK_SETTINGS_KEY = "athena-aegis.quick-replies.v1";
/** Mirrors MAX_QUICK_BYTES in quick_lane.rs (parity test). */
export const MAX_QUICK_BYTES = 160;
const MAX_WORDS = 16;

const HELLO = "(?:hi|hello|hey|hiya|good (?:morning|afternoon|evening))(?: there)?";
const THANKS = "(?:thanks|thank you|thx|cheers)(?: (?:so|very) much| a lot| again)?";
const BYE = "(?:good ?night|goodbye|good ?bye|bye|see you(?: later| soon| tomorrow)?|talk (?:to you )?later|sleep well)";
const SMALL_TALK = [
  HELLO, THANKS, BYE,
  `(?:${HELLO} )?(?:how are you(?: doing)?(?: today)?|how(?:'s| is) it going|how do you do)`,
  `${THANKS} (?:that helped|that helps|that(?:'s| is| was) (?:great|perfect|helpful|very helpful))`,
  `(?:that(?:'s| is) all )?${THANKS} (?:for (?:your|the) help|${BYE})`,
  "(?:it(?:'s| is) )?(?:nice|good|great|lovely) to (?:meet|see) you",
  "you(?:'re| are) (?:awesome|amazing|the best|great|wonderful|brilliant)",
  "(?:well done|good job|great job|nice work|great work)",
].map(form => new RegExp(`^(?:${form})$`));

const WHAT = "(?:what(?:'s| is| are)|tell me) ";
const UNIT = "(?:millimet(?:er|re)|centimet(?:er|re)|met(?:er|re)|kilomet(?:er|re)|inch|foot|yard|mile|milligram|gram|kilogram|kilo|ounce|pound|stone|ton|millilit(?:er|re)|lit(?:er|re)|teaspoon|tablespoon|cup|pint|quart|gallon|second|minute|hour|day|week|month|fortnight|year|leap year|decade|century)";
const UNITS = "(?:millimet(?:er|re)s|centimet(?:er|re)s|met(?:er|re)s|kilomet(?:er|re)s|inches|feet|yards|miles|milligrams|grams|kilograms|kilos|ounces|pounds|millilit(?:er|re)s|lit(?:er|re)s|teaspoons|tablespoons|cups|pints|quarts|gallons|seconds|minutes|hours|days|weeks|months|years)";
// Each form captures the part the owner fills in; `about` checks it.
const FACTS = [
  `(?:${WHAT})?(?:the )?capital(?: city)? of (.+)`,
  `(?:${WHAT})?(?:the )?chemical symbol (?:for|of) (.+)`,
  "who (?:wrote|painted|composed|invented|discovered|sculpted) (.+)",
  "what does (?:the word )?(\\S+) mean",
  "what(?:'s| is) the meaning of (?:the word )?(\\S+)",
  "define (?:the word )?(\\S+)",
  `(?:${WHAT}|give me )?(?:a |the |an |another )?(?:synonym|antonym|opposite)s? (?:for|of) (?:the word )?(\\S+)`,
  `(?:${WHAT})the (?:largest|biggest|smallest) (?:planet|ocean|continent|country)(?: in (?:the world|the solar system|our solar system|the world by area))?`,
  `(?:which|what) (?:planet|ocean|continent|country) is (?:the )?(?:largest|biggest|smallest)`,
  `(?:${WHAT})the (?:tallest|highest) mountain(?: in the world| on earth)?`,
  `(?:${WHAT})the (?:boiling|freezing|melting) point of water(?: in (?:celsius|fahrenheit|kelvin))?`,
  `how many ${UNITS} (?:are |are there )?in (?:a|an|one) ${UNIT}`,
  "how many (?:continents|planets|oceans) are there(?: in the solar system)?",
  "(?:what year|when) did (the titanic sink|(?:world war|ww) ?(?:1|2|i|ii|one|two) (?:start|begin|end))",
].map(form => new RegExp(`^(?:${form})$`));

// The filled-in part must stand alone. Pronouns point back into the
// conversation, and these other words ask for something that changes,
// that is private, or that a one-line answer cannot hold.
const NOT_ALONE = /\b(?:it|its|that|this|these|those|they|them|their|he|she|him|his|her|hers|one|ones|here|there|me|my|mine|our|ours|us|you|your|yours|i|and|or|but|because|if|why|how|explain|compare|versus|vs|file|files|folder|document|email|code|today|tonight|yesterday|tomorrow|now|current|currently|latest|recent|recently|newest|last|next|news|price|virus|vaccine|law)\b/;
const PLAIN = /^[\p{L}][\p{L}' .-]*$/u;

const QUOTES = /[\u2018\u2019]/g;

function plainWords(text) {
  return text.toLowerCase().replace(QUOTES, "'").replace(/\s+/g, " ").trim()
    .replace(/[.!?\s]+$/, "")
    .replace(/["\u201c\u201d]/g, "")
    // "Hey Athena, …", "…, Athena" and "please" change nothing.
    .replace(/^(?:hey |hi |hello |ok |okay )?athena\b[,!.]? */, match => /^(?:hey|hi|hello)/.test(match) ? "hello " : "")
    .replace(/[,!.]? athena$/, "")
    .replace(/^please |,? please$/g, "")
    .replace(/[,.!] /g, " ")
    .trim()
    // "Hello, what's the capital of Peru?" is still the question.
    .replace(/^hello (?=what|who|how many|when|which|define)/, "");
}

/** True for a message the small model should answer at once. */
export function isQuickMessage(text) {
  if (typeof text !== "string" || /[\r\n]/.test(text.trim())) return false;
  if (!text.trim() || new TextEncoder().encode(text).length > MAX_QUICK_BYTES) return false;
  const words = plainWords(text);
  if (words.split(" ").length > MAX_WORDS) return false;
  if (SMALL_TALK.some(form => form.test(words))) return true;
  for (const form of FACTS) {
    const match = form.exec(words);
    if (!match) continue;
    const about = match[1];
    return about === undefined || /^(?:the titanic|world war|ww)/.test(about) || PLAIN.test(about) && !NOT_ALONE.test(about);
  }
  return false;
}

/**
 * Whether this turn takes the quick lane. A deliberate choice always
 * wins: Aegis, a Medium or High reasoning level, Regenerate, an edited
 * message and a taught task go to the full brain.
 */
export function takesQuickLane({ text, enabled, platform, mode, reasoning, redo = false, task = false }) {
  return enabled === true && platform !== "android" && mode === "athena" && !redo && !task
    && reasoning !== "medium" && reasoning !== "high" && isQuickMessage(text);
}

/** A failed quick reply is retried by the full brain, except when the
 * owner stopped it or Aegis refused it. */
export function quickLaneStops(error) {
  return /Generation cancelled|Finish or cancel|Aegis/i.test(String(error));
}

/** On unless the owner turned it off. */
export function loadQuickReplies(storage) {
  try { return storage?.getItem(QUICK_SETTINGS_KEY) !== "off"; } catch { return true; }
}
export function saveQuickReplies(on, storage) {
  try { storage?.setItem(QUICK_SETTINGS_KEY, on ? "on" : "off"); } catch { /* storage unavailable */ }
  return Boolean(on);
}

const SMALL = "Qwen3.5-4B";
/** The line under the switch: what really gives quick replies now. */
export function quickRepliesHint({ enabled, brain, helper }) {
  if (!enabled) return "Off. Every message gets her full brain.";
  const what = "Greetings and simple facts are answered at once. Everything else gets her full brain.";
  if (helper === "beside") return `${what} ${SMALL} is loaded beside ${brain} for this.`;
  if (helper === "no_room") return `${what} This PC does not have the memory to keep ${SMALL} beside ${brain}, so ${brain} gives quick replies too, without thinking first.`;
  if (helper === "unavailable") return `${what} ${SMALL} could not start beside ${brain}, so ${brain} gives quick replies too, without thinking first.`;
  return `${what} Quick replies skip the thinking step.`;
}
