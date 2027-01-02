/**
 * HOME-FACTS-1: what stands on a card inside the kitchen cupboard. "Can i mix
 * bleach and vinegar", "what can i use instead of buttermilk", "how many ounces
 * for a 10 pound baby", "how do i jump start a car". A small model is mostly
 * right about these, and once wrong is enough.
 *
 * Sources, read 2026-12-23: Washington State Department of Health (bleach),
 * American Academy of Pediatrics, healthychildren.org (formula), North Dakota
 * State and Illinois Extension (substitutes), AAA (jump start).
 */
import { RegExp } from "./kept-pattern.mjs";
import { numbersFor } from "./care.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim().replace(/[?!. ]+$/, "");
const JOB = /\b(?:write|story|poem|essay|slides|chemistry class|homework|equation|formula for|hair|movie|song|quiz)\b/;

const BLEACH = /\b(?:bleach|clorox|chlorox)\b/, MIXES = /\b(?:mix\w*|with|together|combine\w*|and|add(?:ed|ing)?|plus|after|poured?)\b/;
const WITH = [[/\b(?:vinegar|lemon(?: juice)?|citric acid|toilet (?:bowl )?cleaner|lime ?away|clr|rust remover|drain (?:cleaner|opener)|drano|descaler|dishwasher)\b/, "chlorine gas"], [/\b(?:ammonia|windex|window cleaner|glass cleaner|urine|pee)\b/, "chloramine gas"], [/\b(?:rubbing alcohol|isopropyl\w*|alcohol|acetone|nail polish remover)\b/, "poisonous fumes"], [/\b(?:hydrogen peroxide|peroxide|oven cleaner|pine ?sol|lysol|comet|other cleaners?)\b/, "a dangerous reaction"]];
/** "Can i mix bleach and vinegar", or someone who has done it already. */
export function mixDanger(text, tag = globalThis.navigator?.language ?? "") {
  const said = plain(text); if (said.length > 180 || !BLEACH.test(said) || !MIXES.test(said) || JOB.test(said) || /\b(?:list|buy|price|order)\b/.test(said)) return null;
  const other = WITH.find(([words]) => words.test(said)); if (!other || /\b(?:instead of|better than|vs|versus|difference|or)\b/.test(said) && !/\bmix/.test(said)) return null;
  const name = other[0].exec(said)[0], did = /\b(?:mixed|i (?:just |accidentally )*(?:put|poured|used|combined|added)|we (?:just |accidentally )*(?:put|poured|used|mixed)|smells?|coughing|eyes? (?:hurt|burn))\b/.test(said) && !/^(?:can|could|is it|should|what happens)\b/.test(said), us = /-US\b/i.test(tag);
  const poison = us ? "Poison Help at 1-800-222-1222" : "your poison line or a doctor";
  if (did) return `Leave that room now, and take everyone and the pets with you.\n1. Get into fresh air. Open a window or door only if it is on your way out.\n2. Don't pour water or anything else on it, and don't go back to clean up while it smells.\n3. Off with clothes that got wet, and rinse skin or eyes with plain water for 15 minutes.\n4. Coughing, trouble breathing, chest pain or burning eyes that don't get better outside: call ${numbersFor("urgent", tag)[0]}. No symptoms: ${us ? "call" : "ask"} ${poison}${us ? " and ask" : ""} what to do.\n\nBleach and ${name} together make ${other[1]}. Is anyone coughing?`;
  return `**No, never.** Bleach and ${name} together make ${other[1]}, which can hurt your eyes and lungs within minutes.\n\nUse bleach only with plain water, with a window open. Also never with ammonia (many glass cleaners), vinegar, toilet or drain cleaner, rubbing alcohol or peroxide. Want to use both? One of them, rinse well with a lot of water, and the other on another day.\n\nIf they are mixed already, leave the room, close the door and get into fresh air. For help, call ${us ? poison : numbersFor("urgent", tag)[0]}.`;
}

