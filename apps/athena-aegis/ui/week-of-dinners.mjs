/**
 * WEEK-DINNERS-1: "plan a week of dinners". On a real PC the small model said
 * that it can't plan meals without more details, twice. So a plain ask gets a
 * plan at once: seven dinners the app knows, their time, and one shopping list
 * for all of them, with the amounts added up. "Another one" turns to others.
 * Whoever names a budget, a diet or a dish still asks her model.
 *
 * Ordinary home cooking, no recipe of anybody's. Amounts are for four people.
 */
import { isGrocery } from "./list-aisles.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** [name, minutes, how, what to buy for four, true without meat and fish, "only" when it is just for such a week]. */
const DINNERS = [
  ["Tacos", 25, "brown the beef with the seasoning, everyone fills their own", "1 lb ground beef; 1 packet taco seasoning; 12 tortillas; 1 head lettuce; 2 cups shredded cheddar; 1 jar salsa"],
  ["Sheet pan chicken with potatoes and carrots", 50, "all on one pan, 425 °F, until the chicken has 165 °F", "8 chicken thighs; 2 lb potatoes; 1 lb carrots; 1 onions"],
  ["Black bean quesadillas with corn", 20, "beans, corn and cheese between two tortillas, crisp them in a pan", "2 cans black beans; 1 can corn; 8 tortillas; 2 cups shredded cheddar; 1 jar salsa", true],
  ["Spaghetti with meat sauce and a salad", 35, "brown the beef and the onion, tomatoes in, let it simmer while the pasta cooks", "1 lb spaghetti; 1 lb ground beef; 1 can crushed tomatoes; 1 onions; 1 head lettuce; 1 cucumbers"],
  ["Chicken stir-fry with broccoli over rice", 30, "very hot pan, chicken first, then the vegetables, soy sauce at the end", "1.5 lb chicken breast; 1 heads broccoli; 2 bell peppers; 2 cups rice; 1 bottle soy sauce"],
  ["Homemade pizza", 30, "bought dough, hottest oven, everyone puts on what they like", "2 lb pizza dough; 1 jar pizza sauce; 16 oz mozzarella; 8 oz mushrooms; 1 bell peppers", true],
  ["Breakfast for dinner", 25, "scrambled eggs, bacon, toast and fruit", "12 eggs; 1 lb bacon; 1 loaf bread; 4 bananas"],
  ["Baked salmon with rice and green beans", 30, "salmon with lemon at 400 °F for 12 to 15 minutes, until 145 °F", "1.5 lb salmon; 2 cups rice; 1 lb green beans; 1 lemons"],
  ["Lentil soup with bread", 45, "onion and carrots first, then lentils, tomatoes and broth in one pot", "1 lb lentils; 1 lb carrots; 1 onions; 1 can crushed tomatoes; 2 quarts vegetable broth; 1 loaf bread", true],
  ["Burgers with oven fries", 35, "the fries go in first; burgers need 160 °F inside", "1.5 lb ground beef; 4 burger buns; 1 bag frozen fries; 1 head lettuce; 2 tomatoes"],
  ["Vegetable fried rice with egg", 25, "cold rice from the day before gets the crispest", "2 cups rice; 6 eggs; 1 bag frozen peas and carrots; 1 bunch green onions; 1 bottle soy sauce", true],
  ["Chicken noodle soup with bread", 40, "simmer the chicken in the broth, pull it apart, noodles in at the end", "1.5 lb chicken breast; 2 quarts chicken broth; 8 oz egg noodles; 1 lb carrots; 1 bunch celery; 1 onions; 1 loaf bread"],
  ["Baked ziti", 50, "cook the pasta a little too short, mix, cheese on top, 375 °F until it bubbles", "1 lb ziti; 1 jar pasta sauce; 15 oz ricotta; 8 oz mozzarella; 1 eggs", true],
  ["Sausages with peppers and onions in a roll", 30, "all in one pan, until the sausages have 160 °F", "8 Italian sausages; 3 bell peppers; 2 onions; 8 hot dog buns"],
  ["Chickpea curry with rice", 30, "onion, curry paste, chickpeas, coconut milk, ten minutes together", "2 cans chickpeas; 1 can coconut milk; 1 jar curry paste; 2 cups rice; 1 onions; 5 oz spinach", true],
  ["Chili with cornbread", 45, "beef, beans and tomatoes in one pot; better still the next day", "1 lb ground beef; 2 cans kidney beans; 1 can crushed tomatoes; 1 onions; 1 packet chili seasoning; 1 box cornbread mix; 1 eggs"],
  ["Tomato soup and grilled cheese", 20, "the sandwiches in a pan on low heat, so that the cheese melts before the bread burns", "2 cans tomato soup; 1 loaf bread; 8 oz sliced cheddar", true],
  ["Stuffed peppers with rice and beans", 55, "fill them, cheese on top, 375 °F for half an hour", "4 bell peppers; 1 cups rice; 1 can black beans; 1 can corn; 1 cups shredded cheddar", true],
  ["Bean chili with cornbread", 40, "three kinds of beans, tomatoes, one pot", "2 cans kidney beans; 1 can black beans; 1 can crushed tomatoes; 1 onions; 1 packet chili seasoning; 1 box cornbread mix; 1 eggs", "only"],
];
const UNITS = { lb: ["lb", "lb"], oz: ["oz", "oz"], cup: ["cup", "cups"], can: ["can", "cans"], jar: ["jar", "jars"], packet: ["packet", "packets"], bottle: ["bottle", "bottles"], head: ["head", "heads"], bunch: ["bunch", "bunches"], loaf: ["loaf", "loaves"], quart: ["quart", "quarts"], bag: ["bag", "bags"], box: ["box", "boxes"] };
const ONE = Object.fromEntries(Object.entries(UNITS).flatMap(([key, [one, many]]) => [[one, key], [many, key]]));
// One bottle or packet is enough for the week.
const ENOUGH = /soy sauce|curry paste/;
const single = (n, name) => n === 1 ? name.replace(/^(tomato|potato)es$/, "$1").replace(/^(onion|cucumber|lemon|banana|egg|bell pepper|tortilla|chicken thigh)s$/, "$1") : name;

