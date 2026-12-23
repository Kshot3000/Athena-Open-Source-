/**
 * ALLERGY-MEALS-1: meals for somebody with a food allergy, and "is pasta ok".
 *
 * Round 6 on a real PC (2026-12-23). "is pasta ok for dinner, my son is
 * allergic to eggs" got "Pasta is safe for your son if the sauce and toppings
 * are free of eggs", though many pastas are made with egg. "dinner ideas for
 * tonight, my son Max is allergic to eggs and peanuts", asked five times, got
 * pesto once and breaded chicken nuggets twice, and once the line "Every
 * single dish is without nuts and eggs". A week of dinners for an egg allergy,
 * asked of the same model four times, had turkey meatballs, lasagna and
 * "homemade pasta" in it. The model had been told the rules every time. An
 * allergy is no place for a guess, so the app answers these itself. It never
 * calls a food safe: it says what a dish is made of, where the allergen hides,
 * and that the label decides.
 *
 * All read 2026-12-23, facts only, in our own words. Food Allergy Research &
 * Education (foodallergy.org): "Tips for Avoiding Your Allergen" (what each of
 * the nine is called and where it is sometimes found), "How to Read a Food
 * Label" (the nine that a US label must name, that "may contain" lines are up
 * to the maker, that mollusks need not be named, read it every time) and
 * "Peanut" (pesto, chili, sauces, restaurants, tree nuts are a question for
 * the allergist). For egg also the two pages named in without-eggs.mjs.
 *
 * The dishes are ordinary ones made at home from plain things. Each carries
 * the allergens that are in it as it is written here, and only dishes that
 * carry none of the named ones are offered. Bread counts as wheat, milk, egg,
 * soy and sesame, because any of them may be in a loaf.
 */
const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}.?!,: -]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "");
const dots = list => list.map(each => `- ${each}`).join("\n");

const NAMES = { egg: "egg", peanut: "peanut", treenut: "tree nut", milk: "milk", wheat: "wheat", soy: "soy", fish: "fish", shellfish: "shellfish", sesame: "sesame" };
const TOKEN = {
  egg: "egg", eggs: "egg", peanut: "peanut", peanuts: "peanut", nut: "peanut treenut", nuts: "peanut treenut", treenut: "treenut", treenuts: "treenut",
  almond: "treenut", almonds: "treenut", walnut: "treenut", walnuts: "treenut", pecan: "treenut", pecans: "treenut", cashew: "treenut", cashews: "treenut", hazelnut: "treenut", hazelnuts: "treenut", pistachio: "treenut", pistachios: "treenut",
  milk: "milk", dairy: "milk", wheat: "wheat", soy: "soy", soya: "soy", fish: "fish", shellfish: "shellfish", shrimp: "shellfish", crab: "shellfish", lobster: "shellfish", prawns: "shellfish", seafood: "fish shellfish", sesame: "sesame", tahini: "sesame",
};
const JOIN = /^(?:and|or|both|also|all|any|plus|to|even)$/;
// After "and": the next thing said, not one more food.
const CLAUSE = /^(?:i|we|he|she|they|you|my|our|his|her|their|what|whats|can|could|is|are|so|needs?|wants?|would|will|its|im|were|hes|shes|theyre|the|a|an|there|that|this|tonight|today|tomorrow|for|have|has|had|loves?|likes?|hates?|not|now|then|please|do|does|should|give|help|dinners?|lunch(?:es)?|breakfasts?|suppers?|meals?|ideas?|plan|week|allerg\w*|free|who|which|when|if|in|on|at|with|some|something|anything|make|cook|need|want|looking)$/;
// A word right before "allergy" that names no food.
const NO_FOOD = /^(?:food|foods|a|an|the|his|her|my|our|their|your|bad|severe|serious|deadly|known|has|have|having|with|of|is|are|any|no|multiple|several|those|these|new|both|two|three|life|threatening|same|this|that|kids?|childs?|sons?|daughters?|and|or)$/;
// Other diets and other things a body does not take are her model's, with the hint for them.
const DIET = /\b(?:gluten|c(?:o)?eliac|lactose|intoleran\w*|fructose|histamine|fodmap|vegans?|vegetarians?|plant based|keto|kosher|halal|diabet\w+|low (?:carb|sodium|salt|fat|sugar)|paleo|whole30)\b/;

