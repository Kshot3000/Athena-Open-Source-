/**
 * DINNER-TALK-1: "what should I cook for dinner", "I have chicken and rice", "no oven", "my son hates onions".
 *
 * Line by line, "no oven" got the steps for an oven that broke with a turkey in it, and "my son hates onions" five
 * steps for family trouble (both models, 2027-01-01). So while the meal is being chosen, everything that was said
 * about it stands together beside the last line.
 */
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const ASKS = /\bwhat (?:should|can|could|do|shall) (?:i|we) (?:cook|make|have|eat|fix)\b(?!.*\b(?:dessert|drink|cocktail|party|birthday|thanksgiving|christmas)\b)|\b(?:dinner|supper|lunch|meal) ideas?\b|\bwhats for (?:dinner|supper|lunch)\b|\b(?:dont know|no idea) what to (?:cook|make)\b|\bwhat to (?:cook|make) (?:for (?:dinner|lunch|supper)|tonight)\b/;
const LEAD = "(?:(?:ok|okay|and|but|also|oh|well|um|no|so|all|only|just) )*";
const HAVE = new RegExp(`^${LEAD}(?:(?:i|we)(?:ve)? (?:only |just |still |also )*(?:have|got|have got)|theres|there is|the fridge has|in the fridge(?: is| are)?|ive got) (?!no\\b|to\\b|been\\b|a (?:question|problem|meeting|date|headache|cold|fever|dog|cat|car)\\b|the flu\\b)[\\p{L}0-9 ,&-]{3,120}$`, "u");
const WITHOUT = new RegExp(`^${LEAD}(?:(?:i|we) (?:dont|do not) have (?:an? |any |much )?|(?:i |we )?(?:have |got )?no |without (?:an? |any |the )?|(?:my |the )?(?=(?:oven|stove|microwave) (?:is broken|is broke|broke|is out)))(oven|stove|microwave|time|meat|eggs?|milk|dairy|butter|cheese|pasta|rice|potatoes|vegetables|garlic|onions?|mushrooms?|peppers?|chicken|beef|pork|ham|fish|seafood|tuna|beans|bread|tomato(?:es)?|money|energy|pan)(?: (?:is broken|is broke|broke|is out|though|left|today|tonight|at all|right now))?$`);
const DISLIKES = new RegExp(`^${LEAD}(?:(?:my|our) \\w+|he|she|they|i|we|the kids|nobody) (?:\\w+ )?(?:hates?|hate|doesnt (?:like|eat)|dont (?:like|eat)|wont eat|cant (?:stand|have|eat)|is allergic to|are allergic to|am allergic to) ([\\p{L} ]{3,40})$`, "u");
const WISH = new RegExp(`^${LEAD}(?:something |make it |it has to be |needs to be |has to be )(?:quick|fast|easy|simple|healthy|light|cheap|warm|cozy|spicy|new|different|for (?:the )?kids|filling|without [\\p{L} ]{3,30}|with [\\p{L} ]{3,40})(?: (?:and|but) \\w+)?$|^${LEAD}(?:quick|fast|easy|healthy|cheap) please$`, "u");
const ELSE = new RegExp(`^${LEAD}(?:(?:give me |show me |got |any |do you have )?(?:something else|anything else|another (?:one|idea)|other ideas|more ideas|different ones|others)|(?:no |nah |not |none of )(?:any of )?(?:those|them|that|these)|we had (?:that|those) (?:yesterday|last (?:night|week)|already))(?: please)?$`);
// "I hate mondays" is no wish for dinner.
const FOOD = /^(?:chicken|rice|eggs?|potato(?:es)?|pasta|spaghetti|noodles|tomato(?:es)?|garlic|beans|chickpeas|lentils|beef|meat|red meat|fish|seafood|shrimp|tuna|salmon|pork|ham|bacon|lamb|turkey|cheese|milk|dairy|butter|bread|tortillas|soy|onions?|mushrooms?|(?:bell )?peppers?|cilantro|spinach|kale|broccoli|cauliflower|olives|pickles|mayo|mustard|corn|peas|carrots|celery|squash|zucchini|eggplant|cabbage|brussels sprouts|vegetables|veggies|greens|salad|soup|curry|tofu|spicy (?:food|things|stuff)|leftovers|avocado|coconut|nuts)$/;
const foods = text => String(text ?? "").replace(/\b(?:it|anymore|at all|though|too|either|very much|so much|anything with|any|all|the|that much)\b/g, " ").split(/,| and | or /).map(one => one.replace(/\s+/g, " ").trim()).filter(Boolean);
const disliked = said => { const names = foods(DISLIKES.exec(said)?.[1]); return names.length && names.every(name => FOOD.test(name)) ? names : []; };
const bare = said => { const names = foods(said.replace(new RegExp(`^${LEAD}(?:maybe |some )?`), "")); return !/^(?:\w+ )?(?:no|not|without)\b/.test(said) && names.length > 0 && names.every(name => FOOD.test(name)); };
const isPart = said => !/\b(?:what|how|which|list|bake)\b/.test(said) && (HAVE.test(said) || WITHOUT.test(said) || WISH.test(said) || ELSE.test(said) || disliked(said).length > 0 || bare(said));