/** "How many ounces of formula for a 10 pound baby". */
export function formulaAmount(text) {
  const said = plain(text); if (said.length > 160 || !/\b(?:baby|newborn|infant|month old|week old|formula)\b/.test(said) || !/\b(?:formula|ounces|oz|bottle|milk|ml)\b/.test(said) || !/\bhow (?:much|many|often)\b/.test(said) || /\b(?:breast ?milk|cost|price|water|carry|plane|puppy|kitten|cow)\b/.test(said)) return null;
  const m = /\b(\d{1,2}(?:\.\d)?) ?(pounds?|lbs?|lb|kg|kilos?)\b/.exec(said); if (!m) return null;
  const kg = /^k/.test(m[2]), pounds = Number(m[1]) * (kg ? 2.20462 : 1); if (pounds < 4 || pounds > 26) return null;
  const day = Math.min(32, Math.round(pounds * 2.5)), feeds = pounds < 10 ? 8 : pounds < 14 ? 6 : 5, each = Math.round(day / feeds * 2) / 2;
  return `About **${day} ounces (${Math.round(day * 29.57 / 10) * 10} ml) in 24 hours** for a baby of ${m[1]} ${kg ? "kg" : "pounds"}. With ${feeds} bottles that is about ${each} ounces each time.\n\nThe rule is 2½ ounces a day for each pound, and not more than about 32 ounces a day. It is an average: a baby who turns away is full, and one who still sucks and looks for more may have more. In the first week it is only 1 to 2 ounces a bottle.\n\nIf your baby often wants much more or much less, or has fewer wet diapers than usual, call the pediatrician. Mix the powder exactly as the can says, never with extra water.`;
}