/** Which of the nine somebody here is allergic to, and whether something else was named beside them. */
export function allergies(said) {
  const words = said.replace(/-/g, " ").replace(/\btree nut(s?)\b/g, "treenut$1").replace(/\bpeanut butter\b/g, "peanuts").replace(/\bsesame seeds?\b/g, "sesame").replace(/\b(?:cows? milk|milk products?|dairy products?)\b/g, "milk")
    .replace(/\bshell fish\b/g, "shellfish").replace(/\bsea food\b/g, "seafood").replace(/\begg (?:whites?|yolks?)\b/g, "eggs").replace(/[.:?!]/g, " ").replace(/,/g, " , ").split(/\s+/).filter(Boolean);
  const kinds = new Set(), others = new Set(); let unknown = false;
  const take = word => TOKEN[word] ? (TOKEN[word].split(" ").forEach(kind => kinds.add(kind)), true) : false;
  const forward = (from, strict) => {
    let joined = false, any = false;
    for (let i = from; i < words.length; i += 1) {
      if (take(words[i])) { joined = false; any = true; continue; }
      // A comma joins like "and": "eggs, strawberries and kiwi" names three foods.
      if (words[i] === "," || JOIN.test(words[i])) { joined = any; continue; }
      if (!(strict && !any || joined && !CLAUSE.test(words[i]))) return;
      // A food that is none of the nine. Its name runs to the next "and", comma or clause, and the list may go on after it.
      unknown = true;
      const name = [];
      while (i < words.length && name.length < 3 && words[i] !== "," && !JOIN.test(words[i]) && !CLAUSE.test(words[i]) && !TOKEN[words[i]]) { name.push(words[i]); i += 1; }
      if (!name.length) return;
      others.add(name.join(" ")); i -= 1; joined = false; any = true;
    }
  };
  const backward = (from, strict) => {
    let joined = false, any = false;
    for (let i = from; i >= 0; i -= 1) {
      if (words[i] === ",") return;
      if (take(words[i])) { joined = false; any = true; continue; }
      if (any && JOIN.test(words[i])) { joined = true; continue; }
      if (strict && !any && !NO_FOOD.test(words[i]) || joined && !CLAUSE.test(words[i]) && !NO_FOOD.test(words[i])) { unknown = true; others.add(words[i]); }
      return;
    }
  };
  words.forEach((word, i) => {
    if (/^allerg(?:ic|y|ies)$/.test(word)) { if (words[i + 1] === "to") forward(i + 2, true); else { backward(i - 1, true); forward(i + 1, false); } }
    if (word === "free") backward(i - 1, false);
    // "can't have eggs" and "doesn't eat fish". "Don't have any eggs" is an empty fridge, not an allergy.
    const before = words[i - 1] ?? "", cant = /^(?:cant|cannot|shouldnt|mustnt)$/.test(before) || before === "to" && words[i - 2] === "allowed" && /^(?:not|isnt|arent)$/.test(words[i - 3] ?? "");
    if (/^(?:have|eat|tolerate|do)$/.test(word) && cant || /^(?:eat|eats|tolerate|tolerates)$/.test(word) && /^(?:doesnt|dont)$/.test(before)) forward(words[i + 1] === "any" ? i + 2 : i + 1, false);
  });
  return { kinds: Object.keys(NAMES).filter(kind => kinds.has(kind)), unknown, others: [...others] };
}
// ALLERGY-MEALS-2 (round 7 on a real PC): "allergic to eggs and strawberries" went to her model, which offered pasta
// and said nothing of the egg in it. A fruit beside the nine is no reason to guess about the nine. Fruit is easy to
// see on a plate, so the dishes stay fixed: none that names a fruit or could hold one, and a line that says plainly
// that nothing was checked for it. Any other food beside the nine (corn, beef, garlic) sits unseen in too many
// dishes, and stays with her model and its hint.
const FRUIT = /^(?:fruits?|berr(?:y|ies)|(?:straw|blue|rasp|black|cran)berr(?:y|ies)|kiwis?(?: fruits?)?|bananas?|apples?|pears?|peach(?:es)?|plums?|apricots?|nectarines?|mango(?:e?s)?|pineapples?|papayas?|melons?|watermelons?|cantaloupes?|cherr(?:y|ies)|grapes?|oranges?|citrus(?: fruits?)?|lemons?|limes?|grapefruits?|tangerines?|clementines?|avocados?|figs?|pomegranates?)$/;
const FRUITY = /fruit|berr|smoothie|\bjam\b|jelly|juice|granola|salsa|guacamole|banana|apple|avocado|lemon|lime|orange|raisin|salad|sauce|dessert/i;
const listed = names => names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
/** The fruit named beside the nine, or null when something else was named that cannot be seen in a dish. */
const fruitBeside = ({ unknown, others }) => !unknown ? [] : others.length && others.every(name => FRUIT.test(name)) ? others : null;

