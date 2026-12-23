/**
 * HOW-FAR-1: the way between two cities, measured instead of remembered. Her
 * small model said Chicago to Denver is 2,200 miles and planned the whole trip
 * on it. The straight line is worked out from the city table on this device.
 * The road is an estimate from it, and is called one.
 */
import { citiesCalled, citiesIn, isState } from "./world-cities.mjs";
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
    road: drivable ? `${span(near(low, step(low)), near(high, step(high)), unit)}` : null, time: drivable ? time : null,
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
  const m = measure(way), flying = FLYING.test(said), names = `${way.from.name} to ${way.to.name}`;
  const line = `${names} is about ${m.line} (${m.other}) in a straight line.`;
  if (flying) return m.flight ? `${line} A direct flight takes ${m.flight} in the air. Look at the airline's page for the real times.` : `${line} That is too short for a normal flight.`;
  if (!m.road) return `${line}${m.flight ? ` A direct flight takes ${m.flight} in the air.` : ""}`;
  return `${line} By road it is roughly ${m.road}, so about ${m.time} of driving without breaks. That is my estimate from the map. Mountains, water and traffic add to it, so check the route in a map app before you leave.`;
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
