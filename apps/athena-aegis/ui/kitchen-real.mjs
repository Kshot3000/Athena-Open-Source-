/**
 * KITCHEN-REAL-1: short questions beside the stove. "What temp should steak be
 * for medium rare", "and well done", "how long do I bake a potato", "in the
 * microwave", "at what temperature" right after the chicken's minutes, "I only
 * have 1 egg", "in grams please", "what's step 3". They went to her model, which
 * had only its memory for a number, or lost what was being cooked.
 *
 * Read 2027-01-01, in our own words. Steak: statefoodsafety.com "How to safely
 * cook a steak" and the USDA's 145 °F with 3 minutes of rest. Potatoes:
 * idahopotato.com (oven, 210 °F inside) and Iowa State University Extension
 * (microwave). Rice: usarice.com, its cooking chart. Pasta: Kansas State
 * University's cooking sheet. Gas marks: 1 is 275 °F, and each mark 25 °F more.
 * Cold store: foodsafety.gov. Meat and fish inside: foodsafety.gov, as in
 * cooking-times.mjs.
 *
 * Fixed rules, English, nothing stored.
 * @returns {{ answer: string } | { ask: string } | null} `ask` is the same question in words the readers know
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { nice, scaleRecipe } from "./recipe-scale.mjs";
import { stems } from "./list-words.mjs";

const plain = text => String(text ?? "").replace(/[’‘']/g, "").toLowerCase().replace(/½/g, " 1/2").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "").replace(/^(?:(?:ok|okay|so|and|oh|hey|athena|but|now|then|also|um|please)[, ]+)+/, "").replace(/,? (?:please|athena|then|though|again)$/, "");
const heat = f => `${f}°F (${Math.round((f - 32) * 5 / 9)}°C)`, whole = source => kept(`^(?:${source})$`);

// ── Steak ──────────────────────────────────────────────────────
const DONE = { rare: 120, "medium rare": 130, medium: 140, "medium well": 150, "well done": 160 };
const HOW_DONE = "(medium[ -]rare|medium[ -]well|well[ -]done|medium|rare)", STEAK = "(?:steaks?|rib ?eyes?|sirloin|filet(?: mignon)?|t[ -]bones?|new york strip|strip steak|flank steak|prime rib|roast beef)";
const HEAT_WORD = /\b(?:temp\w*|degrees|how hot|thermometer)\b/;
function steak(said, last) {
  const asked = HEAT_WORD.test(said) && new RegExp(`\\b${HOW_DONE}\\b`).exec(said)?.[1] || whole(`(?:what about |how about |for )?${HOW_DONE}`).exec(said)?.[1];
  if (!asked || /\b(?:burgers?|hamburgers?|ground|chicken|turkey|pork|tuna|salmon|fish|earth|metals?|lamb)\b/.test(said) || !new RegExp(`\\b${STEAK}\\b`).test(said) && !/\bsteak\b.*°F|steak is about/is.test(last.answer)) return null;
  const way = asked.replace("-", " "), f = DONE[way];
  return `A ${way} steak is about **${heat(f)}** in the middle${way === "well done" ? " or more" : ""}. Take it off a little before that, because it goes on cooking while it rests.\n\nRare 120, medium rare 130, medium 140, medium well 150, well done 160°F.${f < 145 ? ` The US government's advice is ${heat(145)} and 3 minutes of rest. Below that it is a matter of taste with a little risk, and not for someone pregnant, old, very young or ill.` : ""}`;
}

// ── Potatoes, pasta, rice ──────────────────────────────────────
const HOW_LONG = /\b(?:how long|how many minutes|how many mins|what temp\w*|how do (?:i|you|we)|how to|whats the best way to|at what|best way to)\b/;
const POTATO_NOT = /\b(?:sweet|yams?|fries|chips|wedges|salad|soup|mash\w*|casserole|skins|pancakes?|reheat\w*|leftover|boil\w*|air ?fry\w*|grill\w*|instant|slow|crock|keep|last|store|grow|plant|recipe|pounds?|people|calories|cut|diced|hash)\b/;
const MICROWAVE = "Scrub it and prick it 6 to 8 times with a fork. On high for **5 minutes**, turn it over, then **2 to 5 minutes** more until a fork goes in easily. Two at a time at most. Let it stand a minute, it is very hot inside.";
const OVEN = `Bake it at **${heat(400)}** for about **an hour**, a small one less. Scrub it, prick it with a fork, and lay it on the rack without foil, so the skin gets crisp. It is done at ${heat(210)} inside, or when a fork goes in without a push.`;
function potato(said, last) {
  const before = /Scrub it, prick it|Scrub it and prick it/.test(last.answer);
  if (before && /^(?:what about |how about |and )?(?:in|with|using) (?:the |a )?microwave$/.test(said)) return MICROWAVE;
  if (before && /^(?:what about |how about |and )?(?:in|with) (?:the |an )?oven$/.test(said)) return OVEN;
  if (!/\bpotato(?:es|s)?\b/.test(said) || !HOW_LONG.test(said) || POTATO_NOT.test(said)) return null;
  return /\bmicrowav\w*\b/.test(said) ? MICROWAVE : /\b(?:bak\w+|oven|roast a)\b/.test(said) ? OVEN : null;
}
const PASTA = "(?:pasta|spaghetti|noodles|penne|macaroni|fettuccine|fettucine|linguine|rigatoni|fusilli|rotini|angel hair|bow ?ties|farfalle|ziti|shells)";
function pasta(said) {
  if (!whole(`how (?:long|many minutes) (?:do i |do you |does |should i |to |for )*(?:boil|cook|take to cook)?(?: the| my)? ?${PASTA}(?: (?:take|need|boil|cook|to cook|to boil))*(?: for)?`).test(said)) return null;
  return "The package says it best, because every shape is different: most dried pasta takes **8 to 12 minutes**, thin ones like angel hair less, whole grain longer, fresh pasta only a few minutes.\n\n1. 4 quarts of water for a pound, and wait until it boils hard\n2. Pasta in, and stir right away so nothing sticks\n3. Taste one a minute before the time is up. It should still be a little firm\n\nTell me the minutes on the package, and say “set a timer for 9 minutes”.";
}
const RICE = [["long grain white", 2, "15 to 18 minutes", /\b(?:white|long[- ]grain|basmati|jasmine|regular)\b/], ["medium grain white", 1.5, "15 to 18 minutes", /\bmedium[- ]grain\b/], ["short grain white", 1.25, "15 to 18 minutes", /\b(?:short[- ]grain|sushi)\b/], ["brown", 2.25, "40 to 45 minutes", /\bbrown\b/]];
const cups = n => `${nice(n)} cup${n > 1 ? "s" : ""}`, NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: .5, "half a": .5, "1/2": .5, "1 1/2": 1.5, "3/4": .75 };
function rice(said, last) {
  const party = /\*\*([\d ½/]+) cups?\*\* of dry rice/.exec(last.answer)?.[1].replace("½", " 1/2"), after = party && /^(?:how much|how many cups(?: of)?) (?:of )?(?:water|liquid)(?: (?:do i need|for that|for it|does (?:it|that) need|with that|goes in|to use))?(?: (?:do i need )?for \d+ people)?$/.test(said), on = !!party || /of water(?: for)? 1 cup of|comes to a boil with the rice/.test(last.answer);
  const same = /of dry ([a-z ]+) rice/.exec(last.answer)?.[1], more = on && /^(?:how much water |what about |how about |and )?(?:for |with )?(\d+ \d\/\d|\d\/\d|\d{1,2}|an?|one|two|three|four|five|six|half a) cups?(?: of (?:it|rice|that))?$/.exec(said)?.[1];
  if (more) said = `how much water for ${more} cup of ${same ?? "white"} rice`;
  else if (on && /^how long(?: for| does (?:it|that) take| do i (?:cook|boil) (?:it|that)(?: for)?)?$/.test(said)) said = `how long to cook ${same ?? "white"} rice`;
  if (on && /^(?:what about |how about |for |if its |its )?(?:the )?(brown|short grain|sushi|medium grain|long grain|white|basmati|jasmine)(?: rice| one)?$/.test(said)) said = `how much water for ${said.replace(/ rice$/, "")} rice`;
  if (!after && (!/\brice\b/.test(said) || !/\b(?:water|ratio|how long (?:do i |to |do you |does |should i )?(?:cook|boil|simmer)?|cook|liquid)\b/.test(said) || !/\b(?:how|what|whats|ratio)\b/.test(said) || /\b(?:cooker|instant|fried|cakes?|pudding|krispies|wild|cauliflower|wine|vinegar|paper|noodles?|leftover|keep|fridge|last|calories|reheat|people|persons|wash|rinse|phone|soup|stir|chicken|beans|timers?|left|alarm|(?:tell|remind|call) me|minutes)\b/.test(said))) return null;
  const many = after ? party.trim() : /\b(\d+ \d\/\d|\d\/\d|\d{1,2}(?:\.5)?|an?|one|two|three|four|five|six|half a) cups?\b/.exec(said)?.[1], read = many && (NUMBER[many] ?? (/^(\d+) (\d)\/(\d)$/.test(many) ? (m => Number(m[1]) + m[2] / m[3])(/^(\d+) (\d)\/(\d)$/.exec(many)) : /\//.test(many) ? (m => m[0] / m[1])(many.split("/")) : Number(many)));
  const n = read > 0 && read <= 20 ? read : 1, kind = RICE.find(([, , , words]) => words.test(said)) ?? RICE[0], sure = RICE.some(([, , , words]) => words.test(said));
  return `**${cups(n * kind[1])} of water** for ${cups(n)} of dry ${kind[0]} rice, and **${kind[2]}** on low with the lid on, once it comes to a boil with the rice in it. Then 5 minutes off the heat, lid still closed. It makes about ${cups(n * 3)}.${sure ? "" : `\n\nOther kinds want less or more: short grain ${cups(n * 1.25)}, medium grain ${cups(n * 1.5)}, brown ${cups(n * 2.25)} and 40 to 45 minutes.`}`;
}

// ── Fish, gas marks, the heat after the minutes ─────────────────
const FISH = "(salmon|fish|cod|tilapia|halibut|trout|tuna steak|sea bass|haddock)";
function fish(said) {
  const m = kept(`\\b(?:how (?:do|can) (?:i|you|we) (?:know|tell)|how to (?:know|tell)|when is)\\b.{0,20}\\b${FISH}\\b.{0,16}\\b(?:done|cooked|ready|finished)\\b`).exec(said); if (!m) return null;
  return `When it reaches **${heat(145)}** in the thickest part. Without a thermometer: push a fork in and turn it a little. Done, it comes apart in flakes and is no longer see-through in the middle. Still glassy? A minute or two more, and look again.`;
}
const ROUND = { 1: 140, 2: 150, 3: 160, 4: 180, 5: 190, 6: 200, 7: 220, 8: 230, 9: 240 }, F = mark => 250 + 25 * mark;
function gas(said, last) {
  let m = /^(?:what(?:s| is)? )?(?:is )?gas (?:mark )?(\d)(?: in (?:f|fahrenheit|c|celsius|degrees))?$|^what(?:s| is) gas mark (\d)\b.*$|^gas mark (\d) (?:to|in) .{1,20}$/.exec(said);
  if (m) { const mark = Number(m[1] ?? m[2] ?? m[3]); return mark >= 1 && mark <= 9 ? `Gas mark ${mark} is **${F(mark)}°F**, about ${ROUND[mark]}°C.` : null; }
  if (IN_GAS.test(said)) said = "what gas mark is that";
  if (!/\bgas mark\b/.test(said) || !/\b(?:what|whats|is|in|to|which|as|convert)\b/.test(said)) return null;
  m = /\b(\d{3})\b ?(?:°|degrees?)? ?(f|c|fahrenheit|celsius)?\b/.exec(said); const old = m ? null : /(\d{3}) ?°? ?F\b/.exec(last.answer); if (!m && !(old && /\b(?:that|it|this)\b/.test(said))) return null;
  const n = Number((m ?? old)[1]), f = m && (/^c/.test(m[2] ?? "") || !m[2] && n < 250) ? n * 9 / 5 + 32 : n, mark = Math.round((f - 250) / 25); if (mark < 1 || mark > 9) return f >= 212 && f < 263 ? `That is below gas mark 1, which is 275°F or about 140°C. Most gas ovens show it as ½ or ¼.` : null;
  return `${Math.abs(F(mark) - f) < 1 || m && /^c/.test(m[2] ?? "") ? "" : "About "}${Math.abs(F(mark) - f) < 1 || m && /^c/.test(m[2] ?? "") ? "G" : "g"}as mark **${mark}**, which is ${F(mark)}°F or about ${ROUND[mark]}°C.`;
}
const IN_GAS = /^(?:(?:what(?:s| is) (?:it|that) )?in |as (?:a )?)?gas(?: mark)?$/;
const HOW_HOT = /^(?:at |to )?(?:what|which) (?:temp\w*|heat|degrees|oven temp\w*)(?: (?:do i|should i|should it|is that|for that|do you)\b.{0,24})?$|^how hot(?: (?:should|does|must) (?:the oven|it) (?:be|need to be))?$|^what should (?:i|the oven) (?:set|be set|preheat)(?: the oven)?(?: (?:to|at))?$/;
function howHot(said, last) {
  if (!HOW_HOT.test(said)) return null;
  const text = last.answer.replace(/\*\*/g, ""), oven = /\b(?:at|to|oven at) (\d{3}°F \(\d{2,3}°C\))/.exec(text)?.[1] ?? /\boven (?:at|to) (\d{3} ?°F)/i.exec(text)?.[1]; if (!oven || !/\b(?:minutes|hours?|hour)\b/.test(text)) return null;
  const inside = /(?:shows|reaches|reach|done at) (\d{3}°F \(\d{2,3}°C\))/.exec(text)?.[1];
  return `The oven at **${oven}**.${inside && inside !== oven ? ` Done is ${inside} inside.` : ""}`;
}