// [the dish, the allergens in it as written, true when it is beans, lentils or soy]
const MEALS = {
  dinner: [
    ["**Tacos**, 25 minutes. Ground beef with chili powder, cumin and salt in corn tortillas, with lettuce, tomato and salsa.", ""],
    ["**Sheet pan chicken with potatoes and carrots**, 50 minutes. With oil, salt and herbs at 425 °F, until the chicken has 165 °F.", ""],
    ["**Baked salmon with rice and broccoli**, 30 minutes. The salmon needs 12 to 15 minutes at 400 °F.", "fish"],
    ["**Pork chops with sweet potatoes and corn**, 35 minutes.", ""],
    ["**Pot roast with potatoes and carrots**, 3 hours in the oven and 15 minutes of work.", ""],
    ["**Chili with rice**, 45 minutes. Beef, beans, tomatoes and chili powder in one pot.", "", true],
    ["**Chicken stir-fry with broccoli**, 30 minutes. With soy sauce, garlic and ginger, over rice.", "soy wheat", true],
    ["**Black bean quesadillas with corn**, 20 minutes. Flour tortillas and cheese.", "wheat milk", true],
    ["**Rice and beans with avocado and salsa**, 25 minutes.", "", true],
    ["**Lentil soup with carrots and potatoes**, 45 minutes. Cooked in water with onion, garlic and salt.", "", true],
    ["**Roast chicken legs with rice and roasted zucchini**, 50 minutes.", ""],
    ["**Burger patties with potato wedges and a salad**, 40 minutes. Eaten with a fork, the wedges cut from potatoes and baked in oil, the salad with oil and vinegar.", ""],
  ],
  lunch: [
    ["**A turkey sandwich or wrap** with lettuce, tomato and mustard.", "wheat milk egg soy sesame"],
    ["**A rice bowl** with chicken, corn, avocado and salsa.", ""],
    ["**Cold chicken from the day before** with cut vegetables, fruit and rice cakes.", ""],
    ["**A baked potato** with cheese and broccoli.", "milk"],
    ["**A baked potato** with broccoli, olive oil and salt.", ""],
    ["**Corn tortillas** filled with rice, chicken, lettuce and salsa.", ""],
    ["**Chicken and rice soup** made at home with carrots and celery, in a thermos for school.", ""],
    ["**Roast beef or pork from the day before**, sliced, with potatoes and carrots.", ""],
    ["**Chili with rice from the day before**, in a thermos for school.", "", true],
    ["**Hummus with pita**, carrots, cucumber and fruit.", "sesame wheat", true],
    ["**Quesadillas** with beans and cheese.", "wheat milk", true],
  ],
  breakfast: [
    ["**Oatmeal** cooked with water, with banana and cinnamon.", "wheat"],
    ["**Scrambled eggs** with fried potatoes.", "egg"],
    ["**Yogurt** with berries.", "milk"],
    ["**Toast** with jam, or with avocado.", "wheat milk egg soy sesame"],
    ["**A smoothie** of banana, berries and orange juice.", ""],
    ["**Bacon with fried potatoes** and fruit.", ""],
    ["**Rice cakes** with mashed avocado or banana.", ""],
    ["**A hash of potatoes, peppers and onions**, fried in oil.", ""],
    ["**Corn tortillas** with beans, avocado and salsa.", "", true],
  ],
};
const HIDES = {
  egg: "pasta and noodles, meatballs and meatloaf, anything breaded, mayonnaise and what is mixed with it, fried rice, baked goods, marshmallows, ice cream, and cartons sold as “egg substitute”. On a label albumin, globulin and words that begin with “ovo” mean egg.",
  peanut: "pesto, chili, enchilada and mole sauce, egg rolls, salad dressing, gravy, glazes and marinades, candy, chocolate, baked goods and granola. Food from Asian, African and Mexican restaurants is a known risk. Ask the allergist whether tree nuts must be avoided too.",
  treenut: "pesto, marzipan, praline, nut butters and nut oils, mortadella, and flavorings called natural nut extract. Pine nuts count as tree nuts.",
  milk: "butter, cheese, cream, yogurt, pudding and custard, and also baked goods, chocolate (dark too), caramel, margarine, hot dogs, sausages, lunch meat and some products called “nondairy”. On a label casein, whey and lactose mean milk.",
  wheat: "bread crumbs, flour, pasta, couscous, bulgur, semolina, spelt and seitan, and also soy sauce, some oats and imitation crab.",
  soy: "soy sauce, tamari, miso, tofu, edamame and tempeh, and also vegetable broth, vegetable gum and vegetable starch. Ask the allergist about soybean oil and soy lecithin.",
  fish: "Worcestershire sauce, Caesar salad and its dressing, barbecue sauce, fish sauce, imitation crab, and anchovies on a pizza.",
  shellfish: "fish stock, seafood flavoring, imitation crab and bouillabaisse. A US label must name shrimp, crab and lobster, but not clams, mussels, oysters or scallops.",
  sesame: "tahini, which is the paste in hummus, sesame oil, the seeds on buns, bagels and crackers, and halvah.",
};
const LABEL = "**Read every label, every time.** In the US a packaged food must name milk, egg, fish, shellfish such as shrimp, tree nuts, peanuts, wheat, soy and sesame in plain words. A line such as “may contain” is up to the maker, so a label without one promises nothing, and recipes change without warning.";
const aboutFruit = (fruit, then) => `**About ${listed(fruit)}:** I can only vouch for the nine foods a US label must name in plain words, and ${fruit.length > 1 || /s$/.test(fruit[0]) ? "these are" : "this is"} not among them. ${then}`;
const none = kinds => { const each = kinds.map(kind => `no ${NAMES[kind]}`); return each.length > 1 ? `${each.slice(0, -1).join(", ")} and ${each.at(-1)}` : each[0]; };
const hides = kinds => dots(kinds.map(kind => `**${NAMES[kind][0].toUpperCase()}${NAMES[kind].slice(1)}** hides in ${HIDES[kind]}`));

