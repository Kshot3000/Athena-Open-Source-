/** MICROWAVE-SAFE-1: what may go in the microwave. Her small model got foil half right and plastic by luck, and a wrong yes starts a
 * fire. Read at fsis.usda.gov ("Cooking with Microwave Ovens") and fda.gov ("Microwave Ovens"), 2027-01-01. Food itself ("can I
 * microwave chicken") is not here, baby milk is in food-keeps.mjs. */
const TEST = "**Not sure about a dish?** Put it in next to a cup of water, one minute on high. If the dish gets warm, don't use it. If it stays cool, it's fine.";
const THINGS = [
  ["(?:an? )?(?:(?:hard |soft )?-?boiled |peeled )+eggs?|eggs? (?:still )?in (?:the|its|their) shells?|(?:whole|hard boiled|unpeeled) eggs?", "No. Steam builds up inside and it can burst, even in your hand or your mouth a moment later. That goes for an egg in its shell and for a peeled boiled one.\n\nWarm a boiled egg in a bowl of hot water for a few minutes instead."],
  ["(?:an? )?(?:raw |scrambled |fried |poached )?eggs?", "Beaten in a mug, yes: 30 seconds, stir, and then a little at a time until it is set all through.\n\nNever in the shell, and not a whole boiled one. Steam builds up inside and it can burst, even a moment after you take it out."],
  ["(?:aluminum |aluminium |tin |kitchen )?foil(?: (?:pans?|trays?|containers?))?|(?:aluminum|aluminium) (?:pans?|trays?|containers?)", "Better not. Foil throws the waves back: wrinkled edges spark, and food wrapped in it stays cold.\n\nPut the food on a plate, with a paper towel or a microwave-safe lid over it. If foil ever sparks in there, turn the microwave off and take it out."],
  ["(?:a )?(?:metal|metals|steel|stainless steel|silverware|cutlery|(?:metal )?(?:spoons?|forks?|knife|knives)|metal (?:pans?|bowls?|cups?|lids?)|cast iron|(?:stainless |steel )+(?:bowls?|cups?|pans?)|gold(?:en)? (?:rims?|trim)|twist ties?)", "No. Metal throws the waves back, and it can spark and damage the oven. That goes for pans, forks, twist ties, and plates with a gold or silver rim.\n\nUse glass or plain ceramic instead."],
  ["styrofoam|(?:foam|styrofoam|polystyrene) (?:cups?|plates?|bowls?|trays?|containers?|boxe?s?)|takeout (?:containers?|boxe?s?)|to ?go (?:containers?|boxe?s?)", "Foam, no: it can melt into the food. Move the food to a plate or a glass bowl first.\n\nOther takeout boxes only when they say microwave-safe, and never one with a metal handle or a foil lining."],
  ["(?:plastic|saran|cling) ?(?:wrap|film)|saran", "Yes, if the box says microwave-safe, and it must not touch the food. Leave one corner open so the steam gets out.\n\nA plate turned upside down or a paper towel does the same job."],
  ["(?:plastic )?(?:grocery|shopping|sandwich|storage|ziploc|ziplock|freezer) ?(?:bags?)?|plastic bags?|ziplocs?|ziplocks?", "Grocery bags and thin storage bags, no: they can melt. Only a bag that says it is made for the microwave, with a corner open for the steam.\n\nSafest is to put the food in a glass bowl."],
  ["(?:yogurt|margarine|butter|cottage cheese|sour cream|cool whip|whipped topping|deli) (?:tubs?|cups?|containers?|cartons?)", "No. Those tubs are made for the cold, they can warp, and bits of the plastic can get into the food. Move it to a glass or ceramic bowl."],
  ["(?:a )?(?:plastics?|tupperware|rubbermaid|plastic (?:containers?|bowls?|plates?|cups?|lids?|tubs?)|gladware)", "Only if it says **microwave-safe** on the bottom, often a little picture of a dish with waves. Leave the lid loose so the steam gets out.\n\nNot for yogurt or margarine tubs, and not for anything that is already warped. Glass or ceramic is always the safer choice."],
  ["(?:brown )?paper bags?|brown bags?|news ?papers?", "No. Brown bags and newspaper can catch fire or give things off into the food. A microwave popcorn bag is made for it, those are fine."],
  ["(?:white |plain )?paper (?:towels?|plates?|napkins?|cups?|bowls?)|paper|napkins?|wax paper|parchment(?: paper)?|cardboard", "Paper towels, napkins and most paper plates: yes, for warming food. Plain white ones are best. Wax paper and parchment are fine too.\n\nNot brown paper bags or newspaper, and nothing with a foil or metal edge. Stay close by, because paper can burn if it runs too long."],
  ["(?:a )?(?:glass|pyrex|corning ?ware|mason jars?|glass (?:bowls?|dish(?:es)?|cups?|jars?|containers?)|ceramics?|(?:ceramic |china |stoneware )(?:bowls?|plates?|mugs?|cups?|dish(?:es)?)|(?:coffee )?mugs?|china|stoneware|porcelain|bowls?|plates?|dish(?:es)?)", `Glass and ceramic, yes, as long as they're heatproof and have no gold or silver rim. Let a dish from the fridge warm up a little first, and use oven mitts: the food makes it hot.\n\n${TEST}`],
  ["(?:a (?:cup|mug) of |boiling )?water", "Yes, with care. Water in a very clean cup can get hotter than boiling without a bubble, and then shoot up when you move it. People have been badly burned that way.\n\nPut a spoon of sugar, a tea bag or instant coffee in before you heat it, don't run it longer than it needs, and wait half a minute before you take it out."],
  ["grapes?", "No. Grapes can spark and even make a little flame in there. Eat them cold, or warm them in a pan."],
];
const ALL = `**Keep out of the microwave:**\n- Foil, metal, and plates with a gold or silver rim\n- Foam cups and trays\n- Yogurt and margarine tubs, grocery bags\n- Brown paper bags and newspaper\n- Eggs in the shell\n- The microwave itself, running empty\n\n**Fine:** glass and ceramic without metal, plastic that says microwave-safe, white paper towels, wax paper and parchment.\n\n${TEST}`;
const HOW_TO_TELL = `Look at the bottom: it says **microwave-safe**, or shows a little dish with waves.\n\n${TEST}\n\nAnything with metal, a gold or silver rim, or foam stays out in any case.`;
const WHO = "(?:i|you|we|they|my kids?|people)", IN = "(?: (?:in|into|inside) (?:the|a|my) (?:microwave|microwave oven))", A = "(?:an? |the |my |your |this |that |these |those |some |any |it in (?:an? |the )?|(?:food|leftovers|it|soup) (?:in|on) (?:an? )?)*";
const thing = named => `${A}(?<what>${named}|[\\w ]{3,40}?)`;
const ASKS = named => [
  `(?:can|could|should|may|shouldnt|cant) ${WHO} (?:safely )?(?:put|use|heat(?: up)?|warm(?: up)?|cook|boil|make|reheat) ${thing(named)}${IN}`,
  `(?:can|could|should|may|shouldnt|cant) ${WHO} (?:safely )?(?:microwave|nuke|zap) ${thing(named)}`,
  `(?:is|isnt) it (?:safe|ok|okay|alright|fine|bad|dangerous)(?: for me)? to (?:microwave|nuke|(?:put|use|heat(?: up)?|warm(?: up)?|cook|boil|reheat)(?=.*microwave)) ${thing(named)}${IN}?`,
  `(?:is|are) ${thing(named)} (?:safe |ok |okay )?(?:microwave ?(?:safe|able)|microwavable|microwaveable|(?:safe|ok|okay|allowed)${IN}|safe to microwave)`,
  `(?:can|does|do|will) ${thing(named)} (?:go|melt|burn|spark|explode|catch fire|catch on fire|blow up)${IN}`,
  `(?:what happens|what would happen) (?:if|when) ${WHO} (?:microwave|nuke|put) ${thing(named)}${IN}?`,
  `why (?:cant|shouldnt) ${WHO} (?:microwave|put) ${thing(named)}${IN}?`,
];
let forms = null;
const named = () => THINGS.map(([each]) => `(?:${each})`).join("|");
const shape = () => forms ??= { asks: ASKS(named()).map(each => new RegExp(`^(?:${each})$`)), what: THINGS.map(([each, tell]) => [new RegExp(`^(?:${each})$`), tell]) };
const LIST = new RegExp(`^(?:what (?:(?:kinds? of |sort of )?(?:things|dishes|containers|stuff|materials|plates) )?(?:cant|can not|shouldnt|should not|should never|can|should|isnt allowed to|is not allowed to)(?: (?:i|you|we|never|not))* (?:go|be put|put|use|be used)${IN}|whats (?:not )?(?:microwave ?safe|safe${IN})|what (?:containers|dishes|plates|plastics?|things|stuff) (?:are|is) (?:not )?(?:microwave ?safe|safe${IN})|how (?:do|can) i (?:tell|know)(?: if)? (?:something|a (?:dish|plate|bowl|container)|it|this|its)(?: is)? (?:microwave ?safe|safe${IN}))$`);
const flat = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/\bcannot\b/g, "cant").replace(/[^\p{L}\d ]+/gu, " ").replace(/\s+/g, " ").trim()
  .replace(/^(?:(?:hey|hi|ok|okay|so|and|but|wait|um|well|oh|please|athena|quick question|do you know if|tell me if|i forgot|actually) )+/, "").replace(/(?: (?:please|athena|again|though|too|safely|or not|or is that bad|or no))+$/, "");

