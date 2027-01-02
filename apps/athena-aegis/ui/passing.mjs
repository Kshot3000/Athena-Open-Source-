/** SPOKEN-2, THANKS-1: what is only said in passing: "never mind", "uh huh", "thanks", "good idea". Read with quick-answers.mjs, after the home screen. */
import { RegExp } from "./kept-pattern.mjs";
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
const WOW = /^(?:(?:oh|ah|well|wow|huh|hm+|haha|really|no way)[,.!? ]+)*(?:huh|hm+|wow|whoa|no way|interesting|crazy|wild|amazing|cool|who knew|(?:that'?s |how )(?:so |really |pretty )?(?:interesting|crazy|wild|amazing|cool|weird|fascinating|incredible)|i (?:didn'?t|never) (?:know|knew) that)[.! ]*$/i, MARVEL = /\b(?:something (?:interesting|new|cool|i don'?t know)|fun fact|facts?|did you know|another one|entertain me|blow my mind|surprise me)\b/i;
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
  // WOW-1: "huh" and "no way", after something to marvel at, cost a minute of thought.
  if (before && said.length <= 40 && WOW.test(said) && asks.slice(-3).some(line => MARVEL.test(line)) && !asks.slice(-3).some(line => HEAVY.test(line)) && !/\?\W*$/.test(before)) return ["Isn't it?", "Right? Say \"another one\" if you want more of that.", "That one stays with you."][before.length % 3];
  // "Good idea" to "Shall I set a timer?" is a yes, and goes on.
  if (before && said.length <= 90 && TRIES.test(said) && (!/\b(?:shall|should|do you want|would you like|want me|may) i?\b[^?]*\?[^?]*$/i.test(before.slice(-240)) || /\btry|shot\b/i.test(said))) return asks.slice(-4).some(line => HEAVY.test(line)) ? "Good. And tell me how it was, if you like." : "Good. Tell me how it goes.";
  if (!before || said.length > 40 || /\?|\bsay [“"]|\bor press\b/i.test(before.slice(-240)) || !NOD.test(said)) return "";
  return /\bthank/i.test(said) ? "You're welcome." : /\b(?:great|perfect|nice|cool|good)\b/i.test(said) ? "Good." : "All right.";
}