const A_MEAL = /\b(?:dinners?|suppers?|lunch(?:es)?|lunchbox(?:es)?|meals?|breakfasts?|brunch|tonight)\b/;
const IDEAS = /\b(?:ideas?|suggest\w*|options?|menu|whats for|what to (?:make|cook|fix|serve|pack|feed)|what (?:can|could|should|do|shall|would) (?:i|we) (?:make|cook|fix|have|serve|pack|feed|give|do|eat)|what (?:can|could|should|does|do) (?:he|she|they|my \w+|a (?:kid|child|toddler)|someone|somebody) (?:eat|have)|something (?:for|to)|anything (?:for|to)|give me|need (?:a|an|some)|help me|plan)\b/;
const WEEK = /\b(?:week|weekly|weeknights?|meal plan|(?:7|seven|5|five) (?:\w+ ){0,2}(?:dinners?|suppers?|nights?|days?))\b/;
// Somebody who already ate it needs help, not a menu. And a menu for a restaurant, a party or a baby is another thing.
const AFTER = /\b(?:ate|eaten|swallowed|had some|reaction|hives|rash|swell\w*|swollen|throat|breath\w*|wheez\w*|vomit\w*|threw up|throwing up|epi ?pen|itch\w*|lips?|tongue|911|emergency)\b/;
const NONE_LEFT = /\b(?:out of|ran out|run out|no more|none left|forgot (?:the|to buy)|(?:have|got|theres|there are) no|dont have|no \w+ (?:left|in the house|at home))\b/;
const NOT_A_MEAL = /\b(?:dogs?|cats?|pupp\w+|kittens?|restaurants?|order\w*|take ?out|deliver\w*|buy|stores?|shop\w*|price|cost|cheap|budget|calories|protein|vaccin\w+|flu shot|shots?|essay|poem|story|joke|remind me|(?:shopping|grocery) list|month\w*|party|potluck|christmas|thanksgiving|easter|birthday|recipes?|how (?:do|to|long|much|many)|picnic|camping|baby|babies|months? old|bak\w+|cakes?|cookies?|desserts?|snacks?)\b/;