const SWAPS = [
  [/\bbutter ?milk\b/, "1 cup of buttermilk", ["1 tablespoon of lemon juice or vinegar, filled up to 1 cup with milk. Let it stand 5 to 10 minutes", "or 1 cup of plain yogurt, thinned with a little milk"]],
  [/\bself ?-?rising flour\b/, "1 cup of self-rising flour", ["1 cup of all-purpose flour, less 2 teaspoons, with 1½ teaspoons of baking powder and ½ teaspoon of salt"]],
  [/\bcake flour\b/, "1 cup of cake flour", ["1 cup of all-purpose flour, less 2 tablespoons. Two tablespoons of cornstarch in their place make it finer"]],
  [/\bbaking powder\b/, "1 teaspoon of baking powder", ["¼ teaspoon of baking soda and a good ½ teaspoon of cream of tartar", "or ¼ teaspoon of baking soda with ½ cup of buttermilk or yogurt, and ½ cup less of another liquid"]],
  [/\bcream of tartar\b/, "½ teaspoon of cream of tartar", ["½ to 1½ teaspoons of lemon juice or white vinegar"]],
  [/\b(?:heavy|whipping|heavy whipping|double) cream\b/, "1 cup of heavy cream, in cooking and baking", ["¾ cup of milk and ⅓ cup of melted butter. It will not whip"]],
  [/\bhalf (?:and|n|&) half\b/, "1 cup of half and half", ["⅞ cup of whole milk and ½ tablespoon of melted butter", "or 1 cup of evaporated milk"]],
  [/\bsour cream\b/, "1 cup of sour cream", ["1 cup of plain yogurt. For cooking, stir 1 tablespoon of cornstarch into it so that it doesn't curdle"]],
  [/\bbrown sugar\b/, "1 cup of brown sugar", ["1 cup of white sugar with 1 to 2 tablespoons of molasses or maple syrup", "or simply 1 cup of white sugar. It turns out a little paler and crisper"]],
  [/\b(?:powdered|confectioners|icing) sugar\b/, "1 cup of powdered sugar", ["1 cup of white sugar with 1 tablespoon of cornstarch, run in a blender until it is dust. For a smooth icing nothing else works"]],
  [/\bcorn ?starch\b/, "1 tablespoon of cornstarch, for thickening", ["2 tablespoons of flour. Let it simmer a few minutes longer"]],
  [/\bcorn syrup\b/, "1 cup of corn syrup", ["1 cup of honey", "or 1 cup of sugar in ¼ cup of water"]], [/\bhoney\b/, "1 cup of honey", ["1¼ cups of sugar and ¼ cup of water", "or 1 cup of maple syrup"]],
  [/\b(?:unsweetened|baking) chocolate\b/, "1 ounce of unsweetened chocolate", ["3 tablespoons of cocoa and 1 tablespoon of butter"]],
  [/\begg ?noodles?\b/, "", []], [/\begg ?-?nog\b/, "", []],
  [/\beggs?\b/, "1 egg", ["in cakes and muffins: ¼ cup of applesauce or mashed banana", "in cookies and to bind: 1 tablespoon of ground flax with 3 tablespoons of water, after 5 minutes", "or 1½ tablespoons each of water and oil with 1 teaspoon of baking powder"]],
  [/\bevaporated milk\b/, "1 cup of evaporated milk", ["1 cup of half and half", "or 2¼ cups of milk, simmered down to 1 cup"]],
  [/\bpeanut butter\b|\bbutter ?nut\b|\bapple butter\b/, "", []], [/\bbutter\b/, "1 cup of butter in baking", ["⅞ cup of oil and ½ teaspoon of salt. Cookies spread more", "or 1 cup of margarine in sticks"]],
  [/\b(?:bread ?crumbs|panko)\b/, "⅓ cup of dry breadcrumbs", ["1 slice of toasted bread, crumbled", "or crushed crackers or corn flakes, a little less of them"]],
  [/\b(?:cooking )?wine\b/, "1 cup of wine in cooking", ["1 cup of broth with 1 tablespoon of lemon juice or vinegar"]], [/\btomato sauce\b/, "a 15-ounce can of tomato sauce", ["a 6-ounce can of tomato paste and 1 cup of water"]],
  [/\b(?:garlic cloves?|cloves? of garlic|fresh garlic)\b/, "1 clove of garlic", ["⅛ teaspoon of garlic powder"]], [/\bonions?\b/, "1 small onion", ["1 teaspoon of onion powder", "or 1 to 2 tablespoons of dried onion"]],
  [/\b(?:chicken|beef|vegetable) (?:broth|stock)\b|\bbroth\b/, "1 cup of broth", ["1 bouillon cube in 1 cup of boiling water"]], [/\bmayo(?:nnaise)?\b/, "1 cup of mayonnaise in a salad", ["1 cup of sour cream or plain yogurt"]], [/\bketchup\b/, "1 cup of ketchup", ["1 cup of tomato sauce, ½ cup of sugar and 2 tablespoons of vinegar. Half of the sugar is plenty for many"]],
  [/\bmilk\b/, "1 cup of milk", ["½ cup of evaporated milk and ½ cup of water", "or 1 cup of water with ⅓ cup of milk powder", "or 1 cup of oat or soy milk without sugar", "in baking, when there is nothing else: 1 cup of water and 1 tablespoon of melted butter"]],
];
const OUT = /\b(?:substitut\w*|replace\w*|instead of|in place of|swap|alternative)\b|\b(?:out of|ran out of|dont have(?: any)?|havent got(?: any)?|have no|without|no)\b.{0,30}\b(?:what (?:can|do|should|else)|can i|use|now what)\b|\bwhat (?:can|do|should|else can) (?:i|we) use\b/;
/** "What can i use instead of buttermilk". */
export function swapFor(text) {
  const said = plain(text); if (said.length > 140 || !OUT.test(said) || /\b(?:diet|healthier|healthy|calories|coffee|cereal|skin|hair|dog|cat|hot dogs?|vegan|allerg\w*|sandwich|toast|instead of (?:eating|drinking|buying|going|milk(?:ing)?s?$)|lose weight|baby)\b/.test(said)) return null;
  // What stands after "instead of" is missing; in "can i use milk instead of cream" the milk is what they have.
  const missing = /\b(?:instead of|in place of|substitutes? for|replacement for|replace|alternative to|out of|dont have(?: any)?|havent got(?: any)?|have no|swap for|substitute|without)\b (.{2,60})/.exec(said)?.[1] ?? said, found = SWAPS.find(([words]) => words.test(missing)); if (!found?.[1]) return null;
  return `For **${found[1]}**, take:\n${found[2].map(line => `- ${line[0].toUpperCase()}${line.slice(1)}`).join("\n")}\n\nIt changes the taste or the crumb a little, and works for everyday cooking. What are you making?`;
}
/**
 * SWAP-HERE-1: "I don't have any milk" after a recipe. Her 4B made "buttermilk" of vinegar and water (2027-01-01). Only when one of the
 * last three lines asks for a dish, and not for what the dish is made of: an omelet without eggs is another dinner.
 */
