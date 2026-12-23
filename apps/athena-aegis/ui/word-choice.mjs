/**
 * WORD-CHOICE-1: "their there or theyre going to the park". The small model left
 * one of the three out. The words that sound alike, with a test that always
 * works, and the answer itself where the sentence settles it.
 */
const SETS = [
  { words: ["their", "there", "they're"], rules: ["**they're** is short for \"they are\"", "**their** means it belongs to them: their dog, their house", "**there** is a place, or \"there is\": over there, there are two"],
    pick: rest => (/^(?:\w+ing|gonna|not|late|here|ready|coming|home|so|very|both|all|never|always|on|at|in|from|the|a|an|my|our|happy|sad|nice|good|bad|tired|hungry|cute|friends|good friends)\b/.test(rest) && !/^(?:building|wedding|clothing|painting|meeting|feelings?|things?|king|ring|string|wing)\b/.test(rest) ? ["they're", `"They are ${rest}" works`] : /^(?:is|are|was|were|will|isnt|arent|wasnt|has|have|might|must|seems?)\b/.test(rest) ? ["there", `it goes with "${rest.split(" ")[0]}"`] : null) },
  { words: ["your", "you're"], rules: ["**you're** is short for \"you are\"", "**your** means it belongs to you: your coat, your turn"], pick: rest => (/^(?:welcome|right|wrong|late|the|a|an|not|so|very|going|coming|doing|being|kidding|gonna|invited|beautiful|funny|amazing|awesome|cute|nice|my|here|ready|too|great|sure|crazy|fired|hired|in|on|at)\b/.test(rest) ? ["you're", `"You are ${rest}" works`] : null) },
  { words: ["its", "it's"], rules: ["**it's** is short for \"it is\" or \"it has\"", "**its** means it belongs to it: the dog wagged its tail"], pick: rest => (/^(?:raining|snowing|cold|hot|warm|late|early|time|been|a|an|the|not|so|very|too|my|your|our|going|gonna|ok|okay|fine|good|great|nice|bad|over|done|here|there|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(rest) ? ["it's", `"It is ${rest}" works${/^been/.test(rest) ? " as \"it has\"" : ""}`] : null) },
  { words: ["to", "too", "two"], rules: ["**too** means also, or more than enough: me too, too loud", "**two** is the number 2", "**to** is everything else: go to school, to eat"], pick: rest => (/^(?:much|many|late|early|loud|big|small|hot|cold|bad|hard|far|long|short|fast|slow|expensive|tired|old|young|good)\b/.test(rest) ? ["too", `it means more than enough`] : /^(?:the|a|my|your|school|work|bed|go|eat|be|see|do|get|make|have|sleep|play|him|her|them|us|me)\b/.test(rest) ? ["to", "it is neither the number nor \"also\""] : null) },
  { words: ["then", "than"], rules: ["**than** compares: bigger than, more than", "**then** is about time: first this, then that"], pick: () => null },
  { words: ["affect", "effect"], rules: ["**affect** is usually the verb: the rain affects my mood", "**effect** is usually the noun: the rain has an effect"], pick: rest => (/\b(?:the|an|this|side|no|any|big|little)$/.test(rest) ? ["effect", "a noun stands there"] : null) },
  { words: ["lose", "loose"], rules: ["**lose** is the opposite of win or find: don't lose the key", "**loose** is the opposite of tight: a loose tooth"], pick: rest => (/^(?:tooth|screw|shirt|pants|change|ends?|thread|button|dress)\b/.test(rest) ? ["loose", "it is not tight"] : /^(?:weight|my|the|your|his|her|it|them|a|money|time|track|hope)\b/.test(rest) ? ["lose", "it is the opposite of win or find"] : null) },
  { words: ["who's", "whose"], rules: ["**who's** is short for \"who is\" or \"who has\"", "**whose** asks who it belongs to: whose coat is this"], pick: rest => (/^(?:\w+ing|there|that|here|the|a|next|been|ready)\b/.test(rest) ? ["who's", `"Who is ${rest}" works`] : null) },
  { words: ["accept", "except"], rules: ["**accept** means to say yes to something", "**except** means all but that one: everyone except Tom"], pick: () => null },
  { words: ["quiet", "quite", "quit"], rules: ["**quiet** means no noise", "**quite** means rather or fully: quite good", "**quit** means to stop"], pick: () => null },
];
const bare = word => word.toLowerCase().replace(/[’']/g, "");
/** The answer for "their there or theyre", or null. */
export function wordChoice(text) {
  const said = String(text ?? "").toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ").trim().replace(/[?.!]+$/, ""); if (said.length > 120 || !/\b(?:or|vs|versus|and|between)\b/.test(said)) return null;
  for (const set of SETS) {
    const any = `(?:${set.words.map(bare).join("|")})`, run = new RegExp(`\\b${any}(?:(?:,| or| vs\\.?| versus| and|, or|/|,? or is it) ?${any})+\\b|\\b${any}(?: ${any})+ (?:or|and|vs) ${any}\\b`).exec(said); if (!run) continue;
    const used = new Set(run[0].match(new RegExp(`\\b${any}\\b`, "g"))); if (used.size < 2 && !/^its\b.* its$/.test(run[0])) continue;
    const before = said.slice(0, run.index).trim(), rest = said.slice(run.index + run[0].length).trim(), asks = /^(?:(?:so |ok |hey |athena |wait )*(?:(?:is it|do i (?:use|write|say)|should i (?:use|write)|which (?:one )?(?:is (?:it|right|correct)|do i use)|whats?(?: is)? the difference between|difference between|when do i use|how do i use|when to use|explain|which is right)(?: spelled)?)?)$/.test(before);
    if (!asks && before.split(" ").length > 6) return null;
    const found = rest && !/^(?:in|for) (?:a |this |the )?(?:sentence|homework)/.test(rest) ? set.pick(rest) : before && !asks ? set.words[0] === "affect" ? set.pick(before) : null : null;
    return `${found ? `It is **${found[0]}**: ${found[1]}.\n\n` : ""}${set.rules.map(rule => `- ${rule}`).join("\n")}`;
  }
  return null;
}

const TRICKS = { "7x8": "Count 5, 6, 7, 8: 56 = 7 × 8.", "6x8": "It rhymes: six times eight is forty-eight.", "6x6": "It rhymes: six times six is thirty-six.", "6x7": "Six and seven, so they knew, six times seven is forty-two.", "8x8": "I ate and I ate till I fell on the floor, eight times eight is sixty-four." };
/** "whats 7 times 8 and how do i remember it", with a way to get there. */
export function timesTrick(text) {
  const m = /^(?:(?:what|whats|what's|how much is|hey|ok|so) (?:is )?)*(\d{1,2}) ?(?:times|x|×|\*) ?(\d{1,2})\b(.*)$/i.exec(String(text ?? "").replace(/[’]/g, "'").trim()) ?? /^(?:(?:an? )?(?:easy |good )?(?:trick|rhyme|way) (?:for|to remember)|how (?:do|can) (?:i|we|my \w+) (?:remember|learn|memorize)) (\d{1,2}) ?(?:times|x|×|\*) ?(\d{1,2})\b(.*)$/i.exec(String(text ?? "").trim()); if (!m) return null;
  const asks = /\b(?:remember|memorize|trick|easy way|learn|rhyme|way for)\b/i.test(String(text)); if (!asks || /\d/.test(m[3] ?? "")) return null;
  const [a, b] = [Number(m[1]), Number(m[2])].sort((x, y) => x - y), out = a * b; if (a < 2 || b > 12) return null;
  const way = b === 9 || a === 9 ? (n => `Take ten times ${n}, that is ${10 * n}, and take one ${n} away: ${9 * n}.`)(b === 9 ? a : b) : a === 5 || b === 5 ? (n => `Half of ten times ${n}: half of ${10 * n} is ${5 * n}.`)(a === 5 ? b : a) : a === 2 ? `Double ${b}.` : a === 4 || b === 4 ? (n => `Double it twice: ${n}, ${2 * n}, ${4 * n}.`)(a === 4 ? b : a) : b === 10 ? "Put a zero behind it." : b === 11 && a < 10 ? "Write the number twice." : a === 3 || b === 3 ? (n => `Twice ${n} is ${2 * n}, and one more ${n} is ${3 * n}.`)(a === 3 ? b : a) : b === 12 ? `Ten times ${a} is ${10 * a}, twice ${a} is ${2 * a}, together ${out}.` : `Five times ${b} is ${5 * b}, ${a - 5 === 1 ? `one more ${b}` : `${a - 5} more ${b}s are ${(a - 5) * b}`}${a - 5 === 1 ? "" : ", together"} ${out === 5 * b + b ? `makes ${out}` : out}.`;
  return `${m[1]} × ${m[2]} is **${out}**.\n\n${TRICKS[`${a}x${b}`] ? `${TRICKS[`${a}x${b}`]}\n\nOr work it out: ` : "A way to get there: "}${way}`;
}
