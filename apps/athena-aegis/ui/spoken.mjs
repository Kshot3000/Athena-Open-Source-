/**
 * SPOKEN-1: a sentence the way people say it aloud. "Um, set a timer for uh ten
 * minutes", "set a, set a timer", "remind me at five, no, six", "set it for five
 * minutes, actually make that ten". Of 37 such lines, 17 missed the part of the
 * app that the same wish in plain words reached (2027-01-01), and went to her
 * model, which sets no timer. run-up.mjs takes off what stands before an order;
 * this is about what goes wrong inside it.
 *
 * Only what her shortcuts read is tidied. The chat, the notes and her model
 * keep the owner's own words. English only: "um" is "at" in German and "a" in
 * Portuguese.
 */
const FOREIGN = /(?<!\p{L})(?:mich|mir|dich|uhr|ich|ist|das|der|und|nicht|wie|was|bitte|wecke?|que|para|uma|não|você|é|com|por|café|quero|meu|minha|del|una|les|des|est|ein|eine|dieses|diese|dieser|wandle|zu|de|da|em|num|fazer)(?!\p{L})/iu;
const FILLER = "(?:u+m+|u+h+m*|erm+|hm+|mmm+)";
const ONCE = "the|a|an|my|your|i|is|are|can|could|to|and|in|on|for|at|of|what|what's|whats|how|how's|when|when's|where|where's|who|who's|set|play|open|add|show|tell|remind|it|it's|do|does|i'm|we|you";
const NUM = "(?:\\d+(?::[0-5]\\d)?(?:[.,]\\d+)?|a|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|half|quarter|noon|midnight)";
const NUMBER = `${NUM}(?:[ -](?:hundred|thousand|past|to|o'clock|${NUM}))*(?: ?[ap]\\.?m\\b\\.?)?`;
const UNIT = "(?:seconds?|minutes?|mins?|hours?|days?|weeks?|months?|years?|percent|dollars?|cups?|pounds?|ounces?|grams?|miles?|people|times|degrees)";
const DAY = "(?:(?:next |this )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|today|tomorrow|tonight|this (?:morning|afternoon|evening))";
const KIN = "(?:(?:my )?(?:mom|mum|dad|mother|father|wife|husband|son|daughter|sister|brother|boss|grandma|grandpa|aunt|uncle))";
// A bare "no" or "wait" needs the two to be of one kind; "I mean" says by itself that the first was wrong.
const TURN = "[,.;]? (?:(?:no|wait|sorry|oops|nope|actually|i mean|i meant|or rather|make (?:that|it)|scratch that|better)[,.]? ?)+";
const same = (kind, unit = "") => new RegExp(`\\b${unit ? `(${kind})( ${unit})?` : `(${kind})`}${TURN}(?:(?:at|for|on|in|to|by|is|about) )?${unit ? `(${kind})( ${unit})?` : `(${kind})`}(?![\\w'’])`, "gi");
const NUMBERS = same(NUMBER, UNIT), DAYS = same(DAY), KINS = same(KIN), LENGTHS = same(`(?:half an hour|an hour and a half|an hour|a minute|${NUMBER} ${UNIT})`);
const SUM = `${NUMBER} (?:times|plus|minus|divided by|percent of) ${NUMBER}`, SUMS = same(SUM);
const SAYS_SO = /\b(\p{L}[\p{L}'’]+)(?:, ?| (?=no|sorry|wait))(?:no,? |sorry,? |wait,? )?(?:i mean|i meant|or rather|scratch that),? (?!(?:it|that|this|you|i|we|he|she|they|to|the|a|an|my|is|are|really|come|seriously|like|what|why|how)\b)(\p{L}[\p{L}'’]+)(?:,(?= ))?/giu;

const LINK = new RegExp(`^(?:${ONCE}|that|this|many|much|call|say|with|from|about|get|buy|put|find|make|need|have|call|make|like|or|because|so|then|than|if)$`, "i");

const STARTS = /^(?!and\b)(?:the|a|an|my|i|can|could|to|in|on|for|at|what|what's|how|set|play|open|add|show|tell|remind) /i;
/** The same wish without the ums, the restarts and the first try. Anything that is not such a sentence stays as it is. */
export function asSaid(text) {
  const raw = String(text ?? "");
  if (raw.length > 260 || !/\s/.test(raw) || /[\n\r`{}<>"“”=]|:\/\//.test(raw) || FOREIGN.test(raw)) return raw;
  // Without a comma beside it, "um" goes only where the rest is English and not about the word.
  const sure = /\b(?:the|for|to|my|me|is|it|what|set|add|please|you|call|remind|an|and|of|on|at|minutes?|hours?)\b/i.test(raw) && !/\b(?:mean|word|spell)\b|\bum+[.!?]?$/i.test(raw);
  let out = raw
    // ", um," goes with both its commas, except between two things of a list: "milk, um, eggs and bread".
    .replace(new RegExp(`(\\S+), ${FILLER},? (?=(.*))`, "gi"), (all, word, rest) => !LINK.test(word) && /,| and /.test(rest) ? `${word}, ` : `${word} `)
    .replace(new RegExp(`(^|[\\s,.])${FILLER}(?![\\w'’-])[,.]*(?=\\s|$|[?!])`, "gi"), (all, before, at) => /,/.test(all) || sure ? before === "." ? "." : at || before ? " " : "" : all)
    .replace(/,? (?:you know|i mean|like|kind of|sort of|let's see|let me see),(?= )/gi, "");
  out = out.replace(/\b(wanna|gimme|lemme)\b/gi, (all, word) => ({ wanna: "want to", gimme: "give me", lemme: "let me" })[word.toLowerCase()]);
  if (out !== raw) out = out.replace(/\s+,/g, ",").replace(/ ?,(?= ?[?!.]|$)/g, "").replace(/\s+/g, " ").replace(/ (?=[?!.,])/g, "").trim();
  // "Set a, set a timer", "on my, on my calendar", "what's, what's the weather", "the the".
  out = out.replace(/(?<![\p{L}'’])((?:[\p{L}'’]+ ){1,4}?[\p{L}'’]+)(,|\.\.\.|…)? (\1)(?![\p{L}'’])/giu, (all, once, mark, again) => /^(\S+)(?: \1)+$/i.test(once) || /^\p{Lu}/u.test(again) && !/^I\b/.test(again) || !mark && !(STARTS.test(once)) ? all : once)
    .replace(new RegExp(`(?<![\\p{L}'’]|\\d )(${ONCE})(?:,|\\.\\.\\.|…)? \\1(?![\\p{L}'’])`, "giu"), "$1");
  out = out.replace(SUMS, "$2").replace(LENGTHS, "$2").replace(NUMBERS, (all, a, unitA, b, unitB) => `${b}${unitB ?? unitA ?? ""}`).replace(DAYS, "$2").replace(KINS, "$2").replace(SAYS_SO, "$2");
  // "Oh, and remind me ...", "never mind, cancel the timer".
  const lead = /^(?:(?:oh|ugh|okay so|ok so|so|well|alright|anyway|right|never ?mind|wait|sorry)[,.]+ (?:and |also |so )?|(?:oh|okay|ok|alright|right|hey) and )(?!(?:but|not|no|don't|dont)\b)(?=(?:\S+ ){2})/i.exec(out)?.[0];
  if (lead && !/^sorry/i.test(lead)) out = out.slice(lead.length);
  if (!out.trim()) return raw;
  return out === raw ? raw : /^\p{Lu}/u.test(raw) ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}
