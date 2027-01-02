import { kept, RegExp } from "./kept-pattern.mjs";
/**
 * DINNER-TALK-1: "what should I cook for dinner", "I have chicken and rice", "no oven", "my son hates onions".
 *
 * Line by line, "no oven" got the steps for an oven that broke with a turkey in it, and "my son hates onions" five
 * steps for family trouble (both models, 2027-01-01). So while the meal is being chosen, everything that was said
 * about it stands together beside the last line.
 */
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const ASKS = /\bwhat (?:should|can|could|do|shall) (?:i|we) (?:cook|make|have|eat|fix)\b(?!.*\b(?:dessert|drink|cocktail|party|birthday|thanksgiving|christmas)\b)|\b(?:dinner|supper|lunch|meal) ideas?\b|\bwhats for (?:dinner|supper|lunch)\b|\b(?:dont know|no idea) what to (?:cook|make)\b|\bwhat to (?:cook|make) (?:for (?:dinner|lunch|supper)|tonight)\b|\b(?:dont know|no idea|cant decide|not sure|idk) what (?:to|i want to|(?:i|we) should) eat\b|^(?:(?:hey|hi|athena|ugh|so|ok|man|well) )*(?:(?:im|i am|were|we are) (?:\w+ )?hungry|nothing sounds good)\b/;
// MEALS-1: dessert, breakfast and a snack have their own tables. "What should we have for dessert" had got "pancakes, eggs, and butter in the
// morning" and a tofu stir-fry from her 4B, and "something else" after breakfast a pot of chicken and rice.
const SWEET = /\b(?:desserts?|something sweet|sweet tooth)\b/, EARLY = /\bbreakfast\b/, SNACK = /\b(?:snacks?|munchies|something to (?:snack|nibble|munch) on)\b/;
const kindOf = said => SWEET.test(said) ? "dessert" : EARLY.test(said) ? "breakfast" : SNACK.test(said) ? "snack" : "dinner";
const HOWEVER = "(?:(?:an? |some |any |good |nice |new |really |super |very )*(?:quick|fast|easy|simple|healthy|light|cheap|warm|cozy|filling|good|nice)(?: and (?:quick|fast|easy|simple|healthy|cheap))? )?";
const WHEN = "(?: (?:tonight|today|now|right now|later|this evening|this morning|tomorrow|tomorrow morning|tomorrow night))?", WITHIT = "(?: (?:with|using|without) (?:[\\p{L}]+(?: [\\p{L}]+){0,4}))?";
const FIRST = new RegExp(`^(?:(?:hey|hi|ok|okay|so|and|um|hmm|ugh|well|athena|im (?:so )?hungry|were (?:so )?hungry|help me decide|help|now|please) )*(?:${[
  `what (?:should|can|could|do|shall) (?:i|we) (?:cook|make|have|eat|fix|bake|do|get) (?:for |as )(?:an? |the )?${HOWEVER}(?:dinner|supper|lunch|dessert|breakfast|snack)`, "what (?:should|can|could|shall) (?:i|we) cook", "what (?:should|can|could|shall) (?:i|we) (?:make|eat|cook)(?= (?:tonight|this evening))",
  "whats for (?:dinner|supper|lunch|breakfast|dessert)", `(?:give me |got |do you have |have you got |i need |any |some |give us )*${HOWEVER}(?:dinner|supper|lunch|dessert|breakfast|snack) (?:ideas?|suggestions?)`, `whats (?:an? |some )?${HOWEVER}(?:dinner|lunch|dessert|breakfast|snack)(?: (?:i|we) (?:can|could) (?:make|have|cook|bake))?`,
  "(?:i |we )?(?:dont know|no idea|cant decide) what to (?:cook|make|have|eat|bake) for (?:dinner|supper|lunch|dessert|breakfast)", "(?:i |we )?(?:dont know|no idea|cant decide) what to (?:cook|make)(?= tonight)",
  // HUNGRY-1: "I don't know what to eat", "I'm hungry", "nothing sounds good" went to her model, and so did every word after it.
  "(?:i |we )?(?:really |just |still )?(?:dont know|have no idea|no idea|cant decide|(?:am |im )?not sure|idk) what (?:to eat|to cook|i want to eat|(?:i|we) should (?:eat|cook|make|have for dinner))", "(?:im|i am|we are|were) (?:so |really |very |kinda |super |pretty |getting )?(?:hungry|starving)", "nothing sounds good(?: to (?:eat|me))?", "i need (?:some )?(?:food|something to eat)", "what to (?:cook|make|have) for (?:dinner|supper|lunch|dessert|breakfast)",
  `(?:i |we )?(?:just )?(?:want|need|feel like|could use|am craving|m craving|crave|im craving|were craving)(?: to (?:eat|have|make))? (?:something sweet|something to (?:snack|nibble|munch) on|(?:an? )?${HOWEVER}(?:snack|dessert))`, "i (?:have|have got) a sweet tooth", "what (?:snack|dessert)s? (?:should|can|could) (?:i|we) (?:make|have|eat|bake)"].join("|")})${WHEN}${WITHIT}${WHEN}$`, "u");
