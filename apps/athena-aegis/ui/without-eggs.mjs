/**
 * WITHOUT-EGGS-1: baking for somebody who is allergic to eggs.
 *
 * Asked five times on a real PC (2026-12-23), "my son Max is allergic to eggs,
 * what can I bake for his party?" got five different answers from the model.
 * One offered a quiche made with egg substitute, which is often egg white. One
 * said "mix the banana with flour and sugar". One ran on until it was cut off.
 * An allergy is no place for a guess, so the app answers this itself.
 *
 * All read 2026-12-23, facts only, in our own words. The cake: King Arthur
 * Baking, "Original Cake Pan Cake" (no egg, milk or butter in it). What stands
 * in for an egg: Food Allergy Research & Education, "Egg Substitutions". Where
 * egg hides, and that many egg substitutes are made from egg: Golisano
 * Children's Hospital, University of Rochester, "Egg-Free Diet".
 *
 * NO-EGG-MEALS-1: the same for a meal. Asked "dinner ideas for tonight, my son
 * Max is allergic to eggs" five times on a real PC (2026-12-23), the model once
 * offered "scrambled eggs made with mashed banana and baking powder" as an
 * omelet substitute, and once a baked potato in 25 minutes and then in 60. So
 * dinner, lunch and breakfast for an egg allergy are fixed text as well:
 * ordinary dishes that have no egg in them by nature, and where egg hides in
 * that meal. Where it hides, read 2026-12-23: Golisano Children's Hospital,
 * University of Rochester, "Egg-Free Diet" (pasta, meatballs, meatloaf and
 * lasagna, bread crumbs and batters, mayonnaise, tartar sauce and salad
 * dressing, pancakes, waffles and French toast, sausages, a glaze on bread and
 * pretzels, egg substitutes, the words on a label), and Cedars-Sinai, "Egg
 * Allergy Diet for Children" (pasta, macaroni, mayonnaise, a shiny glaze).
 * Another allergy beside it, a week of dinners and "is pasta ok" are answered
 * by allergy-meals.mjs. A diet beside it still goes to the model with its hint.
 *
 * WITHOUT-EGGS-2 (round 7 on a real PC, 2026-12-23): "recipe for meatballs, my
 * son is allergic to eggs" got the chocolate cake, because any "recipe" counted
 * as baking. Now a recipe counts only when nothing else is named with it, and
 * meatballs, meatloaf and burgers have an answer of their own: what binds them
 * in place of the egg. Read 2026-12-23: Healthy Eating Advisory Service
 * (Victoria, with the National Allergy Council), "Menu planning for children's
 * education and care: Egg allergy" (in meatballs egg only binds; an egg
 * replacer, or flaxseed meal mixed with water, binds in its place; patties,
 * burgers, meatloaf and crumbed foods may contain egg), and Golisano
 * Children's Hospital, "Egg-Free Diet" (2 tablespoons of pureed vegetable for
 * one egg; bread crumbs and sausages often contain egg). The flaxseed amount
 * is the one from Food Allergy Research & Education above.
 */
import { allergies } from "./allergy-meals.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}.?!,: -]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "");
const steps = (...list) => list.map((each, i) => `${i + 1}. ${each}`).join("\n");

const ALLERGY = /\b(?:egg allerg\w*|allerg\w+ to (?:\w+ and )?eggs?|eggs? ?-?free|eggless|(?:cant|cannot|can not|doesnt|dont|does not|do not|shouldnt|not allowed to|isnt allowed to|mustnt) (?:have|eat|do|tolerate) (?:any )?eggs?|(?:no|without)(?: any)? eggs?)\b/;
const NONE_LEFT = /\b(?:(?:im|were|we are|i am|ran|run|all) out of eggs?|(?:have|got|theres|there are) no (?:more )?eggs?|dont have (?:any |enough )?eggs?|no eggs? (?:left|in the house|at home)|forgot (?:the |to buy )?eggs?)\b/;
const SWAP = /\b(?:(?:substitut\w+|replace\w*|swap\w*|stand ?-?ins?) (?:for |of )?(?:the |an? )?eggs?|eggs? (?:substitut\w+|replace\w*|swap\w*)|instead of (?:the |an? )?eggs?|replace (?:the |an? )?eggs?|what can i use)\b/;
const BAKE = /\b(?:bak\w+|cakes?|cupcakes?|cookies?|muffins?|brownies?|bars|pancakes?|waffles?|banana bread|birthday|party|dessert\w*|treats?|sweets?)\b/;
// "egg free recipes" asks for anything at all, and the cake answers it. "Recipe for meatballs" asks for meatballs.
const FILLER = new Set(("a an the for of my our his her their your me i we you he she they it is are was who whos that which with has have had got and or but to do does can could would should will please some any good easy simple quick nice best favorite favourite great little big "
  + "kid kids child children son daughter boy girl toddler baby husband wife friend grandson granddaughter grandchild niece nephew brother sister mom dad guest guests someone somebody people person family year years old "
  + "need needs want wants give find show tell make making made know looking like something anything what whats how there one two three recipe recipes idea ideas egg eggs eggless free allergy allergies allergic no without not cant cannot dont doesnt eat eats").split(" "));
