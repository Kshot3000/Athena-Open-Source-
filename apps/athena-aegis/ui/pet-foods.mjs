import { kept, RegExp } from "./kept-pattern.mjs";
/**
 * PET-FOODS-1: "can dogs eat grapes". The small model said "only if they are
 * washed and cooked", and grapes can stop a dog's kidneys. The answers here are
 * those of the ASPCA, the American Kennel Club, Cats Protection and Purina (read
 * 2026-12-23). Yes or no comes first. A food that is not on the list is hers.
 */
const POISON = "It is poisonous for them, even in small amounts.";
// [name, words, for dogs, for cats]; an answer starts with Yes, No or "A little".
const FOODS = [
  ["raisin bread or fruitcake", /\b(?:raisin bread|fruit ?cake|mince pies?|christmas (?:cake|pudding)|stollen|panettone)\b/, "No. The raisins in it can stop a dog's kidneys.", "No. The raisins in it can harm a cat's kidneys."],
  ["grapes and raisins", /\b(?:grapes?|raisins?|currants|sultanas)\b/, "No. Grapes and raisins can stop a dog's kidneys, washed, cooked or not, and nobody knows a safe amount.", "No. Grapes and raisins can harm a cat's kidneys."],
  ["chocolate", /\b(?:chocolates?|cocoa|brownies?|hot chocolate)\b/, `No. ${POISON} The darker the chocolate, the worse.`, `No. ${POISON} The darker the chocolate, the worse.`],
  ["gum and sweets with xylitol", /\b(?:xylitol|birch sugar|(?:chewing ?)?gum|sugar ?free (?:candy|sweets|gum|cookies)|candy|sweets|candy canes?)\b/, "No. Many hold xylitol, also called birch sugar, which makes a dog's blood sugar crash and can harm the liver.", "No. Sweets do a cat no good, and xylitol in them is dangerous."],
  ["onion, garlic, leek and chives", /\b(?:onions?|garlic|leeks?|chives|scallions?|shallots?|onion rings)\b/, "No. Onion, garlic, leek and chives, raw, cooked or as powder, destroy a dog's red blood cells.", "No. Onion, garlic, leek and chives, raw, cooked or as powder, destroy red blood cells, and cats are hurt more easily than dogs."],
  ["macadamia nuts", /\bmacadamias?\b/, "No. Macadamia nuts make dogs weak and shaky, with vomiting and fever.", "No. Keep nuts away from cats."],
  ["alcohol", /\b(?:alcohol|beer|wine|eggnog|liquor|champagne)\b/, `No. ${POISON}`, `No. ${POISON}`],
  ["coffee and tea", /\b(?:coffee|caffeine|tea|energy drinks?|soda|coke)\b/, "No. Caffeine works on them like chocolate does, and it is poisonous.", "No. Caffeine is poisonous for cats."],
  ["raw dough", /\b(?:raw |bread |pizza |yeast |cookie )?dough\b/, "No. Raw yeast dough swells in the stomach and makes alcohol there. That is an emergency.", "No. Raw yeast dough swells in the stomach and makes alcohol there."],
  ["stuffing and gravy", /\b(?:stuffing|gravy|casseroles?)\b/, "No. They nearly always hold onion or garlic, which destroy a dog's red blood cells, and a lot of fat.", "No. They nearly always hold onion or garlic, which are poisonous for cats."],
  ["bones", /\b(?:bones?|t-?bone|drumsticks?|carcass)\b/, "No. Cooked bones splinter, and any bone can choke a dog or block its gut.", "No. Bones can choke a cat or block its gut."],
  ["peanut butter", /\bpeanut ?butter\b/, "Yes, a little now and then. Read the label first: it must not hold xylitol or birch sugar, which is poisonous for dogs.", "Better not. It is fatty and sticky, and some brands hold xylitol, which is poisonous."],
  ["peanuts", /\bpeanuts?\b/, "Yes, a few: plain, unsalted and without the shell. No other nuts, and never macadamias.", "Better not. Nuts are too fatty for cats."],
  ["cashews", /\bcashews?\b/, "A little: a few plain, unsalted ones. Never macadamia nuts.", "Better not. Nuts are too fatty for cats."],
  ["other nuts", /\b(?:almonds?|walnuts?|pecans?|pistachios?|nuts|trail mix)\b/, "No. Their fat can make a dog vomit and inflame the pancreas, and macadamia nuts are poisonous.", "No. Nuts are too fatty for cats, and macadamia nuts are poisonous."],
  ["cherries", /\bcherr(?:y|ies)\b/, "No. The pits and stems hold cyanide.", null],
  ["avocado", /\b(?:avocados?|guacamole)\b/, "Better not. The plant holds persin, the flesh is fatty, and the pit can choke a dog. A lick of plain flesh is no reason to worry.", "No. It is fatty and holds persin, which can make a cat sick."],
  ["ham", /\b(?:ham|bacon|sausages?|hot ?dogs?|salami|pepperoni|deli meat|lunch ?meat)\b/, "A little bite at most. Ham, bacon and sausage are very salty and fatty, and a lot of it can inflame the pancreas.", "A tiny bite at most. It is very salty and fatty."],
  ["turkey", /\bturkey\b/, "Yes, if it is cooked and plain: no skin, no bones, no gravy, no stuffing. Stuffing and gravy often hold onion, which is poisonous for dogs.", "Yes, if it is cooked and plain: no skin, no bones, no gravy, no stuffing. Those often hold onion, which is poisonous for cats."],
  ["raw meat, fish or eggs", /\braw (?:chicken|meat|beef|fish|eggs?|turkey|pork)\b/, "Better not. Raw meat, fish and eggs can carry salmonella, for your pet and for you.", "Better not. Raw meat, fish and eggs can carry germs and parasites."],
  ["chicken", /\bchicken\b/, "Yes, if it is cooked and plain: no bones, no skin, no spices.", "Yes, if it is cooked and plain: no bones, no skin, no spices. It does not replace cat food."],
  ["beef", /\b(?:beef|steak|hamburger|ground beef)\b/, "Yes, if it is cooked, lean and plain: no onion, no garlic, no salt, no bones.", "Yes, if it is cooked, lean and plain, in small pieces."],
  ["pork", /\bpork\b/, "Yes, if it is well cooked, lean and plain, and only a little of it. No bones.", null],
  ["tuna", /\btuna\b/, "A little, now and then: light tuna, cooked or canned in water. It holds mercury.", "A little, now and then: cooked, or canned in water without salt. It holds mercury, so it is no daily food."],
  ["fish", /\b(?:fish|salmon|sardines?|cod)\b/, "Yes, if it is fully cooked and without bones or salt. Never raw or smoked salmon.", "Yes, a few pieces, if it is cooked and without bones or salt."],
  ["shrimp", /\b(?:shrimps?|prawns?)\b/, "Yes, a few, if they are fully cooked, plain and without the shell.", null],
  ["eggs", /\b(?:eggs?|scrambled eggs)\b/, "Yes, if they are fully cooked and plain, without salt or butter.", "Yes, if they are fully cooked and plain."],
  ["cheese", /\bcheese\b/, "Yes, a small piece, if milk products do not upset their stomach.", "Better not. Most cats cannot digest milk products."],
  ["milk", /\b(?:milk|cream|ice cream)\b/, "A little at most. Many dogs get diarrhea from milk products, and ice cream has far too much sugar.", "Better not. Most grown cats cannot digest milk, and it gives them diarrhea. Water is all they need."],
  ["yogurt", /\byogh?urt\b/, "Yes, plain and unsweetened, if milk products do not upset their stomach. Check that it holds no xylitol.", "Better not. Most cats cannot digest milk products."],
  ["popcorn", /\bpopcorn\b/, "Yes, a few pieces, if it is plain: no salt, no butter, no hard kernels.", null],
  ["corn", /\bcorn\b/, "Yes, loose kernels. Never on the cob: a piece of cob can block the gut.", "Yes, a few loose kernels."],
  ["bread", /\b(?:bread|toast|bagels?)\b/, "Yes, a small piece, if it is baked and plain. Never raw dough, raisin bread or garlic bread.", null],
  ["rice", /\b(?:rice|quinoa|oatmeal|oats)\b/, "Yes, cooked and plain.", "Yes, a little, cooked and plain."],
  ["apple", /\bapples?\b/, "Yes, without the core and the seeds.", "Yes, a small piece without the core and the seeds."],
  ["berries", /\b(?:blueberr(?:y|ies)|strawberr(?:y|ies)|raspberr(?:y|ies)|cranberr(?:y|ies))\b/, "Yes, a few as a treat. Plain ones, not sweetened, and no jam or sauce.", "Yes, two or three small pieces."],
  ["banana", /\bbananas?\b/, "Yes, a few slices. It has a lot of sugar.", "Yes, a small slice. It has a lot of sugar."],
  ["melon", /\b(?:watermelon|melon|cantaloupe)\b/, "Yes, without the rind and the seeds.", "Yes, a little, without the rind and the seeds."],
  ["other fruit", /\b(?:mango(?:es)?|peach(?:es)?|pears?|pineapple)\b/, "Yes, a little of the fresh flesh, without pit, seeds or peel. Not from a can with sugar.", null],
  ["orange", /\b(?:oranges?|clementines?|tangerines?)\b/, "Yes, a piece or two without peel and seeds.", null],
  ["pumpkin", /\b(?:pumpkin|sweet potato(?:es)?)\b/, "Yes, cooked and plain. Not pie filling, which has sugar and spices.", null],
  ["vegetables", /\b(?:carrots?|green beans|peas|broccoli|cucumbers?|celery|brussels sprouts)\b/, "Yes, plain and in small pieces.", "Yes, a little, cooked and in small pieces."],
  ["tomato", /\btomato(?:es)?\b/, "Better not. A bite of ripe tomato is fine, but the green parts are poisonous.", "Better not. Ripe flesh is not poisonous, the green parts are."],
  ["mushrooms", /\bmushrooms?\b/, "Never wild ones, some are deadly. Plain ones from the shop do no harm.", null],
  ["honey", /\bhoney\b/, "Yes, a tiny bit for a healthy grown dog. It is sugar. None for a puppy.", null],
];
// ASPCA and FDA: painkillers for people are among the most common poisonings of pets.
const PILLS = /\b(?:tylenol|acetaminophen|paracetamol|ibuprofen|advil|motrin|aleve|naproxen|aspirin|nurofen)\b/, MEDICINE = /\b(?:benadryl|zyrtec|claritin|melatonin|pepto\w*|imodium|antibiotics?|cbd|medicines?|medication|pills?|cough syrup|vitamins?)\b/;
const PET = "(dogs?|pupp(?:y|ies)|pups?|cats?|kittens?|kitty|kitties)", MINE = "(?:(?:my|our|the|a) (?:\\w+ )?)?";
const ASK = [new RegExp(`\\b(?:can|could|should|may|do) (?:i |we |you )?(?:give |feed )?${MINE}${PET} (?:eat|have|get|drink|be given) (.+)`), new RegExp(`\\b(?:give|feed) ${MINE}${PET} (.+)`), new RegExp(`\\b(?:give|feed|share)(?:ing)? (?:some |a |my |the |leftover )*(.+?) (?:to|with) ${MINE}${PET}\\b`), new RegExp(`\\b(?:is|are) (.+?) (?:safe|ok|okay|bad|good|toxic|poisonous|dangerous|harmful|healthy|fine|all right|alright) (?:for|to) ${MINE}${PET}\\b`),
  new RegExp(`\\b(?:is it (?:safe|ok|okay|bad|fine)|ok|okay) (?:to (?:give|feed)|if|for) ${MINE}${PET} (?:to )?(?:eats?|has|have|gets?|drinks?)? ?(.+)`), new RegExp(`\\b(?:safe|ok|okay|bad|fine|good|dangerous) for ${MINE}${PET} to (?:eat|have|drink) (.+)`)];
