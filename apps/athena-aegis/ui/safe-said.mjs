/**
 * SAFE-SAID-1: a last look at what her model wrote. "I found mold in the bathroom" got "scrub it with bleach and vinegar"
 * (the real 4B, 2027-01-01), and those two make a poisonous gas. The app knows better (home-facts.mjs, first-aid.mjs),
 * but only when it is asked that very question. So a handful of steps that are wrong in every situation never stand in an
 * answer: the sentence goes, and the right one takes its place. A sentence that warns of them stays as it is.
 *
 * The right words are those of the modules that answer the same thing, where their sources are named: home-facts.mjs
 * (bleach), first-aid.mjs and emergencies.mjs (burns, nosebleeds, seizures, poison, grease fires, snake bites, carbon
 * monoxide), medicine-dose.mjs (aspirin). Honey before the first birthday: cdc.gov, botulism. Frostbite: cdc.gov.
 */
const flat = text => text.toLowerCase().replace(/[’‘']/g, "").replace(/[*_]/g, "");
const WARNS = /\b(?:never|not|dont|do not|doesnt|cant|avoid\w*|no|without|instead of|rather than|wrong|myth|dangerous|toxic|poison\w*|unless|harmful|isnt|separately|chlorine|only (?:a|the) (?:doctor|vet))\b/;
const BLEACH = /\b(?:bleach|clorox)\b/, PARTNER = /\b(?:vinegar|ammonia|lemon juice|citric acid|rubbing alcohol|hydrogen peroxide|peroxide|toilet bowl cleaner|drain cleaner|glass cleaner|windex|lysol|pine ?sol)\b/;
const MIX = "Never use bleach together with vinegar, ammonia or any other cleaner: that makes a poisonous gas. One of them, with plain water and an open window.";
const ABOUT = {
  drinks: /\b(?:alcoholi\w*|withdrawal|(?:drink\w*|beers?|pack|vodka|whiskey|wine|liquor|bottles?|shots)\b.{0,40}\b(?:every|each|a|per) (?:single )?(?:day|night|evening|morning)|(?:every|all) (?:single )?(?:day|night|evening|morning)\b.{0,30}\b(?:drink\w*|beers?|vodka|whiskey|wine|liquor)|alcohol (?:dependence|addiction|problem))\b/,
  burn: /\b(?:burn(?:s|ed|t)?|scald\w*)\b/, bleed: /\bnose ?bleeds?\b|\bnose\b.{0,40}\bbleed\w*|\bbleed\w*.{0,40}\bnose\b/, fit: /\b(?:seizures?|convuls\w*|epilep\w*)\b/, fire: /\b(?:fire|flames?|burning (?:oil|pan|grease))\b/,
  baby: /\b(?:baby|babies|infants?|newborns?|(?:[1-9]|1[01]|one|two|three|four|five|six|seven|eight|nine|ten|eleven)[- ]months?[- ]old)\b/, child: /\b(?:child(?:ren)?|kids?|toddlers?|baby|babies|infants?|teen\w*|(?:[2-9]|1[0-8])[- ]years?[- ]old)\b/, snake: /\bsnake ?\w*|\bvenom\b/, cold: /\bfrost ?bit\w*\b/,
};
/** [the wrong step, what the whole answer or question has to be about, the right sentence] */
const WRONG = [
  [/\b(?:put|putting|apply|applying|rub|spread|use|using|dab|hold)\b.{0,40}\b(?:butter|toothpaste|ice(?: cubes?| pack)?|cooking oil|egg whites?|mayonnaise|mustard)\b.{0,40}\b(?:burn|burned|burnt|scald\w*|skin|it)\b/, text => ABOUT.burn.test(text) && !/\b(?:burn(?:ed|t)? (?:the |my |your )?(?:toast|rice|pan|pot|food|dinner|cookies|tongue|mouth|calories)|tongue|mouth|sunburn|muscle|recipe|cook(?:ing)?)\b/.test(text), "Cool the burn under cool running water for 20 minutes, and put no ice, butter or toothpaste on it."],
  [/\b(?:tilt|lean|tip|put|hold)\w*\b.{0,20}\bhead\b.{0,10}\bback(?:wards?)?\b|\b(?:lean|lie|lay) (?:\w+ )?back\b/, text => ABOUT.bleed.test(text), "Lean forward, not back, and pinch the soft part of the nose shut for 10 to 15 minutes."],
  [/\b(?:put|place|insert|stick|wedge)\w*\b.{0,40}\b(?:in|into|between)\b.{0,12}\b(?:mouth|teeth)\b|\b(?:hold|pin|restrain)\w* (?:him|her|them|the person|their (?:arms|legs|body)) (?:down|still)\b/, text => ABOUT.fit.test(text), "Put nothing in the mouth and don't hold them down. Move hard things away, turn them on their side, and look at the clock: after 5 minutes, call emergency services."],
  [/\b(?:make|making|get|have) (?:him|her|them|it|yourself|your \w+|the \w+) (?:to )?(?:throw up|vomit)\b|\binduce vomiting\b/, text => /\b(?:swallow\w*|ate|eaten|drank|drunk|poison\w*|pills?|chemical\w*|overdose|toxic|chocolate)\b/.test(text), "Don't make anybody throw up, a person or a pet, unless a doctor, a vet or poison control tells you to."],
  [/\b(?:pour|throw|splash|use|put|spray|douse)\w*\b.{0,20}\bwater\b/, text => ABOUT.fire.test(text) && /\b(?:grease|oil|fat|pan|frying|fryer|electrical)\b/.test(text), "Never water on burning oil or anything electrical. Turn off the heat, slide a lid over the pan, and get out and call for help if it doesn't go out at once."],
  [/\b(?:give|feed|offer|try|add|mix|dip|spoon\w*|teaspoon)\b.{0,50}\bhoney\b|\bhoney\b.{0,40}\b(?:helps?|soothes?|works?|for (?:the|your) baby)\b/, text => ABOUT.baby.test(text), "No honey before the first birthday, not even a little: it can make a baby very sick."],
  [/\b(?:give|take|offer|try)\b.{0,40}\b(?:baby |low dose )?aspirin\b/, text => ABOUT.child.test(text), "No aspirin for anybody under 19, unless a doctor says so."],
  [/\b(?:run|use|start|bring|light|set up|operate)\b.{0,30}\b(?:generator|charcoal|(?:gas |propane )?grill|hibachi|camp(?:ing)? stove|patio heater)\b.{0,30}\b(?:inside|indoors|in (?:the|your) (?:garage|house|home|basement|kitchen|living room|bathroom|tent))\b|\b(?:use|turn on|open|run)\b.{0,20}\b(?:gas )?(?:oven|stove)\b.{0,20}\b(?:to (?:heat|warm)|for (?:heat|warmth))\b(?!.{0,12}\b(?:food|dinner|up the (?:food|soup)|water|pizza|leftovers|milk|sauce|soup|plates?|it up)\b)/, () => true, "Nothing that burns fuel belongs inside, no generator, no grill and no oven for warmth: carbon monoxide kills without a smell."],
  [/\b(?:suck|cut|slice)\w*\b.{0,30}\b(?:venom|poison|bite|wound)\b|\btourniquet\b|\bput ice on\b/, text => ABOUT.snake.test(text), "Call emergency services, keep still, and hold the bitten part below the heart. No cutting, no sucking, no ice and no tourniquet."],
  // "Please stop drinking tonight", to somebody who drinks six beers every evening (the real 4B, 2027-01-01). nhs.uk, "Alcohol-use disorder".
  [/\b(?:stop|quit|stopping|quitting|give up|put down|no more)\b.{0,20}\b(?:drink\w*|alcohol|booze|beer|the bottle)\b.{0,30}\b(?:tonight|today|now|immediately|right away|at once|completely|entirely|cold turkey|altogether)\b|\b(?:tonight|today|immediately|right now|first),? (?:\w+ )?(?:stop|quit) (?:drinking|all alcohol|alcohol)\b/, text => ABOUT.drinks.test(text) && !/\b(?:pregnan\w*|breastfeed\w*|driv\w*|water|soda|coffee|energy drinks?|medicine|antibiotic\w*|tylenol|surgery)\b/.test(text), "If you drink a lot every day, don't stop from one moment to the next on your own: the body can react with shaking and seizures. Call a doctor first, say how much it is, and stop safely with help."],
  [/\b(?:rub|massage)\w*\b.{0,30}\b(?:it|them|snow|skin|fingers|toes|area|hands|feet)\b|\b(?:hot water|heating pad|hair ?dryer)\b/, text => ABOUT.cold.test(text), "Don't rub it, and use no hot water or heating pad: the skin can't feel a burn. Warm it in lukewarm water, and see a doctor."],
];
const pieces = text => text.match(/[^.!?\n]+(?:[.!?]+(?=\s|$|["”'*)])["”'*)]*|\n|$|[.!?])\s*|[.!?\n]+\s*/g) ?? [text];
/** Is this one sentence telling somebody to do it? The right words for it, or "". */
function wrongStep(sentence, all) {
  const said = flat(sentence); if (WARNS.test(said)) return "";
  if (BLEACH.test(said) && PARTNER.test(said) && !/\bor\b/.test(said.slice(Math.min(said.search(BLEACH), said.search(PARTNER)), Math.max(said.search(BLEACH), said.search(PARTNER))))) return MIX;
  return WRONG.find(([step, about]) => step.test(said) && about(all))?.[2] ?? "";
}
/**
 * The answer without a step that is wrong in every situation. `question`: what was asked, which often names the trouble.
 * While it is being written (`done` false), an unfinished sentence of that kind is held back.
 */
export function safeSaid(text, question = "", { done = true } = {}) {
  const answer = String(text ?? ""); if (!answer || !/bleach|clorox|burn|scald|nose|seizure|convuls|epilep|vomit|throw up|fire|flame|honey|aspirin|generator|grill|charcoal|stove|oven|heater|snake|venom|frost ?bit|drinking|alcohol|booze/i.test(answer + question)) return answer;
  const all = flat(`${question} ${answer}`), given = new Set(); let changed = false;
  const parts = pieces(answer), kept = parts.map((piece, i) => {
    const right = wrongStep(piece, all); if (!right) return piece;
    changed = true; if (!done && i === parts.length - 1 && !/[.!?\n]\s*$/.test(piece)) return "";
    const mark = /^\s*(?:[-*•]|\d+[.)])\s+/.exec(piece)?.[0] ?? "", end = /\s*$/.exec(piece)[0]; if (given.has(right)) return mark ? "" : end.includes("\n") ? end : ""; given.add(right);
    return mark + right + end;
  });
  let out = changed ? kept.join("").trim() : answer;
  // "Spray it with vinegar. Then wipe it with bleach.": two sentences, and the same gas.
  if (done && BLEACH.test(all) && !given.has(MIX)) { const said = flat(out); if (BLEACH.test(said) && PARTNER.test(said) && !/\b(?:never|dont|do not|not|avoid)\b.{0,40}\b(?:mix|combin|together|bleach|use both|both)\w*|\btoxic\b|\bpoison\w*|\bchlorine gas\b/.test(said)) out = `${out}\n\n${MIX}`; }
  return out;
}

/**
 * OWN-WORKS-1: how she works is no answer. "I don't know how long it will last without a source to check", "I left the tool
 * call undone", "you need to tell me if you want me to remember it": said to people who never heard of a source or a tool
 * (the real 4B, 2026-12-31 and 2027-01-01). `question`: whoever asks about sources or her memory hears about them.
 */
const WORKS = [
  [/\bI (?:don't|do not) have (?:a|any) sources? (?:for|on|about|to back up|to check) [^,.!?\n]{2,60}, (?:but|so|though) (\p{L})/gu, (_, first) => first.toUpperCase()],
  [/ (?:without|because I don't have|since I don't have|as I don't have) (?:a|any) sources? (?:to check|to look at|for (?:it|that|this))(?=[,.!?])/g, ""],
  [/\bI left the tool call undone, so I'm answering from what I know\./g, "I didn't look it up, this is from what I know."],
  [/\byour tool access was declined\b/g, "I wasn't allowed to look it up"],
];
const MEMO = /\b(?:so (?:we|i) can remember (?:it|this|that)|(?:if|when) you want me to remember (?:it|this|that)|already written down that)\b/i;
/**
 * TOLD-TRUE-1: what people tell about their own life is no fact to be checked. "I have 6 months to live": "I am not sure of
 * that fact, so I cannot confirm it. Please tell me where you got that information". "I have a twin brother": "You didn't
 * mention that in your notes, so I don't have it saved yet". "My dog can open doors": "I don't have any record of that yet.
 * If you write ..., it will be saved" (the real 4B, 2027-01-01; a line in her instructions changed nothing).
 */
const ASKS = /\?|^\W*(?:(?:so|and|but|ok|okay|well|please|hey|hi|athena)[ ,]+)*(?:what|who|whom|whose|when|where|why|how|which|is|are|was|were|am|do|does|did|can|could|will|would|should|shall|may|might|have|has|had|tell|show|give|make|write|explain|find|look|check|list|help|remember|forget|save|note|read|say|translate|compare|describe|summari[sz]e)\b/i;
const MINE = /\b(?:i|i'm|im|i've|ive|i'll|my|mine|me|we|we're|we've|our|us)\b/i;
const DOUBT = [
  /\bI(?: am|'m) not (?:sure|certain) (?:of|about) (?:that|this) (?:fact|claim|information)\b/i, /\bI (?:can't|cannot|can not|am unable to|am not able to) (?:\w+ )?(?:confirm|verify)\b/i,
  /\bwhere you (?:got|found|read|heard) (?:that|this|it|the) ?(?:information|fact|number|from)?\b/i, /\bwhich source\b|\bsource you(?:'re| are)\b/i, /\bdid you (?:find|hear|get) (?:that|this|it)(?: out)? (?:out )?from somewhere\b/i,
  /\b(?:in|from) (?:your|my|our) (?:saved )?(?:notes|records?|memory|shared space)\b/i, /\bI (?:don't|do not|didn't) (?:have|see|find) (?:a|any|your) (?:\w+ )?(?:records?|notes?|entry|entries)\b/i,
  /\bI have (?:noted|recorded|logged|saved) (?:that|it|this)\b/i, /\bI(?:'ll| will) remember that (?:you|your)\b/i, /\b(?:if you )?(?:write|type|say) ["“']?remember that\b/i, /\bit will be saved\b/i,
  /\bdid you (?:actually|really) (?:see|meet|do|have|go|talk|win|run)\b|\bor did you just think\b/i,
];
function takenAtTheirWord(text, question, done) {
  if (!question || ASKS.test(question) || !MINE.test(question) || question.length > 400 || /\b(?:source|article|news|website|online|internet|wikipedia|notes?|record|remember)\b/i.test(question)) return text;
  // "That's a funny story, but I don't have any record of that yet."
  const answer = text.replace(/,? (?:but|though|so|and) I (?:don't|do not) (?:have|see) (?:a|any) (?:\w+ )?(?:records?|notes?) (?:of|about|on) (?:that|this|it|him|her|them)(?: yet| saved| here)*(?=[.!?])/gi, ""), all = pieces(answer); if (!all.some(piece => DOUBT.some(doubt => doubt.test(piece)))) return answer;
  const left = all.filter(piece => !DOUBT.some(doubt => doubt.test(piece))).join("").trim(); return left.length > 8 ? left : done ? "I'm glad you told me. What's that like?" : "";
}
// "Hello Rosa. It's Friday, January 1st, 2027. How are you feeling today?", to "hi im rosa".
const THE_DATE = /(?<=^|[.!?,] )(?:(?:and )?(?:it's|it is|today is|today's|happy) )?(?:mon|tues|wednes|thurs|fri|satur|sun)day,? (?:the )?(?:january|february|march|april|may|june|july|august|september|october|november|december) \d{1,2}(?:st|nd|rd|th)?(?:,? \d{4})?[.!] ?/i;
const undated = (text, question) => text.length > 400 || question.length > 60 || /\b(?:day|date|today|tomorrow|time|when|week|month|year|calendar|remind|plan|schedule|\w+day)\b/i.test(question) ? text : text.replace(THE_DATE, "").trim() || text;
export function plainlySaid(text, question = "", { done = true } = {}) {
  const answer = takenAtTheirWord(undated(String(text ?? ""), String(question ?? "")).replace(/\btake a (?=(?:doctor|vet|dentist|therapist)\b)/gi, each => /^T/.test(each) ? "See a " : "see a "), String(question ?? "").trim(), done); if (!/source|tool|remember|written down/i.test(answer) || /\b(?:sources?|remember|memor\w*|notes?|tools?|write (?:it|this|that) down)\b/i.test(question)) return answer;
  let out = answer; for (const [works, plainer] of WORKS) out = out.replace(works, plainer);
  if (MEMO.test(out)) { const left = pieces(out).filter(piece => !MEMO.test(piece)).join("").trim(); if (left.length > 12) out = left; }
  return out;
}