/** The answer to "can I put foil in the microwave", or "". `earlier` are the owner's own lines before it, oldest first. */
export function inMicrowave(text, earlier = []) {
  const raw = String(text ?? ""); if (!raw || raw.length > 120) return "";
  let said = flat(raw);
  const lately = earlier.slice(-3).some(line => /\bmicrowav/i.test(line));
  if (lately && !/microwav|\bnuke\b/.test(said)) {
    const next = /^(?:what about |how about )(?:if its |if i use )?(.{3,40})$/.exec(said) ?? (/^\W*(?:and|or)\b/i.test(raw) ? /^(.{3,40})$/.exec(said) : null);
    said = next ? `can i microwave ${next[1]}` : said.replace(/\b(?:in|into|inside) (?:it|there|that)$/, "in the microwave");
  }
  if (!/microwav|\bnuke\b/.test(said) || /\b(?:baby|breast|formula|bottle)\b/.test(said)) return "";
  if (LIST.test(said)) return /^how\b/.test(said) ? HOW_TO_TELL : ALL;
  for (const ask of shape().asks) {
    const what = ask.exec(said)?.groups.what.trim(); if (!what) continue;
    for (const [is, tell] of shape().what) if (is.test(what)) return /^(?:why|what|will)\b/.test(said) ? tell.replace(/^(?:No|Better not)\. /, "") : tell;
  }
  return "";
}