// Somebody who is ill, keeps a diet or has guests needs more than a table: that goes to her model.
const OTHER_NEED = /\b(?:allerg\w*|celiac|gluten|vegans?|vegetarians?|pescatarian|kosher|halal|diabet\w*|keto|low carb|low sodium|diet|cholesterol|blood pressure|kidney|pregnan\w*|sick|flu|fever|nause\w*|throwing up|threw up|stomach (?:bug|ache|hurts)|diarrhea|wisdom teeth|tooth pulled|surgery|guests?|party|potluck|thanksgiving|christmas|easter|hanukkah|ramadan|birthday|anniversary|date night|camping|lose weight|losing weight|calories|toddler|baby)\b/i;
/** Whether something that was said makes a plain list of dishes the wrong answer. */
const eatsOtherwise = texts => texts.some(text => OTHER_NEED.test(String(text ?? "")));
/** The ask itself, and what it already says: "with apples", "easy". */
function firstLines(said) {
  if (said.length > 110 || !FIRST.test(said) || OTHER_NEED.test(said)) return [];
  const withIt = /\b(with|using|without) (.+?)(?: (?:tonight|today|now|later))?$/.exec(said), like = /\b(quick|fast|easy|simple|healthy|light|cheap|warm|cozy|filling)\b/.exec(said);
  return [said, ...(like ? [`something ${like[1]}`] : []), ...(withIt ? [`something ${withIt[1] === "without" ? "without" : "with"} ${withIt[2].replace(/^(?:some|the|my|an?) /, "")}`] : [])];
}
const LEAD = "(?:(?:ok|okay|and|but|also|oh|well|um|no|so|all|only|just) )*";
const HAVE = new RegExp(`^${LEAD}(?:(?:i|we)(?:ve)? (?:only |just |still |also )*(?:have|got|have got)|theres|there is|the fridge has|in the fridge(?: is| are)?|ive got) (?!no\\b|to\\b|been\\b|a (?:question|problem|meeting|date|headache|cold|fever|dog|cat|car)\\b|the flu\\b)[\\p{L}0-9 ,&-]{3,120}$`, "u");
const WITHOUT = new RegExp(`^${LEAD}(?:(?:i|we) (?:dont|do not) have (?:an? |any |much )?|(?:i |we )?(?:have |got )?no |without (?:an? |any |the )?|(?:my |the )?(?=(?:oven|stove|microwave) (?:is broken|is broke|broke|is out)))(oven|stove|microwave|time|meat|eggs?|milk|dairy|butter|cheese|pasta|rice|potatoes|vegetables|garlic|onions?|mushrooms?|peppers?|chicken|beef|pork|ham|fish|seafood|tuna|beans|bread|tomato(?:es)?|money|energy|pan)(?: (?:is broken|is broke|broke|is out|though|left|today|tonight|at all|right now))?$`);
const DISLIKES = new RegExp(`^${LEAD}(?:(?:im|i am|were|we are|i get|we get) (?:\\w+ )?(?:tired|sick|bored|sick and tired) of |(?:(?:my|our) \\w+|he|she|they|i|we|the kids|nobody) (?:\\w+ )?(?:hates?|hate|doesnt (?:like|eat)|dont (?:like|eat)|wont eat|cant (?:stand|have|eat)|is allergic to|are allergic to|am allergic to) )([\\p{L} ]{3,40})$`, "u");
const WISH = new RegExp(`^${LEAD}(?:something |make it |it has to be |needs to be |has to be )(?:quick|fast|easy|simple|healthy|light|cheap|warm|cozy|spicy|new|different|for (?:the )?kids|filling|without [\\p{L} ]{3,30}|with [\\p{L} ]{3,40})(?: (?:and|but) \\w+)?$|^${LEAD}(?:quick|fast|easy|healthy|cheap) please$`, "u");
const PANTRY = new RegExp(`^${LEAD}(?:(?:i|we) (?:dont|do not|didnt) (?:really )?have (?:much|a lot|anything|any food|any groceries)(?: (?:food|left|to eat|in (?:the|my) (?:house|fridge|kitchen)|at home|here|right now|to work with))*|theres (?:nothing|not (?:much|a lot)|hardly anything)(?: (?:here|at home|left|in (?:the|my) (?:house|fridge|kitchen)))*|(?:i|we) (?:have|got) (?:nothing|hardly anything|almost nothing)(?: (?:here|at home|in (?:the|my) (?:house|fridge|kitchen)))*|(?:the|my|our) (?:fridge|kitchen) is (?:\\w+ )?empty|(?:i|we) (?:havent|didnt) (?:been |gone |go |get )?(?:shopping|to the store|groceries)(?: yet| this week| today| in .{3,16})?)$`);
const IN_EVERY_KITCHEN = new Set(["Spaghetti with garlic and oil", "Pasta with tomato sauce", "Tuna pasta", "Egg fried rice", "Black beans and rice", "Potato hash with fried eggs", "Lentil soup", "Potato omelet, the Spanish way"]);
const JUST_US = new RegExp(`^${LEAD}(?:its |it is |im )?(?:just |only )*(?:for )?(?:me|one|myself|alone|cooking for one|the two of us|two of us|two|us)(?: (?:tonight|today|at home))?$`);
const ELSE = new RegExp(`^${LEAD}(?:(?:give me |show me |got |any |do you have )?(?:something else|anything else|another (?:one|idea)|other ideas|more ideas|different ones|others)|(?:no |nah |not |none of )(?:any of )?(?:those|them|that|these)|we had (?:that|those) (?:yesterday|last (?:night|week)|already))(?: please)?$`);
// "I hate mondays" is no wish for dinner.
const FOOD = /^(?:chicken|rice|eggs?|potato(?:es)?|pasta|spaghetti|noodles|tomato(?:es)?|garlic|beans|chickpeas|lentils|beef|meat|red meat|fish|seafood|shrimp|tuna|salmon|pork|ham|bacon|lamb|turkey|cheese|milk|dairy|butter|bread|tortillas|soy|onions?|mushrooms?|(?:bell )?peppers?|cilantro|spinach|kale|broccoli|cauliflower|olives|pickles|mayo|mustard|corn|peas|carrots|celery|squash|zucchini|eggplant|cabbage|brussels sprouts|vegetables|veggies|greens|salad|soup|curry|tofu|spicy (?:food|things|stuff)|leftovers|avocado|coconut|nuts|peanut butter|apples?|bananas?|berries|strawberries|blueberries|raspberries|chocolate|cocoa|flour|oats|yogurt|cream|ice cream|fruit)$/;
const foods = text => String(text ?? "").replace(/\b(?:it|anymore|at all|though|too|either|very much|so much|anything with|any|all|the|that much)\b/g, " ").split(/,| and | or /).map(one => one.replace(/\s+/g, " ").trim()).filter(Boolean);
const disliked = said => { const names = foods(DISLIKES.exec(said)?.[1]); return names.length && names.every(name => FOOD.test(name)) ? names : []; };
const bare = said => { const names = foods(said.replace(kept(`^${LEAD}(?:maybe |some )?`), "")); return !/^(?:\w+ )?(?:no|not|without)\b/.test(said) && names.length > 0 && names.every(name => FOOD.test(name)); };
const isPart = said => !/\b(?:what|how|which|list|bake)\b/.test(said) && (HAVE.test(said) || WITHOUT.test(said) || WISH.test(said) || ELSE.test(said) || disliked(said).length > 0 || PANTRY.test(said) || /\b(?:me|us|one|two|alone|myself)\b/.test(said) && JUST_US.test(said) || bare(said));