/** What was said about a meal that is still being chosen: the lines, the question first; or []. */
export function dinnerLines(question, earlier = []) {
  const said = plain(question), lines = earlier.slice(-6).map(plain); if (!said || said.length > 140 || !isPart(said)) return [];
  const at = lines.findLastIndex(line => ASKS.test(line)); return at < 0 || lines.slice(at + 1).filter(line => !isPart(line)).length > 1 ? [] : [...lines.slice(at).filter((line, i) => !i || isPart(line)), said];
}

// Her 4B roasted potatoes in twenty minutes, and a carrot was the whole dinner. So the dishes stand here, as anybody
// who cooks makes them: [name, minutes, what is in it and how it is done, how it goes]. Chicken at 165 °F, ground meat
// at 160 °F, as in cooking-times.mjs. What is in a dish is complete for the words in KNOWN.
const DISHES = [
  ["Chicken fried rice", 30, "chicken rice egg soy stove kids", "Cook the rice first and spread it out to dry a little. Brown small pieces of chicken in hot oil, 6 to 8 minutes, until no pink is left. Scramble two eggs beside it, then in with the rice, some peas and soy sauce."],
  ["One-pot chicken and rice", 45, "chicken rice garlic stove kids cheap", "Brown the chicken pieces on both sides, add the rice, some garlic and twice as much broth as rice. Lid on, low heat, 20 minutes, then 10 more off the heat. The thickest piece should reach 165 °F."],
  ["Lemon chicken over rice", 25, "chicken rice milk butter stove healthy", "Pound the breasts flat, salt them, 5 to 6 minutes a side in a hot pan, to 165 °F. Take them out, and stir butter and lemon juice into the pan for a sauce."],
  ["Chicken noodle soup", 40, "chicken pasta stove healthy cozy cheap", "Simmer the chicken in broth with sliced carrots and celery for 20 minutes. Pull it apart, cook the noodles in the soup, and the chicken goes back in."],
  ["Sheet pan chicken with potatoes and carrots", 50, "chicken potatoes oven kids healthy", "Thighs, potatoes and carrots in pieces, oil, salt and herbs, all on one pan at 425 °F for 35 to 40 minutes, until the chicken has 165 °F."],
  ["Potato omelet, the Spanish way", 35, "egg potatoes stove cheap", "Slice the potatoes thin and cook them slowly in oil until soft, about 20 minutes. Stir them into six beaten eggs, back into the pan, 5 minutes a side."],
  ["Potato hash with fried eggs", 25, "egg potatoes stove kids cheap quick", "Small cubes in oil, lid on for 8 minutes, then without it until they're brown, about 10 more. Fried eggs on top."],
  ["Eggs in tomato sauce", 25, "egg tomatoes garlic stove healthy cheap", "Simmer canned tomatoes with garlic and a little cumin for 10 minutes. Make four dents, break an egg into each, lid on until the whites are firm. With bread."],
  ["Omelet with ham and cheese", 10, "egg milk cheese pork stove kids quick", "Three eggs for each of you, medium heat, ham and cheese on one half, fold it over."],
  ["Egg fried rice", 20, "egg rice soy stove cheap quick", "Best with cold rice from yesterday. Scramble the eggs, take them out, fry the rice hot with frozen peas and soy sauce, and the eggs go back in."],
  ["Spaghetti with garlic and oil", 15, "pasta garlic stove cheap quick", "While the pasta boils, warm sliced garlic in plenty of olive oil until it's just golden. Toss it all with a splash of the pasta water and a little chili."],
  ["Pasta with tomato sauce", 25, "pasta tomatoes garlic stove kids cheap", "Warm garlic in oil, in with a can of tomatoes and a pinch of sugar, and let it simmer for 15 minutes while the pasta boils."],
  ["Stovetop mac and cheese", 20, "pasta milk cheese butter stove kids cozy quick", "Boil the pasta and keep a cup of its water. Off the heat, stir in butter, a little milk and plenty of grated cheddar, and the water until it's creamy."],
  ["Spaghetti with meat sauce", 40, "pasta beef tomatoes garlic stove kids", "Brown the ground beef well, add garlic and a can of tomatoes, and let it simmer for 25 minutes."],
  ["Tuna pasta", 15, "pasta fish stove cheap quick", "While the pasta boils, warm a can of tuna in olive oil with lemon and pepper. Toss it with a splash of the pasta water."],
  ["Bean quesadillas", 15, "beans milk cheese bread stove kids cheap quick", "Mash black beans with a little cumin, spread them on a tortilla with cheese, fold it, 3 minutes a side in a dry pan."],
  ["Black beans and rice", 30, "beans rice garlic stove healthy cheap", "While the rice cooks, warm the beans with garlic, cumin and some of their liquid. Salsa or avocado on top."],
  ["Chickpea curry with rice", 30, "beans rice garlic stove healthy cozy spicy", "Warm garlic and curry powder in oil, in with chickpeas and a can of coconut milk, and let it simmer for 15 minutes."],
  ["Tacos", 25, "beef tomatoes bread stove kids", "Brown the ground beef with chili powder, cumin and salt. Warm tortillas, lettuce, tomato and salsa on the table, and everybody builds their own."],
  ["Burgers in the pan", 20, "beef bread stove kids quick", "Patties a little wider than the buns, a hot pan, about 4 minutes a side, to 160 °F. Toast the buns in the same pan."],
  ["Grilled cheese and tomato soup", 15, "bread milk cheese butter tomatoes stove kids cozy quick", "Butter on the outside, cheese inside, slow heat, about 4 minutes a side, while the soup gets hot."],
  ["Baked salmon with rice and broccoli", 30, "fish rice oven healthy", "Salmon with oil, salt and lemon at 400 °F for 12 to 15 minutes, until it flakes. The broccoli can roast beside it."],
  ["Loaded baked potatoes", 65, "potatoes milk cheese butter oven kids cozy cheap", "Prick them, an hour at 400 °F. Cut them open, butter, cheese and whatever is in the fridge. In a hurry, 8 to 10 minutes in the microwave."],
  ["Pork chops with potatoes and apples", 35, "pork potatoes stove cozy", "Boil the potatoes. Chops in a hot pan, about 4 minutes a side, to 145 °F, then let them rest while apple slices brown in the same pan."],
  ["Lentil soup", 45, "beans potatoes garlic stove healthy cheap cozy", "Lentils, carrots, a potato and garlic in broth, 30 minutes on low. A splash of vinegar at the end wakes it up."],
];
const KNOWN = { chicken: "chicken", rice: "rice", egg: "egg", eggs: "egg", potato: "potatoes", potatoes: "potatoes", pasta: "pasta", spaghetti: "pasta", noodles: "pasta", macaroni: "pasta", tomato: "tomatoes", tomatoes: "tomatoes", garlic: "garlic", beans: "beans", chickpeas: "beans", lentils: "beans", beef: "beef", hamburger: "beef", fish: "fish", tuna: "fish", salmon: "fish", pork: "pork", ham: "pork", cheese: "cheese", milk: "milk", dairy: "milk", butter: "butter", bread: "bread", tortillas: "bread", buns: "bread", soy: "soy" };
const MEAT = ["chicken", "beef", "pork", "fish"], OUT = { meat: MEAT, "red meat": ["beef", "pork"], seafood: ["fish"], bacon: ["pork"], dairy: ["milk", "cheese", "butter"], onion: [], onions: [], mushrooms: [], mushroom: [], peppers: [] }, listed = items => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** What everything they said comes to, or null when the table does not know a word of it. */
function wanted(lines) {
  const want = { have: [], out: [], oven: true, stove: true, most: 999, like: [], seen: [] };
  for (const [at, line] of lines.slice(1).entries()) {
    if (ELSE.test(line)) { want.seen.push(...picked(lines.slice(0, at + 1))?.dishes ?? []); continue; }
    const no = WITHOUT.exec(line)?.[1], hated = disliked(line);
    if (no) { if (no === "oven") want.oven = false; else if (no === "stove") want.stove = false; else if (no === "time" || no === "energy") want.most = 20; else if (no === "money") want.like.push("cheap"); else if (no !== "microwave" && no !== "pan" && no !== "vegetables") want.out.push(no); continue; }
    if (hated.length) { if (hated.some(one => /^(?:vegetables|veggies|greens|nuts)$/.test(one))) return null; want.out.push(...hated); continue; }
    if (HAVE.test(line) || bare(line)) { const found = line.split(/[ ,]+/).map(word => KNOWN[word]).filter(Boolean); if (!found.length) return null; want.have.push(...found); continue; }
    if (/\b(?:quick|fast|easy|simple)\b/.test(line)) want.most = 25;
    for (const [sounds, tag] of [[/\bhealthy|light\b/, "healthy"], [/\bcheap\b/, "cheap"], [/\bkids\b/, "kids"], [/\bwarm|cozy|filling\b/, "cozy"], [/\bspicy\b/, "spicy"]]) if (sounds.test(line)) want.like.push(tag);
    const without = /\bwithout (.+)$/.exec(line)?.[1], withIt = !without && /\bwith (.+)$/.exec(line)?.[1];
    if (without) want.out.push(without.trim()); if (withIt) { const found = withIt.split(/[ ,]+/).map(word => KNOWN[word]).filter(Boolean); if (!found.length) return null; want.have.push(...found); }
  }
  want.have = [...new Set(want.have)]; want.out = [...new Set(want.out)]; return want;
}
const barred = (dish, want) => { const tags = dish[2].split(" "); return want.out.some(out => (OUT[out] ?? [KNOWN[out] ?? out]).some(one => tags.includes(one)) || new RegExp(`\\b${out.replace(/(?:es|s)$/, "")}`, "i").test(`${dish[0]} ${dish[3]}`)) || !want.oven && tags.includes("oven") || !want.stove && tags.includes("stove") || dish[1] > want.most || want.seen.includes(dish); };
function picked(lines) {
  const want = wanted(lines); if (!want) return null;
  const score = dish => { const tags = dish[2].split(" "); return want.have.filter(one => tags.includes(one)).length * 3 + want.like.filter(one => tags.includes(one)).length * 2 - (want.have.length ? MEAT.filter(one => tags.includes(one) && !want.have.includes(one)).length * 2 : 0); };
  const fits = DISHES.filter(dish => !barred(dish, want)).map(dish => [score(dish), dish]).filter(([points]) => points > 0 || !want.have.length && !want.like.length).sort((a, b) => b[0] - a[0]), best = fits[0]?.[0] ?? 0;
  const near = fits.filter(([points]) => points >= best - 2), left = near.length > 1 ? near : fits.filter(([points]) => points >= best - 3), close = [];
  // Three kinds of egg are no choice: among equals the next one is the one most unlike those before.
  const like = dish => close.reduce((sum, one) => sum + one[2].split(" ").slice(0, 3).filter(tag => tag !== "stove" && dish[2].split(" ").includes(tag)).length, 0);
  while (close.length < 3 && left.length) { const top = left.filter(([points]) => points === left[0][0]), next = top.reduce((best, one) => like(one[1]) < like(best[1]) ? one : best); close.push(next[1]); left.splice(left.indexOf(next), 1); }
  return close.length ? { want, dishes: close } : null;
}
/** Two or three dishes that fit everything they said, or "". */
export function dinnerAnswer(question, earlier = []) {
  const lines = dinnerLines(question, earlier); if (!lines.length || lines.some(line => /\b(?:cant have|allerg\w*|celiac|gluten|vegan|vegetarian|kosher|halal|diabet\w*)\b/.test(line))) return "";
  const now = picked(lines); if (!now) return "";
  const before = lines.length > 2 ? picked(lines.slice(0, -1)) : null, { want, dishes } = now, out = WITHOUT.exec(lines.at(-1))?.[1] ?? listed(disliked(lines.at(-1)));
  if (before && before.dishes.length === dishes.length && before.dishes.every(dish => dishes.includes(dish))) return out && !["time", "energy", "money"].includes(out) ? `That's fine, ${dishes.length > 1 ? `${dishes.length === 3 ? "all three" : "both"} work` : "it works"} without ${/^(?:oven|stove|microwave|pan)$/.test(out) ? `the ${out}` : out.trim()}. Which one sounds good?` : `${dishes.length > 1 ? "Those still fit" : "That one still fits"}. Which one sounds good?`;
  const words = [want.have.length ? `with ${listed(want.have.map(one => one === "egg" ? "eggs" : one))}` : "", want.oven ? "" : "on the stove", want.out.length ? `no ${listed(want.out)}` : "", want.most < 999 ? "quick" : ""].filter(Boolean).join(", ");
  return `${words ? `${words[0].toUpperCase()}${words.slice(1)}` : "These would fit"}:\n${dishes.map(([name, minutes, , how]) => `- **${name}**, ${minutes} minutes. ${how}`).join("\n")}\n\nWhich one sounds good?`;
}
/** The line beside it for her model, or "". */
export function dinnerHint(question, earlier = []) {
  const lines = dinnerLines(question, earlier); if (!lines.length) return "";
  const out = lines.map(line => WITHOUT.exec(line)?.[1]).filter(Boolean), hated = lines.flatMap(disliked), stove = out.includes("oven") && !out.includes("stove");
  const allergy = lines.some(line => /\ballergic\b/.test(line));
  return `They are choosing what to cook, and this is all they said: ${lines.slice(1).map(line => `"${line}"`).join(", ")}. Name one good dish that fits every bit of it${stove ? ", made on the stove" : ""}, then how to make it in four or five short steps with times.${[...out.filter(one => !["time", "money", "energy"].includes(one)), ...hated].length ? ` Use no ${[...out.filter(one => !["time", "money", "energy"].includes(one)), ...hated].join(" and no ")} at all.` : ""}${allergy ? " Remind them to read the labels for the allergy." : ""} Everyday things such as oil, salt and spices are in the house. Say nothing about the people.`;
}