function shopping(plan, people) {
  const all = new Map();
  for (const [, , , need] of plan) for (const part of need.split("; ")) {
    const [, n, unit = "", name] = /^([\d.]+) (?:(\S+) )?(.+)$/.exec(part), known = ONE[unit], thing = known ? name : `${unit} ${name}`.trim(), key = `${known ?? ""}|${thing}`;
    all.set(key, (all.get(key) ?? 0) + Number(n) * people / 4);
  }
  return [...all].map(([key, much]) => {
    const [unit, name] = key.split("|"), n = ENOUGH.test(name) ? 1 : unit === "lb" ? Math.ceil(much * 2) / 2 : Math.ceil(much - .01);
    const amount = n % 1 ? `${Math.floor(n) || ""}½` : String(n);
    return `${amount} ${unit ? `${UNITS[unit][n > 1 ? 1 : 0]} ` : ""}${single(n, name)}`;
  });
}

const NUMBER = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 }, ANOTHER = /^(?:(?:ok|and|now|give me|can i have|show me|make) )*(?:another|a different|a new|different|other|new|something else|another one)(?: (?:one|ones|week|plan|dinners|week of dinners))*(?: please)?$/;
const MEATLESS = /\b(?:vegetarian|meatless|veggie|without meat|no meat|meat free)\b/;
// What may stand in such an ask. Anything more is a wish her model should hear.
const SMALL = /\b(?:meals?|can|could|would|will|you|please|pls|help|me|us|i|we|need|want|to|a|an|the|my|our|some|with|for|plan|planning|make|give|create|come|up|write|do|get|suggest|whats|what|should|cook|eat|have|out|of|on|in|this|next|coming|whole|full|week|weeks|weekly|weeknight|weeknights|days?|night|nights|dinners?|suppers?|menu|ideas?|plans?|easy|quick|simple|fast|cheap|healthy|good|nice|normal|family|kid|kids|friendly|hey|ok|athena|and|at|home|everybody|everyone|just|new|people|persons?|adults?|list|shopping|grocery|groceries|vegetarian|meatless|veggie|without|no|meat|free|monday|sunday|through|\d+|two|three|four|five|six|seven)\b/g;
const ASK = /\b(?:week|weekly|(?:\d|two|three|four|five|six|seven) (?:\w+ ){0,3}(?:dinners?|suppers?|nights?|days?)|monday (?:to|through) (?:sunday|friday))\b/, MEAL = /\b(?:dinners?|suppers?|meals?|cook|eat)\b/;

// "No fish", "we don't like salmon", "swap the chili", "my son hates mushrooms", right after a plan.
const WITHOUT = /^(?:(?:ok|but|oh|and|sorry|also|please|wait) )*(?:(?:make it |do it )?(?:without|no|skip|not|anything but)|(?:we|i|they|the kids|my \w+|nobody|everybody|everyone|he|she)(?: (?:here|at my table))? (?:dont|doesnt|cant|really|all|do not|wont)? ?(?:like|likes|eat|eats|hate|hates|have|want)|(?:swap|replace|change|take)(?: out)?) (?:the |any |that )?([a-z ]{3,24}?)(?: (?:out|instead|for something else|please|one|at all))*$/;
const KINDS = [[/^(?:fish|seafood)$/, /salmon/], [/^(?:pork|ham)$/, /bacon|sausage/], [/^(?:soups?)$/, /soup/], [/^(?:beans?)$/, /beans\b(?!\S)|chickpeas|lentil/], [/^(?:mexican(?: food)?)$/, /tacos|quesadilla/], [/^(?:pasta|noodles)$/, /spaghetti|ziti|noodle/], [/^(?:spicy(?: food| things)?)$/, /chili|curry/]];
const FOR_MORE = /^(?:(?:ok|but|and|sorry|its|its for|we are|were|make it|do it|change it to|that) )*(?:for )?(\d{1,2}|two|three|four|five|six|seven) ?(?:people|persons|of us)?(?: (?:instead|please))*$/;

