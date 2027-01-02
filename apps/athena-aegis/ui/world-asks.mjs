// WORLD-ASK-1: World's own layers, asked for in plain words.
//
// "Show undersea cables", "what planes are over Chicago", "where are the
// northern lights" and "is it safe to go to Japan" were all sent to the model,
// which cannot open them. Here is what counts as such an ask, and what she
// says about a layer.
//
// Pure module: no DOM, no network. Every sentence is made from the layer's own
// data and names its source; no model writes it.
import { RegExp } from "./kept-pattern.mjs";
import { isPlace } from "./where-to.mjs";
import { citiesCalled, knownCity, titled, townInState } from "./world-cities.mjs";
import { nearestLine } from "./world-lines.mjs";
import { distanceKm, kilometres } from "./world-place.mjs";
import { countryCalled, countryNamed, spokenCountry } from "./world-places.mjs";
import { regionCalled } from "./world-waters.mjs";

/** The owner's own place: where that is, the app knows and the sentence doesn't. */
export const HERE = "@here";

const LEAD = /^(?:(?:hey |hi |ok |okay )?athena[, ]+)?(?:please )?(?:(?:can|could|would|will) you (?:please )?)?(?=show|find|tell|pull|bring|turn|open|display|point|map|let|give|look)|^(?:i(?:'d| would)? (?:want|like|love) to|let's|let us) (?=see )/i;
const SEA = "(?:sea|ocean|oceans|water|atlantic|pacific|atlantic ocean|pacific ocean|sea ?bed|sea floor|ocean floor)";
const SKY = "(?:planes?|air ?planes?|aeroplanes?|aircrafts?|jets?|flights?)";
const THINGS = [
  ["cables", `(?:undersea|under ?sea|submarine|underwater|sub-?sea|deep[- ]sea|ocean) (?:(?:internet|phone|telephone|data|fib(?:er|re)(?:[- ]optic)?|communications?|telecom) )*cables?|(?:internet|phone|data|fib(?:er|re)(?:[- ]optic)?) cables? (?:that (?:are|run|lie|go) )?(?:under|in|on|across|along|at the bottom of) the (?:bottom of the )?${SEA}|cables? (?:under|on the bottom of|at the bottom of) the ${SEA}`],
  ["pipelines", "(?:(?:natural )?gas|hydrogen|oil(?: and gas)?|gas and oil|fuel|energy)? ?pipelines"],
  ["military", `(?:military|army|air force|navy) ${SKY}`],
  ["aircraft", `(?:live |passenger |commercial |private )*${SKY}`],
  ["starlink", "(?:starlink|space ?x)(?: satellites?)?|satellites"],
  ["aurora", "(?:the )?(?:northern|southern) lights(?: forecast)?|(?:the )?aurora(?: borealis| australis| forecast)*"],
  ["gps", "gps (?:jamming|trouble|problems?|interference|spoofing|outages?)"],
  ["hotspots", "(?:wild ?|forest )?fires? (?:seen |detected |visible )?from (?:space|satellites?|orbit)|fire hot ?spots"],
  ["disasters", "(?:natural )?disasters?(?: alerts?)?"],
  ["clouds", "(?:live |real )clouds|clouds from (?:space|satellites?)|(?:global |world )cloud cover"],
];
const ASK = "(?:show(?: me| us)?|let me see|see|display|turn on|pull up|bring up|find(?: me)?|look at|point out|map|open|where(?:'s| is| are)|where (?:can|could|do) (?:i|we|you) (?:see|watch|find)|(?:can|could|will|may|might) (?:i|we|you) (?:be able to )?(?:see|watch)|(?:what|which)(?: kind of)?|how many|(?:are|is) there|any|(?:is|are))";
const FEW = "(?:(?:the|any|some|all|all the|all of the|live|current|currently|active|real|world's|worlds|a map of|the map of|map of|big|major|recent|ongoing|global) )*";
const SAID = "(?:(?:that |which )?(?:are|is|be|there|they)|right now|now|today|tonight|this evening|currently|at the moment|at this moment|live|flying|flying around|happening|going on|visible|out|active|jammed|orbiting|in orbit|up there|up|in the (?:air|sky|world)|in the sky|around the (?:world|globe|earth)|across the (?:world|globe)|all over the world|worldwide|on earth|in space|on (?:the|your|a) (?:globe|map|world map|world|earth)|please|for me)";
const NEAR = "(?:near|nearby|around|over|above|in|off|by|close to|across|at|from|to|landing in|(?:that )?land in|(?:that )?reach|run through|(?:that )?run through|connected to|connecting to|going to|under|inside|within|for|flying over|passing over|overhead in)";
const MINE = /^(?:me|us|here|my (?:house|home|place|city|town|area|location|head|roof|country|state)|our (?:house|home|town|city)|where i (?:am|live)|this (?:area|place|town|city))$/i;
const PATTERNS = THINGS.map(([layer, noun]) => [layer, new RegExp(`^(?:${ASK} )?${FEW}(?<thing>${noun})(?<rest>(?: .+)?)$`, "i")]);
const OVERHEAD = /^(?: (?:nearby|overhead|close by|around here|near here|above|above here|over here))$/i;
const trail = new RegExp(`(?:^| )${SAID}$`, "i"), head = new RegExp(`^ ${SAID}(?= |$)`, "i");

/** What is left after "right now", "in the sky" and the like: "" or " over Chicago". */
function bare(rest) {
  let text = rest;
  for (let i = 0; i < 6 && head.test(text); i++) text = text.replace(head, "");
  for (let i = 0; i < 6 && trail.test(text); i++) text = text.replace(trail, "");
  return text;
}
/** Is this a place the app knows, or a town with its state? */
const known = name => isPlace(name, true) || !!countryCalled(name) || !!regionCalled(name) || !!townInState(name);

/**
 * "Show me the undersea cables near Japan" as { action: "layer", layer, on, near },
 * or null. `loose` believes any place name, for words typed into World itself.
 */
export function parseLayerAsk(text, { loose = false } = {}) {
  const ask = String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/[\s?.!]+$/, "").replace(/\s+/g, " ").replace(LEAD, "");
  if (!ask || ask.length > 110 || /\b(?:my|our) (?!house|home|place|city|town|area|location|head|roof|country|state)/i.test(ask) || /\bhow (?:do|does|did|to)\b|\bwhy\b/i.test(ask)) return null;
  // "Where is GPS being jammed?"
  if (/^where(?:'s| is) (?:the )?gps (?:being )?(?:jammed|blocked|spoofed|not working|down)(?: (?:right now|now|today))?$/i.test(ask)) return { action: "layer", layer: "gps", on: true };
  for (const [layer, pattern] of PATTERNS) {
    const hit = pattern.exec(ask);
    if (!hit) continue;
    const { thing, rest } = hit.groups, asked = ask.slice(0, ask.length - thing.length - rest.length).trim(), over = bare(rest);
    let near = "";
    if (OVERHEAD.test(over)) near = HERE;
    else if (over) {
      const spot = new RegExp(`^ (?:${NEAR} )+(?:the )?(?:middle of |coast of |city of |state of )?(.{2,40})$`, "i").exec(over), name = spot?.[1].replace(/ (?:area|region|coast)$/i, "");
      if (!name) return null;
      if (MINE.test(name)) near = HERE;
      // A small town is in no table here, but "over Fairbanks" can only be a place; World looks it up.
      else if (loose || known(name) || /^\p{Lu}/u.test(name) && (layer === "aurora" || /^(?:aircraft|military)$/.test(layer) && / (?:over|above|near) /i.test(over))) near = countryCalled(name) ? name : titled(name);
      else return null;
      // "Flights to Paris" are for sale; "flights over Paris" are in the sky.
      if (/^(?:aircraft|military)$/.test(layer) && / (?:to|from|for|going to|connecting to) /i.test(over) && !/\b(?:over|above|near)\b/i.test(over)) return null;
      if (layer === "aircraft" && /flights?$/i.test(thing) && / (?:in|at|by) /i.test(over)) return null;
    }
    // A name by itself is no request, and "is the aurora" no question.
    if (!asked && !near && !loose) return null;
    if (/^(?:is|are)$/i.test(asked.replace(/ (?:the|any|all)$/i, "")) && !/visible|out|active|near|over|in /i.test(rest) && layer !== "disasters") return null;
    // "Find me flights", "what jets", "any aircraft": only with the sky or a place named.
    if (layer === "aircraft" && !near && !loose && (!/\b(?:flying|air|sky|live|up there|globe|map|world)\b/i.test(`${ask.slice(asked.length)}`) || /^(?:tell|find)/i.test(asked))) return null;
    // "Is the plane in the air", "how many satellites are there" and the town of Aurora belong to her model.
    if (!loose && (layer === "aircraft" && !near && /^(?:is|are)\b(?! there)/i.test(asked) || layer === "starlink" && !/star|space/i.test(thing) && /^how many/i.test(asked) || /^aurora$/i.test(thing) && !/\bthe$/i.test(asked))) return null;
    // "Can I see the northern lights tonight?" is about where the owner is.
    if (layer === "aurora" && !near && /^(?:can|could|will|may|might|is|are) /i.test(`${asked} `) && !/there|world|globe/i.test(asked + rest)) near = HERE;
    return { action: "layer", layer, on: true, ...(near ? { near } : {}), ...(layer === "pipelines" && /\boil\b/i.test(thing) ? { oil: true } : {}), ...(layer === "aurora" && /southern|australis/i.test(thing) ? { south: true } : {}), ...(layer === "starlink" && !/star|space/i.test(thing) ? { all: true } : {}) };
  }
  return null;
}

const TRAVEL = "(?:to (?:visit|travel to|go to|be in)|for (?:tourists?|travell?ers?|americans|visitors|families|women|a (?:trip|vacation|holiday))|to (?:visit|travel)|right now|now|today|these days|at the moment|this year)";
const SAFE = [
  new RegExp(`^how (?:safe|dangerous|stable|unstable) is (?:it (?:in|to (?:go|travel|fly) to|to (?:visit|be in)) )?(.{2,40}?)(?: ${TRAVEL})*$`, "i"),
  new RegExp(`^is it (?:still |really |actually )?(?:safe|dangerous|ok|okay)(?: for (?:tourists?|americans|us|me|women|families))? (?:to (?:go|travel|fly) to|to (?:visit|be in|go on (?:vacation|holiday) (?:in|to))|(?:travell?ing|going) to|in) (.{2,40}?)(?: ${TRAVEL})*$`, "i"),
  new RegExp(`^(?:what(?:'s| is| are) |show(?: me)? |give me |tell me |(?:is|are) there )?(?:the |a |any )?(?:travel (?:advice|advisor(?:y|ies)|warnings?|safety)|safety)(?: level)? (?:for|in|about|on|to) (.{2,40}?)(?: ${TRAVEL})*$`, "i"),
];
const IS_SAFE = new RegExp(`^is (.{2,40}?) (?:a )?(?:safe|dangerous|stable)(?: (?:country|place))?((?: ${TRAVEL})*)$`, "i");
const MOST = /^(?:(?:show(?: me)?|tell me|what are|what(?:'s| is)|which are|list) )?(?:the )?(?:(?:world's )?(most dangerous|least safe|safest|most safe) (?:countries|places|country)(?: (?:in the world|on earth|to (?:visit|travel to|go to|travel)|for (?:tourists?|travell?ers?)|right now|now|today))*|(?:dangerous|unsafe) countries(?: right now| now| today)?)$/i;
const WHICH = /^(?:which|what) (?:countries|places) (?:are|is) (?:the |not |un)?(?:(most dangerous|least safe|safest|most safe|dangerous|unsafe|safe)|to avoid)(?: (?:to (?:visit|travel to|go to|travel)|right now|now|today|for (?:tourists?|travell?ers?)))*$/i;
const AVOID = /^(?:where|which countries|what countries) (?:is it (?:not safe|unsafe|dangerous) to (?:go|travel|visit)|should (?:i|we) (?:not|avoid) (?:go|travel|visit|travell?ing(?: to)?|going to|visiting)(?: to)?|(?:should|can) (?:i|we)(?:n't| not) (?:go|travel|visit)(?: to)?)(?: right now| now)?$/i;
const NOTICES = /^(?:show(?: me)? |what are |are there |open )?(?:the |any |all )*(?:travel (?:advice|advisories|warnings)|country safety)(?: map)?(?: right now| now| today)?$/i;
// Names that are also a bird, a cup, a person or a US state: only a trip makes them a country.
const TWO_WAYS = /^(?:turkey|china|guinea|jersey|[Cc]had|[Jj]ordan|[Gg]eorgia)$/;
const countryOf = code => { try { return countryNamed(new Intl.DisplayNames("en", { type: "region" }).of(code)); } catch { return null; } };
/** A country, or the country a well-known city abroad is in: { country, town }. */
function landOf(name) {
  const country = countryCalled(name);
  if (country) return { country };
  const all = citiesCalled(name), codes = new Set(all.map(p => p.code)), city = codes.size === 1 && !codes.has("US") ? all[0] : codes.size && knownCity(name) ? all.find(p => p.lat === knownCity(name).lat) : null;
  const land = city && city.code !== "US" ? countryOf(city.code) : null;
  return land ? { country: land, town: titled(name) } : null;
}
/** "Is it safe to go to Cancun?" as { action: "safety", country, town }, or
 *  { action: "layer", layer: "safety" } for the whole map, or null. */
export function parseSafetyAsk(text, { loose = false } = {}) {
  const ask = String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/[\s?.!]+$/, "").replace(/\s+/g, " ").replace(LEAD, "");
  if (!ask || ask.length > 110) return null;
  const most = MOST.exec(ask) ?? WHICH.exec(ask);
  if (most || AVOID.test(ask) || NOTICES.test(ask)) return { action: "layer", layer: "safety", on: true, ...(/^(?:safest|most safe|safe)$/i.test(most?.[1] ?? "") ? { pick: "safest" } : {}) };
  const trip = SAFE.map(pattern => pattern.exec(ask)).find(Boolean), plain = trip ? null : IS_SAFE.exec(ask), name = (trip ?? plain)?.[1].replace(/^the /i, "");
  const land = name && landOf(name);
  if (!land) return null;
  // The State Department writes nothing about its own country, and Georgia is also a state.
  if (!loose && (land.country === "United States of America" || /^georgia$/i.test(name) && !/\bcountry\b/i.test(ask))) return null;
  if (!loose && TWO_WAYS.test(name) && !/travel|\bgo\b|visit|fly|trip|vacation|holiday/i.test(ask)) return null;
  return { action: "safety", country: land.country, ...(land.town ? { town: land.town } : {}) };
}

// ── What she says ────────────────────────────────────────────────────
const whole = n => Math.round(n).toLocaleString("en-US");
const listed = names => new Intl.ListFormat("en").format(names);
const sameLand = (a, b) => (countryNamed(a) ?? a) === (countryNamed(b) ?? b);
const theLand = country => spokenCountry(country);
const plainName = country => spokenCountry(country).replace(/^the /, "");
export const NEAR_LINE = 3, SKY_KM = 460, MILITARY_KM = 800, FIRE_KM = 300;

/** The lines that touch a place, longest first. */
export function linesNear(items, spot) {
  const touch = spot.whole ? e => (e.lands ?? []).some(land => sameLand(land, spot.country)) : e => nearestLine([e], spot.lon, spot.lat, NEAR_LINE) !== null;
  return items.filter(touch).sort((a, b) => b.km - a.km);
}
/** Distances to a country or a state are counted from its middle, and she says so. */
const middle = spot => (spot.whole || spot.wide ? `the middle of ${spot.name}` : spot.name);
const count = n => (n === 1 ? "one" : whole(n));
const joins = (e, cables) => {
  const lands = (e.lands ?? []).map(land => theLand(countryNamed(land) ?? land));
  return lands.length === 2 ? `, between ${lands[0]} and ${lands[1]}` : lands.length > 2 ? `, ${cables ? "landing in" : "through"} ${lands.length} countries` : "";
};
function lines(layer, items, spot, { oil }) {
  const cables = layer === "cables", kind = cables ? "undersea cable" : "gas or hydrogen pipeline", many = cables ? "undersea cables" : "gas and hydrogen pipelines";
  const gap = cables ? "Many of the world's cables are missing from this map." : oil ? "I have no free source for oil pipelines, so those are not here." : "Oil pipelines are not on this map.";
  const from = cables ? "OpenStreetMap" : "Global Energy Monitor", where = !spot ? "" : spot.whole ? `${cables ? "landing in" : "running through"} ${spot.name}` : `passing near ${middle(spot)}`;
  const list = spot ? linesNear(items, spot) : [...items].sort((a, b) => b.km - a.km), top = list[0];
  if (!top) return { list, words: `${from} has no ${kind} ${where}. ${gap}` };
  const more = list.slice(1, 4).map(e => e.title), longest = `${top.title}, ${whole(top.km)} kilometres${joins(top, cables)}`;
  if (!spot) return { list: [], words: `These are ${whole(list.length)} ${many} from ${from}, about ${whole(Math.round(list.reduce((sum, e) => sum + e.km, 0) / 1000) * 1000)} kilometres in all. The longest is ${longest}. ${gap} Press a line to learn about it.` };
  return { list, words: `${from} has ${count(list.length)} ${list.length === 1 ? kind : many} ${where}. ${list.length === 1 ? "It is" : "The longest is"} ${longest}.${more.length ? ` Others: ${listed(more)}.` : ""} ${gap}` };
}
const away = (items, spot) => items.map(e => ({ e, km: distanceKm(spot, e) })).sort((a, b) => a.km - b.km);
const height = e => (/ft$/.test(e.facts[0] ?? "") ? `, at ${e.facts[0].replace(/ ft$/, " feet")}` : "");
const craft = ({ e, km }) => `${e.title}${height(e)}, ${kilometres(km)} kilometres away`;
function sky(items, spot) {
  const all = away(items, spot).filter(({ km }) => km <= SKY_KM), up = all.filter(({ e }) => e.facts[0] !== "On the ground"), close = up.filter(({ km }) => km <= 100), here = middle(spot);
  if (!up.length) return { list: [], words: `No aircraft in the air is reporting within ${SKY_KM} kilometres of ${here} right now. Not every place has a receiver that hears them.` };
  return { list: up.map(({ e }) => e), words: `adsb.lol hears ${count(up.length)} aircraft in the air within ${SKY_KM} kilometres of ${here} right now${close.length && close.length < up.length ? `, ${count(close.length)} of them within 100` : ""}. The nearest is ${craft(up[0])}. Press one to follow it.` };
}
function military(items, spot) {
  const list = spot ? away(items, spot).filter(({ km }) => km <= MILITARY_KM) : [], n = spot ? list.length : items.length;
  return { list: list.map(({ e }) => e), words: `adsb.lol hears ${n ? count(n) : "no"} military aircraft ${spot ? `within ${MILITARY_KM} kilometres of ${middle(spot)}` : "in the world"} right now.${list.length ? ` The nearest is ${craft(list[0])}.` : ""} Many fly without saying where they are, so this is never all of them.` };
}
/** NOAA's chances, 5 percent and up, for each degree: [lon 0 to 359, lat, percent]. */
function aurora({ cells = [] } = {}, spot, { south, inside, over }) {
  const at = cells.map(([lon, lat, chance]) => ({ lon: lon > 180 ? lon - 360 : lon, lat, chance })), best = list => list.reduce((top, c) => (c.chance > (top?.chance ?? 0) ? c : top), null);
  const down = spot && !spot.whole ? spot.lat < 0 : !!south || !!spot && spot.lat < 0, name = down ? "southern lights" : "northern lights", half = at.filter(c => c.lat < 0 === down), dark = "You also need a dark, clear sky.";
  const top = best(half);
  if (!spot) return { point: top, words: top ? `NOAA's forecast for the next hour or so gives the ${name} their best chance ${over(top)}, ${top.chance} percent. ${dark} The green glow on the globe shows where.` : `NOAA's forecast shows no real chance of the ${name} anywhere in the next hour or so.` };
  const here = best(spot.whole ? half.filter(inside) : half.filter(c => distanceKm(spot, c) < 160));
  if (here) return { point: { lat: here.lat, lon: here.lon }, words: `NOAA gives the ${name} up to a ${here.chance} percent chance ${spot.whole ? `somewhere over ${spot.name}` : `over ${middle(spot)}`} in the next hour or so. ${dark}` };
  const next = half.filter(c => c.chance >= 20).map(c => ({ c, km: distanceKm(spot, c) })).sort((a, b) => a.km - b.km)[0];
  return { point: spot, words: `NOAA sees almost no chance of the ${name} over ${spot.whole ? spot.name : middle(spot)} in the next hour or so.${next ? ` The nearest fair chance is ${whole(next.km / 10) === "0" ? kilometres(next.km) : whole(Math.round(next.km / 10) * 10)} kilometres away, ${over(next.c)}.${next.km < 1000 ? " Strong ones can still show low in the sky from there." : ""}` : ""} The forecast changes through the night, so ask me again later.` };
}
function fires(items, spot, { inside, over }) {
  const from = "NASA's satellites", not = "Most are fires. Volcanoes, gas flares and hot factories look the same.";
  const list = spot ? items.filter(e => (spot.whole ? inside(e) : distanceKm(spot, e) <= FIRE_KM)) : items, where = !spot ? "around the world" : spot.whole ? `in ${spot.name}` : `within ${FIRE_KM} kilometres of ${middle(spot)}`;
  if (!list.length) return { list, words: `${from} saw no strong heat ${where} in the past day. Clouds and smoke can hide a fire.` };
  const top = list.reduce((a, b) => (b.power > a.power ? b : a));
  return { list: [top], words: `${from} saw strong heat in ${count(list.length)} ${list.length === 1 ? "spot" : "spots"} ${where} in the past day. The strongest is ${spot ? "" : `${over(top)}, `}giving off ${whole(Math.max(1, top.power))} megawatts. ${not}` };
}
function countries(items, { pick }) {
  const at = level => items.filter(e => e.level === level), no = at(4), wary = at(3), fine = at(1).filter(e => Number.isFinite(e.score)).sort((a, b) => b.score - a.score);
  if (![1, 2, 3, 4].some(level => at(level).length)) return { list: [], words: "I could not read the US State Department's travel advice just now." };
  if (pick === "safest") return { list: [], words: `The US State Department has ${whole(at(1).length)} countries at level 1, its safest, shown in green.${fine.length ? ` The World Bank finds these the most stable of them: ${listed(fine.slice(0, 5).map(e => e.title))}.` : ""} Press a country for the details.` };
  const names = no.map(e => e.title).sort((a, b) => a.localeCompare(b, "en"));
  return { list: [], words: `The US State Department says not to travel to ${whole(no.length)} ${no.length === 1 ? "country" : "countries"}, shown in red${names.length ? `: ${listed(names)}` : ""}. For the ${whole(wary.length)} in orange it says to think again. Press a country for the reasons.` };
}
function disasters(items, spot, { inside }) {
  const strong = { Red: 0, Orange: 1 }, near = spot ? items.filter(e => (spot.whole ? inside(e) || (e.country ?? "").includes(plainName(spot.country)) : distanceKm(spot, e) <= 1000)) : items;
  const list = near.filter(e => e.alert in strong).sort((a, b) => strong[a.alert] - strong[b.alert] || b.time - a.time), where = !spot ? "" : spot.whole ? ` in ${spot.name}` : ` within 1,000 kilometres of ${middle(spot)}`;
  if (!list.length) return { list, words: `The disaster alert system GDACS has no red or orange alert${where} right now.${near.length ? ` It lists ${count(near.length)} smaller ${near.length === 1 ? "event" : "events"}, in green.` : ""}` };
  return { list, words: `The disaster alert system GDACS has ${count(list.length)} serious ${list.length === 1 ? "alert" : "alerts"}${where} right now. ${list.slice(0, 4).map(e => `${e.alert}: ${e.title}.`).join(" ")}${list.length > 4 ? ` ${whole(list.length - 4)} more ${list.length === 5 ? "is" : "are"} on the globe.` : ""}` };
}
function gps(items, spot, { over }) {
  const list = [...items].sort((a, b) => b.weight - a.weight), not = "Jamming is one possible cause, not proof.", where = spot ? ` near ${spot.name}` : "";
  const near = spot ? list.filter(e => distanceKm(spot, e) <= 700) : list;
  return near.length ? { list: near, words: `In ${count(near.length)} ${near.length === 1 ? "area" : "areas"}${where} several aircraft report poor GPS. The first is ${over(near[0])}, where ${near[0].title.replace(/ report poor GPS$/, "")} do. ${not}` }
    : { list: [], words: `No area${where} stands out right now: the aircraft I can hear report good GPS.${spot ? "" : " I hear those near the middle of the view and military ones. Name a place to check there."}` };
}

/** Layers she can put into words. The rest only switch on. */
export const TOLD = new Set(["cables", "pipelines", "aircraft", "military", "starlink", "aurora", "hotspots", "safety", "disasters", "gps", "clouds"]);
/**
 * What one layer shows, from its own data.
 * @param spot { name, lat, lon, whole, wide, country }: `whole` a country, `wide` a state or a sea; or null for the whole world
 * @param inside is this point in the spot's country?
 * @param over "over Canada", for a point
 * @returns { words, list, point }: what is worth going to first, if anything
 */
export function layerScript(plan, { items = [], raw = null, spot = null, inside = () => false, over = () => "", ago = "" }) {
  const ways = { ...plan, inside, over };
  if (plan.layer === "cables" || plan.layer === "pipelines") return lines(plan.layer, items, spot, ways);
  if (plan.layer === "aircraft") return sky(items, spot);
  if (plan.layer === "military") return military(items, spot);
  if (plan.layer === "aurora") return aurora(raw ?? {}, spot, ways);
  if (plan.layer === "hotspots") return fires(items, spot, ways);
  if (plan.layer === "safety") return countries(items, plan);
  if (plan.layer === "disasters") return disasters(items, spot, ways);
  if (plan.layer === "gps") return gps(items, spot, ways);
  if (plan.layer === "clouds") return { words: `These are the clouds NOAA's weather satellites saw ${ago}. A new picture comes every hour.` };
  return { words: `These are ${whole(raw?.length ?? 0)} Starlink satellites, where their orbits put them now${plan.all ? ". They are the largest group up there; of the others I show only the space stations" : ""}. The orbits are from CelesTrak. Press one to follow it.` };
}