/**
 * Dinner, lunch or breakfast, or a week of dinners, for somebody with one or more of the nine allergies.
 * Eggs alone, for one meal, are answered by without-eggs.mjs before this.
 * @param {string} text what the owner typed
 * @returns {string|null}
 */
export function allergyMeals(text) {
  const said = plain(text); if (!said || said.length > 220 || !A_MEAL.test(said) || AFTER.test(said) || NOT_A_MEAL.test(said) || NONE_LEFT.test(said) || DIET.test(said)) return null;
  const week = WEEK.test(said); if (!week && !IDEAS.test(said)) return null;
  const named = allergies(said), { kinds } = named, fruit = fruitBeside(named); if (!fruit || !kinds.length) return null;
  const meal = /\b(?:breakfasts?|brunch)\b/.test(said) ? "breakfast" : /\blunch/.test(said) ? "lunch" : "dinner"; if (week && meal !== "dinner") return null;
  const fits = MEALS[meal].filter(([dish, has]) => !kinds.some(kind => has.split(" ").includes(kind)) && !(fruit.length && FRUITY.test(dish)));
  // Beans, lentils, chickpeas and soy are no peanuts, but they are of its family, so with a peanut or soy allergy they come last.
  const careful = kinds.includes("peanut") || kinds.includes("soy"), order = careful ? [...fits.filter(dish => !dish[2]), ...fits.filter(dish => dish[2])] : fits;
  const seen = new Set(), picked = order.filter(([dish]) => { const name = /^\*\*(.+?)\*\*/.exec(dish)[1]; return seen.has(name) ? false : !!seen.add(name); }).slice(0, week ? 7 : 6);
  if (picked.length < (week ? 7 : 4)) return null;
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], plural = { dinner: "Dinners", lunch: "Lunches", breakfast: "Breakfasts" }[meal];
  const list = week ? dots(picked.map(([dish], i) => dish.replace(/^\*\*/, `**${DAYS[i]}: `))) : dots(picked.map(([dish]) => dish));
  const beside = fruit.length ? `\n\n${aboutFruit(fruit, `No dish above names a fruit, a salad or a sauce, but look at each one, and at every label, for ${listed(fruit)} yourself.`)}` : "";
  return `**${week ? "A week of dinners" : plural} with ${none(kinds)} in them**, made at home from plain things:\n\n${list}${beside}\n\n**Where it hides:**\n\n${hides(kinds)}\n\n${LABEL.replace("every time.**", "every time**, also on what you buy for these: seasoning, broth, tortillas, salsa and sauces.")}`;
}

