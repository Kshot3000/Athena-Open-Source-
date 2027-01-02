/**
 * LISTS-1: where things are in a shop, so a shopping list can be walked from
 * the door to the till. Plain words, looked up on this device. They also tell
 * "we're out of eggs" from "we're out of time".
 */
import { noAmount, stems } from "./list-words.mjs";

/** In the order most shops are walked. */
export const AISLES = Object.freeze([
  ["Fruit and vegetables", `apple apricot artichoke arugula asparagus aubergine avocado banana basil beet beetroot berry blackberry blueberry broccoli cabbage cantaloupe carrot cauliflower celery chard cherry chili chive cilantro clementine coriander corn courgette cranberry cucumber date dill eggplant endive fennel fig fruit garlic ginger grape grapefruit greens herb kale kiwi leek lemon lentil lettuce lime mandarin mango melon mint mushroom nectarine okra onion orange oregano papaya parsley parsnip peach pear pepper persimmon pineapple plum pomegranate potato pumpkin radish raspberry rhubarb rocket rosemary sage salad scallion shallot spinach sprout squash strawberry sweetcorn tangerine thyme tomato turnip veg vegetable veggie watermelon yam zucchini
    bell pepper; sweet potato; spring onion; green onion; green bean; brussels sprout; bok choy; corn on the cob; flowers`],
  ["Bakery", `bagel baguette bread brioche bun cake ciabatta cornbread croissant cupcake donut doughnut focaccia loaf muffin naan pastry pie pita roll scone sourdough toast tortilla wrap
    english muffin; hot dog bun; hamburger bun; burger bun; pizza dough; pie crust`],
  ["Meat and fish", `anchovy bacon beef brisket chicken chorizo clam cod crab duck fish gammon ham lamb liver lobster meat meatball mince mussel octopus oyster pancetta pepperoni pork prawn prosciutto rib salami salmon sardine sausage scallop shrimp squid steak tilapia trout tuna turkey veal
    ground beef; ground turkey; ground pork; hot dog; deli meat; lunch meat; cold cuts; fish fillet; chicken breast; chicken thigh; chicken wing; tofu; tempeh; hummus`],
  ["Milk, cheese and eggs", `brie butter buttermilk camembert cheddar cheese cream creamer egg feta ghee gouda gruyere halloumi kefir margarine mascarpone milk mozzarella parmesan pecorino ricotta skyr yoghurt yogurt
    half and half; sour cream; cream cheese; cottage cheese; whipping cream; whipped cream; double cream; heavy cream; almond milk; oat milk; soy milk; coconut milk; oat drink; goat cheese; string cheese; greek yogurt`],
  ["Cupboard", `almond baking barley basmati bean bouillon broth buckwheat bulgur caper cashew cereal chickpea chutney cinnamon cocoa cornflake cornstarch couscous cumin curry flour gnocchi granola gravy hazelnut honey jam jelly ketchup lasagna linguine macaroni maple marmalade marinara mayo mayonnaise molasses muesli mustard noodle nut nutella nutmeg oat oatmeal oil olive paprika pasta peanut pecan penne pesto pickle pistachio quinoa raisin ramen relish rice rigatoni salsa salt sauce seasoning semolina sesame soup soy spaghetti spice stock sugar syrup tahini turmeric vanilla vinegar walnut yeast
    olive oil; soy sauce; hot sauce; tomato sauce; tomato paste; pasta sauce; canned tomatoes; peanut butter; almond butter; peanut butter and jelly; mac and cheese; salt and pepper; oil and vinegar; baking soda; baking powder; brown sugar; bread crumbs; breadcrumbs; black pepper; chili powder; garlic powder; coconut oil; vegetable oil; maple syrup; vanilla extract; egg noodles; pancake mix; taco shells; canned beans; black beans; chicken broth; chicken stock; beef stock; rice cakes; tinned tomatoes; baby food`],
  ["Frozen", `frozen gelato icecream popsicle sorbet waffle
    ice cream; ben and jerry's; ben jerrys; ice cubes; ice; frozen pizza; frozen peas; peas; fish sticks; fish fingers; french fries; fries; pizza; bag of ice`],
  ["Snacks and sweets", `biscuit candy cereal chip cheetos chocolate cookie cracker doritos crisp gum jerky licorice marshmallow popcorn pretzel snack skittles snickers sweets oreo trail
    m&ms; potato chips; tortilla chips; protein bar; granola bar; trail mix; dark chocolate`],
  ["Drinks", `7up beer champagne cider coffee cola coke cordial espresso gatorade gin juice kombucha lemonade pepsi prosecco rum seltzer soda sprite squash tea tequila vodka water whiskey whisky wine
    orange juice; apple juice; dr pepper; mountain dew; red bull; sparkling water; ginger ale; tonic water; coffee beans; ground coffee; coffee filters; green tea; ginger beer; energy drink`],
  ["Household", `battery bleach broom bulb candle charcoal cling detergent foil laundry lightbulb matches mop napkin paper parchment scrubber softener sponge stamp tape tinfoil tissue tray
    paper towel; toilet paper; toilet roll; kitchen roll; trash bag; garbage bag; bin bag; bin liner; dish soap; washing up liquid; dishwasher tablets; dishwasher pods; laundry detergent; fabric softener; light bulb; aluminum foil; cling film; plastic wrap; paper plate; paper cup; ziploc bag; freezer bag; baking paper; parchment paper; cleaning spray; air freshener; duct tape; vacuum bag`],
  ["Health and beauty", `advil aspirin bandage bandaid chapstick condom conditioner cottonball deodorant floss ibuprofen lipstick lotion makeup medicine mouthwash moisturizer mascara nail motrin paracetamol pad plaster plasters prescription razor shampoo shaving soap sunblock sunscreen tampon toothbrush toothpaste tylenol vitamin
    band aid; body wash; hand soap; hand cream; shower gel; shaving cream; cotton buds; cotton swabs; cotton pads; cough syrup; cough drops; face wash; hair gel; hair ties; contact solution; bar of soap; dental floss; wet wipes; hand sanitizer; first aid kit`],
  ["Baby and pets", `diaper formula kibble kitty litter nappy pacifier wipe
    baby formula; baby wipes; cat food; dog food; cat litter; dog treats; cat treats; bird seed; fish food; poop bags`],
].map(([name, words]) => Object.freeze({ name, words })));