const NAMED = /\b(son|daughter|boy|girl|kid|child|toddler|baby|husband|wife|friend|grandson|granddaughter|grandchild|niece|nephew|brother|sister) (\w+) (?=is |has |cant |cannot |doesnt |shouldnt |who |whos )/;
const anyRecipe = said => /\brecipes?\b/.test(said) && (said.replace(NAMED, "$1 ").match(/[\p{L}\p{N}]+/gu) ?? []).every(word => FILLER.has(word) || /^\d+$/.test(word));
// WITHOUT-EGGS-2: in these the egg only holds the meat together.
const BOUND = /\b(meat ?balls?|meat ?loa(?:f|ves)|(?:ham|cheese|turkey |chicken |veggie |bean )?burgers?|patt(?:y|ies)|rissoles?)\b/;
// Whether a bought one has egg in it is another question, with another answer.
const WHATS_IN = /^(?:is|are|do|does|did|will|would|should|has|have|can (?:he|she|they|my \w+|a \w+|someone|somebody|kids?|children) (?:still )?(?:eat|have))\b/;
const NOT_MADE = /\b(?:dogs?|cats?|pupp\w+|kittens?|restaurants?|order\w*|take ?out|deliver\w*|buy|bought|stores?|shop\w*|frozen|price|cost|calories|protein|vaccin\w+|flu shot|essay|poem|story|joke|remind me|shopping list|grocery list|vegans?|vegetarians?|how (?:long|many|much|hot))\b/;
const bound = (dish, allergy) => {
  const name = /loa/.test(dish) ? "Meatloaf holds" : /ball/.test(dish) ? "Meatballs hold" : /riss/.test(dish) ? "Rissoles hold" : /patt/.test(dish) ? "Patties hold" : "Burgers hold";
  const swaps = `**${name} together without egg.** The egg in the mix is only there to bind, and other things do that job. For each egg in your recipe, take one of these:\n\n${dots("**1 tablespoon of ground flaxseed** stirred into 3 tablespoons of water", "**2 tablespoons of pureed vegetable**", "**a bought egg replacer**, used the way its box says")}\n\nThen mix, shape and cook as your recipe says.`;
  if (!allergy) return swaps;
  return `${swaps}\n\n**Where egg still hides in this dish:**\n\n${dots("Bread crumbs often have egg in them. Read the bag.", "Sausage meat can have it too.", /ball/.test(dish) ? "Meatballs bought ready-made, and the pasta or noodles served with them." : "The same dish bought ready-made, and buns with a shiny glaze, which may be brushed-on egg.", "Many cartons sold as “egg substitute” are made from egg white, so read the label of whatever you buy in place of egg.")}\n\n**Read every label, every time.** On a label albumin, globulin and words that begin with “ovo” mean egg, and recipes change without warning.`;
};
const SMALL = /\b(?:cookies?|muffins?|brownies?|bars|pancakes?|waffles?|banana bread)\b/;
const NOT = /\b(?:dogs?|cats?|pupp\w+|kittens?|chickens?|hens?|easter|dye|boil\w*|scrambl\w+|omelet\w*|fried eggs?|poach\w*|restaurants?|order|buy|store|shop|price|cost|calories|protein|breakfast|dinner|lunch|supper|salad|mayo\w*|vaccin\w+|flu shot|essay|poem|story|joke|remind me|shopping list|grocery list|vegan)\b/;

// Wheat is in the flour, and soy is in most oil and chocolate: those go to the model with the hint for both.
const OTHER = /\b(?:wheat|gluten|celiac|coeliac|soy|soya|sesame|corn|cocoa|chocolate allerg\w*|allerg\w+ to chocolate|diabet\w+|sugar ?free|low (?:carb|sugar)|keto)\b/;
const MILK = /\b(?:milk|dairy|lactose|butter|casein|whey)\b/, NUTS = /\b(?:nuts?|peanuts?|almonds?|walnuts?|hazelnuts?|pecans?|cashews?|pistachios?)\b/;