const yes = text => ({ is: true, text }), may = text => ({ is: false, text });
// What is known about a food, for each allergen that is in it or often is.
const FOODS = [
  [/\begg noodles?\b/, { egg: yes("Egg noodles are made with egg."), wheat: yes("Egg noodles are made from wheat flour.") }],
  [/\b(?:pasta|spaghetti|macaroni|noodles?|lasagna|ravioli|tortellini|penne|linguine|fettuccine|ramen|lo mein|mac and cheese|mac n cheese)\b/, { egg: may("Many pastas and noodles are made with egg. Egg noodles are, and fresh pasta usually is. Dried pasta is often only wheat and water, but the box decides."), wheat: yes("Pasta is made from wheat, unless the box names rice, corn or another grain instead.") }],
  [/\bmayo(?:nnaise)?\b|\b(?:tartar sauce|aioli|coleslaw|potato salad|tuna salad|chicken salad|egg salad|macaroni salad)\b/, { egg: yes("Mayonnaise is made with egg, and so is what is mixed with it: tartar sauce, coleslaw, potato salad, tuna salad and chicken salad.") }],
  [/\bpesto\b/, { treenut: yes("Pesto is made with nuts, most often pine nuts, which count as tree nuts."), peanut: may("Pesto is made with nuts, most often pine nuts, and it is on the list of foods where peanut turns up. Whether tree nuts must be avoided too is a question for the allergist."), milk: may("Pesto is normally made with cheese.") }],
  [/\b(?:nuggets?|tenders|breaded|fish sticks|fish fingers|schnitzel|fried chicken|chicken fingers|cutlets?|corn dogs?|onion rings)\b/, { egg: may("The breading is often stuck on with egg."), wheat: yes("Breading and bread crumbs are wheat.") }],
  [/\b(?:meatballs?|meatloaf)\b/, { egg: may("Egg often holds them together."), wheat: may("Bread crumbs are usually in them, and those are wheat.") }],
  [/\bfried rice\b/, { egg: may("Fried rice usually has egg in it."), soy: may("Fried rice is usually made with soy sauce."), wheat: may("Fried rice is usually made with soy sauce, which often contains wheat.") }],
  [/\bmarshmallows?\b/, { egg: may("Marshmallows are on the list of foods where egg turns up.") }],
  [/\bcustard\b/, { milk: yes("Custard is made with milk."), egg: may("Custard is normally made with egg.") }],
  [/\beggnog\b/, { egg: yes("Eggnog is made with egg."), milk: yes("Eggnog is made with milk and cream.") }],
  [/\bice cream\b/, { milk: yes("Ice cream is made from milk and cream."), egg: may("Ice cream is on the list of foods where egg turns up."), peanut: may("Ice cream is on the list of foods where peanut turns up.") }],
  [/\bpeanut butter\b/, { peanut: yes("That is peanut.") }],
  [/\b(?:cheese|butter|yogurt|yoghurt|cream|sour cream|pudding|ghee|buttermilk|half and half)\b/, { milk: yes("That is milk. Butter, cheese, cream, yogurt and pudding all are.") }],
  [/\b(?:pancakes?|waffles?|french toast|muffins?|cakes?|cupcakes?|cookies?|brownies?|donuts?|doughnuts?|pies?|pastr(?:y|ies)|baked goods)\b/, { egg: may("Most are made with egg."), milk: may("Most contain milk or butter."), wheat: yes("They are normally made from wheat flour."), peanut: may("Baked goods are on the list of foods where peanut turns up.") }],
  [/\bpizzas?\b/, { wheat: yes("The crust is normally wheat flour."), milk: yes("The cheese is milk."), fish: may("Anchovies are a common topping.") }],
  [/\b(?:bread|rolls?|buns?|toast|bagels?|pretzels?|croissants?|biscuits?|tortillas?|pita|crackers?|sandwich(?:es)?)\b/, { wheat: yes("Normally made from wheat flour. Corn tortillas are the exception, and their label decides."), egg: may("Some breads and rolls are made with egg, and a shiny top may be brushed-on egg."), milk: may("Many breads contain milk or butter."), sesame: may("Many buns, bagels and crackers carry sesame seeds.") }],
  [/\b(?:chocolates?|candy|candies|candy bars?|caramels?)\b/, { milk: may("Chocolate, dark chocolate too, and caramel often contain milk."), peanut: may("Candy and chocolate are on the list of foods where peanut turns up.") }],
  [/\b(?:hot dogs?|sausages?|lunch ?meats?|deli meats?|bologna|salami|cold cuts)\b/, { milk: may("Hot dogs, sausages and lunch meat sometimes contain milk."), egg: may("Sausages can have egg in them.") }],
  [/\b(?:soy sauce|teriyaki|tamari)\b/, { soy: yes("Soy sauce and tamari are soy."), wheat: may("Soy sauce is on the list of foods where wheat turns up.") }],
  [/\b(?:tofu|edamame|miso|tempeh|soy ?milk)\b/, { soy: yes("That is soy.") }],
  [/\b(?:hummus|tahini|halva\w*)\b/, { sesame: yes("Tahini is sesame paste, and hummus is normally made with it.") }],
  [/\b(?:worcestershire|caesar|fish sauce|anchov\w+)\b/, { fish: may("Worcestershire sauce, Caesar dressing and fish sauce are on the list of foods made with fish, usually anchovies.") }],
  [/\b(?:barbecue|bbq) sauce\b/, { fish: may("Barbecue sauce is on the list of foods where fish turns up.") }],
  [/\b(?:imitation crab|surimi|crab sticks?|california rolls?)\b/, { fish: yes("Imitation crab is made from fish."), egg: may("Imitation crab is on the list of foods to avoid with an egg allergy."), wheat: may("Imitation crab is on the list of foods where wheat turns up."), shellfish: may("Imitation crab can carry shellfish flavoring.") }],
  [/\b(?:chili|enchiladas?|mole|egg rolls?)\b/, { peanut: may("Chili, enchilada sauce, mole sauce and egg rolls are on the list of foods where peanut turns up, most of all from a restaurant, a jar or a can.") }],
  [/\b(?:granola|trail mix|muesli)\b/, { peanut: may("Granola, muesli and trail mix are on the list of foods where peanut turns up.") }],
  [/\b(?:oats?|oatmeal)\b/, { wheat: may("Oats are on the list of foods where wheat turns up, so the bag decides.") }],
  [/\bmargarine\b/, { milk: may("Margarine sometimes contains milk.") }],
  [/\b(?:salad dressings?|dressings?|ranch|gravy|marinades?|glazes?)\b/, { egg: may("Many salad dressings are made with egg."), peanut: may("Salad dressing, gravy, glazes and marinades are on the list of foods where peanut turns up."), fish: may("Salad dressing is on the list of foods where fish turns up.") }],
  [/\b(?:clams?|mussels?|oysters?|scallops?|squid|calamari|octopus)\b/, { shellfish: may("Those are mollusks. Whether they must be avoided with a shellfish allergy is for the allergist to say, and a US label need not name them as it must name shrimp, crab and lobster.") }],
  [/\b(?:shrimp|crab|lobster|prawns?|crawfish|crayfish)\b/, { shellfish: yes("That is shellfish.") }],
  [/\b(?:salmon|tuna|cod|tilapia|sushi|sashimi)\b/, { fish: yes("That is fish.") }],
];
const SHAPE = /\b(?:is|are|can|could|may|does|do|should|will|would)\b/, ABOUT = /\b(?:ok|okay|safe|alright|all right|fine|allowed|eat|eats|have|has|contains?|in it|in them|made (?:with|of|from))\b/;
// "can he eat rice", "is rice ok for dinner", "does rice have egg in it": a food that is in no table still gets the way to tell.
const EATS = /\b(?:can|could|may|should) (?:he|she|i|we|they|you|my \w+|a \w+|someone|somebody|kids?|children) (?:still )?eat\b|\b(?:is|are) .{2,40}? (?:ok|okay|safe|alright|all right|fine|allowed)\b.*\b(?:dinner|lunch|breakfast|supper|snack|to eat)\b|\b(?:dinner|lunch|breakfast|supper|snack)\b.*\b(?:is|are) .{2,40}? (?:ok|okay|safe|alright|all right|fine|allowed)\b|\b(?:does|do) .{2,40}? (?:have|contain) (?:any )?(?:egg|peanut|nut|milk|dairy|wheat|soy|fish|shellfish|sesame)/;
const NOT_A_FOOD = /\b(?:dogs?|cats?|pupp\w+|kittens?|restaurants?|order\w*|take ?out|menu|vaccin\w+|flu|shots?|mmr|medicin\w+|medication|pills?|benadryl|zyrtec|claritin|tylenol|ibuprofen|antihistamine|outgrow\w*|grow out|tests?|testing|doctor|allergist|school|daycare|fly|flight|plane|kiss\w*|touch\w*|smell\w*|recipes?|how (?:do|to|long|much|many)|bak\w+|substitut\w+|replace\w*|instead of|ideas?)\b/;

