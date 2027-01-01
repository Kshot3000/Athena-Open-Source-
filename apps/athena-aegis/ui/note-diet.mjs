/**
 * NOTE-DIET-1: what the people at the table don't eat, out of the notes and this chat, beside a question about food.
 *
 * "My wife Carol is vegetarian" stood in the notes and "Carol eats fish now" in the chat, and "what should I cook
 * for her" got a salad with chicken (the real 4B, 2027-01-01). The notes lie far above the question; here the ones
 * that count for this meal stand right beside it. Allergies have their own, checked answers in allergy-meals.mjs.
 */
const plain = text => String(text ?? "").toLowerCase().replace(/['’‘]/g, "").replace(/[.!,;?]+/g, " ").replace(/\s+/g, " ").trim();
const FOOD = "fish|seafood|shrimp|salmon|tuna|meat|red meat|beef|pork|ham|bacon|chicken|turkey|lamb|eggs?|dairy|milk|cheese|butter|gluten|bread|pasta|rice|mushrooms?|onions?|garlic|olives?|tomato(?:es)?|cilantro|peppers?|broccoli|peas|beans|lentils|spinach|kale|cabbage|brussels sprouts|cauliflower|eggplant|zucchini|squash|avocado|tofu|coconut|curry|spicy(?: food)?|hot food|sugar|sweets|vegetables|veggies|salad|soup|potatoes|nuts|peanuts";
const DIET = /\b(?:vegetarian|vegan|pescatarian|gluten ?free|celiac|coeliac|lactose(?: intolerant)?|dairy ?free|kosher|halal|keto|low ?carb)\b/;
const RULE = new RegExp(`${DIET.source}|\\b(?:doesnt|dont|wont|cant|cannot|can not|never|no longer|not|stopped|quit) (?:eat(?:ing|s)?|like|stand|have|touch) (?:any |the )?(?:${FOOD})\\b|\\b(?:hates?|dislikes?|despises?|allergic to|cant stand) (?:the (?:taste|smell) of )?(?:${FOOD})\\b|\\beats? (?:${FOOD}) (?:now|again|too|these days)\\b|\\beats (?:only|no|just) (?:${FOOD})\\b`);
const KIN = "wife|husband|partner|girlfriend|boyfriend|fianc[eé]e?|spouse|son|daughter|kids?|children|boys?|girls?|mom|mother|dad|father|sister|brother|grandma|grandpa|aunt|uncle|cousin|niece|nephew|friend|boss|neighbor|roommate|mother in law|father in law|in laws|parents|stepson|stepdaughter";
const HOME = /\b(?:wife|husband|partner|girlfriend|boyfriend|fianc[eé]e?|spouse|sons?|daughters?|kids?|children|boys|girls|stepson|stepdaughter|roommate)\b/;
const MEAL = /\b(?:dinners?|lunch|breakfast|brunch|supper|meals?|menu|recipes?|cook\w*|bake|grill|eat|food|snacks?|dish(?:es)?|potluck|bbq|barbecue|picnic|feed)\b/;
const OPEN = /\b(?:what|whats|which|ideas?|suggest\w*|something|anything|any good|recommend\w*|help me (?:decide|pick|plan)|plan|menu|recipes? for (?:tonight|dinner|her|him|them|us|my|the family))\b/;
const NOT_ASKED = /\b(?:fridge keep|how long|how much|safe to|calories|expire\w*|degrees|temperature|dog|cat|puppy|kitten|bird|fish tank)\b/;
const cut = text => String(text ?? "").replace(/\s+/g, " ").trim().replace(/[.!]+$/, "");

/** Who a line is about: { kin: [], names: [], own }. Names come from the notes ("My wife Carol ...") and capitals. */
function about(line, names) {
  const said = plain(line), kin = [...said.matchAll(new RegExp(`\\b(?:my|our) (?:(?:older|younger|oldest|youngest|little|big|best) )?(${KIN})\\b`, "g"))].map(m => m[1]);
  return { kin, names: names.filter(name => new RegExp(`\\b${name}s?\\b`).test(said)), own: /^(?:i|im|ive)\b|\b(?:and|but) (?:i|im)\b|^we\b/.test(said) };
}
const NAMED = new RegExp(`\\b(?:my|our) (?:(?:older|younger|oldest|youngest|little|big|best) )?(?:${KIN}) (?:is (?:called|named) |s name is )?([a-z]{2,16})\\b`), NO_NAME = /^(?:is|was|has|had|s|who|and|or|doesnt|dont|cant|wont|hates?|loves?|likes?|eats?|never|does|will|can|says?|just|still|in|on|at|from|to|with|for|the|a|only|really|are|were|came|comes|coming|gets?|got|wants?|needs?|went|lives?|works?|turns?|turned|started|starts|made|makes|also|now|too|not|no)$/;

/** The lines that count for the meal this question asks about, oldest first. `told`: the owner's lines of this chat. */
export function tableRules(question, notes = [], told = []) {
  const said = plain(question);
  if (!said || said.length > 200 || !MEAL.test(said) || !OPEN.test(said) || NOT_ASKED.test(said)) return [];
  const chat = told.filter(line => typeof line === "string" && line.length < 160 && !/\?/.test(line)).slice(-12), lines = [...notes.map(note => String(note?.text ?? note ?? "")), ...chat];
  const names = [...new Set(lines.map(line => NAMED.exec(plain(line))?.[1]).filter(name => name && !NO_NAME.test(name)))];
  const rules = lines.filter(line => RULE.test(plain(line))).map(line => ({ line: cut(line), ...about(line, names) })); if (!rules.length) return [];
  // "Carol" and "my wife" are the same, once a line said so.
  const linked = lines.map(line => about(line, names)).filter(each => each.kin.length === 1 && each.names.length === 1);
  const whole = who => { const kin = new Set(who.kin), all = new Set(who.names); for (const l of linked) { if (kin.has(l.kin[0]) || all.has(l.names[0])) { kin.add(l.kin[0]); all.add(l.names[0]); } } return { kin: [...kin], names: [...all], own: who.own }; };
  const meets = (a, b) => a.kin.some(k => b.kin.includes(k)) || a.names.some(n => b.names.includes(n));
  let who = about(question, names);
  if (!who.kin.length && !who.names.length) {
    if (/\b(?:for|with|feed) (?:her|him|them)\b|\b(?:she|he|they) (?:can|could|would|will|might|likes?|eats?)\b/.test(said)) { const last = told.slice(0, -1).concat(told.at(-1) === question ? [] : told.slice(-1)).map(line => about(line, names)).findLast(each => each.kin.length || each.names.length); if (!last) return []; who = last; }
    else if (/\bpotluck\b/.test(said)) return [];
    else if (/\b(?:just me|for me|myself|for one|alone)\b/.test(said)) return rules.filter(rule => rule.own && !rule.kin.length && !rule.names.length).map(rule => rule.line).slice(-4);
    else if (/\bfor (?:a|an|the|my|our|some|\d+|work|school|church) ?(?!family\b|whole family\b|kids\b|week\b|dinner\b|weekend\b)\w*/.test(said) && !/\bfor (?:the (?:whole )?family|dinner|tonight|the week|the weekend|us)\b/.test(said)) return [];
    else return rules.filter(rule => rule.own || rule.kin.some(k => HOME.test(k)) || rule.names.length && whole(rule).kin.some(k => HOME.test(k))).map(rule => rule.line).slice(-5);
  }
  const meant = whole(who), ours = /\b(?:us|we|me and|and me|and i)\b/.test(said);
  return rules.filter(rule => meets(whole(rule), meant) || ours && rule.own).map(rule => rule.line).slice(-5);
}
/** The line beside the question, or the messages as they were. */
export function withNoteDiet(messages, question, notes = []) {
  const last = messages.at(-1); if (last?.role !== "user" || typeof last.content !== "string") return messages;
  const told = messages.slice(0, -1).filter(m => m.role === "user" && typeof m.content === "string").map(m => m.content.split("\n\n(")[0]), rules = [...new Set(tableRules(question, notes, told))];
  if (!rules.length) return messages;
  const all = plain(rules.join(" . ")), fish = /\beats? (?:fish|seafood|salmon|tuna)\b|\bpescatarian\b/.test(all), means = /\bvegan\b/.test(all) ? " Vegan means no meat, no chicken, no fish, no eggs, no milk, no butter and no cheese." : /\b(?:vegetarian|pescatarian)\b/.test(all) ? ` That means no meat, no chicken, no ham and no bacon${fish ? ", but fish is fine" : ", and no fish"}.` : "";
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(What the owner told you about who eats: ${rules.join(". ")}.${rules.length > 1 ? " Where two differ, the later one counts." : ""}${means} Name only food that fits this, and don't explain it.)` }];
}