// ── "And pork chops", "what about ground beef", "can I freeze it" ─
const FOOD = "((?:ground |raw |cooked |fried |smoked |hard ?boiled |deli |lunch )?(?:beef|pork|lamb|veal|chicken|turkey|duck|steaks?|pork chops?|chops|roast|burgers?|hamburgers?|sausages?|brats|bacon|ham|salmon|fish|tuna|shrimp|cod|tilapia|eggs?|meatloaf|meatballs|hot dogs|soup|stew|chili|pizza|rice|pasta|leftovers|lasagna|casserole|chicken breasts?|chicken thighs|wings|meat))";
const ANOTHER = whole(`(?:what about |how about |for )?(?:the |my |some )?${FOOD}`), FREEZE = /^(?:can|could|should) (?:i|you|we) freeze (?:it|that|them|this|those)$|^(?:can|could) (?:it|that|they) be frozen$|^(?:what about|and|how about|how long) (?:in |if i )?(?:the freezer|freeze (?:it|them)|frozen)$/;
function another(said, last) {
  const asked = plain(last.asked), text = last.answer, fridge = /US food safety chart, for a fridge/.test(text), inside = /should reach \*\*|^An? [a-z ]+ steak is about/.test(text);
  const m = ANOTHER.exec(said), was = kept(`\\b${FOOD}\\b`).exec(last.about ? plain(last.about) : asked)?.[1];
  if (m && /^Yes\. .*frozen at 0°F/.test(text)) return { ask: `can i freeze ${m[1]}` };
  if (m && fridge) return { ask: `how long does ${m[1]} keep in the fridge` };
  if (m && inside) return { ask: `what temp for ${m[1]}` };
  if (fridge && was && FREEZE.test(said)) return { ask: `can i freeze ${was}` };
  return null;
}