// "olive oil" is found before "olive": longer names win.
let known = null;
function places() {
  if (known) return known;
  known = new Map();
  for (const [aisle, { words }] of AISLES.entries()) {
    const [single, several = ""] = words.split("\n");
    for (const word of [...single.split(/\s+/), ...several.split(";")]) { const key = stems(word).join(" "); if (key && !known.has(key)) known.set(key, aisle); }
  }
  return known;
}

/** The aisle of something to buy as a number, or -1 when the word is not known. */
export function aisleOf(text) {
  const words = stems(text);
  for (let size = Math.min(words.length, 4); size; size--)
    // The last word says what a thing is: "chocolate milk" is milk.
    for (let from = words.length - size; from >= 0; from--) { const hit = places().get(words.slice(from, from + size).join(" ")); if (hit !== undefined) return hit; }
  return -1;
}

const NOT_FOOD = AISLES.findIndex(aisle => aisle.name === "Household");
/** Whether something to buy is food or drink: true, false, or null when the word is not known. */
/** SHELVES-3D-1: the small 3D thing that stands for each shelf, in the order of AISLES (ui/assets/shelves). */
export const SHELVES = ["produce", "bakery", "meat", "dairy", "cupboard", "frozen", "snacks", "drinks", "household", "health", "baby"];
export const isFood = text => { const aisle = aisleOf(text); return aisle < 0 ? null : aisle < NOT_FOOD; };