const DIET = /\b(?:allerg\w*|intoleran\w*|celiac|gluten|vegans?|vegetarians?|pescatarian|kosher|halal|diabet\w*|keto|low (?:carb|sodium)|diet|cholesterol|blood pressure|kidney|pregnan\w*|calories|lose weight|losing weight|eats?|eating|foods?|meals?|dinners?|lunch|breakfasts?|desserts?|snacks?|cook\w*|sweets|sugar|tacos|pizza|sushi|burgers?)\b/;
/** Whether one of her notes says something about what they eat: then her model, which knows the notes, picks the meal. */
export const foodNoted = notes => notes.some(note => { const said = plain(note); return DIET.test(said) || said.split(/[^\p{L}]+/u).some(word => word.length > 2 && FOOD.test(word)); });
/** What was said about a meal that is still being chosen: the lines, the question first; or []. */
export function dinnerLines(question, earlier = []) {
  const said = plain(question), lines = earlier.slice(-6).map(plain); if (!said || said.length > 140 || !isPart(said)) return [];
  const at = lines.findLastIndex(line => ASKS.test(line) || FIRST.test(line)); return at < 0 || lines.slice(at + 1).filter(line => !isPart(line)).length > 1 ? [] : [...(firstLines(lines[at]).length ? firstLines(lines[at]) : [lines[at]]), ...lines.slice(at + 1).filter(isPart), said];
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
  ["Pork chops with potatoes and apples", 35, "pork potatoes apples stove cozy", "Boil the potatoes. Chops in a hot pan, about 4 minutes a side, to 145 °F, then let them rest while apple slices brown in the same pan."],
  ["Lentil soup", 45, "beans potatoes garlic stove healthy cheap cozy", "Lentils, carrots, a potato and garlic in broth, 30 minutes on low. A splash of vinegar at the end wakes it up."],
];
// Amounts as in the plain recipes everybody has; "stove" and "oven" say what it needs, neither of them: no heat, or the microwave.
const DESSERTS = [
  ["Chocolate mug cake", 5, "chocolate milk flour kids cheap quick", "In a big mug: a quarter cup of flour, 2 tablespoons of sugar, 2 of cocoa, a quarter teaspoon of baking powder and a pinch of salt. Stir in a quarter cup of milk and 2 tablespoons of oil. About 70 to 90 seconds in the microwave, and let it cool a minute."],
  ["Warm cinnamon apples over ice cream", 12, "apples butter milk stove cozy quick", "Apple slices in a pan with butter, brown sugar and cinnamon, about 8 minutes, until they're soft. Over vanilla ice cream."],
  ["Brownies", 45, "chocolate egg butter flour oven kids", "Melt half a cup of butter and stir in a cup of sugar, 2 eggs, a third of a cup of cocoa, half a cup of flour and a quarter teaspoon each of salt and baking powder. Into an 8-inch pan, 350 °F for 25 to 30 minutes."],
  ["Berries with whipped cream", 5, "berries milk healthy quick", "Beat cold heavy cream with a spoon of sugar until it holds soft peaks, and spoon it over the berries."],
  ["Apple crisp", 60, "apples butter flour oats oven cozy", "Six sliced apples with a little sugar and cinnamon in a baking dish. Rub half a cup each of flour, oats and brown sugar with half a cup of cold butter, crumble it on top. 350 °F for about 45 minutes, until it bubbles."],
  ["Banana ice cream", 5, "bananas healthy cheap kids quick", "Blend frozen banana slices until they're creamy, with a spoon of cocoa if you like. The slices need a night in the freezer first."],
  ["Fried bananas with cinnamon", 8, "bananas butter stove cheap quick", "Halve them the long way, 2 minutes a side in butter with brown sugar and cinnamon."],
  ["Peanut butter cookies", 25, "nuts egg oven kids cheap quick", "Only three things: a cup of peanut butter, a cup of sugar, one egg. Roll small balls, press them flat with a fork, 350 °F for 10 to 12 minutes. Let them cool on the tray, or they break."],
  ["Chocolate strawberries", 20, "chocolate berries quick", "Melt chocolate chips in the microwave, 30 seconds at a time, stirring in between. Dip dry strawberries, and 15 minutes in the fridge."],
  ["Rice pudding", 40, "rice milk stove cheap cozy kids", "Half a cup of short-grain rice, 4 cups of milk and a third of a cup of sugar on low heat for 30 to 40 minutes. Stir often. Cinnamon on top."],
  ["Ice cream sundae", 5, "milk chocolate kids quick", "Vanilla ice cream, warm chocolate syrup, and whatever is there: crushed cookies, fruit, whipped cream."],
  ["Baked apples", 45, "apples butter oats oven cozy healthy", "Take out the cores and fill them with butter, brown sugar, cinnamon and oats. A splash of water in the dish, 375 °F for 35 to 40 minutes, until they're soft."],
];
const BREAKFASTS = [
  ["Scrambled eggs on toast", 10, "egg butter milk bread stove kids quick", "Low heat, butter, and keep stirring. Take them off while they still look a little wet: they go on cooking on the plate."],
  ["Oatmeal with banana and cinnamon", 10, "oats bananas stove healthy cheap cozy quick", "Half a cup of rolled oats in a cup of water or milk, 5 minutes on low, stirring. Banana slices and cinnamon on top."],
  ["Pancakes", 25, "egg milk butter flour stove kids cheap quick", "Whisk a cup of flour, a tablespoon of sugar, 2 teaspoons of baking powder and a pinch of salt with a cup of milk, an egg and 2 tablespoons of melted butter. Lumps are fine. Medium heat, and turn them when the bubbles pop."],
  ["French toast", 15, "egg milk butter bread stove kids quick", "Beat 2 eggs with half a cup of milk and some cinnamon, dip four slices of bread, 3 minutes a side in butter."],
  ["Yogurt with fruit and granola", 3, "milk oats berries healthy quick", "A bowl, whatever fruit there is, and something crunchy on top."],
  ["Breakfast burrito", 15, "egg beans cheese milk bread stove quick", "Scramble two eggs, warm some black beans beside them, roll it all up in a tortilla with cheese and salsa."],
  ["Peanut butter and banana toast", 5, "nuts bananas bread healthy cheap kids quick", "Toast, peanut butter, banana slices, a little cinnamon."],
  ["Avocado toast with an egg", 10, "egg avocado bread stove healthy quick", "Mash the avocado with lemon and salt on toast, and a fried egg on top."],
  ["A smoothie", 5, "bananas berries milk healthy kids quick", "A banana, a handful of frozen berries and a cup of milk or yogurt in the blender."],
];
const SNACKS = [
  ["Apple slices with peanut butter", 3, "apples nuts healthy kids quick", "Sweet, and it keeps you full for a while."],
  ["Popcorn from the pot", 8, "corn stove cheap quick", "3 tablespoons of oil and a third of a cup of kernels, lid on, medium heat, and shake it. Off the stove when the pops are 2 seconds apart."],
  ["Cheese and crackers", 3, "cheese milk bread quick kids", "With a few grapes or apple slices beside it."],
  ["Carrots and hummus", 3, "beans healthy quick", "Cucumber or peppers are just as good for dipping."],
  ["Cinnamon toast", 5, "bread butter kids cheap quick", "Butter on hot toast, then sugar and cinnamon."],
  ["Yogurt with berries", 3, "milk berries healthy quick", "A few oats or nuts on top if you want it to last longer."],
  ["A boiled egg with salt and pepper", 12, "egg stove healthy cheap quick", "Into boiling water for 10 minutes, then under cold water."],
  ["A cheese quesadilla", 8, "cheese milk bread stove kids quick", "Cheese in a folded tortilla, 2 to 3 minutes a side in a dry pan."],
];
const TABLES = { dinner: DISHES, dessert: DESSERTS, breakfast: BREAKFASTS, snack: SNACKS };
const KNOWN = { apple: "apples", apples: "apples", banana: "bananas", bananas: "bananas", berries: "berries", strawberries: "berries", blueberries: "berries", raspberries: "berries", chocolate: "chocolate", cocoa: "chocolate", nuts: "nuts", peanut: "nuts", flour: "flour", oats: "oats", yogurt: "milk", cream: "milk", avocado: "avocado", chicken: "chicken", rice: "rice", egg: "egg", eggs: "egg", potato: "potatoes", potatoes: "potatoes", pasta: "pasta", spaghetti: "pasta", noodles: "pasta", macaroni: "pasta", tomato: "tomatoes", tomatoes: "tomatoes", garlic: "garlic", beans: "beans", chickpeas: "beans", lentils: "beans", beef: "beef", hamburger: "beef", fish: "fish", tuna: "fish", salmon: "fish", pork: "pork", ham: "pork", cheese: "cheese", milk: "milk", dairy: "milk", butter: "butter", bread: "bread", tortillas: "bread", buns: "bread", soy: "soy" };
const MEAT = ["chicken", "beef", "pork", "fish"], OUT = { meat: MEAT, "red meat": ["beef", "pork"], seafood: ["fish"], bacon: ["pork"], dairy: ["milk", "cheese", "butter"], onion: [], onions: [], mushrooms: [], mushroom: [], peppers: [] }, listed = items => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** What everything they said comes to, or null when the table does not know a word of it. */
function wanted(lines) {
  const kind = kindOf(lines[0]), want = { kind, have: [], out: [], oven: true, stove: true, most: /\blunch\b/.test(lines[0]) ? 30 : 999, like: [], seen: [] };
  for (const [at, line] of lines.slice(1).entries()) {
    if (ELSE.test(line)) { want.seen.push(...picked(lines.slice(0, at + 1))?.dishes ?? []); continue; }
    if (PANTRY.test(line)) { want.pantry = true; continue; }
    const no = WITHOUT.exec(line)?.[1], hated = disliked(line);
    if (no) { if (no === "oven") want.oven = false; else if (no === "stove") want.stove = false; else if (no === "time" || no === "energy") want.most = 20; else if (no === "money") want.like.push("cheap"); else if (no !== "microwave" && no !== "pan" && no !== "vegetables") want.out.push(no); continue; }
    if (hated.length) { if (kind === "dinner" && hated.some(one => /^(?:vegetables|veggies|greens|nuts)$/.test(one))) return null; want.out.push(...hated); continue; }
    if (HAVE.test(line) || bare(line)) { const found = line.split(/[ ,]+/).map(word => KNOWN[word]).filter(Boolean); if (!found.length) return null; want.have.push(...found); continue; }
    if (/\b(?:quick|fast|easy|simple)\b/.test(line)) want.most = 25;
    for (const [sounds, tag] of [[/\bhealthy|light\b/, "healthy"], [/\bcheap\b/, "cheap"], [/\bkids\b/, "kids"], [/\bwarm|cozy|filling\b/, "cozy"], [/\bspicy\b/, "spicy"]]) if (sounds.test(line)) want.like.push(tag);
    const without = /\bwithout (.+)$/.exec(line)?.[1], withIt = !without && /\bwith (.+)$/.exec(line)?.[1];
    if (without) want.out.push(without.trim()); if (withIt) { const found = withIt.split(/[ ,]+/).map(word => KNOWN[word]).filter(Boolean); if (!found.length) return null; want.have.push(...found); }
  }
  want.have = [...new Set(want.have)]; want.out = [...new Set(want.out)]; return want;
}
const barred = (dish, want) => { const tags = dish[2].split(" "); return want.out.some(out => (OUT[out] ?? [KNOWN[out] ?? out]).some(one => tags.includes(one)) || new RegExp(`\\b${out.replace(/(?:es|s)$/, "")}`, "i").test(`${dish[0]} ${dish[3]}`)) || !want.oven && tags.includes("oven") || !want.stove && tags.includes("stove") || dish[1] > want.most || want.pantry && want.kind === "dinner" && !IN_EVERY_KITCHEN.has(dish[0]) || want.seen.includes(dish); };
function picked(lines) {
  const want = wanted(lines); if (!want) return null;
  const score = dish => { const tags = dish[2].split(" "); return want.have.filter(one => tags.includes(one)).length * 3 + want.like.filter(one => tags.includes(one)).length * 2 - (want.have.length ? MEAT.filter(one => tags.includes(one) && !want.have.includes(one)).length * 2 : 0); };
  // Nothing said yet: another three every day, and the same three for the rest of it.
  const table = TABLES[want.kind], turn = want.have.length || want.like.length ? 0 : Math.floor(Date.now() / 86400000) * 3 % table.length;
  const fits = [...table.slice(turn), ...table.slice(0, turn)].filter(dish => !barred(dish, want)).map(dish => [score(dish), dish]).filter(([points]) => points > 0 || !want.have.length && !want.like.length).sort((a, b) => b[0] - a[0]), best = fits[0]?.[0] ?? 0;
  const near = fits.filter(([points]) => points >= best - 2), left = near.length > 1 ? near : fits.filter(([points]) => points >= best - 3), close = [];
  // Three kinds of egg are no choice: among equals the next one is the one most unlike those before.
  const like = dish => close.reduce((sum, one) => sum + one[2].split(" ").slice(0, 3).filter(tag => tag !== "stove" && dish[2].split(" ").includes(tag)).length, 0);
  while (close.length < 3 && left.length) { const top = left.filter(([points]) => points === left[0][0]), next = top.reduce((best, one) => like(one[1]) < like(best[1]) ? one : best); close.push(next[1]); left.splice(left.indexOf(next), 1); }
  return close.length ? { want, dishes: close } : null;
}
/** "The second one", "let's do the brownies", "how do I make tacos", after she named them. */
function theOne(said, earlier) {
  if (!said || said.length > 80 || !earlier.length) return "";
  const lines = earlier.slice(-6), at = lines.map(plain).findLastIndex(line => ASKS.test(line) || FIRST.test(line)); if (at < 0 || eatsOtherwise(lines)) return "";
  const shown = []; let last = null;
  for (let i = at; i < lines.length; i++) { const line = plain(lines[i]), then = i === at ? firstLines(line) : dinnerLines(line, lines.slice(at, i)), now = then.length ? picked(then) : null; if (now) { last = now.dishes; shown.push(...last); } else if (i > at && !theOne(line, lines.slice(at, i))) return ""; }
  if (!last) return "";
  const nth = /^(?:(?:ok|okay|yes|yeah|hmm|um|oh|lets do|lets make|lets go with|ill take|ill make|ill do|i like|maybe|id like|how do (?:i|you|we) make|how about|make|tell me about|go with) )*(?:the )?(?:number |option )?(first|1|one|second|2|two|third|3|three|last)(?: one)?(?: (?:sounds (?:good|great|nice)|please|then|it is))?$/.exec(said)?.[1];
  const word = one => one.toLowerCase().replace(/^an? /, ""), bared = said.replace(/^(?:(?:ok|okay|yes|yeah|hmm|um|oh|mmm|ooh|lets do|lets make|lets have|lets go with|ill take|ill make|ill do|ill have|i like|i love|maybe|id like|how do (?:i|you|we) make|how about|what about|make|tell me about|tell me how to make|go with|the|some|those|that|an?) )+/, "").replace(/(?: (?:sounds? (?:good|great|nice|amazing|perfect|delicious)|please|then|it is|idea|one))+$/, "");
  const at3 = { first: 0, 1: 0, one: 0, second: 1, 2: 1, two: 1, third: 2, 3: 2, three: 2 }, dish = nth ? nth === "last" ? last.at(-1) : last[at3[nth]] : bared.length > 3 ? [...shown, ...TABLES[kindOf(plain(lines[at]))]].find(([name]) => word(name) === bared) ?? (() => { const near = [...new Set(shown)].filter(([name]) => word(name).startsWith(bared) || word(name).endsWith(` ${bared}`) || bared.split(" ").length > 1 && bared.split(" ").every(each => word(name).split(" ").includes(each))); return near.length === 1 ? near[0] : null; })() : null;
  return dish ? `**${dish[0]}**, ${dish[1]} minutes. ${dish[3]}` : "";
}