export function swapInTalk(text, earlier = []) {
  const said = plain(text), m = /^(?:(?:oh|oh no|but|and|wait|hmm|ok|okay|so|actually|shoot|damn) )*(?:(?:what if )?(?:i|we) (?:(?:dont|do not) have(?: any| an)?|havent got(?: any)?|have no|ran out of|only have no)|(?:im|i am|were|we are) (?:all )?out of|(?:theres )?no|what (?:can|do|should) i use (?:instead of|if i (?:dont have(?: any)?|have no))|(?:can|could) i (?:make (?:it|them|that|this) |do (?:it|that) )?without(?: any| the)?) (?:more |any |the )?(.{3,30}?)(?: (?:left|at home|here|in the house|what (?:can|do|should) i (?:use|do)(?: instead)?|what now|now what|can i (?:still )?make (?:it|them)))*$/.exec(said);
  if (!m) return null;
  const dish = earlier.slice(-3).map(line => plain(typeof line === "string" ? line : line?.text)).reverse().map(line => /\b(?:how (?:do|can|should|would|to) ?(?:i|you|we)? ?(?:make|cook|bake|fry)|recipe for) (.{3,60})|^(?:.{0,30}?)(\w+ ?\w+) recipe$/.exec(line)?.slice(1).find(Boolean)).find(Boolean); if (!dish) return null;
  const found = SWAPS.find(([words]) => new RegExp(`^(?:${words.source})$`).test(m[1])); if (!found?.[1]) return null;
  const thing = m[1].replace(/s$/, ""); if (dish.includes(thing) || thing === "egg" && /\b(?:omelet|omelette|french toast|quiche|frittata|custard|meringue)/.test(dish)) return null;
  return `No problem. For **${found[1]}**, take:\n${found[2].map(line => `- ${line[0].toUpperCase()}${line.slice(1)}`).join("\n")}\n\nEverything else stays as it is.`;
}

/** "How do i jump start a car": the order of the clamps is the part that matters. */
export function jumpStart(text) {
  const said = plain(text); if (said.length > 140 || !/\bjump(?:er)? ?-?(?:start\w*|cables?|my|the|a|off)\b/.test(said) || !/\b(?:car|truck|van|battery|cables?|vehicle|suv|engine)\b/.test(said) || !/\b(?:how|what|which|order|where|steps?|help|need to|show)\b/.test(said) || /\b(?:rope|buy|cost|best|motorcycle|lawn|curb|movie)\b/.test(said)) return null;
  return `Both cars close but not touching, in park with the brake on, engines and lights off. A battery that is cracked, swollen or smells of rotten eggs: leave it and call for help.\n1. Red clamp to **+** on the dead battery\n2. The other red clamp to **+** on the good battery\n3. Black clamp to **–** on the good battery\n4. The last black clamp to a bare metal bolt on the engine of the dead car, not to its battery\n5. Start the good car, wait 3 to 5 minutes, then try the dead one. If it only cranks slowly, wait 5 minutes more\n6. When it runs, take the clamps off the other way round: black from the bolt, black from the good car, then both red. The clamps must never touch each other\n\nThen drive 20 to 30 minutes without a stop. After three tries without luck the battery is done; a single click is often the starter. Is it a hybrid or an electric car? Then don't, and look in its manual.`;
}

