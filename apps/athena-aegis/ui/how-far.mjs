/**
 * HOW-FAR-1: the way between two cities, measured instead of remembered. Her
 * small model said Chicago to Denver is 2,200 miles and planned the whole trip
 * on it. The straight line is worked out from the city table on this device.
 * The road is an estimate from it, and is called one.
 */
import { RegExp } from "./kept-pattern.mjs";
import { citiesCalled, citiesIn, cityArticles, isState } from "./world-cities.mjs";
import { distanceKm } from "./world-place.mjs";

const MILE = 1.609344;
const SHORT = { nyc: "New York", ny: "New York", "new york city": "New York", la: "Los Angeles", sf: "San Francisco", "san fran": "San Francisco", vegas: "Las Vegas", philly: "Philadelphia", dc: "Washington", "washington dc": "Washington", nola: "New Orleans", slc: "Salt Lake City", "st louis": "Saint Louis", "new delhi": "Delhi" };
// Where one name is several cities and nothing in the message says which.
const ALWAYS = { london: "GB", vancouver: "CA" }, MEANT = { cambridge: "GB", "kansas city": "MO", columbus: "OH", valencia: "ES", cordoba: "ES", arlington: "TX", birmingham: "AL", alexandria: "EG", "saint petersburg": "RU" };
// Letters that are also words: "from Portland or Seattle", "from Boston in March".
const WORDS = /^(?:in|or|me|hi|ok|oh|la|de|co|id|ma|pa|al|ca|va|mi|mo|ks|sc|nd|de|as|so)$/;
const caps = name => name.replace(/(^|[ -])(\p{L})/gu, (all, gap, letter) => gap + letter.toUpperCase());