const cake = (milk, nuts) => `**A chocolate cake with no egg in it at all**, and no milk or butter in the batter:

- 1 1/2 cups flour, 1 cup sugar, 1/4 cup unsweetened cocoa, 1 teaspoon baking soda, 1/2 teaspoon salt
- 1 cup water, 1/3 cup vegetable oil, 1 tablespoon vinegar, 1 teaspoon vanilla

${steps("Heat the oven to 350 °F. Grease an 8-inch square or a 9-inch round pan.", "Whisk the dry things in a bowl. Whisk the wet things, stir them in, and pour it all into the pan.", "Bake for 30 to 35 minutes, until a toothpick comes out clean.", milk ? "For the top, melt 1 1/2 cups of chocolate chips with 1/3 cup of water and spread it on, but only if the label of the chips lists no milk. Without them the cake is good as it is." : "For the top, melt 1 1/2 cups of chocolate chips with 1/3 cup of water, stir it smooth and spread it on.")}${nuts ? "\n\nWith the nut allergy, read the chips and the cocoa for nuts as well." : ""}`;
const SWAPS = "each egg becomes **1/4 cup of mashed banana**, or **1/4 cup of unsweetened applesauce with 1/2 teaspoon of baking powder**. In cookies and bars: **1 tablespoon of ground flaxseed stirred into 3 tablespoons of water**.";
const LABELS = "**Read every label.** Many cartons sold as “egg substitute” are made from egg white. Egg also hides in frosting, marshmallows, baking mixes, some candy, and in the shiny glaze on bread from a bakery.";

const dots = (...list) => list.map(each => `- ${each}`).join("\n");
const MEALS = {
  dinner: [dots("**Tacos**, 25 minutes. Ground beef with taco seasoning, tortillas, lettuce, cheese and salsa.", "**Sheet pan chicken with potatoes and carrots**, 50 minutes. All on one pan at 425 °F, until the chicken has 165 °F.",
    "**Chili with rice**, 45 minutes. Beef, beans and tomatoes in one pot.", "**Baked salmon with rice and green beans**, 30 minutes. The salmon needs 12 to 15 minutes at 400 °F.",
    "**Chicken stir-fry with broccoli**, 30 minutes. Over rice, not over egg noodles.", "**Black bean quesadillas with corn**, 20 minutes."),
    dots("Pasta and noodles. Many are made with egg, so read the box. A yellow color usually means egg.", "Meatballs, meatloaf and lasagna, where egg often holds things together.", "Bread crumbs and batter.",
      "Mayonnaise, tartar sauce and many salad dressings.", "Bread, rolls and pretzels with a shiny glaze, which may be brushed-on egg.")],
  lunch: [dots("**A turkey and cheese sandwich or wrap**, with mustard or butter in place of mayonnaise.", "**Quesadillas** with beans and cheese.", "**A rice bowl** with chicken, beans, corn and salsa.",
    "**Chili or soup from the day before**, in a thermos for school.", "**Hummus with pita**, carrots, cucumber and fruit.", "**A baked potato** with cheese and broccoli."),
    dots("Mayonnaise, and so tuna salad, chicken salad, potato salad and coleslaw made with it.", "Pasta salad and noodle soup. Many pastas and noodles are made with egg.", "Bread crumbs and batter.",
      "Bread, rolls and pretzels with a shiny glaze, which may be brushed-on egg.")],
  breakfast: [dots("**Oatmeal** with fruit and cinnamon.", "**Yogurt** with berries and granola.", "**Toast** with butter and jam, or with avocado.", "**A smoothie** of banana, berries and milk.",
    "**Cereal** with milk and a piece of fruit.", "**Bacon with fried potatoes** and fruit."),
    dots("Pancakes, waffles and French toast usually have egg in them.", "So do most muffins and other baked goods.", "Sausages can have it too.", "Bread and rolls with a shiny glaze, which may be brushed-on egg.")],
};
const A_MEAL = /\b(?:dinners?|suppers?|lunch(?:es)?|lunchbox(?:es)?|meals?|breakfasts?|brunch|tonight)\b/;
const IDEAS = /\b(?:ideas?|suggest\w*|options?|menu|whats for|what to (?:make|cook|fix|serve|pack|feed)|what (?:can|could|should|do|shall|would) (?:i|we) (?:make|cook|fix|have|serve|pack|feed|give|do|eat)|what (?:can|could|should|does|do) (?:he|she|they|my \w+|a (?:kid|child|toddler)|someone|somebody) (?:eat|have)|something (?:for|to)|anything (?:for|to)|give me|need (?:a|an|some)|help me)\b/;
// A meal for somebody else, or a table with more than one rule, is a wish her model should hear with the hint.
const NOT_A_MEAL = /\b(?:dogs?|cats?|pupp\w+|kittens?|restaurants?|order\w*|take ?out|deliver\w*|buy|stores?|shop\w*|price|cost|cheap|budget|calories|protein|vaccin\w+|flu shot|essay|poem|story|joke|remind me|(?:shopping|grocery) list|week\w*|days|month|party|potluck|christmas|thanksgiving|easter|birthday|recipes?|how (?:do|to|long|much|many)|vegans?|vegetarians?|plant based|meat|pork|halal|kosher|keto|low carb|diabet\w+|fish|shellfish|shrimp|seafood|picnic|camping|baby|babies|months? old)\b/;

