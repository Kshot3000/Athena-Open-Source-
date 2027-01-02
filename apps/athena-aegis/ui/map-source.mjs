/**
 * OFFLINE-2: when the owner wants the maps on this device, how the native
 * answers are read, and how the map is drawn (colors and buildings).
 * Fetching, tiles and place search are native (src-tauri/src/maps.rs).
 */
import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
import { citiesCalled, townInState } from "./world-cities.mjs";
import { countryCalled } from "./world-places.mjs";
const fold = text => String(text ?? "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();

/** { action: "open"|"get"|"show"|"find", about, near } or null. `saved` says
 *  whether an area is on this device: only then is "nearest pharmacy" ours.
 *  Directions are { action: "route", about: where to, near: where from, mode }.
 *  NEAR-ME-1: "restaurants near me" is ours with or without a map: without
 *  one the map of the owner's town is offered. An empty `near` is "near me".
 *  `found` is the place the last answer showed, for "how do I get there".
 *  MAP-TALK-1: `areas` are the names of the maps here. "Hotels in Denver" and
 *  "a map of Denver" are ours when Denver is one of them. */
export function parseMapRequest(content, saved = false, found = null, areas = []) {
  const raw = String(content ?? "").replace(/\s+/g, " ").trim(); if (!raw || raw.length > 200) return null;
  const plain = raw.replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/i, "").replace(/ (?:please|for me)$/i, "").replace(/[’]/g, "'"), text = fold(plain);
  const is = pattern => keptForm(`^(?:${pattern})$`).test(text), parts = pattern => keptForm(`^(?:${pattern})$`, "i").exec(plain)?.slice(1).map(p => p?.trim() ?? "");
  const act = (action, about = "", near = "") => ({ action, about, near });
  if (is(`/maps?|(?:open|show me|show|go to|start) (?:(?:the|my|your) )?(?:offline maps?|street maps?|saved maps?|maps)`)) return act("open");
  if (is(`(?:download|get|save|install) (?:an? |some |the |my |more )?(?:offline |street )*maps?(?: (?:offline|for offline(?: use)?|to (?:this|my) (?:pc|phone|computer|device)))?`)) return act("get");
  let hit = parts(`(?:download|save|get|install|keep) (?:me )?(?:an? |the )?(?:offline |street )*maps? (?:of|for) (.+?)(?: (?:offline|for offline(?: use)?|(?:to|on) (?:this|my) (?:pc|phone|computer|device)))?`);
  if (hit && !/^(?:the )?(?:world|earth|mars|moon)$/i.test(hit[0])) return act("get", hit[0]);
  hit = parts(`(?:open|show me|show) (?:an? |the )?(?:offline |street )+map (?:of|for) (.+)`) ?? parts("(?:open|show me|show|find) (.+?) on (?:the|my|your) (?:offline |street |saved )+maps?") ?? parts("/maps? (.+)");
  if (hit) return act("show", hit[0]);
  const kept = name => areas.find(area => fold(area) === fold(name).replace(/^the /, ""));
  hit = parts(MAP_OF); if (hit && kept(hit[0])) return act("show", kept(hit[0]));
  const inside = areas.length ? placesIn(plain) : null; if (inside && kept(inside.near)) return { action: "find", about: inside.about, near: kept(inside.near), ...(inside.hours && { hours: true }), ...(inside.rated && { rated: true }) };
  if (found && THERE.test(text)) return { ...act("route", found.name), mode: HOW.find(([, word]) => word.test(text))?.[0] ?? "", there: true };
  const way = parseWay(plain, saved) ?? parseWayThere(text); if (way) return way;
  const around = parseNearMe(text) ?? parseSeeking(text); if (around) return around;
  if (!saved) return null;
  hit = parts(`(?:where(?:'s| is| are) |find |show |show me |look for )(?:me )?the (?:nearest|closest) (.+?)(?: (?:to|near|by) (.+))?`) ?? parts(`(?:find|show me|look for|are there(?: any)?|is there an?) (?:an? |any |some |the )?(${PLACES})(?: (?:near|around|close to|by|next to) (.+))?`);
  return hit && !/\b(?:star|planet|galaxy|earthquake|hurricane|storm|volcano|satellite)\b/i.test(hit[0]) ? act("find", hit[0], /^(?:me|here|us|my location|where i am)$/i.test(hit[1]) ? "" : hit[1]) : null;
}
const THERE = /^(?:(?:give me |get |show me |i need )?(?:the )?(?:walking |driving |cycling |biking )?(?:directions?|route|way)(?: to)? (?:there|it)|(?:how (?:do|can|would) (?:i|we) (?:get|go|walk|drive|bike|cycle)|take (?:me|us)|navigate|how (?:long|far) (?:is it|does it take|would it take)?(?: to)? ?(?:get|walk|drive|bike|cycle|go)?) ?(?:to )?(?:there|it))(?: on foot| by bike| by car)?$/;
// --- NEAR-ME-1: what people look for around them. Left, their words; right, the word the search knows.
const DISH = "(?:pizza|burgers?|hamburgers?|sushi|ramen|tacos?|burritos?|mexican|chinese|japanese|italian|pasta|thai|indian|curry|vietnamese|pho|korean|korean bbq|greek|gyros?|french|spanish|tapas|mediterranean|middle eastern|lebanese|falafel|kebabs?|doner|turkish|asian|seafood|fish|steak|steakhouses?|barbecue|bbq|barbeque|chicken|fried chicken|wings|sandwich(?:es)?|subs|breakfast|brunch|pancakes?|diners?|donuts?|doughnuts?|bagels?|salads?|bubble tea|boba|ice cream)";
const THINGS = [
  ["(?:food|something to eat|places? to eat|somewhere to eat|eat|lunch|dinner|supper|places? for (?:lunch|dinner)|restaurants? and cafes?)", "food"], ["(?:restaurants?|eateries|dining)", "restaurant"], ["(?:fast food|take ?out|takeaways?|drive ?thrus?)(?: places?| restaurants?)?", "fast food"],
  [`${DISH}(?: (?:places?|restaurants?|food|joints?|shops?|spots?|stores?|bars?))?`, m => m.replace(/ (?:places?|food|joints?|shops?|spots?|stores?|bars?)$/, "")],
  ["(?:coffee|coffee (?:shops?|places?|houses?|spots?)|coffeehouses?|cafes?|cafés?|espresso|somewhere to get coffee)", "coffee"], ["(?:gas|gas(?:oline)? stations?|petrol(?: stations?)?|fuel(?: stations?)?|filling stations?|places? to (?:get|buy) gas)", "gas station"],
  ["(?:(?:ev |electric car |car |tesla )?charg(?:ing|er) ?(?:stations?|points?)?|(?:ev |car )chargers?|superchargers?|somewhere to charge(?: my| the)? car)", "charging station"], ["(?:parking|parking (?:lots?|garages?|spots?|spaces?)|car parks?|somewhere to park|places? to park|park my car|park the car)", "parking"],
  ["(?:pharmac(?:y|ies)|drug ?stores?|chemists?)", "pharmacy"], ["(?:hospitals?|emergency rooms?|er|e\\.r\\.|a&e|emergency)", "hospital"], ["(?:urgent cares?(?: (?:clinics?|centers?|centres?|places?))?|walk[- ]in clinics?|clinics?)", "urgent care"], ["(?:doctors?(?:'s)?(?: offices?)?|physicians?)", "doctor"], ["dentists?", "dentist"], ["(?:vets?|veterinarians?|animal hospitals?|veterinary clinics?)", "vet"],
  ["(?:grocer(?:y|ies)|grocery (?:stores?|shops?)|supermarkets?|food stores?)", "grocery"], ["(?:convenience stores?|corner (?:stores?|shops?)|bodegas?)", "convenience store"], ["(?:baker(?:y|ies))", "bakery"], ["(?:liquor stores?|wine shops?)", "liquor store"], ["butchers?", "butcher"],
  ["(?:banks?)", "bank"], ["(?:atms?|cash machines?|cashpoints?)", "atm"], ["post offices?", "post office"], ["(?:mail ?box(?:es)?|post ?box(?:es)?)", "mailbox"], ["(?:toilets?|(?:public |a )?(?:restrooms?|bathrooms?|toilets?)|loos?|wc)", "toilet"], ["(?:drinking water|water fountains?|drinking fountains?)", "drinking water"],
  ["(?:hotels?|motels?|hostels?|places? to stay|somewhere to stay|places? to sleep)", "hotel"], ["(?:sights?|attractions?|tourist attractions?|landmarks?|things to (?:see|do)|places? to (?:visit|see)|sightseeing)", "sight"], ["museums?", "museum"], ["parks?", "park"], ["playgrounds?", "playground"], ["beach(?:es)?", "beach"], ["(?:swimming )?pools?|somewhere to swim|places? to swim", "swimming pool"], ["zoos?", "zoo"], ["dog parks?", "dog park"], ["golf(?: courses?)?", "golf course"], ["bowling(?: alleys?)?", "bowling alley"],
  ["(?:movie theat(?:er|re)s?|cinemas?|movies|movie house)", "movie theater"], ["theat(?:er|re)s?", "theater"], ["(?:gyms?|fitness (?:centers?|centres?|studios?))", "gym"], ["(?:bars?|pubs?|drinks|places? to (?:get a )?drink)", "bar"], ["librar(?:y|ies)", "library"], ["schools?", "school"], ["(?:daycares?|kindergartens?|preschools?)", "kindergarten"], ["(?:universit(?:y|ies)|colleges?)", "university"],
  ["airports?", "airport"], ["(?:train|railway|metro|subway) stations?", "train station"], ["(?:bus stops?|bus stations?)", "bus stop"], ["taxis?(?: stands?| ranks?)?", "taxi"], ["(?:car rentals?|rental cars?|rent a car)", "car rental"], ["(?:car repairs?|auto repairs?|car repair shops?|auto (?:repair )?shops?|mechanics?|garages?)", "mechanic"], ["car wash(?:es)?", "car wash"], ["bike (?:shops?|repairs?)", "bike shop"],
  ["(?:police(?: stations?)?)", "police station"], ["(?:church(?:es)?)", "church"], ["(?:barbers?|barber ?shops?|hair ?dressers?|hair salons?|haircuts?|a haircut)", "hairdresser"], ["(?:nail salons?|beauty salons?)", "nail salon"], ["(?:laundromats?|laundry|laundrettes?)", "laundromat"], ["(?:book ?(?:stores?|shops?))", "bookstore"], ["(?:hardware stores?|home improvement stores?)", "hardware store"], ["pet (?:stores?|shops?)", "pet store"], ["(?:florists?|flower shops?|flowers)", "florist"],
  ["(?:malls?|shopping (?:malls?|centers?|centres?))", "mall"], ["(?:clothing stores?|clothes (?:stores?|shops?))", "clothing store"], ["shoe (?:stores?|shops?)", "shoe store"], ["electronics stores?", "electronics store"], ["phone (?:stores?|shops?)", "phone store"], ["toy (?:stores?|shops?)", "toy store"], ["(?:opticians?|eye doctors?|optometrists?)", "optician"],
  // Names nearly every town has. The map finds them by name.
  ["(?:starbucks|dunkin(?:'?s?| donuts)?|mc ?donald'?s|burger king|wendy'?s|taco bell|chipotle|chick[- ]fil[- ]a|kfc|domino'?s|papa john'?s|pizza hut|little caesars|panera(?: bread)?|panda express|five guys|arby'?s|popeyes|dairy queen|in[- ]n[- ]out|whataburger|culver'?s|ihop|denny'?s|waffle house|walmart|target|costco|sam'?s club|cvs|walgreens|rite aid|kroger|publix|safeway|aldi|lidl|whole foods|trader joe'?s|h-?e-?b|wegmans|meijer|7[- ]?eleven|circle k|wawa|sheetz|home depot|lowe'?s|ikea|best buy|dollar (?:tree|general)|family dollar|autozone|petsmart|petco|planet fitness|shell|exxon|chevron|bp|tesco|sainsbury'?s|rewe|edeka|carrefour|mercadona)(?: stores?| locations?)?", m => m.replace(/ (?:stores?|locations?)$/, "")],
].map(([words, name]) => [new RegExp(`^(?:${words})$`), name]);
/** The word the search knows for what somebody looks for, or "". */
export function placeWord(said) { for (const [words, name] of THINGS) if (words.test(said)) return typeof name === "string" ? name : name(said); return ""; }
export const MY_PLACE = "(?:me|us|here|home|my (?:place|house|home|apartment|flat|location|hotel|area)|where (?:i am|we are|i live|i'm at))";
const BY_ME = `(?:(?:very |really |right |somewhere |anywhere )?(?:near(?:est)?(?: to)?|nearby(?: to)?|close to|closest to|around|by|next to|not far from) ${MY_PLACE}|near ?by|around here|close ?by|in (?:my|the|this) (?:area|neighbou?rhood|vicinity)|(?:with)?in walking distance(?: (?:of|from) ${MY_PLACE})?|i can walk to)`;
const OPEN_NOW = /,? ?(?:(?:that(?:'s| is| are)|thats|which (?:is|are)|and|still|is|are) )*(?:still )?open(?: (?:right now|now|today|tonight|late|this late|at this hour|24 hours|24\/7|on (?:sun|satur)day|at night))?(?= |$)/;
const RATED = /^(?:the )?(?:top[- ]rated|top|best|good|nice|great|decent|cheap(?:est)?|affordable|fancy|romantic|kid[- ]friendly|popular|highest rated|highly rated)(?:,? (?:and )?(?:good|cheap|nice|local|rated))? /;
const LOOK = /^(?:(?:hey|hi|so|well|now|and|quick|um|uh|then),? )*(?:(?:do you know|tell me|can you tell me|show me|show|find me|find us|find|get me|give me|give us|list|look up|look for|search for|recommend|suggest|locate|i(?:'m| am) looking for|we(?:'re| are) looking for|i (?:really )?(?:need|want)(?: to (?:find|get|go to|get to|see|buy))?|we need(?: to find)?|i(?:'d| would) like) )?(?:(?:where(?:'s| is| are)|what(?:'s| is| are)?|which(?: is| are)?|is there|are there|how (?:far|close)(?: away)?(?: is| are)?(?: it to)?|how far to|where (?:can|could|do|should) (?:i|we)(?: (?:find|get|buy|go for|go to|grab|have))?|any|some) )?(?:me )?(?:(?:a|an|the|my|any|some|all|all the|other|another|local) )*/;
/** "Restaurants near me", "nearest pharmacy open now": { action: "find", about, near: "" }, and what a map can't tell: `hours`, `rated`. */
function parseNearMe(text) {
  let said = text.replace(/,? (?:athena|thanks|thank you)$/, ""), hours = false, rated = false, mine = false;
  if (OPEN_NOW.test(said)) { hours = true; said = said.replace(OPEN_NOW, "").trim(); }
  const by = keptForm(`(?:^|,? )${BY_ME}(?:,|$)`), hit = by.exec(said); if (hit) { mine = true; said = `${said.slice(0, hit.index)} ${said.slice(hit.index + hit[0].length)}`.replace(/\s+/g, " ").trim(); }
  said = said.replace(/^(?:where|is there (?:anywhere|somewhere)) (?:can|could|do|should|to)?(?: (?:i|we))? ?park$/, "parking").replace(LOOK, ""); if (/^(?:nearest|closest)(?: |$)/.test(said)) { mine = true; said = said.replace(/^(?:nearest|closest) (?:(?:good|open|public) )?/, "").replace(new RegExp(` to ${MY_PLACE}$`), ""); }
  if (!mine) return foreign(text);
  for (let more; (more = RATED.exec(said));) { rated = true; said = said.slice(more[0].length); }
  said = said.replace(/^(?:places? (?:for|with|that (?:sells?|has|serves?|do(?:es)?)) |(?:local|public|other|open) )/, "").replace(/ (?:is|are|located|there)$/, "").replace(/,$/, "").trim();
  const about = placeWord(said); return about ? { action: "find", about, near: "", ...(hours && { hours }), ...(rated && { rated }) } : foreign(text);
}
// MAP-TALK-1: "find me a gas station", "I need gas", "where can I eat". Nobody says "near me", and everybody means it.
// Left out: what is looked for in another town (hotels, sights, airports) or is mostly said about something else.
const ELSEWHERE = /^(?:hotel|sight|museum|zoo|beach|university|school|kindergarten|airport|golf course|theater|sam'?s club|target|shell|bp)$/, URGENT = /^(?:gas station|toilet|atm|pharmacy|parking|mechanic|vet|dentist|hospital|urgent care|laundromat)$/;
const BARE_DISH = new RegExp(`^${DISH}$`);
const SEEKS = [
  [/^(?:where(?:'s| is| are)? (?:can|could|should|do) (?:i|we) (?:find|get|buy|go for|grab|have|go to get)|where to (?:get|buy|find)) (?:some |an? |any |the |my )?(.+)$/, true], [/^where (?:can|could|should|do) (?:i|we) (?:go )?(?:to )?(eat|park|park my car|park the car)$/, true], [/^(?:(?:please )?(?:find|show)(?: me| us)? |is there |i need |we need |i want )?((?:somewhere|anywhere|a place) to (?:eat|park|get gas|get coffee|charge my car))$/, true],
  [/^(?:please )?(?:(?:help me )?find(?: me| us)?|look for|i(?:'m| am) looking for|we(?:'re| are) looking for|i (?:need|want|have) to find|we need to find|is there|locate) (?:an? |some |any |somewhere )(?:good |nice |cheap |open )?(.+)$/, false],
  [/^(?:i|we) (?:really |badly )?need (?:to use )?(?:an? |some |any |the )?(.+)$/, "need"],
];
/** The place somebody is after without saying where: { action: "find", about, near: "" }, or null. */
function parseSeeking(text) {
  const said = text.replace(/,? (?:athena|please|thanks|thank you|right now|now|today|tonight|somewhere|quickly|fast|asap)$/, "");
  for (const [form, sure] of SEEKS) {
    const what = form.exec(said)?.[1]?.replace(/^park$/, "parking").replace(/^(?:anywhere|a place) to /, "somewhere to ").replace(/^somewhere to get (?=gas)/, ""), about = what && placeWord(what); if (!about || ELSEWHERE.test(about)) continue;
    // "Find me some chicken" may be a recipe; "find me a chicken place" is not.
    if (sure === "need" ? URGENT.test(about) && !/^(?:er|emergency)$/.test(what) : sure || !BARE_DISH.test(what) && !/^(?:eat|food|lunch|dinner|supper|drinks|movies|flowers|laundry)$/.test(what)) return { action: "find", about, near: "" };
  }
  return null;
}
/** "Show me a map of Denver": where. */
export const MAP_OF = "(?:(?:show|give|get|bring|pull)(?: me| us)?(?: up)? |open |see |display |let me see |can i see |i want to see |i want )?(?:an? |the )?maps? of (?:the city of |the town of |downtown )?(.+)";
const IN_TOWN = /^(.+?),? (?:in|around|near) (?:the )?(?:city of |downtown |central )?(\p{L}[\p{L}.' ,-]{1,38})$/iu;
const NO_TOWN = /^(?:me|us|here|there|my|our|this|that|town|the area|the world|general|it|them|minecraft|gta|the sims|space|history|english|spanish|french|[\p{L} ]*\b(?:my|our|your|this|that|today|tomorrow|tonight|now|morning|evening|week|weekend|month|year|summer|winter|spring|fall|autumn|january|february|march|april|may|june|july|august|september|october|november|december|christmas)\b.*)$/iu;
/** "Best pizza in New York": { about, near: "New York", hours, rated }, or null. A town the app does not know counts when it is written as a name. */
export function placesIn(said) {
  let text = String(said ?? "").replace(/\s+/g, " ").replace(/[’]/g, "'").trim().replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?/i, "").replace(/ (?:please|for me|right now|now|tonight|today|tomorrow|(?:this|next) (?:week|weekend|month))$/i, ""), hours = false, rated = false;
  if (text.length > 120) return null; if (OPEN_NOW.test(text.toLowerCase())) { hours = true; text = text.replace(new RegExp(OPEN_NOW, "i"), "").trim(); }
  const hit = IN_TOWN.exec(text); if (!hit || NO_TOWN.test(hit[2])) return null;
  let what = fold(hit[1]).replace(/^(?:can|could|would) you /, "").replace(/^where (?:to|should (?:i|we)|can (?:i|we)) (?:go (?:to |for )?)?(?=(?:eat|stay|drink)\b)/, "somewhere to ").replace(/^(?:somewhere to eat)$/, "food").replace(/^what (?:to|can (?:i|we)|should (?:i|we)) (?:do|see|visit)$/, "things to do").replace(LOOK, "");
  for (let more; (more = RATED.exec(what));) { rated = true; what = what.slice(more[0].length); }
  const about = placeWord(what.replace(/^places? (?:for|with|that (?:sells?|has|serves?)) /, "").replace(/ (?:are|is|are there|there)$/, "")), town = hit[2].replace(/,$/, "").trim(); if (!about) return null;
  const known = citiesCalled(town.replace(/ city$/i, "")).length || citiesCalled(town).length || SHORT_TOWNS.test(town) || townInState(town) || countryCalled(town), written = town.split(/[ -]/).every(word => /^\p{Lu}/u.test(word));
  return known || written && (rated || !BARE_DISH.test(what)) ? { about, near: town, hours, rated } : null;
}
const SHORT_TOWNS = /^(?:nyc|la|l\.a\.|sf|dc|d\.c\.|vegas|philly|nola|san fran|brooklyn|manhattan|queens|the bronx|bronx)$/i;
// The same in the five other languages: the search knows these words itself.
const KIND_WORDS = "(?:restaurantes?|restaurants?|ristoranti|ristorante|cafes?|cafés?|caff[eè]|kaffee|cafeter[ií]as?|farmacias?|farm[aá]cias?|farmacie|pharmacies?|apotheken?|hospital(?:es)?|hospitais|hôpital|hôpitaux|ospedal[ei]|krankenh(?:aus|äuser)|supermercados?|supermercati|supermercato|supermarch[eé]s?|supermärkte|supermarkt|gasolineras?|stations?-service|tankstellen?|benzinai[oa]?|postos?|cajeros?|distributeurs?|geldautomat(?:en)?|bancomat|bancos?|banques?|banken|banche|hotel(?:es|s)?|hoteles|hôtels?|hotéis|baños?|toilettes?|toiletten|bagni|banheiros?|aparcamientos?|parkings?|parkplätze|parkplatz|parcheggio|parcheggi|estacionamentos?|panader[ií]as?|boulangeries?|bäckerei(?:en)?|panifici[o]?|padarias?|parques?|parcs?|parchi|parks?|museos?|musées?|museen|musei|museus?|dentistas?|dentistes?|zahnärzte|zahnarzt|médicos?|médecins?|ärzte|arzt|medici|bares|bars?|kneipen|pizzer[ií]as?|pizzerien|pizzerie)";
const TONGUES = [`^(?:(?:busca(?:me)?|encuentra|muéstrame|dónde hay|hay|dónde está|où est|où sont|trouve(?:-moi)?|cherche|montre-moi|où trouver|y a-t-il|finde|zeig(?:e)? mir|wo ist|wo sind|wo gibt es|gibt es|suche|trova(?:mi)?|dov'è|dove sono|cerca|c'è|ci sono|encontre|mostre|onde fica|onde tem|onde há|tem) )?(?:(?:un|una|unos|unas|una|el|la|los|las|algún|alguna|une|des|le|les|l'|ein|eine|einen|die|der|das|den|il|lo|i|gli|le|dei|delle|um|uma|o|a|os|as|algum) ?)?`,
  "(?:cerca de (?:mí|mi|aquí|mi casa)|cerca|más cercan[oa]s?|près (?:de moi|d'ici|de chez moi)|l[ea] plus proche|à proximité|in (?:meiner|der) nähe|hier in der nähe|vicin[oiae] a (?:me|casa mia)|qui vicino|più vicin[oaie]|(?:perto|próxim[oa]s?) (?:de mim|daqui|de casa)|mais próxim[oa]s?)$"];
const ABROAD = new RegExp(`${TONGUES[0]}(${KIND_WORDS}) (?:est |está |ist )?${TONGUES[1]}`, "u"), NÄCHSTE = new RegExp(`^(?:wo ist |finde |zeig mir |wo finde ich )?(?:die |der |das |den )?nächste[nrs]? (${KIND_WORDS})$`, "u");
function foreign(text) { const hit = ABROAD.exec(text) ?? NÄCHSTE.exec(text); return hit ? { action: "find", about: hit[1], near: "" } : null; }
/** "How do I get to the airport", "take me to the nearest gas station": a kind of place or an address, never "how do I get to sleep". */
function parseWayThere(text) {
  const hit = /^(?:(?:how (?:do|can|would|should) (?:i|we) (get|go|walk|drive|bike|cycle)|how (?:long|far) (?:is it|does it take|would it take|will it take)(?: me| us)? to (get|go|walk|drive|bike|cycle)|(?:take|bring|navigate|guide) (?:me|us)|navigate|(?:show me |what(?:'s| is) )?(?:the )?(?:best |fastest |quickest )?way) to|(walk|drive|bike) (?:me )?to) (?:the |a |an )?(nearest |closest )?(.+?)(?: from (?:here|home|my (?:house|place)))?( on foot| by bike| by car)?$/.exec(text); if (!hit) return null;
  const about = placeWord(hit[5]) || (/^\d{1,5}[a-z]? \p{L}[\p{L}\d .'-]{2,60}$/u.test(hit[5]) && !/^\d+ (?:percent|pounds?|kg|kilos?|miles?|km|steps|dollars|followers|years?|days?|hours?|minutes?|points?|degrees)\b/.test(hit[5]) ? hit[5] : "");
  if (!about || /^(?:eat|movies|drinks|emergency|dining|laundry|bowling|golf|things to do|fish|parking|flowers)$/.test(hit[5]) && !hit[4]) return null;
  return { action: "route", about, near: "", mode: HOW.find(([, word]) => word.test(text))?.[0] ?? "" };
}
const HOW = [["walk", /\b(?:walk(?:ing)?|on foot)\b/i], ["bike", /\b(?:bike|biking|bicycle|cycl(?:e|ing))\b/i], ["drive", /\b(?:driv(?:e|ing)|by car|car)\b/i]];
const NOT_A_PLACE = /\b(?:earth|moon|sun|mars|venus|jupiter|saturn|planet|star|galaxy|beginner|expert|zero|scratch|point [a-z]|[a-z] to z|here to there|rags|start to finish)\b/i;
/** "directions from A to B", "directions to B", and, with a map on this
 *  device, "how long to walk from A to B". Without one that is a question for her. */
function parseWay(plain, saved) {
  const lead = "(?:give me |get me |show me |show |find |i need |what are |what is )?(?:the |a )?", how = "(?:walking |driving |cycling |biking |bike )?", sure = `${lead}${how}(?:directions?|route)(?: on foot| by bike| by bicycle| by car)?`;
  const soft = `${lead}(?:best |fastest |shortest |quickest )?way|how (?:do|can|would|should) (?:i|we) (?:get|go|walk|drive|cycle|bike)|how (?:long|far)(?: is it| does it take| would it take| will it take)? (?:to |by )?(?:walk|drive|cycle|bike|foot|car|get|go)|(?:walk|drive|cycle|bike)`, by = "(?: (on foot|walking|by bike|by bicycle|cycling|by car|driving))?";
  const both = keptForm(`^(${sure}|${soft}) from (.+?) to (.+?)${by}$`, "i").exec(plain), one = both ? null : keptForm(`^(${sure}) to (.+?)${by}$`, "i").exec(plain);
  const hit = both ?? one; if (!hit || !saved && !new RegExp(`^(?:${sure})$`, "i").test(hit[1])) return null;
  const [from, to] = both ? [both[2].trim(), both[3].trim()] : ["", one[2].trim()];
  if (NOT_A_PLACE.test(`${from} ${to}`) || /^(?:do|make|be|use|say|cook|write|learn|get|the top|success)\b/i.test(to)) return null;
  const mode = HOW.find(([, word]) => word.test(`${hit[1]} ${hit.at(-1) ?? ""}`))?.[0] ?? "";
  return { action: "route", about: to.replace(/^the /i, "").replace(/^(?:nearest|closest) /i, ""), near: /^(?:me|here|my location|where i am|my place)$/i.test(from) ? "" : from.replace(/^the /i, ""), mode };
}
// Words the native search knows as kinds of place (KINDS in map_near.rs).
const PLACES = "(?:coffee(?: shops?)?|cafes?|restaurants?|food|pharmac(?:y|ies)|drugstores?|hospitals?|doctors?|dentists?|schools?|universit(?:y|ies)|librar(?:y|ies)|museums?|parks?|playgrounds?|hotels?|gas stations?|fuel|charging stations?|parking(?: lots?| garages?)?|supermarkets?|grocer(?:y|ies)(?: stores?)?|baker(?:y|ies)|banks?|atms?|airports?|(?:train |subway |metro )?stations?|bus stops?|beach(?:es)?|bars?|pubs?|post offices?|toilets?|restrooms?|bathrooms?|drinking water|cinemas?|gyms?|police(?: stations?)?)";

/** Where "near me" counts from: a spot the owner tapped, or (`town`) the middle of a town that was named. */
export const MAP_HERE_KEY = "athena.map.here.v1";
export function readHere(raw) {
  const name = words(raw?.name, 160); if (!name || !near(raw.lat, 90) || !near(raw.lon, 180)) return null;
  return Object.freeze({ name, lat: raw.lat, lon: raw.lon, ...(raw.town === true && { town: true }), ...(words(raw.area, 80) && { area: words(raw.area, 80) }) });
}
/** What a street map does not know, said once when it was asked for. */
export const mapGaps = ({ hours, rated } = {}) => hours && rated ? "The map knows no opening hours and no ratings, so check before you go." : hours ? "The map knows no opening hours, so check before you go." : rated ? "The map knows no ratings or prices, so these are the closest ones, not the best." : "";
/** Said first when a hospital is looked for: a map is the slow way in an emergency. */
export const mapUrgent = about => /^(?:urgent care$|hospita|hôpita|ospedal|krankenh)/i.test(about) ? "In an emergency, call your emergency number right away." : "";
const near = (n, most) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= most;
const words = (value, most) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "";
export const readAreas = rows => (Array.isArray(rows) ? rows : []).filter(a => /^[a-z0-9-]{1,40}$/.test(a?.id ?? "") && words(a.name, 80) && near(a.lat, 90) && near(a.lon, 180)).map(a => Object.freeze({ id: a.id, name: words(a.name, 80), lat: a.lat, lon: a.lon, km: Number(a.km) || 10, bytes: Number(a.bytes) || 0, places: Number(a.places) || 0 }));
/** A place with no name of its own, such as a bench or a toilet, is called by its kind. */
export const readPlaces = rows => (Array.isArray(rows) ? rows : []).filter(p => (words(p?.name, 160) || words(p?.kind, 40)) && near(p.lat, 90) && near(p.lon, 180)).map(p => Object.freeze({ name: words(p.name, 160) || kindName(words(p.kind, 40)), kind: words(p.kind, 40), lat: p.lat, lon: p.lon, ...words(p.name, 160) ? {} : { unnamed: true } }));

const TURNS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest", "straight", "slight left", "slight right", "left", "right", "sharp left", "sharp right", "back"], ONS = ["street", "path", "steps", "cycle", "square", "service", "ramp"];
/** A way as the native side worked it out, or null when it is not one. */
export function readRoute(way) {
  const line = (Array.isArray(way?.line) ? way.line : []).filter(p => Array.isArray(p) && near(p[0], 180) && near(p[1], 90)).map(p => [p[0], p[1]]);
  if (line.length < 2 || !(way.meters >= 0) || !(way.seconds >= 0) || !Array.isArray(way.steps)) return null;
  const steps = way.steps.filter(s => TURNS.includes(s?.turn) && ONS.includes(s.on) && s.meters >= 0 && Number.isInteger(s.at) && s.at >= 0 && s.at < line.length).map(s => Object.freeze({ turn: s.turn, name: words(s.name, 160), on: s.on, meters: s.meters, at: s.at, along: words(s.along, 160) }));
  return Object.freeze({ meters: way.meters, seconds: way.seconds, line, steps });
}
/** The streets within reach: five shares of the time, each a list of short lines. */
export const readReach = bands => (Array.isArray(bands) ? bands : []).slice(0, 5).map(band => (Array.isArray(band) ? band : []).filter(l => Array.isArray(l) && near(l[0], 180) && near(l[1], 90) && near(l[2], 180) && near(l[3], 90)).map(l => [[l[0], l[1]], [l[2], l[3]]]));

const ONTO = { straight: "Continue onto {}", left: "Turn left onto {}", right: "Turn right onto {}", "slight left": "Keep left onto {}", "slight right": "Keep right onto {}", "sharp left": "Turn sharp left onto {}", "sharp right": "Turn sharp right onto {}", back: "Turn around onto {}" };
const WAYS = { street: "the street", path: "the path", steps: "the steps", cycle: "the cycle path", square: "the square", service: "the service road", ramp: "the ramp" };
// On a real PC three lines in a row read "onto the path". Already on a way with no name, a turn onto the same kind of way is only a turn.
const TURN = { straight: "Continue straight", left: "Turn left", right: "Turn right", "slight left": "Keep left", "slight right": "Keep right", "sharp left": "Turn sharp left", "sharp right": "Turn sharp right", back: "Turn around" };
/** "Turn left onto Main Street". The first step says which way to set off. `before` is the step ahead of this one. */
export function stepWords(step, before = null) {
  if (!step.name && before && !before.name && before.on === step.on && TURN[step.turn]) return TURN[step.turn];
  const name = step.name || WAYS[step.on]; return ONTO[step.turn] ? ONTO[step.turn].replace("{}", name) : `Head ${step.turn} on ${name}`;
}
/** A pavement has no name, so it is told by the street it runs beside. */
export const stepAlong = step => step.along && !step.name ? `Along ${step.along}` : "";
/** "32 min", "1 h 5 min". */
export function timeText(seconds) { const minutes = Math.max(1, Math.round(seconds / 60)); return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`; }

export const readLights = rows => (Array.isArray(rows) ? rows : []).filter(p => Array.isArray(p) && near(p[0], 180) && near(p[1], 90)).map(p => [p[0], p[1]]);

// MAP-3D-1: the small 3D thing that stands for a kind of place. What has none is a pin.
const PLACE_THINGS = {
  "plan/plate": "restaurant fast_food food_court", "shelves/remind-break": "cafe coffee_shop coffee", "shelves/produce": "supermarket grocery greengrocer", "shelves/cupboard": "convenience kiosk", "shelves/bakery": "bakery pastry", "shelves/meat": "butcher", "plan/toast": "bar pub biergarten alcohol wine",
  "track/medicine": "pharmacy", "plan/care": "doctors clinic hospital veterinary", "plan/tooth": "dentist", "track/exercise": "fitness_centre sports_centre", "plan/scissors": "hairdresser", "shelves/tape-clean": "laundry car_wash",
  "plan/card": "atm", "now/temple": "attraction monument castle museum viewpoint bank", "map/parking": "parking parking_entrance", "map/toilet": "toilets", "plan/tap": "drinking_water", "map/fuel": "fuel charging_station", "map/bed": "hotel hostel guest_house motel",
  "map/bag": "mall department_store clothes", "map/bike": "bicycle_rental bicycle", "map/bus": "bus_stop bus_station tram_stop", "toys/train": "station train_station subway_station subway_entrance halt", "toys/airplane": "aerodrome airport", "plan/car": "taxi car_rental", "plan/wrench": "car_repair hardware doityourself",
  "signs/books": "library books", "plan/cap": "school university college", "toys/swing_set": "playground kindergarten childcare", "toys/tree": "park garden", "toys/giraffe": "zoo", "toys/dog": "pet", "toys/flower": "florist", "toys/ice_cream": "ice_cream", "signs/movie": "cinema", "plan/ticket": "theatre", "mail/other": "post_office post_box", "toys/house": "address address_near", "toys/skyscraper": "city town village suburb neighbourhood locality",
};
const THING_OF = new Map(Object.entries(PLACE_THINGS).flatMap(([thing, kinds]) => kinds.split(" ").map(kind => [kind, thing])));
export const placeThing = kind => `./assets/${THING_OF.get(kind) ?? "map/pin"}.webp`;
export const placeThings = () => [...Object.keys(PLACE_THINGS), "map/pin"];
/** "train_station" → "Train station". */
export const kindName = kind => { const own = { __proto__: null, aerodrome: "airport", fuel: "gas station", atm: "ATM", address: "address", address_near: "nearest house number on this street", toilets: "toilet", doctors: "doctor", books: "bookshop", doityourself: "DIY store", hardware: "hardware store", convenience: "convenience store", grocery: "grocery store", pastry: "pastry shop", halt: "train stop", fitness_centre: "gym", sports_centre: "sports center", theatre: "theater", locality: "place", neighbourhood: "neighborhood", minor_road: "street", major_road: "main road", highway: "highway", path: "path", rail: "railway", other: "place" }[kind] ?? kind.replace(/_/g, " "); return own ? own[0].toUpperCase() + own.slice(1) : "Place"; };
export const areaId = (name, lat, lon, km) => `${name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "area"}-${Math.round((lat + 90) * 100)}-${Math.round((lon + 180) * 100)}-${km}`;
/** Straight-line kilometres. */
export function apart(a, b) { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); }
export function farText(km, miles) { if (miles) { const mi = km / 1.609344; return mi < .1 ? `${Math.round(mi * 528) * 10} ft` : `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi`; } return km < 1 ? `${Math.round(km * 100) * 10} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`; }

// Her night: deep sea, glass blocks, and golden main roads.
const NIGHT = {
  background: "#030816", earth: "#08122b", water: "#061c49", park_a: "#0c3038", park_b: "#0d373b", wood_a: "#0b2b33", wood_b: "#0c3236", scrub_a: "#0b2931", scrub_b: "#0c2d33", hospital: "#2a2130", industrial: "#0b1834", school: "#14244a", pedestrian: "#102350", glacier: "#1d3a4c", sand: "#1f2a30", beach: "#2a3132", aerodrome: "#0e1d3e", runway: "#24407a", zoo: "#10302f", military: "#13202c", pier: "#14264e", buildings: "#16387f",
  highway: "#f0bf62", highway_casing_early: "#08122b", highway_casing_late: "#08122b", major: "#8f815f", major_casing_early: "#08122b", major_casing_late: "#08122b", link: "#c49a50", link_casing: "#08122b", minor_a: "#2c4c8c", minor_b: "#25417a", minor_casing: "#08122b", minor_service: "#1c3262", minor_service_casing: "#08122b", other: "#1d3566", railway: "#3a5590", boundaries: "#c5a66b",
  bridges_highway: "#f0bf62", bridges_highway_casing: "#08122b", bridges_major: "#8f815f", bridges_major_casing: "#08122b", bridges_link: "#c49a50", bridges_link_casing: "#08122b", bridges_minor: "#2c4c8c", bridges_minor_casing: "#08122b", bridges_other: "#1d3566", bridges_other_casing: "#08122b",
  tunnel_highway: "#6b5b3b", tunnel_highway_casing: "#08122b", tunnel_major: "#4a4536", tunnel_major_casing: "#08122b", tunnel_link: "#54492f", tunnel_link_casing: "#08122b", tunnel_minor: "#1a2f5c", tunnel_minor_casing: "#08122b", tunnel_other: "#162850", tunnel_other_casing: "#08122b",
  roads_label_minor: "#aec6f2", roads_label_minor_halo: "#071321", roads_label_major: "#e6f1f8", roads_label_major_halo: "#071321", ocean_label: "#8fb8ff", subplace_label: "#b9d0ff", subplace_label_halo: "#071321", city_label: "#f6e8c8", city_label_halo: "#071321", state_label: "#8fb0c2", state_label_halo: "#071321", country_label: "#e9cd8d", address_label: "#7f9cad", address_label_halo: "#071321",
  pois: { blue: "#8fd0f0", green: "#7ccaa6", lapis: "#8fbdf0", pink: "#f0d9a6", red: "#f2b8a6", slategray: "#b3c6d3", tangerine: "#efc48a", turquoise: "#7fdbe6" },
  landcover: { barren: "#15242b", farmland: "#0f2529", forest: "#0c2b2c", glacier: "#24485c", grassland: "#0e282c", scrub: "#11272a", urban_area: "#1b3140" },
};

/** The whole style. `kit` is the basemaps module; every file comes with the app. */
export function mapStyle(kit, home, lights = [], calm = false) {
  const layers = kit.layers("map", { ...kit.namedFlavor("dark"), ...NIGHT }, { lang: "en" }).map(layer => {
    const text = JSON.stringify(layer).replaceAll("Noto Sans Italic", "Noto Sans Regular").replaceAll("Noto Sans Devanagari Regular v1", "Noto Sans Regular"); return JSON.parse(text);
  }).filter(layer => layer.id !== "buildings" && layer.id !== "address_label");
  // MAP-GLOW-2: a city is not all one blue. Its height sorts a house into night glass, slate or warm stone, always the same one.
  const height = ["coalesce", ["get", "height"], 6], sort = ["%", ["round", ["*", height, 10]], 3], wall = (low, mid, tall, top) => ["interpolate", ["linear"], height, 0, low, 40, mid, 120, tall, 300, top];
  const walls = ["match", sort, 0, wall("#112040", "#182f56", "#26456f", "#4c74a8"), 1, wall("#172238", "#202d48", "#2f4163", "#56708f"), wall("#242230", "#322d38", "#463e46", "#776a6c")], up = ["interpolate", ["linear"], ["zoom"], 13.4, 0, 14.6, height];
  layers.splice(layers.findIndex(l => l.type === "symbol"), 0, { id: "buildings", type: "fill-extrusion", source: "map", "source-layer": "buildings", minzoom: 13, filter: ["in", ["get", "kind"], ["literal", ["building", "building_part"]]],
    paint: { "fill-extrusion-color": walls, "fill-extrusion-height": up, "fill-extrusion-base": ["interpolate", ["linear"], ["zoom"], 13.4, 0, 14.6, ["coalesce", ["get", "min_height"], 0]], "fill-extrusion-opacity": 1, "fill-extrusion-vertical-gradient": true } });
  // MAP-GLOW-1: windows that are lit, on the taller houses, and big roads that shine like a city seen from a hill. Not on a phone that should stay cool.
  if (!calm) {
    layers.splice(layers.findIndex(l => l.type === "symbol"), 0, { ...layers.find(l => l.id === "buildings"), id: "windows", minzoom: 14, filter: ["all", ["in", ["get", "kind"], ["literal", ["building", "building_part"]]], [">", height, 12]], paint: { ...layers.find(l => l.id === "buildings").paint, "fill-extrusion-color": "#ffffff", "fill-extrusion-pattern": ["match", sort, 0, "lit-windows", 1, "lit-floors", 2, "lit-glass", "lit-windows"], "fill-extrusion-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 14.8, .95] } });
    // Roofs stay dark: a thin lid in the colour of the house over the top of its windows.
    layers.splice(layers.findIndex(l => l.type === "symbol"), 0, { ...layers.find(l => l.id === "windows"), id: "roofs", minzoom: 14.6, paint: { ...layers.find(l => l.id === "buildings").paint, "fill-extrusion-base": height, "fill-extrusion-height": ["+", height, .6], "fill-extrusion-opacity": 1 } });
    layers.splice(layers.findIndex(l => l.type === "line" && /highway|major/.test(l.id)), 0, { id: "road-glow", type: "line", source: "map", "source-layer": "roads", filter: ["in", ["get", "kind"], ["literal", ["highway", "major_road", "minor_road"]]], layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": ["match", ["get", "kind"], "highway", "#ffb648", "major_road", "#f0a548", "#c98a4a"], "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 8, 3, 13, 12, 17, 44], "line-blur": ["interpolate", ["exponential", 1.5], ["zoom"], 8, 3, 13, 10, 17, 36], "line-opacity": ["interpolate", ["linear"], ["zoom"], 12.5, ["match", ["get", "kind"], "highway", .42, "major_road", .22, 0], 14.5, ["match", ["get", "kind"], "highway", .50, "major_road", .40, .20]] } },
      // The light of the town lies along the water.
      { id: "shore-glow", type: "line", source: "map", "source-layer": "water", minzoom: 10, paint: { "line-color": "#4f93f0", "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 10, 3, 13, 14, 17, 60], "line-blur": ["interpolate", ["exponential", 1.5], ["zoom"], 10, 3, 13, 12, 17, 50], "line-opacity": ["interpolate", ["linear"], ["zoom"], 10, .16, 13, .34] } });
  }
  // From far away, towns are the lights of the night side.
  const size = grow => ["interpolate", ["linear"], ["zoom"], 0, 1.1 * grow, 6, 3.4 * grow];
  layers.splice(layers.findIndex(l => l.type === "symbol"), 0, ...[["town-glow", 4.2, 1, .34], ["town-light", 1, .35, .95]].map(([id, grow, blur, glow]) => ({ id, type: "circle", source: "towns", maxzoom: 9, paint: { "circle-radius": size(grow), "circle-blur": blur, "circle-color": "#ffdf9e", "circle-opacity": ["interpolate", ["linear"], ["zoom"], 6, glow, 9, 0], "circle-pitch-alignment": "map" } })));
  // The way: a gold line in a soft light. What is within reach: lines that cool with the minutes.
  const round = { "line-cap": "round", "line-join": "round" }, wide = (thin, thick) => ["interpolate", ["linear"], ["zoom"], 10, thin, 17, thick];
  layers.splice(layers.findIndex(l => l.type === "symbol"), 0,
    { id: "reach", type: "line", source: "reach", layout: round, paint: { "line-color": ["interpolate", ["linear"], ["get", "band"], 0, "#fff3d6", 2, "#f0d9a6", 4, "#62e5ff"], "line-width": wide(1.2, 5), "line-opacity": ["interpolate", ["linear"], ["get", "band"], 0, .95, 4, .6] } },
    { id: "way-glow", type: "line", source: "way", layout: round, paint: { "line-color": "#62e5ff", "line-width": wide(9, 26), "line-blur": 12, "line-opacity": .5 } },
    { id: "way-edge", type: "line", source: "way", layout: round, paint: { "line-color": "#04101e", "line-width": wide(5.5, 11) } },
    { id: "way", type: "line", source: "way", layout: round, paint: { "line-color": "#f6e3b4", "line-width": wide(3.2, 7) } });
  const none = { type: "geojson", data: { type: "FeatureCollection", features: [] } };
  return { version: 8, projection: { type: "globe" }, glyphs: `${home}fonts/{fontstack}/{range}.pbf`, sprite: `${home}sprites/dark`, layers,
    light: { anchor: "viewport", color: "#dbe8ff", intensity: .40, position: [1.3, 210, 34] },
    sky: { "sky-color": "#0a2358", "horizon-color": "#3a6fd0", "fog-color": "#0b1d48", "sky-horizon-blend": .7, "horizon-fog-blend": .6, "fog-ground-blend": .4, "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 7, 0] },
    sources: { map: { type: "vector", tiles: ["athena-map://{z}/{x}/{y}"], maxzoom: 15 }, way: none, reach: none, towns: { type: "geojson", data: { type: "Feature", geometry: { type: "MultiPoint", coordinates: lights }, properties: {} } } } };
}