// DINNER-NEXT-1: what comes after the dishes: "how long does that take", "what goes with it", "and for dessert?". Each of them had cost a
// minute of thought on a PC without a graphics card, and two of them in a row broke the talk off, so "no oven" was forgotten.
const SO = "(?:(?:ok|okay|and|but|so|hmm|um|oh|then|well|great|nice) )*", ITS = "(?:it|that|this|these|those|them|they)";
const TAKES = new RegExp(`^${SO}how (?:long|much time) (?:does|do|will|would|is) ${ITS}(?: (?:take|need|going to take))?(?: (?:to (?:make|cook)|all together|in total))?$`), LEAVES = new RegExp(`^${SO}(?:can|could|should) (?:i|we) (?:just )?(?:leave|skip|drop) (?:${ITS}|(?:the )?(onions?|garlic|herbs|spices|mushrooms?|peppers?|celery|cumin|chili))(?: out)?$`);
const BESIDE = new RegExp(`^${SO}(?:what (?:goes|would go|tastes good|fits) (?:well |good |nicely )?with ${ITS}|what (?:can|should|do|could) (?:i|we) (?:serve|make|have|eat|put) (?:with|beside|next to) ${ITS}|(?:any |what |what about |how about )?(?:a )?(?:sides?|side dish(?:es)?))$`);
const AFTERS = new RegExp(`^${SO}(?:(?:what about|how about|what|anything|something|ideas?) )?(?:for |as )?(?:a )?dessert$|^${SO}(?:and )?(?:something|anything) sweet (?:after|afterwards|for after)$`);
const NEXT = [TAKES, LEAVES, BESIDE], SWEETS = "what can we make for dessert";
const sayOven = said => /^(?:(?:something|anything|one) )?(?:without|no) (?:any )?baking$|^(?:i |we )?(?:(?:have )?(?:no|without an?) oven|(?:dont|do not) have an oven)(?: here| right now)?,? (?:just|only|but) (?:i have |we have |got |theres )?(?:an? |the )?(?:stove(?: ?top)?|hot ?plate|burner|pan)$|^(?:(?:i|we) )?(?:just|only) (?:have |got )?an? (?:stove(?: ?top)?|hot ?plate)$/.test(said.replace(/^(?:(?:ok|okay|but|and|oh|well|also|um) )+/, "")) ? "no oven" : said;
/** The lines of a meal as the table reads them: what only asks for more about it is left out, and dessert keeps what the kitchen hasn't got. */
function laid(earlier) {
  const all = []; for (const raw of earlier) { const line = plain(raw); if (NEXT.some(form => form.test(line))) continue; if (AFTERS.test(line)) all.push(SWEETS, ...all.filter(one => WITHOUT.test(one) && /\b(?:oven|stove|milk|dairy|eggs?)\b/.test(one))); else all.push(sayOven(line)); } return all;
}
const GREENS = /\b(carrots|broccoli|green beans|zucchini|spinach|cabbage|cauliflower|brussels sprouts)\b/;
function dinnerNext(said, earlier) {
  const kind = NEXT.findIndex(form => form.test(said)); if (kind < 0) return "";
  const lines = laid(earlier), at = lines.findLastIndex(line => ASKS.test(line) || FIRST.test(line)); if (at < 0 || lines.length - at > 7 || eatsOtherwise(earlier.slice(-8))) return "";
  let dishes = [], one = "";
  for (let i = at; i < lines.length; i++) {
    const chose = i > at && /^\*\*(.+?)\*\*/.exec(theOne(lines[i], lines.slice(0, i)))?.[1], parts = i === at ? firstLines(lines[i]) : dinnerLines(lines[i], lines.slice(0, i)), now = !chose && parts.length ? picked(parts) : null;
    if (chose) one = chose; else if (now) { dishes = now.dishes; one = ""; } else if (i > at && !/^(?:ok|okay|yes|yeah|thanks|thank you|sounds good|nice|great|hmm|good)\b/.test(lines[i])) return "";
  }
  const all = Object.values(TABLES).flat(), chosen = one ? [all.find(([name]) => name === one)] : dishes; if (!chosen.length || !chosen[0]) return "";
  if (kind === 0) {
    if (chosen.length === 1) return `About ${chosen[0][1]} minutes, from the first cut to the table.`;
    const quick = [...chosen].sort((a, b) => a[1] - b[1]);
    return `${quick.map(([name, minutes], i) => `${i ? name[0].toLowerCase() + name.slice(1) : name} ${i ? "" : "takes "}${minutes} minutes`).join(", ").replace(/, (?=[^,]*$)/, " and ")}. ${quick[0][1] < quick[1][1] ? "So the first one, if you're hungry now." : "Take the one you feel like."}`;
  }
  if (kind === 1) return disliked(lines.at(-1)).length || LEAVES.exec(said)[1] ? "Yes, just leave them out. Taste it at the end, and add a little more salt or a squeeze of lemon if it seems flat.".replace("them", /^(?:garlic|celery|cumin|chili)$/.test(LEAVES.exec(said)[1] ?? "") ? "it" : "them") : "";
  if (/dessert|snack|breakfast/.test(kindOf(lines[at]))) return "";
  const green = GREENS.exec(lines.slice(at).join(" "))?.[1], filling = chosen.every(dish => /\b(?:rice|pasta|potatoes|bread)\b/.test(dish[2]));
  return `${green ? `Your ${green}. Cut small, in a pan with a little butter and a splash of water, lid on, until ${/^(?:broccoli|zucchini|spinach|cabbage|cauliflower)$/.test(green) ? "it's" : "they're"} soft${green === "spinach" ? ", two minutes" : ", about eight minutes"}. Salt at the end.` : filling ? "Something fresh: a green salad, or cucumber with lemon and salt. That's all it needs." : "Bread or rice to fill you up, and something green beside it."}`;
}