/** The city a run of words starts (or ends) with: { name, spots, words }, or null. */
function cityAt(words, back = false) {
  const list = words.split(" ").filter(Boolean);
  for (let n = Math.min(4, list.length); n > 0; n--) {
    const said = (back ? list.slice(-n) : list.slice(0, n)).join(" ").replace(/,$/, ""), full = SHORT[said];
    const spots = full ? citiesCalled(full, full === "Washington" ? "dc" : "") : /,/.test(said) ? [] : citiesCalled(said);
    if (spots.length) return { name: caps((full ?? said).toLowerCase()), spots, words: said };
    // "Austin, Texas", "Portland Maine". A town of that name in another state is the wrong one.
    for (const long of [2, 1]) {
      if (n <= long) continue;
      const parts = said.split(" "), state = parts.slice(-long).join(" "), city = parts.slice(0, -long).join(" "), comma = city.endsWith(","), name = city.replace(/,$/, "");
      if (!isState(state)) continue;
      const there = citiesCalled(SHORT[name] ?? name, state);
      if (there.length) return { name: caps((SHORT[name] ?? name).toLowerCase()), spots: there, words: said };
      if ((comma || !WORDS.test(state)) && citiesCalled(SHORT[name] ?? name).length) return null;
    }
  }
  return null;
}
const by = (spots, meant) => spots.find(spot => spot.code === meant || spot.region === meant) ?? null;
/** Which two of the spots are meant: first what is certain, then the one in the same country. */
function settle(one, other) {
  const sure = city => city.spots.length === 1 ? city.spots[0] : by(city.spots, ALWAYS[city.name.toLowerCase()]);
  let a = sure(one), b = sure(other);
  const near = (city, spot) => { const same = city.spots.filter(each => each.code === spot.code); return same.length === 1 ? same[0] : by(city.spots, MEANT[city.name.toLowerCase()]); };
  a ??= b && near(one, b); b ??= a && near(other, a);
  return [a ?? by(one.spots, MEANT[one.name.toLowerCase()]), b ?? by(other.spots, MEANT[other.name.toLowerCase()])];
}
const plain = text => String(text ?? "").replace(/[’']/g, "").replace(/[()"“”]/g, " ").replace(/\bst\. /gi, "st ").replace(/\bd\.c\.?/gi, "dc").replace(/\bl\.a\.?/gi, "la").toLowerCase().replace(/\s+/g, " ").trim();
/** Two cities the message goes between, or null. */
export function wayIn(text) {
  const said = plain(text), part = /[^.?!;:\n]*/;
  const find = (marks, but) => {
    for (const m of said.matchAll(new RegExp(`\\b(?:${marks}) `, "g"))) {
      const city = cityAt(part.exec(said.slice(m.index + m[0].length))[0]);
      if (city && city.name !== but?.name) return city;
    }
    return null;
  };
  let from = find("from|between|leaving|leave|starting in|apart are"), to = find("to|for|visit|visiting|reach", from) ?? (from && find("and|is", from));
  if (!from && to) for (const m of said.matchAll(/ (?:to|and) /g)) { const city = cityAt(said.slice(0, m.index).split(/[.?!;:]/).at(-1), true); if (city && city.name !== to.name) { from = city; break; } }
  if (!from || !to) return null;
  const [a, b] = settle(from, to);
  return a && b ? { from: { ...a, name: from.name }, to: { ...b, name: to.name }, words: [from.words, to.words] } : null;
}

// Cities a car can go between without a boat, as far as the table is sure of it.
const LANDS = [["US", "CA", "MX"], "PT ES FR BE NL LU DE CH AT IT CZ SK PL HU SI HR BA RS ME MK AL GR BG RO MD UA LT LV EE DK".split(" "), ["SE", "NO", "FI"], ["GB"], ["IE"], ["AU"], ["IN"], ["BR"], ["ZA"]];
const ISLAND = /^(?:honolulu|anchorage|palma|las palmas|santa cruz|palermo|catania|messina|cagliari|heraklion|belfast|hobart|launceston)\b/i;
const near = (value, step) => Math.round(value / step) * step;
const step = value => value < 20 ? 1 : value < 100 ? 5 : value < 600 ? 10 : 50;
const count = value => value.toLocaleString("en-US");
const span = (low, high, unit) => low === high ? `${count(low)} ${unit}` : `${count(low)} to ${count(high)} ${unit}`;
/** { miles, km, road, hours, flight } between the two; road and hours are null across water. */
export function measure({ from, to }) {
  const km = distanceKm(from, to), miles = km / MILE, us = [from, to].some(p => p.code === "US" || p.code === "GB");
  const drivable = !ISLAND.test(from.name) && !ISLAND.test(to.name) && km >= 8 && LANDS.some(land => land.includes(from.code) && land.includes(to.code));
  const unit = us ? "miles" : "km", line = us ? miles : km, low = line * 1.08, high = line * 1.3;
  // Open road for a long way; towns take their share of a short one.
  const speed = (us ? 1 : MILE) * (miles > 180 ? 65 : miles > 60 ? 56 : 40);
  const hours = [low / speed, high / speed];
  const time = hours[1] < 1.6 ? span(near(hours[0] * 60, 5), near(hours[1] * 60, 5), "minutes") : span(Math.max(1, Math.round(hours[0])), Math.round(hours[1]), Math.round(hours[1]) === 1 ? "hour" : "hours");
  const air = miles / 500 + 0.5;
  return {
    line: `${count(near(line, step(line)))} ${unit}`, other: us ? `${count(near(km, step(km)))} km` : `${count(near(miles, step(miles)))} miles`,
    road: drivable ? `${span(near(low, step(low)), near(high, step(high)), unit)}` : null, time: drivable ? time : null, hours: drivable ? hours : null,
    flight: miles > 120 ? `about ${air < 1.75 ? near(air * 60, 10) + " minutes" : near(air, 0.5) + " hours"}` : null,
  };
}
/** Larger cities near the straight line, in the order they come. Her model named stops two states off the way. */
function stopsOnTheWay({ from, to }) {
  const whole = distanceKm(from, to), land = LANDS.find(codes => codes.includes(from.code) && codes.includes(to.code));
  if (!land || whole < 300) return [];
  const least = Math.max(90, whole / 6), seen = [];
  const near = citiesIn(land).filter(p => !ISLAND.test(p.name)).map(p => ({ ...p, gone: distanceKm(from, p), left: distanceKm(p, to) }))
    // How far aside of the line it is: the height of the triangle.
    .map(p => { const half = (p.gone + p.left + whole) / 2; return { ...p, aside: 2 * Math.sqrt(Math.max(0, half * (half - p.gone) * (half - p.left) * (half - whole))) / whole }; })
    .filter(p => p.gone > least && p.left > least && p.gone + p.left < whole * 1.07 && p.aside < Math.min(110, Math.max(45, whole * .07))).sort((a, b) => a.aside - b.aside);
  for (const p of near) if (seen.length < 5 && seen.every(other => distanceKm(other, p) > least)) seen.push(p);
  return seen.sort((a, b) => a.gone - b.gone);
}
export const citiesOnTheWay = way => stopsOnTheWay(way).map(p => caps(p.name));
const TRAVEL = /\b(?:driv\w*|drove|road ?trip|roadtrip|car|bus|train|fly|flying|flights?|plane|travel\w*|trip|miles|kilomet(?:er|re)s|km|how far|far|distance|get to|getting to|moving)\b/;
const ASKED = /^(?:(?:so|and|ok|okay|hey|athena|please)[, ]+)*(?:how (?:far|long|many (?:miles|km|kilomet(?:er|re)s|hours))|whats the (?:\w+ )?(?:distance|drive|drive time|flight time)|what is the (?:\w+ )?(?:distance|drive|drive time|flight time)|(?:driving |flying )?distance|(?:drive|driving|flight) time)\b/;
const ONLY = /\b(?:so|and|ok|okay|hey|athena|please|how|far|long|many|miles|kms?|kilomet(?:er|re)s|hours?|minutes?|time|is|it|are|the|an?|away|apart|drive|driving|drives?|flight|fly|flying|flights|take|takes|does|do|would|will|did|i|we|to|from|between|by|car|plane|air|road|in|distance|about|roughly|approximately|what|whats|get|getting|there|trip|of|if|you|me|straight|line|direct|one|way|going|go|travel)\b/g;
const FLYING = /\b(?:fly|flying|flight|flights|plane|by air)\b/;

/** The whole answer to "how far is Denver from Chicago", or null when more is asked. */
export function howFar(text) {
  const said = plain(text);
  if (said.length > 120 || !ASKED.test(said)) return null;
  const way = wayIn(text);
  if (!way) return null;
  const rest = way.words.reduce((left, words) => left.replace(words, " "), said).replace(ONLY, " ").replace(/[^\p{L}\p{N}]/gu, "");
  if (rest) return null;
  return wayAnswer(way, FLYING.test(said));
}
/** What is said about the way between two cities. */
function wayAnswer(way, flying) {
  const m = measure(way), names = `${way.from.name} to ${way.to.name}`;
  const line = `${names} is about ${m.line} (${m.other}) in a straight line.`;
  if (flying) return m.flight ? `${line} A direct flight takes ${m.flight} in the air. Look at the airline's page for the real times.` : `${line} That is too short for a normal flight.`;
  if (!m.road) return `${line}${m.flight ? ` A direct flight takes ${m.flight} in the air.` : ""}`;
  return `${line} By road it is roughly ${m.road}, so about ${m.time} of driving without breaks. That is my estimate from the map. Mountains, water and traffic add to it, so check the route in a map app before you leave.`;
}

// MAP-TALK-1: "how far is Chicago", asked from where the owner is. Her model has no
// map and does not know the owner's town, so it gave a figure from nowhere.
const FROM_ME = "(?: from (?:here|me|us|home|where (?:i am|im|we are|i live|we live)|my (?:house|home|place|town|city|location|area)))?";
const BEFORE = "^(?:(?:so|and|ok|okay|hey|athena|please|tell me|do you know|can you tell me)[, ]+)*", GO = "(?:get|go|drive|fly|travel|make it)";
const FROM_HOME = [
  `how (?:far|many (?:miles|kms?|kilomet(?:er|re)s))(?: away)?(?: (?:is it|is|would it be|am i|are we))?(?: away)?${FROM_ME}(?: (?:to|from))?`,
  `how (?:long|many hours)(?: (?:is it|is the (?:drive|flight|trip|ride|road trip)|does it take|would it take|will it take))?(?: me| us)?${FROM_ME}(?: to ${GO})?${FROM_ME} to`,
  `(?:whats |what is )?(?:the )?(?:driving |flying )?(?:distance|drive|drive time|driving time|flight time)${FROM_ME} to`,
  `(?:how (?:do|can|could|would|should) (?:i|we) ${GO}|(?:whats |what is )?(?:the )?(?:best|fastest|quickest|shortest) way(?: to ${GO})?)${FROM_ME} to`,
  `(?:give me |get me |show me |i need |what are )?(?:the )?(?:driving )?(?:directions|route)(?: by car)?${FROM_ME} to`,
].map(form => new RegExp(`${BEFORE}${form} (.+)$`));
const AFTER = new RegExp(`,?(?:${FROM_ME.slice(0, -1)}| away| by (?:car|road|plane|air)| in (?:a|the|my) car| driving| flying| right now| please)$`);
/** A city the owner wants to get to from home, or null: { to, flying, how }. `how` is "way"
 *  for "how do I get to Denver" and "turns" for "directions to Denver", else "". */
export function parseFarRequest(text) {
  const said = plain(text).replace(/[?!.\s]+$/, ""); if (!said || said.length > 120) return null;
  for (const [at, form] of FROM_HOME.entries()) {
    let place = form.exec(said)?.[1]; if (!place) continue;
    while (AFTER.test(place)) place = place.replace(AFTER, "");
    const to = cityAt(place);
    if (to && to.words === place) return { to: { name: to.name, spots: to.spots }, flying: FLYING.test(said), how: ["", "", "", "way", "turns"][at] };
  }
  return null;
}
// Home on an island: its roads end at the sea.
const ISLES = /\b(?:hawai|alaska|puerto rico|guam|newfoundland|prince edward|tasmania|northern ireland|sicil|sardi|cr[eè]t|balear|canar|corsica|corse|madeira|azores|a[çc]ores)/i;
// Names people also use for a town the table does not hold, so the answer says which one was measured.
const TWINS = /^(?:portland|columbia|jackson|lexington|charleston|rochester|wilmington|albany|athens|bloomington|burlington|lafayette|fayetteville|greenville|peoria|concord|florence|charlotte|augusta|madison|lincoln|dover|naples|rome|venice|moscow|melbourne|toledo|syracuse)$/i;
/** The answer, measured from `home`: { name, region, code, lat, lon }, or null when it is not known. */
export function farFromHome({ to, flying, how }, home) {
  if (!home) return `I don't know which town you are in, so I can't measure it from there. Name both places, such as “how far is ${to.name} from ${to.name === "Boston" ? "Chicago" : "Boston"}”. Or say “weather”, set your city there, and I count from it.`;
  const away = spot => distanceKm(home, spot), sure = by(to.spots, ALWAYS[to.name.toLowerCase()]), spot = sure ?? to.spots.toSorted((a, b) => away(a) - away(b))[0];
  // Several cities of one name: the nearest, and which one it is.
  const name = (to.spots.length > 1 || TWINS.test(to.name)) && !sure ? cityArticles(to.name, spot)[1] ?? to.name : to.name, km = away(spot);
  if (km < 8) return `You are in ${name} already, as far as I know.`;
  // The nearest city of the table says which country this is, and whether a road can lead there.
  const close = citiesNear(home), code = /^[A-Z]{2}$/.test(home.code ?? "") ? home.code : close?.code ?? "";
  const m = measure({ from: { ...home, code: ISLES.test(home.region ?? "") || close && ISLAND.test(close.name) ? "" : code }, to: { ...spot, name: to.name } }), line = `${name} is about ${m.line} (${m.other}) from ${home.name} in a straight line.`, turns = how ? " My maps know the turns only inside the areas you keep in Maps, so use a map app for the way there." : "";
  if (flying) return m.flight ? `${line} A direct flight takes ${m.flight} in the air. Look at the airline's page for the real times.` : `${line} That is too short for a normal flight.`;
  if (!m.road) return `${line}${m.flight ? ` A direct flight takes ${m.flight} in the air.` : ""}`;
  return `${line} By road it is roughly ${m.road}, so about ${m.time} of driving without breaks.${how && m.flight ? ` A direct flight takes ${m.flight} in the air.` : ""}${turns || " That is my estimate. Mountains, water and traffic add to it, so check the route in a map app before you leave."}`;
}
// FAR-NEXT-1: what is asked next about a way she just measured. "And to Detroit?",
// "how long by plane", "what time would I get there if I leave at 3".
const LEAD = /^(?:(?:so|and|ok|okay|hey|athena|then|now|well|great|thanks|alright)[, ]+)*/, IT = "(?:(?:will|would|does|did|should|is|might) (?:that|it|this|the (?:drive|trip|flight|ride|way)) )?";
const BY = "(?: (?:by (?:car|road|plane|air)|(?:in|with) (?:a|the|my) (?:car|plane)|(?:if|when) (?:i|we) (?:drive|fly|drove|flew)|driving|flying|to (?:drive|fly)|to get there|there))*";
const HOW_LONG = new RegExp(`^(?:(?:about )?how (?:long|many hours) ${IT}(?:(?:the )?(?:drive|flight|trip|ride)|take|be)?(?: me| us)?${BY}|how long(?: is| will| would)?(?: the| that| it)?(?: drive| flight| trip| ride)?(?: be| take)?${BY}|(?:what|how) (?:about )?(?:if (?:i|we) )?(?:by (?:car|road|plane|air)|driving|flying|drive|fly)|by (?:car|road|plane|air)|(?:can|could) (?:i|we) (?:drive|fly)(?: there| that| it)?)$`);
const clock = minutes => { const at = ((Math.round(minutes / 5) * 5) % 1440 + 1440) % 1440, h = Math.floor(at / 60); return `${h % 12 || 12}:${String(at % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
/** @param way {from, to, flying} she measured last  @returns {{answer, way}|null} */
export function farNext(text, way, now = new Date()) {
  if (!way?.from || !way.to) return null; const said = plain(text).replace(/[?!.\s]+$/, "").replace(LEAD, "").replace(/ (?:please|instead|then)$/, ""); if (!said || said.length > 100) return null;
  const answer = (next, flying) => ({ answer: wayAnswer(next, flying), way: { ...next, flying } });
  const other = /^(?:(?:what|how) (?:about|if (?:i|we) (?:go|start|leave|drive|fly)) |how far (?:is it |is that )?|)(?:(to|from) )?(.+)$/.exec(said), city = other && cityAt(other[2]);
  // A bare "Paris" may be a new subject: it counts only with "and", "to" or "what about".
  if (city && city.words === other[2] && (other[1] || /^(?:what|how) /.test(said) || /^(?:(?:so|then|ok|okay)[, ]+)*and\b/.test(plain(text)))) {
    const away = other[1] === "from", kept = away ? way.to : way.from, [a, b] = settle({ name: kept.name, spots: [kept] }, city); if (!b || city.name === kept.name) return null;
    const there = { ...b, name: city.name }; return answer(away ? { from: there, to: way.to } : { from: way.from, to: there }, way.flying);
  }
  // "What about Houston to Austin": another way from end to end.
  const whole = /^(?:(?:what|how) about |from |and )?(.+ to .+)$/.exec(said), afresh = whole && !/\d/.test(said) && howFar(`how far is ${whole[1]}`) ? wayIn(`how far is ${whole[1]}`) : null; if (afresh) return answer({ from: afresh.from, to: afresh.to }, way.flying);
  if (/^how (?:far|many (?:miles|km|kilomet(?:er|re)s)) (?:is|was) (?:it|that)(?: again)?$/.test(said)) return answer(way, way.flying);
  if (HOW_LONG.test(said)) return answer(way, FLYING.test(said) || !!way.flying && !/\b(?:driv\w*|drove|car|road)\b/.test(said));
  const m = measure(way);
  if (/^(?:how (?:far|many (?:miles|km|kilomet(?:er|re)s)) (?:is (?:it|that)|would (?:it|that) be) )?(?:(?:there|here) and back|round ?trip)$|^(?:how (?:far|long) (?:is|would) (?:it|that)(?: be)?|and|what about) (?:there and back|the round ?trip|both ways)$/.test(said)) {
    if (!m.road) return null; const [low, high] = m.hours.map(hours => Math.max(1, Math.round(hours * 2))), miles = m.road.replace(/[\d,]+/g, figure => count(Number(figure.replace(/,/g, "")) * 2));
    return { answer: `There and back is roughly ${miles} by road, so about ${low === high ? low : `${low} to ${high}`} hours of driving without breaks. That is my estimate from the map.`, way };
  }
  // "How much gas is that at 25 mpg": from the road she named, so it is two figures.
  const mpg = /\b(\d{1,3}(?:\.\d)?) ?(?:mpg|miles (?:to the|a|per) gallon)\b/.exec(said), price = mpg && /(?<![\d.])(\d\.\d{1,3})(?![\d.])/.exec(said.replace(mpg[0], " "));
  if (mpg && Number(mpg[1]) && m.road && /miles$/.test(m.road) && /\b(?:gas|fuel|gallons?|cost|spend|need)\b/.test(said) && !/ to (?!the gallon|get|drive)/.test(said)) {
    const miles = m.road.match(/[\d,]+/g).map(figure => Number(figure.replace(/,/g, ""))), low = miles[0] / mpg[1], high = miles.at(-1) / mpg[1], money = value => `$${Math.round(value)}`;
    return { answer: `For roughly ${m.road} at ${mpg[1]} mpg you need about ${low.toFixed(0) === high.toFixed(0) ? low.toFixed(0) : `${low.toFixed(0)} to ${high.toFixed(0)}`} gallons one way.${price ? ` At $${Number(price[1]).toFixed(2)} a gallon that is ${money(low * price[1]) === money(high * price[1]) ? money(low * price[1]) : `${money(low * price[1])} to ${money(high * price[1])}`}.` : " Tell me what a gallon costs, such as “3.20 a gallon”, and I work out the money."}`, way: { ...way, mpg: mpg[1] } };
  }
  const gallon = way.mpg && /^(?:(?:and|at|its|it is|it|gas|is|costs?|what|if|how much|does|do|that|would|be) )*\$?(\d\.\d{1,3})(?: dollars)?(?: (?:a|per) gallon)?$/.exec(said); if (gallon) return farNext(`how much gas at ${way.mpg} mpg and ${gallon[1]} a gallon`, way, now);
  // "What if I leave at 3" and "if I leave at 3 when do I get there" ask the same.
  const starts = /^(?:what )?(?:if|when) ((?:i|we) (?:leave|left|start|go|drive off|set off|head out)(?: here| home)? .+?)(?:,? (?:what time|when) (?:would|will|do|could|can|should) (?:i|we) (?:get|be|arrive|make it)(?: there| to [a-z ]+)?)?$/.exec(said), asked = starts ? `when would i get there if ${starts[1]}` : said;
  const leave = /^(?:(?:what time|when) (?:would|will|do|could|can|should) (?:i|we) (?:get|be|arrive|make it)(?: there| to [a-z ]+?)?|(?:then )?(?:would|will) (?:i|we) (?:get|be) there by when) (?:if|when) (?:i|we) (?:leave|left|start|go|drive off|set off|head out)(?: here| home)? (?:(now|right now)|(?:at )?(noon|midnight|(\d{1,2})(?::([0-5]\d))? ?([ap]\.?m)?\.?)(?: in the (morning|afternoon|evening))?)$/.exec(asked);
  if (leave) {
    if (!m.hours) return { answer: "No road leads the whole way there, so I can't work out a time by car. For a flight, look at the airline's page for the real times.", way };
    const [, right, at, hour, minute = "0", half = "", part] = leave; let start = now.getHours() * 60 + now.getMinutes();
    if (!right) { const h = Number(hour); if (hour && (h > 23 || h === 0 && half)) return null; const late = /^p/.test(half) || /afternoon|evening/.test(part ?? "") || !half && !part && h < 7; start = at === "noon" ? 720 : at === "midnight" ? 0 : (h > 12 ? h : h % 12 + (late || !half && !part && h === 12 ? 12 : 0)) * 60 + Number(minute); }
    const [low, high] = m.hours.map(hours => start + hours * 60), days = Math.floor(low / 1440), far = Math.abs(way.from.lon - way.to.lon) > 6, first = clock(low), last = clock(high);
    return { answer: `If you leave ${way.from.name} at ${clock(start)}, you would be in ${way.to.name} ${first === last ? `around ${first}` : `between ${first} and ${last}`}${days ? days === 1 ? " the next day" : `, ${days} days later` : ""}, without breaks.${far ? ` That is by the clock in ${way.from.name}.` : ""} It is my estimate from the map, and traffic adds to it.`, way };
  }
  return null;
}
/** The way in an answer measured from home, for what is asked next. */
export function wayFromHome({ to, flying }, home) { if (!home) return null; const near = citiesNear(home), away = spot => distanceKm(home, spot), spot = by(to.spots, ALWAYS[to.name.toLowerCase()]) ?? to.spots.toSorted((a, b) => away(a) - away(b))[0]; return { from: { ...home, code: /^[A-Z]{2}$/.test(home.code ?? "") ? home.code : near?.code ?? "" }, to: { ...spot, name: to.name }, flying }; }
/** The city of the table a spot lies closest to, or null when none is within 700 km. */
function citiesNear(at) {
  const [best] = citiesIn().map(p => ({ ...p, km: distanceKm(at, p) })).sort((a, b) => a.km - b.km);
  return best?.km <= 700 ? best : null;
}
/** Goes to the model with a message about a trip between two cities, so it plans on real figures. */
export function withWayHint(messages, question) {
  const last = messages.at(-1);
  if (last?.role !== "user" || !TRAVEL.test(plain(question))) return messages;
  const way = wayIn(question);
  if (!way) return messages;
  const m = measure(way), on = stopsOnTheWay(way).map(p => { const time = measure({ from: way.from, to: p }).time; return `${caps(p.name)}${time ? ` (${time} from ${way.from.name})` : ""}`; });
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(Measured on a map: ${way.from.name} to ${way.to.name} is about ${m.line} in a straight line${m.road ? `, roughly ${m.road} by road and ${m.time} of driving without breaks` : `, with no road all the way`}${m.flight ? `. A direct flight is ${m.flight} in the air` : ""}. ${m.road && on.length > 1 ? `Cities near that line, in order: ${on.join(", ")}. ` : ""}Use these figures, and there is no need to look them up.)` }];
}
