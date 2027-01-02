/**
 * ERRAND-TALK-1: small orders that lean on something told a few lines earlier.
 * "How far is it" after "we're driving to Denver tomorrow", "when is the next
 * one" after an oil change, "write him a letter" after "my landlord won't fix
 * the heater". Read after day-talk.mjs. What is told in passing is only offered
 * to be remembered. Fixed rules, no model, no DOM.
 */
import { kept } from "./kept-pattern.mjs";
import { apart, buys } from "./list-aisles.mjs";
import { flat as spaced, splitItems } from "./list-words.mjs";

const LEAD = /^(?:(?:ok|okay|so|well|athena|hey|now|alright|great|thanks|cool|right|hm+|um|uh|oh|and|then|yes|yeah|please|can you|could you|can u)[, ]+)+/i;
const flat = text => spaced(String(text ?? "").replace(/[’‘]/g, "'")).replace(/[.!?]+$/, "").replace(LEAD, "").replace(/ (?:please|for me|thanks|thank you)$/i, "");
const plainOf = text => String(text ?? "").replace(/\*\*/g, "");
const number = text => Number(String(text).replace(/,/g, "")), show = value => value.toLocaleString("en-US", { maximumFractionDigits: 1 });
const DAY = "(?:on )?(?:(?:this |next )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|today|tomorrow|tonight|this weekend|next week(?:end)?)";
/** Things done to a car or a house now and then, worth knowing the day of. */
const CARE = "oil|tires?|tire|battery|brakes?|brake pads|brake fluid|coolant|transmission fluid|spark plugs|wiper blades|wipers|timing belt|air filter|cabin filter|furnace filter|ac filter|water filter|filter|smoke detector batteries";
const NO_SPOT = /\b(?:wrong|illegal|illegally|too far|far away|a ticket|really|badly|well|crooked|ago|for (?:an?|\d+) (?:hours?|minutes))\b/i;
const FOODS = "rice|flour|sugar|brown sugar|powdered sugar|butter|oats|oatmeal|milk|water|honey|cocoa|salt|pasta|lentils|almonds|walnuts|chocolate chips|cream|oil|olive oil|yogurt|cheese|quinoa|couscous|cornstarch";
const ENGLISH = "(?:spanish|french|german|italian|portuguese|japanese|chinese|korean|dutch|russian|polish|arabic|greek|turkish|hindi|swedish|vietnamese|thai|tagalog|hawaiian|hebrew)";

/** The cards in what was translated in this chat: "hola = hello". */
function pairsOf(phrases) {
  const out = []; let english = "";
  for (const { ask, answer } of phrases) {
    const said = spaced(String(ask).replace(/[’‘]/g, "'")).replace(/[.!?]+$/, "").replace(LEAD, ""), text = plainOf(answer), back = /^[“"](.+?)[”"] is \p{L}+ for (.+?)\.?(?:\n|$)/u.exec(text); if (back) { out.push([back[1], back[2].trim()]); continue; }
    const m = new RegExp(`^(?:how (?:do|would|can) (?:i|you|we) say|how to say|say|translate|what(?:'s|s| is)(?: the word for)?) (.+?)(?: (?:in|to|into) ${ENGLISH})?$`, "i").exec(said); if (m && !/^(?:it|that|this)\b/i.test(m[1])) english = m[1];
    const there = /^In \p{L}+[^:]*: ?(.+?)(?:\n|$| Say it:)/u.exec(text); if (there && english && !/[=,;]/.test(there[1] + english)) out.push([there[1].trim(), english]);
  }
  return out.filter(([a], at) => out.findIndex(([b]) => a === b) === at).slice(0, 30);
}

/**
 * @param {string} content
 * @param {{source?: string, answer?: string, asks?: string[], open?: any[], list?: any, entry?: any, memory?: string[], phrases?: any[], knows?: (place: string) => boolean, onCalendar?: (word: string) => boolean}} on
 * @returns {string | {as: string} | {say: string, source: string} | null}
 */
