/**
 * IN-POTS-1: tomatoes and other vegetables in pots: how big a pot, which month, what else, and what basil does.
 *
 * Her model (4B, 2027-01-01) told a balcony in Minnesota to start tomato seeds "eight to ten weeks before the last
 * frost, which is around late May", and "on your balcony" in January. Read 2027-01-01: pots, water and food,
 * yardandgarden.extension.iastate.edu, Growing Tomatoes in Containers (4 gallons, cherry tomatoes 2); seeds five to
 * six weeks before they go out, bush kinds, extension.umn.edu, Growing tomatoes; basil beside tomatoes and thrips,
 * extension.umn.edu, Companion planting; last frosts (averages), harvesttotable.com.
 */
import { RegExp } from "./kept-pattern.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
// The average last frost in two towns of a state, where there are two that differ: [town, month, day].
const FROST = {
  alabama: "Mobile 2 17 Birmingham 3 19", alaska: "Anchorage 5 18 Fairbanks 5 24", arizona: "Phoenix 1 27 Flagstaff 6 8", arkansas: "Little_Rock 3 16", california: "Sacramento 1 24 Santa_Rosa 4 10", colorado: "Grand_Junction 4 20 Denver 5 2",
  connecticut: "New_Haven 4 15 Hartford 4 22", delaware: "Dover 4 17", florida: "Orlando 1 31 Tallahassee 2 26", georgia: "Savannah 2 21 Atlanta 3 20", idaho: "Boise 4 29 Coeur_d'Alene 5 12", illinois: "Springfield 4 8 Chicago 4 19",
  indiana: "Evansville 4 2 Fort_Wayne 4 24", iowa: "Des_Moines 4 20 Sioux_City 4 27", kansas: "Wichita 4 5 Topeka 4 9", kentucky: "Louisville 4 1 Lexington 4 13", louisiana: "New_Orleans 2 13 Shreveport 3 1", maine: "Portland 4 29 Caribou 5 19",
  maryland: "Baltimore 3 28 Cumberland 5 1", massachusetts: "Boston 4 16 Worcester 5 7", michigan: "Detroit 4 25 Marquette 5 13", minnesota: "Minneapolis 4 30 Duluth 5 22", mississippi: "Jackson 3 10 Tupelo 3 31", missouri: "St._Louis 4 2 Springfield 4 13",
  montana: "Great_Falls 5 9 Billings 5 15", nebraska: "Omaha 4 14 North_Platte 4 30", nevada: "Las_Vegas 3 13 Reno 5 14", "new hampshire": "Concord 5 11 Berlin 5 29", "new jersey": "Newark 4 3 New_Brunswick 4 21", "new mexico": "Albuquerque 4 16 Santa_Fe 4 23",
  "new york": "New_York_City 4 7 Syracuse 4 30", "north carolina": "Charlotte 3 21 Asheville 4 12", "north dakota": "Bismarck 5 11 Fargo 5 13", ohio: "Cincinnati 4 15 Toledo 4 24", oklahoma: "Oklahoma_City 3 28 Tulsa 3 31", oregon: "Salem 4 14 Bend 6 8",
  pennsylvania: "Philadelphia 3 30 Erie 5 1", "rhode island": "Providence 4 13", "south carolina": "Charleston 2 19 Greenville 3 23", "south dakota": "Sioux_Falls 5 5 Rapid_City 5 7", tennessee: "Memphis 3 20 Knoxville 3 31", texas: "Houston 2 5 Dallas 3 18",
  utah: "Salt_Lake_City 4 12 Logan 5 15", vermont: "Burlington 5 8 St._Johnsbury 5 22", virginia: "Norfolk 3 18 Roanoke 4 20", washington: "Walla_Walla 4 3 Spokane 4 20", "west virginia": "Charleston 4 18 Martinsburg 4 29", wisconsin: "Milwaukee 4 20 Green_Bay 5 6", wyoming: "Casper 5 18 Cheyenne 5 20",
};
const MORE = { seattle: ["Seattle", 2, 23], "portland oregon": ["Portland", 2, 25], "kansas city": ["Kansas City", 4, 5], "el paso": ["El Paso", 3, 26], lubbock: ["Lubbock", 4, 1], cleveland: ["Cleveland", 4, 21], columbus: ["Columbus", 4, 17], pittsburgh: ["Pittsburgh", 4, 20], buffalo: ["Buffalo", 4, 29], albany: ["Albany", 4, 27],
  nashville: ["Nashville", 3, 28], raleigh: ["Raleigh", 3, 24], richmond: ["Richmond", 4, 2], tucson: ["Tucson", 3, 12], indianapolis: ["Indianapolis", 4, 17], madison: ["Madison", 4, 26], "grand rapids": ["Grand Rapids", 4, 25], lansing: ["Lansing", 5, 6], fresno: ["Fresno", 2, 3], "washington dc": ["Washington", 4, 10], nyc: ["New York City", 4, 7] };
