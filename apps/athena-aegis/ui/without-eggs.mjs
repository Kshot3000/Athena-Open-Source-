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
 */
const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}.?!,: -]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "");
const steps = (...list) => list.map((each, i) => `${i + 1}. ${each}`).join("\n");

const ALLERGY = /\b(?:egg allerg\w*|allerg\w+ to (?:\w+ and )?eggs?|eggs? ?-?free|eggless|(?:cant|cannot|can not|doesnt|dont|does not|do not|shouldnt|not allowed to|isnt allowed to|mustnt) (?:have|eat|do|tolerate) (?:any )?eggs?|(?:no|without)(?: any)? eggs?)\b/;
const NONE_LEFT = /\b(?:(?:im|were|we are|i am|ran|run|all) out of eggs?|(?:have|got|theres|there are) no (?:more )?eggs?|dont have (?:any |enough )?eggs?|no eggs? (?:left|in the house|at home)|forgot (?:the |to buy )?eggs?)\b/;
const SWAP = /\b(?:(?:substitut\w+|replace\w*|swap\w*|stand ?-?ins?) (?:for |of )?(?:the |an? )?eggs?|eggs? (?:substitut\w+|replace\w*|swap\w*)|instead of (?:the |an? )?eggs?|replace (?:the |an? )?eggs?|what can i use)\b/;
const BAKE = /\b(?:bak\w+|cakes?|cupcakes?|cookies?|muffins?|brownies?|bars|pancakes?|waffles?|banana bread|birthday|party|dessert\w*|treats?|sweets?|recipes?)\b/;
const SMALL = /\b(?:cookies?|muffins?|brownies?|bars|pancakes?|waffles?|banana bread)\b/;
const NOT = /\b(?:dogs?|cats?|pupp\w+|kittens?|chickens?|hens?|easter|dye|boil\w*|scrambl\w+|omelet\w*|fried eggs?|poach\w*|restaurants?|order|buy|store|shop|price|cost|calories|protein|breakfast|dinner|lunch|supper|salad|mayo\w*|vaccin\w+|flu shot|essay|poem|story|joke|remind me|shopping list|grocery list|vegan)\b/;

// Wheat is in the flour, and soy is in most oil and chocolate: those go to the model with the hint for both.
const OTHER = /\b(?:wheat|gluten|celiac|coeliac|soy|soya|sesame|corn|cocoa|chocolate allerg\w*|allerg\w+ to chocolate)\b/;
const MILK = /\b(?:milk|dairy|lactose|butter|casein|whey)\b/, NUTS = /\b(?:nuts?|peanuts?|almonds?|walnuts?|hazelnuts?|pecans?|cashews?|pistachios?)\b/;

const cake = (milk, nuts) => `**A chocolate cake with no egg in it at all**, and no milk or butter in the batter:

- 1 1/2 cups flour, 1 cup sugar, 1/4 cup unsweetened cocoa, 1 teaspoon baking soda, 1/2 teaspoon salt
- 1 cup water, 1/3 cup vegetable oil, 1 tablespoon vinegar, 1 teaspoon vanilla

${steps("Heat the oven to 350 °F. Grease an 8-inch square or a 9-inch round pan.", "Whisk the dry things in a bowl. Whisk the wet things, stir them in, and pour it all into the pan.", "Bake for 30 to 35 minutes, until a toothpick comes out clean.", milk ? "For the top, melt 1 1/2 cups of chocolate chips with 1/3 cup of water and spread it on, but only if the label of the chips lists no milk. Without them the cake is good as it is." : "For the top, melt 1 1/2 cups of chocolate chips with 1/3 cup of water, stir it smooth and spread it on.")}${nuts ? "\n\nWith the nut allergy, read the chips and the cocoa for nuts as well." : ""}`;
const SWAPS = "each egg becomes **1/4 cup of mashed banana**, or **1/4 cup of unsweetened applesauce with 1/2 teaspoon of baking powder**. In cookies and bars: **1 tablespoon of ground flaxseed stirred into 3 tablespoons of water**.";
const LABELS = "**Read every label.** Many cartons sold as “egg substitute” are made from egg white. Egg also hides in frosting, marshmallows, baking mixes, some candy, and in the shiny glaze on bread from a bakery.";

/**
 * What to bake when eggs are not allowed, or when there are none in the house.
 * @param {string} text what the owner typed
 * @returns {string|null}
 */
export function withoutEggs(text) {
  const said = plain(text); if (!said || said.length > 220 || NOT.test(said) || OTHER.test(said)) return null;
  const allergy = ALLERGY.test(said) && !NONE_LEFT.test(said), none = NONE_LEFT.test(said), swap = SWAP.test(said) && /\beggs?\b/.test(said);
  if (!(allergy || none || swap) || !(BAKE.test(said) || swap || none && /\b(?:what|how|can i)\b/.test(said))) return null;
  // No eggs in the house is a kitchen question. The labels matter when it is an allergy.
  if (!allergy) return `In baking, ${SWAPS}\n\nA cake that needs none at all: say *a cake without eggs*.`;
  if (swap || SMALL.test(said) && !/\b(?:cakes?|cupcakes?|party|birthday)\b/.test(said)) return `In your own recipe, ${SWAPS}\n\n${LABELS}\n\nA cake that needs none at all: say *a cake without eggs*.`;
  return `${cake(MILK.test(said), NUTS.test(said))}\n\n**In your own recipes**, ${SWAPS}\n\n${LABELS}\n\nOne cake for everybody, and nobody at the table has a different plate.`;
}