// ── About the recipe in this chat ───────────────────────────────
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, half: .5, "half a": .5 };
const amountIn = need => { const m = /^(?:(\d+) )?(\d+)\/(\d+)\b|^(\d+(?:\.\d+)?)\b/.exec(String(need).trim()); return m ? m[4] ? Number(m[4]) : Number(m[1] ?? 0) + m[2] / m[3] : null; };
const SHARES = [[1, 2, "half"], [1, 3, "a third"], [2, 3, "two thirds"], [3, 4, "three quarters"], [1, 4, "a quarter"]];
const LACK = /^(?:i |we )(?:dont|do not|didnt|havent|have no|ran out|run out|am out|are out|was out|forgot)(?: have| got)?(?: any| the| enough| out)?(?: of| to buy)? ?(?:any |the )?(.{3,30})$|^(?:im|were|i am|we are) (?:all )?(?:out of|missing|low on) (?:any |the )?(.{3,30})$/;
// What nobody has in the house for anything but baking: no recipe has to stand there.
const BAKING = /^(?:buttermilk|baking (?:powder|soda)|cream of tartar|corn ?starch|heavy cream|whipping cream|sour cream|brown sugar|powdered sugar|cake flour|self[- ]rising flour|molasses|vanilla(?: extract)?|yeast|breadcrumbs|half and half|evaporated milk|condensed milk|allspice|tahini|ricotta|corn syrup|shortening)$/;
function ofRecipe(said, last, recipe, ask) {
  let m = LACK.exec(said);
  if (m) { const what = (m[1] ?? m[2]).replace(/ (?:left|at home|here|in the house|right now)$/, "").trim(), needs = recipe?.needs.find(need => stems(what).length && stems(what).every(word => stems(need).includes(word))); if ((needs || BAKING.test(what)) && ask(`what can i use instead of ${what}`)) return { ask: `what can i use instead of ${what}` }; if (needs) return null; }
  if (!recipe) return null;
  m = /^(?:i|we) (?:only|just) (?:have|got) (half a|an?|one|two|three|four|five|half|\d+(?: \d\/\d)?|\d\/\d) (.{2,30})$/.exec(said) ?? /^(?:i|we) have only (half a|an?|one|two|three|four|five|half|\d+(?: \d\/\d)?|\d\/\d) (.{2,30})$/.exec(said);
  if (m) {
    const have = COUNT[m[1]] ?? amountIn(m[1]), words = stems(m[2].replace(/\bof\b/g, "")), need = recipe.needs.find(each => words.length && words.every(word => stems(each).includes(word))), want = need && amountIn(need); if (!want || !(have > 0)) return null;
    if (have >= want) return { answer: `That is enough. The recipe takes ${need}.` };
    const share = SHARES.find(([top, under]) => Math.abs(top / under - have / want) < .01), egg = /\begg/.test(m[2]), missing = want - have;
    const list = share && (scaleRecipe(`Ingredients\n${recipe.needs.map(each => `- ${each}`).join("\n")}`, "", { by: share, words: share[2] }) ?? "").split("\n").filter(line => line.startsWith("- ")).join("\n");
    return { answer: `The recipe takes ${need}. ${list ? `With ${m[1] === "a" || m[1] === "an" ? "one" : m[1]} you can make ${share[2]} of it:\n\n${list}` : `${m[1]} ${m[2]} is enough for about ${Math.round(have / want * 100)} % of it.`}${egg ? `\n\nOr make all of it, and for ${missing === 1 ? "the missing egg" : "each missing egg"} take ¼ cup of applesauce or mashed banana.` : `\n\nOr ask me what you can use instead.`}` };
  }
  const steps = recipe.steps ?? [], shown = Number(/^Step (\d{1,2})(?: of \d+)?:/.exec(last.step)?.[1] ?? 0), step = n => ({ answer: `Step ${n} of ${steps.length}: ${steps[n - 1].text}` });
  if (steps.length && (m = /^(?:what(?:s| is| was| does)|read(?: me)?|show(?: me)?|tell me|go to|repeat)? ?(?:the )?(?:step (\d{1,2})|(first|second|third|fourth|fifth|last) step)(?: (?:say|again))*$/.exec(said))) { const n = m[1] ? Number(m[1]) : m[2] === "last" ? steps.length : ["first", "second", "third", "fourth", "fifth"].indexOf(m[2]) + 1; return n >= 1 && n <= steps.length ? step(n) : { answer: `This recipe has ${steps.length} steps.` }; }
  const fresh = last.answer.length > 200 && /instructions|steps|directions/i.test(last.answer) && /ingredients/i.test(last.answer);
  if (steps.length && (shown || fresh) && /^(?:(?:whats|what is|what comes|what do i do) next|next(?: step| one)?|whats the next step|then(?: what)?|what now|(?:after that|and then)(?: what)?)$/.test(said)) return shown >= steps.length ? { answer: "That was the last step. Enjoy it." } : step(shown + 1);
  if (shown && /^(?:go back|back|previous(?: step)?|the one before|the step before)$/.test(said) && shown > 1) return step(shown - 1);
  if (steps.length && /^(?:how long (?:does|will|would) (?:it|this|that|the recipe|all (?:of )?(?:it|this|that)|the whole thing) (?:all )?take(?: (?:in total|altogether|to (?:make|cook)))?|how much time (?:does|will) (?:it|this|that) take|how long in total)$/.test(said)) {
    const timed = steps.map((each, i) => ({ i, times: each.times })).filter(each => each.times.length), all = timed.flatMap(each => each.times).reduce((sum, time) => sum + time.ms, 0) / 6e4; if (!timed.length || all > 1440) return null;
    const long = all >= 60 ? `${Math.floor(all / 60)} hour${all >= 120 ? "s" : ""}${Math.round(all % 60) ? ` ${Math.round(all % 60)} minutes` : ""}` : `${Math.round(all)} minutes`;
    return { answer: `The times in the steps come to about **${long}**, and the cutting, measuring and mixing come on top:\n\n${timed.map(each => `- Step ${each.i + 1}: ${each.times.map(time => time.label).join(", then ")}`).join("\n")}` };
  }
  if (/^(?:(?:can (?:i|you) (?:get|have|give me|do|show) (?:it|that|this|me that|me it|them) |(?:give|show) me (?:it|that|them|the amounts) |convert (?:it|that|them|this|the recipe) |what is (?:it|that) |whats (?:it|that) |make it |put it )?(?:in|to|into) (?:grams|metric|grams and ml|metric units|weight)|(?:in )?grams|convert to grams)$/.test(said)) {
    let hits = 0; const list = recipe.needs.map(need => { const dry = /\b(?:milk|water|broth|stock|juice|oil|cream|wine|vinegar)\b/i.test(need), m = /^((?:\d+ )?\d+(?:\/\d+)?(?:\.\d+)?) (cups?|tablespoons?|teaspoons?|tbsps?|tsps?) (?:of )?(.+)$/i.exec(need); if (!m) return `- ${need}`;
      if (dry) { const ml = amountIn(need) * (/^c/i.test(m[2]) ? 237 : /^t(?:ablesp|bsp)/i.test(m[2]) ? 15 : 5); hits += 1; return `- ${Math.round(ml / 5) * 5} ml ${m[3]}`; }
      const grams = /(\d[\d,.]*) grams/.exec(ask(`how many grams is ${m[1]} ${m[2]} of ${m[3].replace(/,.*$/, "")}`)?.replace(/\*\*/g, "") ?? "")?.[1]; if (!grams) return `- ${need}`; hits += 1; return `- ${grams} g ${m[3]}`; }).join("\n");
    return hits ? { answer: `About this much. Cups are never quite the same, so a scale is surer:\n\n${list}` } : null;
  }
  return null;
}

/**
 * @param {string} said
 * @param {{ asked?: string, answer?: string, recipe?: object|null, ask?: (words: string) => string|undefined }} on the question before, her answer to it, the last answer that read out a step, the recipe in this chat, and what the fixed answers say to other words
 */
export function kitchenReal(said, { asked = "", answer = "", step = answer, recipe = null, ask = () => "" } = {}) {
  const text = plain(said) || (/\bthen\b/i.test(said) ? "then what" : ""); if (!text || text.length > 130) return null;
  const last = { asked, answer: String(answer ?? ""), step: String(step ?? "") }, known = steak(text, last) ?? potato(text, last) ?? pasta(text) ?? rice(text, last) ?? fish(text) ?? gas(text, last) ?? howHot(text, last);
  return known ? { answer: known } : another(text, last) ?? ofRecipe(text, last, recipe, ask);
}