export function errandTalk(content, { source = "", answer = "", asks = [], open = [], list = null, memory = [], phrases = [], knows = () => false, onCalendar = () => true } = {}, now = new Date()) {
  const text = flat(content); if (!text || text.length > 160) return null;
  const is = form => kept(`^(?:${form})$`, "i").exec(text), hers = plainOf(answer), before = asks.map(flat), last = before.at(-1) ?? "", near = before.slice(-5); let m;
  const told = form => { for (const each of near.slice().reverse()) { const hit = kept(form, "i").exec(each); if (hit) return hit; } return null; };
  const say = (words, from = "exact") => ({ say: words, source: from });

  // ── Kept only when asked ──
  if ((m = /Shall I remember (?:that|it)(?: for later)?\? (?:Then .+?: )?“(.+?)”/.exec(hers)) && /^(?:yes|yeah|yep|sure|ok|okay|do(?: it| that)?|please(?: do)?|go ahead|remember (?:it|that)|keep (?:it|that)|save (?:it|that))(?:,? (?:please|thanks|thank you|do|do that|do it|for later))?$/i.test(spaced(content).replace(/[.!]+$/, ""))) return { as: `remember that ${m[1]}` };
  if ((m = is(`(?:(?:i|we)(?:'ve| have| just)* |(?:it|my car|the car|our car|the truck|my truck|she|he)(?:'s|s| is)? )parked(?: (?:the|my|our) (?:car|truck|van))? ((?:at|in|on|by|near|behind|across from|next to|under|outside|over by|level|spot|row) .{2,60})`)) && !NO_SPOT.test(m[1])) { const at = `${/^(?:level|row)/i.test(m[1]) ? "on " : /^spot/i.test(m[1]) ? "in " : ""}${m[1].replace(/ (?:today|tonight|just now|right now|this morning)$/i, "")}`; return say(`Got it, your car is ${at}. Ask me “where did I park” when you need it. Shall I remember that for later? “I parked ${at}”`, "memory"); }
  if (/^(?:where(?:'s|s| is) it|where is that|where was that)$/i.test(text) && /\b(?:my|the|our) (?:car|truck|van)\b/i.test(last) && near.some(each => /\bpark(?:ed)?\b|\b(?:get|pick up|find) (?:my|the|our) (?:car|truck|van)\b/i.test(each))) return [...memory, ...before].some(each => /\bpark(?:ed)?\b/i.test(each) && !/^where/i.test(each)) ? { as: "where did I park" } : say("You haven't told me where it is. Say “it's parked at …”, and I know it when you ask.", "memory");
  const care = `(?:(?:i|we)(?: just|'ve| have)* (?:changed|replaced|rotated|checked|got|had|put in)|(?:just )?(?:changed|replaced|rotated)) (?:the |my |our |a new |new )?(?:car'?s )?(${CARE})(?: (?:changed|replaced|rotated|done|checked))?( today| yesterday| this morning| just now)?(?: (?:at|with) ([\\d,]{3,9})(k)?(?: miles)?(?: on it)?)?`;
  const day = word => { const on = new Date(now); if (/yesterday/.test(word ?? "")) on.setDate(on.getDate() - 1); return on.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }); };
  if ((m = is(care)) && !/\?/.test(content)) { const miles = m[3] ? number(m[3]) * (m[4] ? 1000 : 1) : 0, verb = /rotat/i.test(text) ? "rotated" : /check/i.test(text) ? "checked" : /repla|new /i.test(text) ? "replaced" : "changed"; return say(`Good to know${miles ? `: ${show(miles)} miles` : ""}. Shall I remember that for later? “I ${verb} the ${m[1].toLowerCase()} on ${day(m[2])}${miles ? ` at ${show(miles)} miles` : ""}”`, "memory"); }
  if ((m = is(`when did (?:i|we) (?:last )?(?:change|replace|rotate|check|do|get)(?: (?:the|my|our))?(?: car'?s)? (${CARE})(?: change)?(?: changed| replaced| rotated| done)?(?: last| the last time)?|when was (?:the|my|our) (?:last )?(${CARE})(?: change| last changed| changed| rotation| replaced| last replaced)(?: last)?`))) { const what = (m[1] ?? m[2]).toLowerCase(), word = what.split(" ")[0]; if (![...memory, ...before].some(each => new RegExp(`\\b${word}`, "i").test(each) && /\b(?:changed?|replaced|rotated|checked|new|got|had)\b/i.test(each) && !/^when\b/i.test(each))) return say(`That isn't written down here. Tell me when you do it, such as “I changed the ${what} today${what === "oil" ? " at 84,500 miles" : ""}”, and I can keep it. A sticker on the windshield or the last bill often has the date.`, "memory"); }
  const oil = told(`\\bchanged (?:the|my) oil\\b(?:.* at ([\\d,]{3,9}))?|\\boil change\\b`);
  if (oil && is("when(?:'s|s| is| will)? (?:the |my )?next (?:one|oil change|change|time)(?: due| be)?|when (?:do|should|will) (?:i|we) (?:need (?:to do |another|the next)|do|change)(?: (?:it|one|that|the oil))?(?: again| next)?|when is it due(?: again)?")) { const at = number(/([\d,]{4,9}) miles/.exec(`${oil[0]} ${told("[\\d,]{4,9} miles")?.[0] ?? ""}`)?.[1] ?? oil[1] ?? NaN); return say(`${Number.isFinite(at) ? `Around **${show(at + 5000)} to ${show(at + 7500)} miles**, or after a year, whichever comes first. ` : "Mostly after 5,000 to 7,500 miles, and at least once a year. "}With full synthetic oil often later. Your car's manual has the right number. Say “remind me in 6 months”, and I do.`); }

  // ── A reminder that needs its thing from a line before ──
  if ((m = is(`(?:and )?remind me (every other day|every (?:day|week|month|morning|evening|\\d+ days)|in (?:\\d+|an?|two|three|six) (?:days?|weeks?|months?|years?)|${DAY}(?: (?:morning|evening|night))?(?: at (?:\\d{1,2}(?::\\d\\d)?(?: ?[ap]\\.?m\\.?)?|noon))?)`))) {
    if (oil && near.slice(-3).some(each => /\boil\b|next one/i.test(each))) return { as: `remind me ${m[1]} to change the oil` };
    const often = near.slice(-2).map(each => /^how (?:often|much) (?:do|should|must) (?:i|you|we) ((?:water|feed|clean|change|wash|brush|trim|mow|prune|fertilize|turn|rotate|check|replace|walk|bathe|stretch|charge|descale|vacuum|dust) .{2,40})$/i.exec(each)?.[1]).filter(Boolean).at(-1), named = often && /\b(?:them|it)$/i.test(often) ? told("\\b(?:plant|grow|growing|buy|bought|got|get|have|clean|care for|keep) (?:an? |my |some |the )?((?!them|it)[a-z]{3,}(?: [a-z]{3,})?)(?: plants?)?$")?.[1] : "";
    if (often && (named || !/\b(?:them|it)$/i.test(often))) return { as: `remind me ${m[1]} to ${often.replace(/\b(?:them|it)$/i, `the ${named}`)}` };
  }
  if (is("(?:and )?remind me (?:about it )?(?:the (?:night|evening|day) before|an hour before|that morning|(?:\\d+|an|a) (?:minutes|hours?|days?) before)(?: about it)?") && !/^(?:calendar|reminder)$/.test(source)) { const what = told(`^(?:(?:i|we)(?:'ve| have| got| just)*(?: got)? |there'?s |my )?(?:an? |the |my )?([a-z' ]{3,30}?)(?: is)? ((?:on )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow)(?: morning| afternoon| evening)? at \\d{1,2}(?::\\d\\d)?(?: ?[ap]m)?)$`); if (what && !/^(?:remind|set|add|put|wake|play|how|what|when)\b/i.test(what[1])) return { as: `${text.replace(/ (?:about )?it$/i, "")} my ${what[1]} ${what[2].replace(/ at \d.*$/i, "")}` }; }
  if (is("(?:and )?(?:how long (?:does|will|would) (?:it|that) take(?: me)? to (?:get|drive|walk) there|how long (?:is|will) the (?:drive|way|ride)(?: be)?|how (?:do|can) i get there)") && told(`(?:^|\\b(?:i|we) have |my )(?:an? )?(?:job )?(?:interview|appointment|meeting|dentist|doctor|class|court|party|wedding)\\b.*\\b(?:at|on|tomorrow|today)\\b`) && !told("\\b(?:driving|going|flying) to\\b")) return say("That depends on where it is. Give me the address and the town, and Maps can work out the way. Or ask “when do I need to leave”, tell me how many minutes you need, and I remind you in time.", "calendar");

  // ── On the way to a place ──
  const trip = told(`^(?:i'?m|we'?re|i am|we are|i'll be|we'll be|i|we)(?: both| all)? (?:driving|going|flying|traveling|travelling|heading|moving|taking (?:a|the) (?:trip|train|bus)|drive|fly|go)(?: (?:down|up|over|out|back))? to (?!the |my |our |a |bed|work|school|church|sleep|bed)([a-z][a-z .'-]{2,28}?)(?: (${DAY}|in (?:a |an |\\d+ )?[a-z]+|for .{3,20}))?$`), place = trip && knows(trip[1]) ? trip[1] : "";
  if (place && /^(?:|exact|now|calendar|reminder)$/.test(source)) {
    if (is("(?:and )?(?:how far (?:is (?:it|that)|away is (?:it|that))(?: from here)?|how (?:long|many hours) (?:will|does|would|is)(?: (?:that|it|the (?:drive|trip|flight|way)))(?: take| be)?(?: to (?:get|drive) there)?|how long is the (?:drive|trip|flight))")) return { as: `how far is ${place}` };
    if (is("(?:and )?(?:what(?:'s|s| is) the weather(?: like| going to be(?: like)?| look like)?|how(?:'s|s| is) the weather(?: looking| going to be)?|what will the weather be(?: like)?|will it (?:rain|snow)|is it (?:cold|hot|warm|raining|snowing))(?: over| out)?(?: there)(?: (?:right now|tomorrow|now))?")) { const when = /^(?:on )?(?:this )?(?:\w+day|tomorrow|today|tonight|this weekend)$/i.test(trip[2] ?? "") ? ` ${trip[2].replace(/^on /i, "")}` : ""; return { as: `what's the weather in ${place}${when}` }; }
    if (is("what time is it there(?: now| right now)?")) return { as: `what time is it in ${place}` };
  }

  // ── A letter, an invitation, cards ──
  if ((m = is("(?:can you )?(?:write|draft|make) (?:him|her|them|my landlord|the landlord|my landlady) (?:a|an) (letter|email|note|text)(?: about (?:it|that|this))?"))) { const wrong = told("\\b(?:my |the |our )?(landlord|landlady|property manager|super)\\b.* (?:won'?t|wont|doesn'?t|didn'?t|refuses to|hasn'?t|hasnt|never|isn'?t|will not) (?:fix|fixed|repair|repaired|replace|replaced|fixing)(?:ed)? (?:the |my |our )?([a-z ]{3,30})$"); if (wrong) return { as: `write a ${m[1]} to my ${wrong[1].toLowerCase()} that the ${wrong[2]} is broken` }; }
  if (is("(?:now )?(?:make|create|design|do|write) (?:me )?(?:an?|the|some) (?:party )?invit(?:ation|e)s?(?: for (?:it|that|the party|this|them))?")) { const party = told("\\b(?:planning|throwing|having|doing|hosting|organizing) (?:a |an |my |our )?(.{0,30}?(?:party|shower|barbecue|bbq|cookout|dinner|wedding|reunion|sleepover|picnic|anniversary|graduation).{0,40})$"); if (party) return { as: `make an invitation for ${/^(?:a|an|my|our|the) /i.test(party[1]) ? "" : /\b(?:son|daughter|mom|dad|wife|husband|kid|friend|brother|sister)s?\b/i.test(party[1]) ? "my " : "a "}${party[1]}` }; }
  if (is("(?:make|create|turn|put) (?:(?:some |me )*flash ?cards? (?:with|from|of|out of) (?:those|these|them|that|all of (?:those|them))|(?:those|these|them|that) into (?:some )?flash ?cards?)(?: too)?") && phrases.length) { const pairs = pairsOf(phrases); if (pairs.length > 1) return { as: `make flash cards: ${pairs.map(([a, b]) => `${a} = ${b.replace(/^\p{Ll}/u, letter => letter)}`).join("\n")}` }; }

  // ── The list ──
  if ((m = is("(?:cross|take|check|scratch) (?:off )([a-z'-]{2,20}?(?: [a-z'-]{2,20}?)?)(?: off)?,? (?:because )?(?:he|she|they|it|we)(?:'s|s|'re|re)? (?:can'?t|cannot|won'?t|isn'?t|isnt|aren'?t|arent|is not|are not|not|don'?t|doesn'?t|already|have|has|got|is|are)\\b.*")) && (!list || list.things.some(each => each.toLowerCase().includes(m[1].toLowerCase())))) return `cross off ${m[1]}`;
  if ((m = is("(?:make|start|create|write|give me) (?:me )?(?:a|the|my) (?:new )?(?:shopping |grocery )?list (?:of|with) (.{5,140})"))) { const things = splitItems(m[1], true).flatMap(apart); if (things.length > 1 && things.every(buys)) return `add ${things.slice(0, -1).join(", ")} and ${things.at(-1)} to my shopping list`; }

  // ── Kitchen and weight ──
  const cups = is(`(?:convert |how (?:many|much) (?:grams|is)(?: is| are| in)? ?)?((?:\\d+(?:[./]\\d+)?|an?|half an?|two|three) ?(?:cups?|tablespoons?|tbsp|teaspoons?|tsp)) (?:to|in|into|is how many) (grams|ounces|g|oz|ml)`);
  if (cups && /^(?:g|grams|oz|ounces)$/i.test(cups[2])) { const food = told(`\\b(${FOODS})\\b`); return food && !/cups? of/i.test(text) ? { as: `convert ${cups[1]} of ${food[1].toLowerCase()} to ${cups[2]}` } : say(`Of what? A cup of flour is about 120 grams, of sugar 200, of rice 200. Say “${cups[1]} of flour in grams”.`); }
  if ((m = /^Of what\? A cup of flour.*Say “(.+?) of flour in (\w+)”/.exec(hers)) && kept(`^(?:of |it's |its )?(${FOODS})$`, "i").test(text)) return { as: `convert ${m[1]} of ${text.replace(/^(?:of |it's |its )/i, "")} to ${m[2]}` };
  const lose = told("\\b(?:lose|drop|take off) (\\d{1,3}) ?(?:pounds|lbs)");
  if (lose && (m = is("(?:so )?how (?:much|many pounds)(?: (?:do|would|should) i (?:need to|have to)?)?(?: lose)?(?: is that)? (?:a|per|each|every) week(?: (?:to (?:do it|get there|make it|lose (?:it|that)|be there)|is that))?(?: by| before| until| till)? (?:the (?:first|end) of )?(january|february|march|april|may|june|july|august|september|october|november|december)"))) {
    const to = new Date(`${m[1]} 1, ${now.getFullYear()}`); if (to <= now) to.setFullYear(to.getFullYear() + 1); const weeks = Math.floor((to - now) / 6048e5), each = number(lose[1]) / weeks; if (weeks < 1) return null;
    return say(`**${show(Math.ceil(each * 10) / 10)} pounds a week**: ${lose[1]} pounds in the ${weeks} weeks until ${to.toLocaleDateString("en-US", { month: "long", day: "numeric" })}. ${each > 2 ? "That is faster than the 1 to 2 pounds a week that doctors call safe. Give it more time." : "One to two pounds a week is the pace that is called safe, so that works."}`);
  }
  if ((m = is("(?:set|make|put) (?:me )?(?:a |my |the )?(?:weight )?goal (?:of|to|at|weight (?:of|to|at)) (\\d{2,3})(?: ?(pounds|lbs|kilos|kg))?")) && (/weight/i.test(text) || m[2] || told("\\b(?:weigh|weight|pounds|lbs|lose)\\b"))) {
    const weigh = told("^(?:i(?:'m| am)?|i'm at|my weight is) ?(?:weigh|weighed|at|currently)?(?: in at| about| at)? ?(\\d{2,3})(?: ?(?:pounds|lbs))?(?: now| today)?$"), gap = weigh ? number(weigh[1]) - number(m[1]) : 0;
    return gap > 0 && !m[2]?.startsWith("k") ? say(`**${show(gap)} pounds** to go, from the ${weigh[1]} you told me to ${m[1]}. At one to two pounds a week that is ${Math.ceil(gap / 2)} to ${gap} weeks. Say “my weight is ${weigh[1]}”, and I write it down and count from there.`, "track") : { as: `my goal weight is ${m[1]}${m[2] ? ` ${m[2]}` : " pounds"}` };
  }
  if ((m = is("i (walked|ran|biked|hiked|swam|jogged|rode) (\\d{1,2}(?:\\.\\d)?) miles?"))) return { as: `i ${m[1].toLowerCase()} ${m[2]} miles today` };

  // ── What she can't do, said plainly ──
  if (is("(?:call|get|order|book) (?:me )?(?:an? |the )?(?:uber|lyft|taxi|cab|ride(?: home)?)(?: home| (?:to|for) .{2,40})?|i need (?:an? )?(?:uber|lyft|taxi|cab|ride home)")) return say("I can't order a ride. The Uber or Lyft app on your phone does it in a minute, and uber.com works in the browser too. A friend or a local taxi is just as good. Tell me where you left the car, and I know it tomorrow.", "");
  if ((m = is("(?:move|push|change|reschedule|switch) (?:the |my |our |that )?(meeting|appointment|dentist|lunch|dinner|call|interview|class|practice|game)(?: appointment)? (?:to|back to|up to|until) ((?:at )?(?:\\d{1,2}(?::\\d\\d)?(?: ?[ap]\\.?m\\.?)?|noon|(?:on |next |this )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week)|tomorrow|today|tonight)(?: (?:at|morning|afternoon|evening).{0,10})?)")) && !onCalendar(m[1].toLowerCase()) && !open.some(each => each.text.toLowerCase().includes(m[1].toLowerCase())) && !told(`\\b${m[1]}\\b`)) return say(`There is no ${m[1].toLowerCase()} on your calendar. Say “add a ${m[1].toLowerCase()} ${/\d/.test(m[2]) && !/\b(?:day|tomorrow|today)|day\b/i.test(m[2]) ? "today at " : ""}${m[2].replace(/^at /i, "")}”, and I put it there.`, "calendar");

  // ── The tuner ──
  if (source === "tuner" || /^Play one string at a time/.test(hers)) {
    if ((m = is("(?:it'?s |its |that'?s |still |a (?:bit|little) |it is |now )*(?:too )?(high|low|sharp|flat)(?: now| still)?"))) return say(/high|sharp/i.test(m[1]) ? "Then loosen it: turn that string's peg a little the slack way, and pluck it again. The needle moves to the middle when it is right. Going a little below and tuning up to the note holds better." : "Then tighten it: turn that string's peg a little, and pluck it again. Go slowly, in small turns. The needle moves to the middle when it is right.", "tuner");
    if (is("(?:what(?:'s| is) )?(?:the )?next(?: string| one)?|what(?:'s|s| is| are) (?:the )?(?:strings?|notes)(?: called)?")) return say("Just play the next one, and I hear which it is. On a guitar, from the thickest string to the thinnest: **E, A, D, G, B, E**.", "tuner");
  }
  return null;
}
