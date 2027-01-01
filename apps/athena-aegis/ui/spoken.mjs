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
/** "Was" is "what" in German, and plain English beside these words. */
const OURS = /\b(?:what|it|that|this|i|he|she|there|who|when|where|how|which) was\b|\bwas (?:it|i|that|this|the|a|an|he|she|going|there|my|your|in|at|on)\b/gi;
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
  if (raw.length > 260 || !/\s/.test(raw) || /[\n\r`{}<>"“”=]|:\/\//.test(raw) || FOREIGN.test(raw.replace(OURS, " "))) return raw;
  // Without a comma beside it, "um" goes only where the rest is English and not about the word.
  const sure = /\b(?:the|for|to|my|me|is|it|what|set|add|please|you|call|remind|an|and|of|on|at|minutes?|hours?)\b/i.test(raw) && !/\b(?:mean|word|spell)\b|\bum+[.!?]?$/i.test(raw);
  let out = raw
    // ", um," goes with both its commas, except between two things of a list: "milk, um, eggs and bread".
    .replace(new RegExp(`(\\S+), ${FILLER},? (?=(.*))`, "gi"), (all, word, rest) => !LINK.test(word) && /,| and /.test(rest) ? `${word}, ` : `${word} `)
    .replace(new RegExp(`(^|[\\s,.])${FILLER}(?![\\w'’-])[,.]*(?=\\s|$|[?!])`, "gi"), (all, before, at) => /,/.test(all) || sure ? before === "." ? "." : at || before ? " " : "" : all)
    .replace(/,? (?:you know|i mean|like|kind of|sort of|let's see|let me see|let me think|i don't know|i dunno|what else|what was it|what(?:'s| is) it called|how do you say(?: it)?),(?= )/gi, "")
    // "Milk and eggs and, oh, bread".
    .replace(/(?:,| and,?) (?:oh|oh yeah|oh right|oh and|and oh),? (?=\S)/gi, (all, at, whole) => /\b(?:list|to buy|need|get|add|put|pick up)\b/i.test(whole) ? / and,? oh|oh and/i.test(all) || /and, oh/i.test(all) ? " and " : ", " : all);
  out = out.replace(/\b(wanna|gimme|lemme)\b/gi, (all, word) => ({ wanna: "want to", gimme: "give me", lemme: "let me" })[word.toLowerCase()]);
  if (out !== raw) out = out.replace(/\s+,/g, ",").replace(/ ?,(?= ?[?!.]|$)/g, "").replace(/\s+/g, " ").replace(/ (?=[?!.,])/g, "").trim();
  // "Set a, set a timer", "on my, on my calendar", "what's, what's the weather", "the the".
  out = out.replace(/(?<![\p{L}'’])((?:[\p{L}'’]+ ){1,4}?[\p{L}'’]+)(,|\.\.\.|…)? (\1)(?![\p{L}'’])/giu, (all, once, mark, again) => /^(\S+)(?: \1)+$/i.test(once) || /^\p{Lu}/u.test(again) && !/^I\b/.test(again) || !mark && !(STARTS.test(once)) ? all : once)
    .replace(new RegExp(`(?<![\\p{L}'’]|\\d )(${ONCE})(?:,|\\.\\.\\.|…)? \\1(?![\\p{L}'’])`, "giu"), "$1");
  out = out.replace(SUMS, "$2").replace(LENGTHS, "$2").replace(NUMBERS, (all, a, unitA, b, unitB) => `${b}${unitB ?? unitA ?? ""}`).replace(DAYS, "$2").replace(KINS, "$2").replace(SAYS_SO, "$2");
  // "In twenty, twenty five minutes" was two reminders.
  out = out.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|a hundred|one hundred)(?:,|\.\.\.|…)? (?=\1[ -](?:and )?\w+)/gi, "");
  // "Add eggs to my list. Scratch that, we have eggs": nothing is wanted any more, unless a new order follows.
  const back = /^(?:(?:can|could|will) you |please |i (?:need|want) (?:you )?to )?(?:set|add|put|remind|play|open|show|turn|call|start|make|write|send|find|look up|book|tell|cancel|delete|remove|move|change)\b.{2,}?[.,;!?] (?:(?:no|oh|wait|actually|ah|um|you know what|sorry),? )*(?:scratch that|never ?mind(?: that)?|forget (?:it|that)|don't bother|cancel that)(?:[.,;!]+ (.*))?[.!]*$/i.exec(out);
  if (back) out = back[1] && /^(?:can you |please )?(?:set|add|put|remind|play|open|show|turn|call|start|make|write|send|find|look|book|tell|cancel|what|how|when|where)\b/i.test(back[1]) || back[1] && STARTS.test(back[1]) && !/^(?:i|the|my|a|it) /i.test(back[1]) ? back[1] : "never mind";
  // "Set a timer for twenty minutes, would you?", "I need to add milk to my list", "tell me what the weather is going to be like".
  out = out.replace(/^(set (?:an? |the )?(?:timer|alarm)), (?=for )/i, "$1 ").replace(/^((?:set|add|remind|play|open|put|show|turn|call|start|stop|make|cancel) .{4,}?), (?:would|will|could|can) you(?: please)?[?.! ]*$/i, "$1")
    .replace(/^(?:(?:oh|ok|okay|so|and|well|alright),? )*(?:i|we)(?:'ve| have)? (?:really |also |still )?(?:need|have|want|got|gotta|should|'d like)(?: to)? (add|put) (?=.{2,}? (?:to|on|onto) (?:my|our|the) (?:[\p{L}-]+ )?lists?[.! ]*$)/iu, "$1 ")
    .replace(/^(?:i|we) (?:also |still )?need ((?:(?!\b(?:put|add|write)\b).){2,60}?) on (my|our|the) ((?:[\p{L}-]+ )?list)[.! ]*$/iu, "add $1 to $2 $3")
    .replace(/^(?:(?:can|could|would|will|do) you )?(?:please )?(?:tell me|let me know|know|check|see) what the (weather|temperature|forecast) (?:is going to be|is gonna be|will be|is|looks?)(?: like)?(?= |[?.!]|$)/i, (all, what) => `what's the ${what}${/weather/i.test(what) ? " like" : ""}`);
  // "Oh, and remind me ...", "never mind, cancel the timer".
  const lead = /^(?:(?:oh|ugh|okay so|ok so|so|well|alright|anyway|right|never ?mind|wait|sorry)[,.]+ (?:and |also |so )?|(?:oh|okay|ok|alright|right|hey) and )(?!(?:but|not|no|don't|dont)\b)(?=(?:\S+ ){2})/i.exec(out)?.[0];
  if (lead && !/^sorry/i.test(lead)) out = out.slice(lead.length);
  if (!out.trim()) return raw;
  return out === raw ? raw : /^\p{Lu}/u.test(raw) ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}

const BEFORE = "(?:(?:oh|ok|okay|no|um+|uh+|ah|well|actually|sorry|wait|hey|athena|just|you know what|alright|all right|yeah|please)[,.! ]+)*", AFTER = "(?:[,.! ]+(?:athena|please|then|for now|now|thanks|thank you|sorry|ok|okay))*[.!? ]*";
const ASIDES = [
  [/never ?mind(?: (?:that|it|about (?:that|it)))?|nvm|forget (?:it|that|about it|about that|i (?:said|asked)(?: anything| that)?)|(?:it's |it is |that's )?not (?:that )?important|scratch that|don't worry about it/, "All right. I'm here if you want to come back to it."],
  [/(?:hold|hang) on(?: (?:a|one|just a) (?:second|sec|moment|minute|bit))?|(?:just |wait |give me )(?:a|one) (?:second|sec|moment|minute|bit)|one (?:second|sec|moment|minute)|(?:give me|i need) a (?:second|sec|moment|minute) to think|(?:hold|hang) on,? let me think|let me think(?: (?:about it|for a (?:second|moment|minute)))?|i'?ll be right back|brb|be right back/, "Take your time."],
  [/that'?s (?:enough|all|plenty|all i (?:need|needed|wanted))|that (?:will|'ll) be all|(?:be |stay )?quiet|shh+|shush|hush|stop talking|(?:ok|okay),? stop|enough|nothing(?: else)?/, "All right."],
].map(([words, answer]) => [new RegExp(`^${BEFORE}(?:${words.source})${AFTER}$`, "i"), answer]);
/** What is said in passing took her model 15 to 30 seconds. "Uh, never mind" after a list got "Oh, nothing special. Just paper towels". Whole sentences only, or "". */
export function asideSaid(text) {
  const said = String(text ?? "").replace(/[’]/g, "'").trim(); if (!said || said.length > 60) return "";
  const answer = ASIDES.find(([form]) => form.test(said))?.[1] ?? "";
  return answer === "All right." && /\bthank/i.test(said) ? "You're welcome." : answer;
}

const NOD = /^(?:(?:oh|ah|yeah|yep|yes|no|ok|okay|alright|all right|well|um+|uh+)[,.! ]+)*(?:uh[ -]?huh|mm[ -]?hmm?|ok(?:ay)?|alright|all right|got it|gotcha|i see|cool|nice|great|perfect|fair enough|(?:that )?makes sense|(?:that's |it's )?(?:fine|ok|okay|good to know|all good)|that's (?:good|great|cool|nice)|no (?:worries|problem)|sounds good|will do|understood|noted)(?:[,. ]+(?:then|athena|thanks|thank you))*[.! ]*$/i;
// THANKS-1: a bare "thanks" took 28 seconds and ended in "Anything else I can help with today?". "Good idea" got a new and wrong advice after 17.
const THANKS = /^(?:(?:oh|ah|ok|okay|alright|all right|well|great|perfect|nice|cool|awesome|amazing|wow|good|yes|yeah|got it|that helps|that helped|that'?s (?:great|good|perfect|helpful|really helpful|very helpful|awesome))[,.! ]+)*(?:(?:thanks|thank you|thank u|thanx|thx|ty|tysm|cheers|much appreciated|(?:i )?(?:really )?appreciate (?:it|that|you|your help))(?: (?:so much|a lot|very much|a (?:bunch|million|ton)|again|for (?:that|this|the help|your help|helping(?: me)?|listening|everything|the (?:tip|tips|advice|info))))*[,.! ]*)+(?:(?:athena|that (?:helps|helped)(?: a lot)?|you'?re the best|you are the best|i appreciate it|bye|have a good (?:one|day|night))[,.! ]*)*$/i;
const TRIES = /^(?:(?:oh|ah|ok|okay|alright|all right|well|great|cool|yes|yeah|hm+|sure|thanks|thank you)[,.! ]+)*(?:(?:that'?s (?:a )?|what a )?(?:good|great|smart|nice) (?:idea|tip|advice|point|plan|thinking)|(?:(?:i|we)(?:'ll|ll| will| am going to|'m going to|'m gonna| gotta| should)|let me|(?:going to|gonna)) (?:definitely |just |go )?(?:try|do) (?:that|this|it|those|them)(?: (?:recipe|trick|way|one|first|exercise|stretch))?|(?:i|we)(?:'ll|ll| will) give (?:it|that|this) a (?:try|shot|go))(?: (?:then|now|first|tonight|today|tomorrow|later))*(?:[,. ]+(?:thanks|thank you|athena))*[.! ]*$/i;
const HEAVY = /\b(?:died|dead|death|dying|passed away|funeral|cancer|tumor|hospice|killed|suicide|miscarr\w+|divorc\w+|cheated|broke up|left me|abus\w+|scared|afraid|lonely|alone|depress\w*|cry(?:ing)?|hopeless|put (?:my|our) \w+ (?:down|to sleep)|fired|laid off|miss (?:him|her|them))\b/i;
/** "Uh huh", after an answer that asked nothing: a nod, not a new question ("Just say what you want" came after 50 seconds). "" where she had asked. */
export function nodSaid(text, answer, asks = []) {
  const said = String(text ?? "").replace(/[’]/g, "'").trim(), before = String(answer ?? "").trim(), steps = (before.match(/^\s*\d+\. /gm) ?? []).length >= 3 && /\b(?:how (?:do|can|should|to)|fix|clogged|burned|stain|broken|flat tire|wont|won't|doesn't work)\b/i.test(asks.at(-1) ?? "");
  if (before && said.length <= 90 && THANKS.test(said)) {
    if (asks.slice(-4).some(line => HEAVY.test(line))) return "You're welcome. I'm here, whenever you want to talk.";
    if (steps && !/\bbye|have a good/i.test(said)) return "You're welcome. Tell me how it goes.";
    if (/\b(?:bye|have a good)\b/i.test(said)) return "You're welcome. See you soon.";
    return ["You're welcome.", "Any time.", "Glad that helped."][before.length % 3];
  }
  // "Good idea" to "Shall I set a timer?" is a yes, and goes on.
  if (before && said.length <= 90 && TRIES.test(said) && (!/\b(?:shall|should|do you want|would you like|want me|may) i?\b[^?]*\?[^?]*$/i.test(before.slice(-240)) || /\btry|shot\b/i.test(said))) return asks.slice(-4).some(line => HEAVY.test(line)) ? "Good. And tell me how it was, if you like." : "Good. Tell me how it goes.";
  if (!before || said.length > 40 || /\?|\bsay [“"]|\bor press\b/i.test(before.slice(-240)) || !NOD.test(said)) return "";
  return /\bthank/i.test(said) ? "You're welcome." : /\b(?:great|perfect|nice|cool|good)\b/i.test(said) ? "Good." : "All right.";
}