/**
 * Dinner, lunch or breakfast for somebody who is allergic to eggs, and to eggs only.
 * @param {string} text what the owner typed
 * @returns {string|null}
 */
export function mealsWithoutEggs(text) {
  const said = plain(text); if (!said || said.length > 200 || !ALLERGY.test(said) || NONE_LEFT.test(said) || !A_MEAL.test(said) || !IDEAS.test(said)) return null;
  if (NOT_A_MEAL.test(said) || OTHER.test(said) || MILK.test(said) || NUTS.test(said) || BAKE.test(said.replace(/\b(?:recipes?|party|birthday)\b/g, ""))) return null;
  // Something else named beside the eggs, such as strawberries, is not for this list.
  const named = allergies(said); if (named.unknown || named.kinds.some(kind => kind !== "egg")) return null;
  const meal = /\b(?:breakfasts?|brunch)\b/.test(said) ? "breakfast" : /\blunch/.test(said) ? "lunch" : "dinner", [dishes, hides] = MEALS[meal];
  const more = meal === "breakfast" ? "\n\nFor pancakes made without egg, say *pancakes without eggs*." : "";
  return `**${meal === "dinner" ? "Dinners" : meal === "lunch" ? "Lunches" : "Breakfasts"} with no egg in them:**\n\n${dishes}\n\n**Where egg hides at ${meal}:**\n\n${hides}\n\n**Read every label**, also on the things you buy for these. Albumin, globulin and words that begin with “ovo” mean egg too. Many cartons sold as “egg substitute” are made from egg white.${more}`;
}

/**
 * What to bake when eggs are not allowed, or when there are none in the house.
 * @param {string} text what the owner typed
 * @returns {string|null}
 */
export function withoutEggs(text) {
  const said = plain(text); if (!said || said.length > 220 || OTHER.test(said)) return null;
  const allergy = ALLERGY.test(said) && !NONE_LEFT.test(said), none = NONE_LEFT.test(said), swap = SWAP.test(said) && /\beggs?\b/.test(said);
  const dish = BOUND.exec(said)?.[1];
  if (dish) {
    // Milk, nuts or anything else beside the egg: the crumbs and the cheese in the mix are not checked here.
    const named = allergies(said);
    if (!(allergy || none || swap) || WHATS_IN.test(said) || NOT_MADE.test(said) || MILK.test(said) || NUTS.test(said) || named.unknown || named.kinds.some(kind => kind !== "egg")) return null;
    return bound(dish, allergy);
  }
  if (NOT.test(said)) return null;
  if (!(allergy || none || swap) || !(BAKE.test(said) || anyRecipe(said) || swap || none && /\b(?:what|how|can i)\b/.test(said))) return null;
  // No eggs in the house is a kitchen question. The labels matter when it is an allergy.
  if (!allergy) return `In baking, ${SWAPS}\n\nA cake that needs none at all: say *a cake without eggs*.`;
  if (swap || SMALL.test(said) && !/\b(?:cakes?|cupcakes?|party|birthday)\b/.test(said)) return `In your own recipe, ${SWAPS}\n\n${LABELS}\n\nA cake that needs none at all: say *a cake without eggs*.`;
  return `${cake(MILK.test(said), NUTS.test(said))}\n\n**In your own recipes**, ${SWAPS}\n\n${LABELS}\n\nOne cake for everybody, and nobody at the table has a different plate.`;
}