const ATE = /\b(?:ate|eaten|swallowed|got into|chewed|licked|just had|stole)\b/, OTHER = /\b(?:recipe|recipes|food (?:brand|bowl)|name|names|story|joke|draw|picture|movie|breed|treats? recipe|litter|buy|bath|surgery|allerg\w*|smell|after|before)\b/, BAD = /\b(?:bad|toxic|poisonous|dangerous|harmful)\b/;

/** The answer for "can dogs eat grapes", or null. */
export function petFood(text) {
  const said = String(text ?? "").toLowerCase().replace(/[’']/g, "").replace(/[?!.]+$/g, "").replace(/\s+/g, " ").trim();
  if (said.length > 140 || ATE.test(said) || OTHER.test(said)) return null;
  const list = kept(`^(?:so |ok )?what (?:(?:human |people |other )?foods? )?(?:can|cant|should|shouldnt|are) ?(?:i (?:give|feed) |not )?${MINE}${PET}(?: not)?(?: eat| have)?$`).exec(said);
  if (list) return whole(/^(?:cat|kit)/.test(list[1]));
  const m = ASK.map(pattern => pattern.exec(said)).find(Boolean); if (!m) return null;
  const pet = [m[1], m[2]].find(word => new RegExp(`^${PET}$`).test(word)), what = m[1] === pet ? m[2] : m[1]; if (!what) return null;
  const cat = /^(?:cat|kit)/.test(pet);
  if (PILLS.test(what)) return `No. Painkillers for people can ${cat ? "kill a cat, and one pill of acetaminophen, also called Tylenol or paracetamol, is enough" : "harm a dog's stomach, liver and kidneys badly"}. Your vet has ones made for ${cat ? "cats" : "dogs"}. If your ${cat ? "cat" : "dog"} already had some, call your vet or an animal poison line now.`;
  if (MEDICINE.test(what)) return `Only when your vet says so, and in the amount they name. What is right for a person can be far too much for a ${cat ? "cat" : "dog"}, and some products hold other things that are poisonous for them. Call your vet's office, they answer this every day.`;
  const found = FOODS.filter(([, words]) => words.test(what)); if (!found.length) return null;
  // "Turkey bones" is about the bones, "cheese and grapes" about both.
  const parts = what.split(/,| and | or /).map(part => FOODS.find(([, words]) => words.test(part))).filter(Boolean), foods = [...new Set(parts.length > 1 ? parts : [worst(found, cat)])];
  if (foods.some(food => !food[cat ? 3 : 2])) return null;
  const bad = BAD.test(said) && !/\bnot (?:bad|toxic|poisonous|dangerous|harmful)\b/.test(said), turned = words => (bad ? words.replace(/^No\./, "Yes.").replace(/^Yes, (?!it)(.)/, (all, first) => all === words ? all : `No, they can have it: ${first}`).replace(/^Better not\./, "It is not good for them.") : words);
  const lines = foods.map(([name, , dog, kitty]) => foods.length > 1 ? `- ${name[0].toUpperCase()}${name.slice(1)}: ${turned(cat ? kitty : dog)}` : turned(cat ? kitty : dog)), no = foods.some(food => /^(?:No|Never)/.test(food[cat ? 3 : 2]));
  return `${lines.join("\n")}${foods.length > 1 ? "\n\n" : " "}${no ? `If your ${cat ? "cat" : "dog"} already ate some, call your vet or an animal poison line now.` : `Treats should stay a small part of what a ${cat ? "cat" : "dog"} eats.`}`;
}
const whole = cat => `**Fine, plain and in small amounts:** ${cat ? "cooked chicken, turkey, beef or fish without bones, cooked egg, a few loose kernels of corn, a small piece of apple, banana or melon" : "cooked chicken, turkey, beef or fish without bones, cooked egg, rice, carrots, green beans, apple without seeds, banana, blueberries, watermelon without seeds"}.\n\n**Never:** chocolate, grapes and raisins, onion and garlic, xylitol (in gum and some peanut butter), macadamia nuts, alcohol, coffee, raw dough, cooked bones${cat ? ", avocado. Most cats cannot digest milk" : ""}.\n\nIf your ${cat ? "cat" : "dog"} ate one of those, call your vet or an animal poison line at once.`;
const worst = (found, cat) => found.find(food => /^(?:No|Never)/.test(food[cat ? 3 : 2] ?? "")) ?? found[0];