/**
 * "is pasta ok, he is allergic to eggs": what is known about that food, and that the label decides. Never a yes.
 * @param {string} text what the owner typed
 * @returns {string|null}
 */
export function allergyFood(text) {
  const said = plain(text); if (!said || said.length > 200 || !SHAPE.test(said) || !ABOUT.test(said) || AFTER.test(said) || NOT_A_FOOD.test(said) || DIET.test(said)) return null;
  const named = allergies(said), { kinds } = named, fruit = fruitBeside(named); if (!fruit || !kinds.length) return null;
  const beside = fruit.length ? `\n\n${aboutFruit(fruit, `What stands above is about ${listed(kinds.map(kind => NAMES[kind]))} only. Read the list of ingredients for ${listed(fruit)} yourself.`)}` : "";
  const found = FOODS.filter(([food]) => food.test(said)).map(([, known]) => known), lines = kinds.flatMap(kind => found.map(known => known[kind]).filter(Boolean).slice(0, 1).map(known => [kind, known]));
  const title = kind => `**${NAMES[kind][0].toUpperCase()}${NAMES[kind].slice(1)}:**`;
  if (lines.length) {
    const rest = kinds.filter(kind => !lines.some(([named]) => named === kind));
    return `**${lines.some(([, known]) => known.is) ? "No." : "Not without reading the label."}**\n\n${dots([...lines.map(([kind, known]) => `${title(kind)} ${known.text}`), ...rest.map(kind => `${title(kind)} I know no rule for this food. It hides in ${HIDES[kind]}`)])}${beside}\n\n${LABEL}`;
  }
  if (found.length || !EATS.test(said)) return null;
  return `**I can't promise that for any food. This is how to tell.**\n\nPlain, single foods have ${none(kinds)} in them by nature: fresh fruit and vegetables, plain meat, rice and potatoes. Whatever is mixed, breaded, baked or bought ready can.\n\n${hides(kinds)}${beside}\n\n${LABEL}`;
}