// Towns whose name stands for two places are only read with their state.
const TWICE = /^(?:portland|springfield|charleston|columbus|richmond|albany|madison|lansing|jackson|dover|berlin|concord|salem|bend|newark)$/;
const towns = () => Object.entries(FROST).flatMap(([state, list]) => [...list.matchAll(/(\S+) (\d+) (\d+)/g)].map(([, name, month, day]) => ({ state, name: name.replaceAll("_", " "), month: +month, day: +day })));
let places = null;
const spots = () => places ??= { towns: towns(), states: Object.keys(FROST).sort((a, b) => b.length - a.length) };
/** Where they said they live: one or two towns with their last frost, or null. */
function frostAt(lines) {
  for (const line of [...lines].reverse()) {
    const has = name => new RegExp(`\\b${name.replace(/[.']/g, "")}\\b`).test(line);
    const more = Object.keys(MORE).find(has); if (more) { const [name, month, day] = MORE[more]; return [{ name, month, day }]; }
    const state = spots().states.find(has), here = spots().towns.filter(({ name, state: its }) => has(name.toLowerCase()) && (its === state || !TWICE.test(name.toLowerCase()) && !(state && its !== state)));
    if (here.length) return [here[0]];
    if (state) return spots().towns.filter(one => one.state === state);
  }
  return null;
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const about = date => `${date.getDate() <= 10 ? "early" : date.getDate() <= 20 ? "mid" : "late"} ${MONTHS[date.getMonth()]}`;
const span = (a, b) => { const one = about(a), two = about(b); return one === two ? one : one.split(" ")[1] === two.split(" ")[1] ? `${one.split(" ")[0]} to ${two}` : `${one} to ${two}`; };
const at = ({ month, day }, days) => new Date(2027, month - 1, day + days);

const PLANT = /\b(?:tomato(?:es)?|peppers?|cucumbers?|eggplants?|zucchini|squash|basil)\b/, GARDEN = /\b(?:tomato(?:es)?|peppers?|cucumbers?|vegetables?|veggies|garden|herbs?|seeds?|seedlings?|balcony|patio)\b/;
const LEAD = "^(?:(?:so|but|and|ok|okay|then|well|now|oh|im in .{3,24}?|i live in .{3,24}?|were in .{3,24}?|we live in .{3,24}?|im from .{3,24}?),? )*", IT = "(?: (?:it|them|that|those|this|tomato(?:es)?|(?:the |my |some )?(?:seeds?|seedlings?|plants?|tomato(?:es)?(?: seeds| plants)?|peppers?|cucumbers?|vegetables|veggies|garden)))?";
const WHERE = "(?: (?:out|outside|outdoors|inside|indoors|in the ground|in pots|from seeds?|here|then|this year|in (?!pots)[a-z .]{3,24}))*", whole = (...ways) => new RegExp(`${LEAD}(?:${ways.join("|")})$`);
const WHEN = whole(`when (?:do|can|should|could|would|must) (?:i|we|you) (?:start|plant|sow|begin|put|set|grow|get)${IT}${WHERE},?(?: (?:im|i live|we live|were) in [a-z .]{3,24})?`, `whens? (?:is )?(?:the )?(?:best |right |good )?time to (?:start|plant|sow|grow)${IT}${WHERE}`, `(?:is it|am i) too (?:early|late)(?: to (?:start|plant|sow)${IT}${WHERE})?`, `can i (?:start|plant|sow)${IT} now`);
/** "chicago", "im in ohio", "and in boston": a place and nothing else. */
const justPlace = line => { const rest = line.replace(/^(?:(?:and|im|i live|we live|were|i am|its|in|near|just outside|from|what about|how about) )*/, "").replace(/,/g, ""); return [...spots().states, ...Object.keys(MORE), ...spots().towns.map(({ name }) => plain(name))].reduce((left, name) => left.replace(new RegExp(`\\b${name.replace(/[.']/g, "")}\\b`), ""), ` ${rest} `).replace(/\b(?:city|area|usa|state)\b/g, "").trim() === ""; };
const POT = whole("(?:how|what) (?:big|large|deep|size|size of)(?: (?:of )?a)? (?:pots?|containers?|planters?|buckets?)(?: .{0,30})?", "what size (?:of )?(?:pots?|containers?|planters?)(?: .{0,30})?");
const PESTS = /\bbasil\b.{0,40}\b(?:bugs?|pests?|insects?|mosquito(?:e?s)?|flies|hornworms?|aphids?)\b|\b(?:bugs?|pests?|insects?)\b.{0,30}\bbasil\b/;
const ELSE = whole("(?:what|which)(?: (?:else|other things?|other (?:vegetables|veggies|plants)|vegetables|veggies|plants))? (?:can i (?:grow|plant)|grows?|does|do|works?)(?: (?:well|good|best|nicely))?(?: (?:in|on) (?:pots|containers|a balcony|my balcony|a pot|the balcony|a patio))?");
const BEGIN = whole("how (?:do|can|should|would) (?:i|you|we) (?:grow|plant) tomato(?:es)? (?:on|in) (?:a|my|the|our)? ?(?:balcony|patio|pots?|containers?|deck|porch)");

/** An answer about vegetables in pots, or null. `earlier`: the owner's lines before, oldest first. */
export function inPots(text, earlier = [], { now = new Date() } = {}) {
  const line = plain(text); if (!line || line.length > 120) return null;
  const lines = [...earlier.slice(-6).map(plain), line], talk = lines.slice(0, -1), tomato = lines.some(one => /\btomato/.test(one)), garden = lines.some(one => GARDEN.test(one));
  if (PESTS.test(line)) return /mosquito/.test(line) ? "Not in a way you'd notice. A pot of basil on the table doesn't keep mosquitoes off you; no standing water, a fan, and a repellent do." : "A little, and it's good company either way. A few studies found fewer thrips on tomatoes with basil next to them, and some even found that the tomatoes grew better. It's no shield, though: still turn a few leaves over once a week and look.\n\nBoth want the same sun and the same water, so one big pot can hold a tomato with basil at its feet.";
  if (POT.test(line) && garden) {
    if (/\b(?:basil|herbs?|lettuce|flowers?)\b/.test(line) && !/tomato/.test(line) || !tomato) return null;
    return "At least 4 gallons for each plant, that's a pot 12 to 14 inches across. A cherry tomato is happy with 2 gallons. Bigger is easier, because it doesn't dry out by noon.\n\nIt needs holes in the bottom, and potting mix instead of soil from the yard. Look for \"bush\", \"patio\" or \"dwarf\" on the label: those stay small enough for a pot.";
  }
  if (BEGIN.test(line)) return "It works well, if the balcony gets six hours of sun.\n1. **A small kind.** \"Bush\", \"patio\" or \"cherry\" on the label.\n2. **A big pot.** At least 4 gallons for one plant, 2 for a cherry tomato, with holes in the bottom and potting mix in it.\n3. **Out only after the last frost,** when the nights are mild.\n4. **Water when the top inch is dry.** In summer that can be every day. Water the soil, not the leaves.\n5. **Plant food** once every week or two.\n\nTell me where you live, and I'll say which month to start.";
  if (ELSE.test(line) && /\b(?:else|other|pots?|containers?|balcony|patio)\b/.test(line) && lines.some(one => /\b(?:pots?|balcony|containers?|patio)\b/.test(one)) && (garden || tomato)) return "Peppers, and nearly everything small: lettuce, spinach, radishes, green onions, bush beans, strawberries. And herbs: basil, chives, parsley, and mint in a pot of its own, because it takes over.\n\nEasiest to begin with are lettuce and radishes. They don't mind cool weather, so they go out weeks before the tomatoes, and you eat in about a month.";
  const about = talk.some(one => WHEN.test(one) && (PLANT.test(one) || talk.some(before => GARDEN.test(before))));
  const asks = WHEN.test(line) && lines.some(one => PLANT.test(one));
  if (!asks && !(about && talk.length && WHEN.test(talk.at(-1)) && justPlace(line))) return null;
  const here = frostAt(lines);
  // "When should I put it in the mail" is about something else.
  if (!here && /\bin (?!pots\b|a pot\b|the (?:ground|garden|yard|spring|house)\b|spring\b|my (?:garden|yard)\b)/.test(line)) return null;
  if (!here) return "Count back from your last frost. Tomatoes go out about two weeks after it, when the nights stay mild, and the seeds start indoors five to six weeks before that.\n\nWhich state or city are you in? Then I can name the months.";
  const [first, last = first] = [...here].sort((a, b) => a.month * 40 + a.day - b.month * 40 - b.day), when = ({ month, day }) => `${MONTHS[month - 1]} ${day}`;
  const out = [at(first, 14), at(last, 14)], seed = [at(first, -28), at(last, -28)], month = now.getMonth(), left = new Date(now.getFullYear(), seed[0].getMonth(), seed[0].getDate()) - now;
  const weeks = Math.round(left / 6048e5);
  return `It goes by the last frost. In ${first.name} that's around ${when(first)}${last === first ? "" : `, in ${last.name} around ${when(last)}`}, in an average year.\n- **Seeds, indoors at a warm window:** ${span(...seed)}.\n- **Plants, outside:** ${span(...out)}, when no frost is coming any more.\n\n${weeks > 1 && weeks < 30 ? `So you have about ${weeks < 9 ? `${weeks} weeks` : `${Math.round(weeks / 4.35)} months`}. ` : ""}Or skip the seeds and buy a small plant ${weeks < -6 && month > 7 ? "next spring" : `in ${about2(out)}`}. For one or two pots, most people do.`;
}
const about2 = ([from, to]) => from.getMonth() === to.getMonth() ? MONTHS[from.getMonth()] : `${MONTHS[from.getMonth()]} or ${MONTHS[to.getMonth()]}`;