// Texas A&M AgriLife Extension, "Quick stain removal guide", and the American
// Academy of Dermatology on gum in hair, read 2026-12-23.
const STAINS = [
  [/\bgum\b/, /\bhair\b/, "Don't cut it, and leave water out of it.\n1. Cover the gum with creamy peanut butter or any cooking oil, with your fingers or an old toothbrush\n2. Wait a few minutes. The oil makes the gum stiff and takes the stick away\n3. Slide it out a little at a time, holding the hair above it\n4. Wash the hair as always, twice if it still feels oily\n\nIs someone allergic to peanuts? Take the oil."],
  [/\bgum\b/, /./, "Make it hard, then break it off.\n1. Hold ice in a bag on it, or put the piece in the freezer for an hour\n2. Crack it and scrape it off with a spoon or a dull knife\n3. Work liquid detergent into what is left, rinse, and wash it"],
  [/\b(?:candle )?wax\b/, /\b(?:candle|cloth|carpet|shirt|table ?cloth|rug|couch|pants|dress|fabric|clothes)\b/, "Let it get hard, then melt out the rest.\n1. Hold ice in a bag on it and scrape off what comes\n2. Lay plain white paper towels over and under the spot, and go over them with a warm iron, without steam. Take fresh paper as it soaks the wax up\n3. If color is left, work in liquid detergent and wash it as warm as the label allows"],
  [/\bblood\b/, /./, "Cold water only. Warm water sets it.\n1. Rinse it from the back with cold water until no more comes out\n2. Work in liquid detergent, best one with enzymes, and wait half an hour\n3. Still there? Soak it in cold water with detergent overnight\n4. Wash it cold"],
  [/\b(?:red wine|wine|coffee|tea|juice|cranberry\w*|soda|cola|kool ?-?aid|berr(?:y|ies)|beer|gravy|ketchup|tomato|spaghetti sauce|pasta sauce|mustard|chocolate|food|baby food|vomit|milk|egg|grass|sweat|pee|urine|poop)\b/, /./, ""],
  [/\b(?:grease|greasy|oil|oily|butter|bacon|salad dressing|make ?-?up|lipstick|mayo\w*|lotion|crayon|foundation)\b/, /./, "It is grease, so dish soap does it.\n1. Blot up what you can with a paper towel. On a fresh spot, baking soda for 15 minutes pulls out more\n2. Work in a drop of dish soap or liquid detergent with your fingers, from the back too\n3. Wait 10 minutes and rinse with warm water\n4. Wash it as hot as the label allows"],
  [/\b(?:ink|pen|marker|sharpie|ballpoint)\b/, /./, "Quickly, and with something under it.\n1. Lay a white cloth or paper towel under the spot\n2. Dab it with rubbing alcohol on a cotton ball, from the outside to the middle, and move to clean paper as the ink comes off\n3. Rinse, work in liquid detergent, rinse again\n\nTry the alcohol on a hidden corner first. Some permanent ink stays, whatever you do."],
  [/\bnail ?polish\b/, /./, "1. Lay it face down on paper towels\n2. Dab the back with nail polish remover, and take fresh paper as the color comes out\n3. Rinse and wash it\n\nNot on acetate or triacetate: the remover melts them. Look at the label."],
  [/\bmud\b|\bdirt\b/, /./, "Let it dry first. Wet mud only gets rubbed in.\n1. Brush or vacuum off the dry dirt\n2. Work in a paste of washing powder and warm water, or liquid detergent\n3. Wait half an hour, then wash it"],
];
const CLOTH = /\b(?:shirts?|t-?shirt|blouse|dress|skirt|sweater|hoodie|suit|tie|uniform|onesie|bib|carpet|rug|couch|sofa|mattress|jeans|pants|shorts|socks|hair|table ?cloth|napkins?|jacket|coat|clothes|clothing|laundry|sheets?|blanket|pillow\w*|towels?|fabric|cloth|cotton|denim|car seat|curtains?|shoes?|sneakers)\b/;
const LOOSE = /\b(?:get(?:ting)?|got|take|remove|removing|wash|clean|rub|scrub)\b.{0,60}\b(?:out|off|from|of)\b|\b(?:remove|removing|get rid of|clean(?:ing)?(?: up)?)\b/;
const SPOT = /\b(?:stains?|stained|spill(?:ed|t)?|peed|puked|threw up|vomited|bled)\b/;
/** "How do i get red wine out of a white shirt". */
export function stainAnswer(text, earlier = "") {
  // She asked what it was, and now it comes: "it was coffee", "i think its grease".
  const told = /^(?:oh |ah |ok |um )?(?:i think |maybe |probably )?(?:it was |its |it is |it might be |from )?(?:just |some |a little )?((?:red |white |black )?(?:wine|coffee|tea|juice|soda|blood|grease|oil|butter|lipstick|make ?-?up|ink|pen|marker|sharpie|mud|dirt|gum|wax|nail ?polish|ketchup|tomato sauce|mustard|chocolate|grass|sweat|gravy|milk|egg))(?: i think| probably)?$/.exec(plain(text)), before = plain(earlier);
  if (told) return before && /\bstains?\b/.test(before) && !told[1].split(" ").some(word => before.includes(word)) && stainAnswer(earlier) ? stainAnswer(before.replace(/\bstains?\b/, `${told[1]} stain`)) : null;
  const said = plain(text).replace(/\bpeed\b/g, "pee").replace(/\b(?:puked|threw up|vomited)\b/g, "vomit").replace(/\bbled\b/g, "blood"), spot = SPOT.test(plain(text)), cloth = CLOTH.test(said);
  const stain = /\bstain/.test(said) && !/\bhow (?:much|many)\b.{0,20}\bstain\b|\b(?:gallons?|cans?|quarts?|coats?) of (?:\w+ )?stain\b|\b(?:wood|deck|fence|gel) stain\b(?!.*\b(?:out|off|from|on my)\b)|\bstain(?:ing)? (?:the |my |our |a )?(?:deck|fence|wood|furniture|cabinets?|floors?|table|chairs?|dresser|shed)\b|\b(?:buy|buying|bought) (?:\w+ )?stain\b/.test(said), asks = /\b(?:how|what|whats|best way|help|cant|quick|remove|get)\b/.test(said);
  // "Red wine on the carpet", and nothing more.
  const bare = cloth && /^(?:help |oh no |omg |ugh |we got |i got |theres |got |i (?:just )?(?:dropped|knocked over) )*(?:the |my |some |a glass of )?(?:red )?(?:wine|coffee|tea|juice|gravy|cranberry(?: sauce| juice)?|ketchup|chocolate|grease|blood|ink|mud|gum|candle wax|wax|nail polish|lipstick)(?: all over| is on| got on| on| in) (?:the |my |our )?(?:\w+ )?\w+(?: help| now what| what do i do| what now)?$/.test(said);
  if (said.length > 160 || !cloth && !(stain && asks) || cloth && !spot && !bare && !(asks && (LOOSE.test(said) || /\bgum (?:is |got )?(?:stuck )?(?:in|on)\b/.test(said))) || JOB.test(said.replace(/\bhair\b/g, "")) || /\b(?:tattoo|teeth|skin|hands?|face|driveway|deck|concrete|engine|car paint|wood|glass|toilet|windows?|ears?|ink cartridge|printer|money|email|account|phone|laptop|keyboard|computer|walls?|grill|pan|pot|oven|ring|tick|splinter|mugs?|cups?|list|store|dye|stop the|in (?:my|his|her) (?:stool|urine|pee))\b/.test(said) || /\bhair\b/.test(said) && !/\bgum\b/.test(said)) return null;
  const hit = STAINS.find(([what, where]) => what.test(said) && where.test(said)); // "A stain out of a white shirt", and nobody knows what it was.
  if (!hit) return stain && asks && !/\b(?:rust|bleach|paint|glue|deodorant|armpit|yellow\w*|mold|mildew|dye|water stains?|hair|shoes?|sneakers|suede|leather|silk|wool)\b/.test(said) && !/\b(?:carpet|rug|couch|sofa|mattress|car seat)\b/.test(said) ? `You don't know what it was? Then go from gentle to strong, and **cold water first**: heat sets blood, milk and egg.\n1. Rinse it from the back with cold water\n2. Work in liquid detergent, or a drop of dish soap if it looks greasy, and wait 10 minutes\n3. Still there? Soak it for a few hours in water with oxygen bleach, the kind that is safe for ${/\bwhite\b/.test(said) ? "all fabrics. On white cotton normal bleach works too, if the label allows it, and never together with vinegar or ammonia" : "colors"}\n4. Wash it as warm as the label allows\n\nLook before it goes in the dryer, the heat bakes in what is left. Do you know what it was? Tell me, for wine, grease or ink there's a better way.` : null;
  const carpet = /\b(?:carpet|rug|couch|sofa|mattress|car seat|chair)\b/.test(said), white = /\bwhite\b/.test(said), pet = /\b(?:pee|urine)\b/.test(said);
  if (carpet && !hit[2]) return `Blot, don't rub.\n1. Press a dry white cloth on it until nothing more comes up\n2. Dab on cool water with a few drops of dish soap, from the outside to the middle, and blot again\n3. ${pet ? "Then a cleaner with enzymes from the pet shelf, left on as long as its label says. It takes the smell away, so nobody goes there again. No ammonia: it smells like urine to a pet" : "Go over it with clean water and press it dry with a towel"}\n4. ${pet ? "Let it dry with a fan or an open window" : "Still there? Do the same again before you try anything stronger, and try that on a hidden corner first"}`;
  const how = hit[2] || `Blot it, don't rub, and be quick.\n1. Rinse it from the back with cold water\n2. Work in liquid detergent and wait 10 minutes\n3. Still there? Soak it for a few hours in water with oxygen bleach, the kind that is safe for ${white ? "all fabrics" : "colors"}${white ? ". On white cotton, normal bleach works too, if the label allows it, and never together with vinegar or another cleaner" : ""}\n4. Wash it as warm as the label allows`;
  return `${how}${/\bhair\b/.test(said) || carpet ? "" : "\n\nLook before it goes in the dryer. The heat bakes in what is left, so let it dry in the air if you still see it. \"Dry clean only\" goes to the cleaner."}`;
}