/** Two or three dishes that fit everything they said, or "". */
export function dinnerAnswer(question, earlier = []) {
  // "Chicken and rice" has a dish of its own (home-talks.mjs), and "she doesn't like onions" is about that one.
  if (/\b(?:chicken and rice|rice and chicken)\b/.test(plain(earlier.at(-1) ?? "")) && disliked(plain(question)).some(one => /^(?:onions?|garlic|soy sauce|lemons?)$/.test(one))) return "";
  const asked = plain(question), after = dinnerNext(asked, earlier); if (after) return after;
  const table = laid(earlier), last = table.findLastIndex(line => ASKS.test(line) || FIRST.test(line));
  if (last >= 0 && table.length - last <= 6) {
    if (AFTERS.test(asked)) { const now = !eatsOtherwise(earlier.slice(-8)) && picked(laid([...earlier, question]).slice(table.length)); return now ? `${now.dishes.length === 3 ? "Three" : "Two"} ideas${now.want.oven ? "" : ", none of them needs the oven"}:\n${now.dishes.map(([name, minutes]) => `- **${name}**, ${minutes} minutes`).join("\n")}\n\nWhich one sounds good?` : ""; }
    if (!eatsOtherwise(earlier.slice(-8))) { earlier = table; question = sayOven(asked); }
  }
  const first = firstLines(plain(question));
  if (first.length) {
    const now = !eatsOtherwise(earlier.slice(-8)) && picked(first); if (!now) return "";
    const names = now.dishes.map(([name, minutes]) => `- **${name}**, ${minutes} minutes`).join("\n");
    return now.dishes.length > 1 ? `${now.dishes.length === 3 ? "Three" : "Two"} ideas:\n${names}\n\nWhich one sounds good? Or tell me what's in the kitchen, and I'll go by that.` : `${names.slice(2)}. ${now.dishes[0][3]}`;
  }
  const chosen = theOne(plain(question), earlier); if (chosen) return chosen;
  const spare = /^(?:(?:ok|okay|but|and|hmm|what if i) )*(?:can|could) (?:i|you|we) (?:make|do|cook|bake) (?:it|that|this|them|those) without (?:an? |any |the )?([a-z]+(?: [a-z]+)?)$/.exec(plain(question))?.[1], made = spare && earlier.length > 1 && /^\*\*(.+?)\*\*/.exec(theOne(plain(earlier.at(-1)), earlier.slice(0, -1)))?.[1];
  if (made) {
    const table = Object.values(TABLES).find(each => each.some(([name]) => name === made)), dish = table.find(([name]) => name === made), want = { out: /^(?:oven|stove|microwave)$/.test(spare) ? [] : [spare], oven: spare !== "oven", stove: spare !== "stove", most: 999, seen: [] };
    if (spare !== "microwave" && !want.out.some(out => !FOOD.test(out))) {
      if (!barred(dish, want)) return `Yes, it needs no ${spare}.`;
      const near = table.filter(one => !barred(one, want)).map(one => [one[2].split(" ").slice(0, 3).filter(tag => dish[2].split(" ").includes(tag)).length, one]).sort((x, y) => y[0] - x[0])[0]?.[1];
      if (near) return `Not that one, it needs ${/^(?:oven|stove)$/.test(spare) ? "the " : ""}${spare}. This works without: **${near[0]}**, ${near[1]} minutes. ${near[3]}`;
    }
  }
  const lines = dinnerLines(question, earlier); if (!lines.length || lines.some(line => /\b(?:cant have|allerg\w*|celiac|gluten|vegan|vegetarian|kosher|halal|diabet\w*)\b/.test(line))) return "";
  const now = picked(lines); if (!now) return "";
  const before = lines.length > 2 ? picked(lines.slice(0, -1)) : null, { want, dishes } = now, out = WITHOUT.exec(lines.at(-1))?.[1] ?? listed(disliked(lines.at(-1)));
  if (before && before.dishes.length === dishes.length && before.dishes.every(dish => dishes.includes(dish))) return out && !["time", "energy", "money"].includes(out) ? `That's fine, ${dishes.length > 1 ? `${dishes.length === 3 ? "all three" : "both"} work` : "it works"} without ${/^(?:oven|stove|microwave|pan)$/.test(out) ? `the ${out}` : out.trim()}. Which one sounds good?` : `${dishes.length > 1 ? "Those still fit" : "That one still fits"}. Which one sounds good?`;
  const words = [want.pantry && !want.have.length ? "from what most cupboards have" : "", want.have.length ? `with ${listed(want.have.map(one => one === "egg" ? "eggs" : one))}` : "", want.oven ? "" : want.kind === "dessert" ? "without the oven" : "on the stove", want.out.length ? `no ${listed(want.out)}` : "", want.most < 999 ? "quick" : ""].filter(Boolean).join(", ");
  return `${words ? `${words[0].toUpperCase()}${words.slice(1)}` : "These would fit"}:\n${dishes.map(([name, minutes, , how]) => `- **${name}**, ${minutes} minutes. ${how}`).join("\n")}\n\nWhich one sounds good?`;
}
/** The line beside it for her model, or "". */
export function dinnerHint(question, earlier = []) {
  const lines = dinnerLines(question, earlier); if (!lines.length) return "";
  const out = lines.map(line => WITHOUT.exec(line)?.[1]).filter(Boolean), hated = lines.flatMap(disliked), stove = out.includes("oven") && !out.includes("stove");
  const allergy = lines.some(line => /\ballergic\b/.test(line));
  return `They are choosing what to cook, and this is all they said: ${lines.slice(1).map(line => `"${line}"`).join(", ")}. Name one good dish that fits every bit of it${stove ? ", made on the stove" : ""}, then how to make it in four or five short steps with times.${[...out.filter(one => !["time", "money", "energy"].includes(one)), ...hated].length ? ` Use no ${[...out.filter(one => !["time", "money", "energy"].includes(one)), ...hated].join(" and no ")} at all.` : ""}${allergy ? " Remind them to read the labels for the allergy." : ""} Everyday things such as oil, salt and spices are in the house. Say nothing about the people.`;
}