/** Surely something from a shop: its last words name one. "The bread business" is not. */
export const isGrocery = text => { const words = stems(text); return words.length <= 5 && words.some((_, from) => places().has(words.slice(from).join(" "))); };

// Said or typed in one breath: "milk eggs and bread", "2 cups flour 3 eggs".
// Only plain staples are taken apart, because "banana bread" is one thing.
const STAPLES = new Set("milk eggs bread butter cheese sugar flour coffee tea juice rice pasta cereal yogurt yoghurt bacon ham chicken salt bananas apples oranges grapes lemons onions potatoes tomatoes carrots cucumbers peppers mushrooms lettuce spinach garlic pepper oil beans celery soap shampoo toothpaste".split(" "));
const ONE_THING = /^(?:rice (?:milk|flour|pasta|cereal)|bread flour|milk (?:tea|coffee)|butter (?:lettuce|chicken|coffee)|chicken (?:rice|pasta|salt)|garlic (?:bread|butter|salt|pepper|oil|chicken|cheese|rice|mushrooms|potatoes|beans)|(?:pepper|celery|spinach) (?:oil|salt)|coffee beans|pepper (?:beans|chicken|bacon|ham|cheese)|spinach pasta|(?:bacon|ham|tea|coffee) salt)$/i;
const MORE = /(?<=[\p{L}\d]) (?=(?:\d[\d.,/\u00bc-\u00be\u2150-\u215e]*|an?|one|two|three|four|five|six|half an?) (?:\p{L}+ ){0,3}\p{L})/giu, STILL = /\b(?:of|for|size|type|number|no|x|and|the|with|vitamin|pack|or)$/i, COUNT = /^\S+ (?:rolls?|loa(?:f|ves)|bars?|sheets?|cakes?|wipes?|bulbs?|batter(?:y|ies))$/i;
const KIND = /^(?:cereals?|chips|crackers|cookies|sauces?|juices?|soup|salad|bread|mix|dressing|jam|pie|cake|butter|milk|powder|oil|spray|refills?)$/i, PARTY = /^(?:(?:birthday )?(?:balloons|candles)|(?:paper |plastic )?(?:cups|plates|forks|spoons|knives|straws|bowls)|streamers|decorations|invitations|flowers)$/i;
export const buys = text => isGrocery(text) || PARTY.test(text);
export function apart(text) {
  for (const { index } of text.matchAll(MORE)) {
    const first = text.slice(0, index), rest = text.slice(index + 1);
    if (!STILL.test(first) && !COUNT.test(rest) && isGrocery(noAmount(first))) { const more = apart(rest); if (isGrocery(noAmount(more[0]))) return [...apart(first), ...more]; }
  }
  // A thing in the plural is at its end: "paper towels dish soap", "hot dogs buns ketchup", "balloons cups". "Doritos chips" are one.
  const words = text.split(" ");
  for (let at = 1; at < words.length; at++) if ((/[^su]s$/i.test(words[at - 1]) || STAPLES.has(words[at - 1].toLowerCase()) && PARTY.test(words[at]) && !/^(?:cups|bowls|spoons|knives)$/i.test(words[at])) && !/^\d/.test(words[at]) && !/^(?:doritos|cheetos|skittles|snickers|oreos|brussels|nappies|sweets)$/i.test(words[at - 1]) && !(KIND.test(words[at]) && at === words.length - 1)) {
    const first = words.slice(0, at).join(" "), more = apart(words.slice(at).join(" ")); if (buys(first) && buys(more[0])) return [...apart(first), ...more];
  }
  const things = [words[0]];
  for (const [at, word] of words.slice(1).entries()) {
    const two = [words[at], word];
    if (two.every(each => STAPLES.has(each.toLowerCase())) && !ONE_THING.test(two.join(" "))) things.push(word); else things[things.length - 1] += ` ${word}`;
  }
  return things;
}