let turn = 0, last = null;
/**
 * Seven dinners and one list for them, or null when it asks for something else.
 * @param {string} before the last thing asked
 * @param {boolean} sent false while the owner is still typing: then nothing is remembered
 */
export function weekOfDinners(text, before = "", sent = true) {
  const kept = [turn, last], answer = turned(text, before);
  if (!sent) [turn, last] = kept;
  return answer;
}
function turned(text, before) {
  const said = plain(text), follows = last && before && plain(before) === last.asked, ask = wants(said);
  if (ask) return plan({ ...ask, without: [], asked: said });
  if (!follows) return null;
  if (ANOTHER.test(said)) return plan({ ...last, asked: said, from: null });
  const people = Number(FOR_MORE.exec(said)?.[1]) || NUMBER[FOR_MORE.exec(said)?.[1]]; if (people && people < 13) return plan({ ...last, people, named: true, asked: said });
  const not = WITHOUT.exec(said)?.[1]; if (!not) return null;
  if (/^(?:meat|animals)$/.test(not)) return plan({ ...last, veg: true, asked: said });
  const words = KINDS.find(([word]) => word.test(not))?.[1] ?? new RegExp(`\\b${not.replace(/(?:es|s)$/, "")}`), has = dinner => words.test(`${dinner[0]} ${dinner[3]}`.toLowerCase());
  if (last.picked.some(has)) return DINNERS.filter(dinner => !has(dinner)).length > 9 ? plan({ ...last, without: [...last.without, has], asked: said }) : null;
  if (!isGrocery(not) && !KINDS.some(([word]) => word.test(not))) return null;
  last = { ...last, without: [...last.without, has], asked: said }; return `There is no ${not} in this plan, and I'll leave it out of the next one too. Say *another one* and you get it.`;
}
function wants(said) {
  if (!said || said.length > 120 || !ASK.test(said) || !MEAL.test(said) || /\b(?:how (?:much|many|long)|last week|weekend|recipe|lunch\w*|breakfasts?)\b/.test(said)) return null;
  if (said.replace(SMALL, "").trim()) return null;
  const count = word => Number(word) || NUMBER[word];
  const people = /\b(?:for|family of|feeds?|of) (\d{1,2}|two|three|four|five|six|seven)\b(?! (?:days?|nights?|dinners?|weeks?|easy|quick|cheap|healthy|simple))/.exec(said) ?? /\b(\d{1,2}|two|three|four|five|six|seven) (?:people|persons|adults|of us)\b/.exec(said);
  const days = /\b(\d|two|three|four|five|six|seven) (?:(?:easy|quick|cheap|healthy|simple|good|family|weeknight|vegetarian|meatless|different) )*(?:dinners?|suppers?|nights?|days?)\b/.exec(said), n = days ? count(days[1]) : /\bmonday (?:to|through) friday\b|\bweeknights?\b/.test(said) ? 5 : 7, eat = people ? count(people[1]) : 4;
  return n < 2 || n > 7 || eat < 1 || eat > 12 ? null : { n, people: eat, named: !!people, veg: MEATLESS.test(said), quick: /\b(?:quick|fast|easy|simple)\b/.test(said) };
}
function plan(ask) {
  const all = DINNERS.filter(dinner => (ask.veg ? dinner[4] : dinner[4] !== "only") && (!ask.quick || dinner[1] <= 45) && !ask.without.some(has => has(dinner)));
  // A plan that changes keeps the dinners nobody spoke against.
  const kept = ask.from == null ? [] : ask.picked.filter(dinner => all.includes(dinner)), from = ask.from ?? turn; if (ask.from == null) turn += ask.n;
  const others = Array.from({ length: all.length }, (_, i) => all[(from + i) % all.length]).filter(dinner => !kept.includes(dinner)), picked = ask.from == null ? others.slice(0, ask.n) : ask.picked.map(dinner => kept.includes(dinner) ? dinner : others.splice(ask.n % others.length, 1)[0]).filter(Boolean);
  last = { ...ask, from, picked };
  const rows = picked.map(([name, minutes, how], i) => `- **${ask.n === 7 || ask.n === 5 ? DAYS[i] : `Day ${i + 1}`}:** ${name}, ${minutes} minutes. ${how[0].toUpperCase()}${how.slice(1)}.`);
  return `${rows.join("\n")}\n\n**Shopping list** for ${ask.people} ${ask.people === 1 ? "person" : "people"}:\n\n${shopping(picked, ask.people).map(each => `- ${each}`).join("\n")}\n\nOil, butter, salt, pepper and garlic are not on it.${ask.named ? "" : " Cooking for more or fewer? Say *plan dinners for the week for 6*."} Don't like one of them? Say *no fish*, or *another one* for a whole new plan.`;
}
