/**
 * WORLD-TALK-1: what is said about the globe after something was shown on it.
 * "What time is it there", "any big ones today", "was anyone hurt", "the second
 * one", "what about Egypt": each of these went to her small model, which saw a
 * list of headlines and not the card the owner was looking at.
 *
 * Pure. `c` is what World has in front of it:
 *   chosen   the thing on the card, when it is not a place
 *   place    the last place shown: { title, name, country, whole, point, lat, lon, about, weather, nearby, news }
 *   list     what she listed last, in the order she said it; `at` is where in it the card is
 *   told     what that list or answer was: { kind, plan }
 *   safe     the countries whose travel advice was read, newest last
 *   items    layer => its entries, [] when it is off
 *   on       ids of the layers that are on; `label(id)` names one
 *   home     where the owner is, or null
 *   over     point => "over France"
 *   within   (item, place) => whether it lies there
 *   briefing, held, now, was (the last thing she said)
 * It answers with { say, title, pick } (words, and a card to show), { plan } for
 * World's own commands, { do, … } for what needs the globe or a source, or null.
 */
import { RegExp, kept } from "./kept-pattern.mjs";
import { DAY, ago } from "./world-feeds.mjs";
import { HERE } from "./world-asks.mjs";
import { parseWorldCommand, spokenPlace } from "./world-brief.mjs";
import { capitalOf } from "./flash-facts.mjs";
import { countryCalled, spokenCountry } from "./world-places.mjs";
import { citiesCalled, titled, townInState } from "./world-cities.mjs";
import { regionCalled } from "./world-waters.mjs";
import { distanceKm, kilometres } from "./world-place.mjs";

const HOUR = 3_600_000;
const finite = Number.isFinite, whole = n => Math.round(n).toLocaleString("en-US");
const round = value => whole(value < 100 ? Math.round(value / 5) * 5 : value < 600 ? Math.round(value / 10) * 10 : Math.round(value / 50) * 50);
const upper = text => text.replace(/^\p{Ll}/u, letter => letter.toUpperCase());
const listed = names => new Intl.ListFormat("en").format(names);
const stop = text => (/[.!?…]$/.test(text) ? text : `${text}.`);
const WAYS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
export const compassWay = degrees => WAYS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];

/** Without the words around an order: "ok can you show me planes over Paris instead please". */
export function plainOrder(text) {
  let said = String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/[\s?.!,]+$/, "").replace(/\s+/g, " ").replace(/\b(what|where|how|who|when|that|there)s\b/gi, "$1's");
  said = said.replace(/^(?:(?:ok(?:ay)?|so|and|well|um+|uh+|now|then|hey|hi|alright|cool|great|nice|wow|hmm+|yes|yeah|no(?! more))[, ]+|(?:hey )?athena[, ]+|please |(?:can|could|would|will) you (?:please )?(?:just )?|i (?:want|would like|'d like) (?:you )?to (?=see |go |show )|i'd like to (?=see |go )|let's |just )+(?=\S)/i, "");
  for (let was = ""; was !== said;) { was = said; said = said.replace(/,? (?:please|instead|too|as well|for me|athena|thanks|thank you|though|again|real quick|on (?:the|your) (?:globe|map|world|earth))$/i, ""); }
  return said;
}

/** A place the app itself knows, as it is said: "Egypt", "Paris, Texas", "Tuscany". */
export function placeSaid(name) {
  const plain = String(name ?? "").trim().replace(/^(?:in|near|at|over|around|for|to|by) /i, "").replace(/^the (?!netherlands|philippines|bahamas|gambia|hague|bronx)/i, "");
  if (!/^[\p{L}][\p{L} .,'-]{1,38}$/u.test(plain)) return "";
  if (/^(?:us|me|it|here|there|home|that|this|them|sale)$/.test(plain)) return "";
  if (countryCalled(plain)) return plain;
  return regionCalled(plain) || townInState(plain) || citiesCalled(plain).length ? titled(plain) : "";
}

const NUMBER = { first: 0, "1st": 0, second: 1, "2nd": 1, third: 2, "3rd": 2, fourth: 3, "4th": 3, fifth: 4, "5th": 4, sixth: 5, "6th": 5, one: 0, two: 1, three: 2, four: 3, five: 4, six: 5, 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5 };
const THING = "(?:one|story|stories|item|headline|article|news|event|quake|earthquake|storm|fire|wildfire|volcano|flood|game|match|plane|stop)";
const ORDINAL = new RegExp(`^(?:(?:tell me|i want to hear|say) (?:a bit |some |a little )?(?:more )?about |what (?:about|was|is|happened (?:in|with)) |what's |how about |go (?:back )?to |take me to |show me |show |open |read (?:me )?|where (?:is|was) |more (?:about|on) )?(?:the |number |no\\.? )?(first|second|third|fourth|fifth|sixth|last|1st|2nd|3rd|4th|5th|6th|[1-6]|one|two|three|four|five|six)(?: ${THING})?(?: (?:again|you said|you mentioned|on the list|there))?$`, "i");
const ABOUT = new RegExp(`^(?:(?:tell me|i want to hear) (?:a bit |some )?(?:more )?about |what (?:about|was|happened with) |what (?:was|is) (?=that about)|show me |open |go (?:back )?to |more (?:about|on) )?(?:the |that )(?:(?:${THING} |)(?:about|in|from|on|near) (?:the )?(.{3,30})|(.{3,30}?) ${THING})$`, "i");
const IT = "(?:it|that|this|these|those|them|they|(?:that|this) (?:one|place|country|city|town|story|quake|earthquake|storm|hurricane|fire|plane|thing|station|volcano|flood|spot)|the (?:quake|earthquake|storm|hurricane|fire|plane|station|volcano|flood|story|city|country|town|place))";
const on = (source, flags = "i") => kept(`^(?:${source})$`, flags);

/** What the layers hold, by the word people use. */
const KINDS = [
  ["quakes", "(?:earth)?quakes?|tremors?", ["quakes"], () => true, "earthquake"],
  ["fires", "(?:wild ?|forest |bush)?fires?", ["events", "disasters"], e => /wildfire/i.test(e.kind), "wildfire"],
  ["storms", "(?:big |tropical )?storms?|hurricanes?|typhoons?|cyclones?", ["events", "disasters"], e => /storm|cyclone/i.test(e.kind), "storm"],
  ["volcanoes", "(?:active )?volcano(?:e?s)?|eruptions?", ["events", "disasters"], e => /volcano/i.test(e.kind), "volcano"],
  ["floods", "floods?|flooding", ["disasters"], e => /flood/i.test(e.kind), "flood"],
];
const kindOf = e => (e.layer === "quakes" ? "quakes" : KINDS.find(([id, , layers, fits]) => id !== "quakes" && layers.includes(e.layer) && fits(e))?.[0] ?? null);
const nameOfKind = id => KINDS.find(kind => kind[0] === id)?.[4] ?? "event";
const many = id => (id === "volcanoes" ? "volcanoes" : `${nameOfKind(id)}s`);

/** What a magnitude means to people, after the scale the USGS teaches. */
const shakes = mag => mag < 2.5 ? "People hardly ever feel one of that size." : mag < 5.5 ? "That is often felt, but seldom does more than light damage." : mag < 6.1 ? "That can lightly damage buildings." : mag < 7 ? "That can do a lot of damage where many people live."
  : mag < 8 ? "That is a major earthquake. It can do serious damage." : "That is a great earthquake. It can destroy towns close to where it starts.";
const UNIT = { kts: n => `${whole(n)} knots of wind, which is ${whole(n * 1.852)} kilometres an hour or ${whole(n * 1.15078)} miles an hour`, acres: n => `${whole(n)} acres, about ${n * 0.00404686 < 10 ? (n * 0.00404686).toFixed(1) : whole(n * 0.00404686)} square kilometres or ${n / 640 < 10 ? (n / 640).toFixed(1) : whole(n / 640)} square miles` };
/** How big, how strong. */
function sizeOf(e) {
  if (e.layer === "quakes") return `Magnitude ${e.mag.toFixed(1)}. ${shakes(e.mag)}`;
  const last = e.track?.at(-1);
  if (finite(last?.size)) return `NASA EONET has it at ${(UNIT[last.unit] ?? (n => `${whole(n)} ${last.unit}`.trim()))(last.size)}, ${ago(last.time)}.`;
  if (e.layer === "disasters") { const severity = e.facts.at(-1); return `GDACS gives it ${/^O/.test(e.alert) ? "an" : "a"} ${e.alert.toLowerCase()} alert, ${e.alert === "Red" ? "the highest of three" : e.alert === "Orange" ? "the middle one of three" : "the lowest of three"}.${severity && ![e.kind, e.country].includes(severity) && !/alert$/.test(severity) ? ` ${stop(severity)}` : ""}`; }
  return e.layer === "events" ? "NASA EONET gives no size for it." : null;
}
/** Where it is, in words. */
function whereOf(e, c) {
  if (e.layer === "quakes") return `${upper(spokenPlace(e.place))}.`;
  if (e.layer === "news") return e.country ? `That story is about ${spokenCountry(e.country)}. Headlines carry no exact spot, so I put it in the middle of the country.` : "That headline names no country, so I can't place it.";
  if (!finite(e.lat)) return "The source gives no place for it.";
  return `It is ${c.over(e)}.`;
}
const clockOf = (ms, now) => new Intl.DateTimeFormat("en-US", { ...(now - ms > 20 * HOUR ? { weekday: "long" } : {}), hour: "numeric", minute: "2-digit" }).format(ms);

/** Everything a card's source says, read out. */
export function storyOf(e, c) {
  if (e.layer === "news") return `${stop(e.title)} ${e.facts.map(stop).join(" ")} That is from ${e.source}, ${ago(e.time, c.now)}.${e.url ? " The feed gives no more than that. Say “open the page” and you can read the whole article." : ""}`.replace(/ {2,}/g, " ");
  if (e.layer === "quakes") return `${sizeOf(e)} It was ${spokenPlace(e.place).replace(/^\p{Lu}(?=\p{Ll}* of )/u, letter => letter.toLowerCase())}, ${ago(e.time, c.now)}${finite(e.depth) ? `, ${whole(e.depth)} kilometres down` : ""}. That is from USGS.`;
  if (e.layer === "events" || e.layer === "disasters") return `${stop(e.title)} ${sizeOf(e)} ${whereOf(e, c)}`;
  return [stop(e.title), ...e.facts.map(stop)].join(" ");
}

/** Nobody is counted in these feeds: what they do say, and where that stands. */
function hurtOf(e, c) {
  if (e.layer === "news") return `${e.facts.length ? `${e.source} writes: ${stop(e.facts.join(" "))}` : `The headline doesn't say.`}${e.url ? " The whole article may say more. Say “open the page” to read it." : ""}`;
  const near = e.layer === "quakes" ? c.items("disasters").find(d => d.kind === "Earthquake" && distanceKm(d, e) < 300 && Math.abs((d.time ?? 0) - e.time) < 2 * DAY) : e.layer === "disasters" ? e : null;
  const from = { quakes: "USGS measures the quake itself", events: "NASA EONET follows where it is", disasters: "GDACS judges the danger" }[e.layer];
  if (!from) return null;
  const judged = near ? ` ${e.layer === "quakes" ? "GDACS, which judges the danger to people, gives it" : "Its alert is"} ${near.alert === "Orange" ? "orange, the middle one of three" : near.alert === "Red" ? "red, the highest of three" : "green, the lowest of three"}.` : "";
  return `I don't know. ${from} and doesn't say whether anyone was hurt.${judged}${e.layer === "quakes" && !near ? ` ${shakes(e.mag).replace(/^That /, "A quake of this size ")}` : ""}${e.url ? " Its page may say more: say “open the page”." : ""}`;
}

function headingOf(e) {
  if (finite(e.heading) && ["aircraft", "military"].includes(e.layer)) return `It is flying ${compassWay(e.heading)}. Aircraft send where they are, not where they will land, so I can't tell you its airport.`;
  if (["stations", "starlink"].includes(e.layer)) return "Round and round: it circles the Earth about once every hour and a half, from west to east.";
  const [from, to] = e.track?.slice(-2) ?? [];
  if (from && to) {
    const km = distanceKm(from, to), hours = (to.time - from.time) / HOUR;
    if (km < 15) return "It has hardly moved between its last two reports.";
    const way = Math.atan2(Math.sin((to.lon - from.lon) * Math.PI / 180) * Math.cos(to.lat * Math.PI / 180), Math.cos(from.lat * Math.PI / 180) * Math.sin(to.lat * Math.PI / 180) - Math.sin(from.lat * Math.PI / 180) * Math.cos(to.lat * Math.PI / 180) * Math.cos((to.lon - from.lon) * Math.PI / 180)) * 180 / Math.PI;
    return `Between its last two reports it moved ${whole(km)} kilometres ${compassWay(way)}${hours >= 1 ? ` in ${whole(hours)} hour${Math.round(hours) === 1 ? "" : "s"}` : ""}. That is where it has been. Where it goes next is for a forecast, and I have none here.`;
  }
  return e.track ? "There is only one report of it so far, so I can't tell which way it moves." : null;
}
const FORECAST = { storms: "For that, listen to your weather service; for the Atlantic and the eastern Pacific it is the National Hurricane Center, at nhc.noaa.gov.", fires: "For that, listen to your fire service or the local emergency office.", floods: "For that, listen to your weather service or the local emergency office." };
function comes(e, name, spot, c) {
  const kind = kindOf(e), far = spot && finite(e.lat) ? distanceKm(e, spot) : null;
  return `I can't tell you that: I see where it is, not where it goes.${far !== null ? ` By the last report${e.time ? `, ${ago(e.time, c.now)},` : ""} it was about ${round(far)} kilometres, or ${round(far / 1.609344)} miles, from ${name}.` : ""} ${FORECAST[kind] ?? "For that, listen to your local emergency office."}${far !== null && far < 500 && e.time && c.now - e.time < 2 * DAY ? " Don't wait for me: if they tell you to leave, leave." : ""}`;
}

/** The words of an article that hold what was asked, or "". */
export function lineAbout(text, pattern) {
  return String(text ?? "").match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]?/g)?.map(line => line.trim()).find(line => pattern.test(line)) ?? "";
}
const FACTS = [
  [/^(?:how many people (?:live|are|are living)(?: in)?|what(?:'s| is) the population(?: of)?|how big is the population(?: of)?|population(?: of)?)\b/i, /\b(?:population|inhabitants|residents|million people|people live|home to)\b/i],
  [/^how (?:tall|high) (?:is|was)\b/i, /\b(?:\d[\d.,]* ?(?:-?m\b|metres?|meters?|feet|ft)|tall|height|elevation)\b/i],
  [/^(?:how old is|when was .{2,40} (?:built|founded|finished|made|started))\b/i, /\b(?:built|founded|constructed|completed|finished|established|opened|dates? (?:from|back)|inaugurated)\b/i],
  [/^(?:who (?:built|designed|made|founded)|who was .{2,40} (?:built|designed) by)\b/i, /\b(?:built by|designed by|founded by|architect|engineer|commissioned by)\b/i],
  [/^(?:what (?:language|languages)|which language)\b/i, /\blanguages?\b/i],
];
const LEGEND = { news: "pale for a headline", sports: "green for a game", weather: "light blue for the weather in a city", disasters: "orange for a disaster alert", quakes: "yellow for an earthquake", events: "red for a fire, a storm or a volcano", stations: "gold for a space station", aircraft: "blue for an aircraft", military: "lilac for a military aircraft", starlink: "bright blue for a Starlink satellite", hotspots: "orange for heat seen from space", cameras: "green for street cameras" };
const LAYER_SAID = [["news", "news|headlines|stories"], ["sports", "sports?|games?|scores?"], ["weather", "weather|temperatures?"], ["disasters", "disasters?|disaster alerts?|alerts?"], ["quakes", "(?:earth)?quakes?"], ["events", "(?:wild)?fires?|storms?|hurricanes?|volcano(?:e?s)?"], ["stations", "space stations?|stations?|iss"],
  ["starlink", "starlink|starlink satellites"], ["aircraft", "planes?|aircraft|flights?|air ?planes?|air traffic"], ["military", "military(?: planes?| aircraft)?"], ["clouds", "clouds?|live clouds"], ["aurora", "aurora|northern lights"], ["wind", "wind|winds"], ["jet", "jet ?stream"], ["cables", "(?:undersea |internet )?cables?"],
  ["pipelines", "pipelines?"], ["cameras", "(?:street |traffic )?cameras?"], ["safety", "(?:country |travel )?safety|travel advice|(?:safety )?colou?rs"], ["hotspots", "hot ?spots?|fires from space"], ["gps", "gps(?: trouble| jamming)?"], ["imagery", "satellite (?:pictures|images|close-?ups|imagery)"]];
const layersSaid = words => words.split(/,? and |, /i).map(each => LAYER_SAID.find(([, pattern]) => on(`(?:the |all the |all |any )*(?:${pattern})(?: layer)?`).test(each.trim()))?.[0] ?? (on("(?:the |all the |all )*satellites?").test(each.trim()) ? "satellites" : null));

/** What World can do, said when somebody asks. */
export const CAN = "Ask me for a place, like “take me to Paris”, or for what is happening: earthquakes, fires, storms, the news, games, or planes over a city. I can also tell you how safe a country is, fly along with the space station, and show the wind, the clouds or the northern lights. “Brief me” takes you round the world.";

/** @returns what to do about `text`, or null when it is not about what is on the globe */
export function worldTalk(text, c) {
  const said = plainOrder(text), low = said.toLowerCase();
  if (!said || said.length > 110) return null;
  const e = c.chosen, place = c.place, list = c.list ?? [];
  // "There" after a headline or a country's travel advice is the country, after a quake the spot itself.
  const card = e && finite(e.lat) && !(place && c.newer === "place"), spot = !card ? place : ["news", "safety"].includes(e.layer) && e.country ? { title: e.title, name: spokenCountry(e.country), lat: e.lat, lon: e.lon, country: e.country, whole: true } : { title: e.title, lat: e.lat, lon: e.lon, country: c.landAt(e), point: true };
  const it = c.newer === "place" ? null : e;
  const pick = (item, at) => ({ say: storyOf(item, c), pick: item.id, at, title: item.title });

  // ── Her round of the world, and the list she told ────────────────
  if (c.briefing) {
    if (on("(?:go |skip )?(?:to )?(?:the )?next(?: (?:one|story|stop))?|skip(?: (?:this|that|it|ahead))?(?: (?:one|story))?|move on|keep going|go ahead|carry on|continue|go on|resume").test(low)) return { do: c.held && /continue|carry on|keep going|go on|resume|go ahead/.test(low) ? "hold" : "next" };
    if (on("(?:go )?back(?: one)?|(?:the )?previous(?: (?:one|story|stop))?|go to the (?:last|previous) one|the one before(?: that)?").test(low)) return { do: "back" };
    if (on("pause|wait(?: a (?:second|minute|moment|sec))?|hold on|hang on|one (?:second|moment|sec)|hold it").test(low)) return { do: c.held ? "nothing" : "hold" };
  }
  if (on("(?:say|repeat) (?:that|it|this)|read (?:that|it) again|what did you (?:just )?say|come again|say again|repeat|i didn't (?:hear|catch|get) (?:that|you)|what was that").test(low) && c.was) return c.briefing ? { do: "same" } : { say: c.was };
  if (list.length > 1) {
    const step = on("(?:go |skip )?(?:to )?(?:the |show me the )?next(?: one| story)?|skip(?: (?:this|that|it)(?: one)?)?|move on|continue|keep going|carry on|what's next|what else(?: is there| happened)?|(?:show me |tell me |and )?(?:the )?other(?:s| ones?)|another(?: one)?|(?:show me |any )more").test(low) ? 1 : on("(?:go )?back(?: one)?|(?:show me )?(?:the )?previous(?: one| story)?|the one before(?: that)?").test(low) && c.at > 0 ? -1 : 0;
    if (step) { const at = (c.at ?? 0) + step; return list[at] ? pick(list[at], at) : { say: `That was the last of the ${list.length} I told you about.` }; }
    const nth = ORDINAL.exec(said);
    // "Where was the last one", about quakes: the newest, told further down.
    if (nth && !(nth[1].toLowerCase() === "last" && KINDS.some(([id]) => id === c.told?.kind)) && !(/^(?:one|two|three|four|five|six|\d)$/i.test(nth[1]) && /^(?:what|how|where)/i.test(said) && !/one|number/i.test(said.slice(5)))) {
      const word = nth[1].toLowerCase();
      const at = word === "last" ? list.length - 1 : NUMBER[word];
      return list[at] ? pick(list[at], at) : { say: `I told you about ${list.length}. Which one do you mean?` };
    }
    const about = ABOUT.exec(said), word = (about?.[1] ?? about?.[2] ?? "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "");
    if (word && !/^(?:biggest|strongest|largest|latest|newest|oldest|other|whole|same)$/.test(word)) {
      const at = list.findIndex(item => [item.title, item.country ?? "", ...item.facts].join(" ").toLowerCase().includes(word));
      if (at >= 0) return pick(list[at], at);
    }
  }

  // ── What is on the card ──────────────────────────────────────────
  const more = on(`(?:tell|give|show) me (?:a bit |some |a little )?more(?: details?| info(?:rmation)?)?(?: (?:about|on) ${IT})?|(?:what happened|what's (?:that|this|it) about|what is (?:that|this|it) about)(?: there)?|(?:more )?details|more(?: info)?(?: (?:about|on) ${IT})?|(?:go on|explain|explain ${IT}|read ${IT}(?: to me)?|what (?:is|was) ${IT}|what's ${IT}|what am i (?:looking at|seeing)(?: here)?)|tell me about ${IT}`).test(low);
  if (on(`open (?:${IT}|the (?:page|article|link|website|source|story))|(?:show me|read) the (?:whole |full )?(?:page|article)|i want to read (?:${IT}|the (?:article|rest))|where can i read (?:more|${IT})`).test(low) && it) return it.url ? { do: "page" } : { say: "The source gives no page for that one." };
  if (it) {
    if (more && it.layer !== "sports") return { say: storyOf(it, c), pick: it.id, title: it.title };
    if (on(`where (?:is|was|did|are) ${IT}(?: one)?(?: (?:exactly|happen|now|right now|at))?|where(?:'s| is) ${IT}(?: exactly| now| right now| at)?|(?:what|which) (?:country|state|place|city|continent) (?:is|was) (?:that|it|this)(?: in)?|where (?:exactly )?(?:is|was) (?:it|that)|where|show me|show me (?:where )?(?:${IT})(?: (?:is|was|happened))?|show me where (?:${IT})(?: (?:is|was|happened|are))?`).test(low)) return { say: whereOf(it, c), pick: it.id, fly: true, title: it.title };
    if (on(`when (?:was|is|did) ${IT}(?: one)?(?: (?:happen|start|begin|hit))?|how long ago(?: (?:was|did) ${IT}(?: happen)?)?|what time (?:was|did) (?:that|it)(?: happen)?|when`).test(low) && it.time) {
      if (it.start && it.start < it.time - HOUR && /start|begin|when did/.test(low)) return { say: `NASA EONET has followed it since ${new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(it.start)}. The newest report is from ${ago(it.time, c.now)}.` };
      return { say: `${upper(ago(it.time, c.now))}, at ${clockOf(it.time, c.now)} your time.`.replace(/^(.*?, at) (\w+day),? (?:at )?/, "$1 $2, ").replace(", at ", it.time < c.now - 20 * HOUR ? ", on " : ", at ") };
    }
    if (on(`how deep (?:was|is) ${IT}|how far down(?: was ${IT})?|(?:what(?:'s| was| is) the |the )?depth`).test(low) && it.layer === "quakes") return { say: finite(it.depth) ? `${whole(it.depth)} kilometres, or ${whole(it.depth / 1.609344)} miles, below the ground. ${it.depth < 70 ? "That counts as shallow, and shallow ones are felt more." : it.depth < 300 ? "That is fairly deep, which softens the shaking above." : "That is very deep, so far less of it is felt above."}` : "USGS gives no depth for it yet." };
    if (/\btsunami\b/.test(low) && it.layer === "quakes") return { say: it.facts.some(fact => /tsunami/.test(fact)) ? "USGS links tsunami information to this quake. That is not a warning by itself: look at tsunami.gov for that. If you are at the coast and felt it strongly, go to high ground now." : "USGS links no tsunami information to this quake. Warnings themselves come from tsunami.gov and your local authorities, so trust those over me." };
    if (on(`(?:was|were|is|did|has|have|are) (?:there )?(?:any ?(?:one|body)|people|any (?:people|deaths|injuries|casualties|victims|damage|dead))(?: (?:get |been |was |were )?(?:hurt|killed|injured|die|died|dead|ok(?:ay)?|safe|affected|harmed|there))?|(?:was|is|were) (?:every ?(?:one|body)|they) (?:ok(?:ay)?|safe|alright|all right)|how many (?:people )?(?:died|were (?:hurt|killed|injured)|deaths|casualties)(?: (?:are|were) there)?|any (?:deaths|damage|injuries|casualties|victims|dead|one hurt)|(?:was|is) there (?:any |much )?damage|(?:did|does) (?:it|that) (?:do|cause) (?:any |much )?damage|how much damage(?: (?:did it do|was there))?|did any ?(?:one|body) (?:die|get hurt)|what(?:'s| is| was) the damage`).test(low)) { const say = hurtOf(it, c); if (say) return { say }; }
    if (it.layer === "quakes" && on(`(?:did|could|can|would) (?:any ?(?:one|body)|people|they|you|i|we) (?:have )?(?:feel|felt|notice) (?:${IT})|was (?:it|that) felt(?: by (?:people|anyone|many))?`).test(low)) return { say: `${shakes(it.mag)} People report what they felt to USGS, and its page shows that: say “open the page”.` };
    if (on(`how (?:big|strong|bad|large|powerful|serious|severe|intense|dangerous) (?:is|was) ${IT}|is (?:that|it|this) (?:big|bad|strong|a lot|serious|a big one|dangerous|a strong one)|was (?:that|it) (?:big|bad|strong|serious|a big one|dangerous)|what (?:category|size|magnitude) (?:is|was) ${IT}|how many acres(?: is it)?|how fast are the winds`).test(low)) {
      const say = sizeOf(it);
      if (say) return { say: `${say}${/categor/.test(low) && it.track ? " It gives no category." : ""}` };
    }
    if (["aircraft", "military", "stations", "starlink"].includes(it.layer)) {
      if (on(`how high (?:is|are|up is) ${IT}|(?:what(?:'s| is) (?:its|the) )?(?:altitude|height)(?: of (?:it|that))?|how far up is it`).test(low)) { const up = it.facts.find(fact => /\bft\b|km up|ground|Altitude/.test(fact)); if (up) return { say: finite(it.alt) && it.alt > 0 ? `${whole(it.alt / 0.3048)} feet, or ${kilometres(it.alt / 1000)} kilometres.` : stop(up) }; if (!/aircraft|military/.test(it.layer)) return { do: "speed", id: it.id, of: "height" }; }
      if (on(`how fast (?:is|does|are|do) ${IT}(?: (?:going|flying|moving|go|fly|move|travel|travelling|traveling))?|(?:what(?:'s| is) (?:its|the) )?speed`).test(low)) { if (finite(it.speed)) return { say: `${whole(it.speed * 3.6)} kilometres an hour, or ${whole(it.speed * 2.23694)} miles an hour.` }; if (it.layer !== "aircraft" && it.layer !== "military") return { do: "speed", id: it.id, of: "speed" }; return { say: "It doesn't say how fast it is going." }; }
      if (on(`who(?:'s| is| are)(?: the (?:people|astronauts|crew))? (?:on|in|aboard|up there|flying)(?: (?:on|in) )?(?: ?${IT}| board| it)?(?: right now| now)?|how many (?:people|astronauts) are (?:on|in|aboard|up)(?: (?:it|there|board|that))?|who(?:'s| is) up there(?: now| right now)?`).test(low)) return { say: it.layer === "stations" ? "My sources here give the station's orbit, not its crew, and the crew changes every few months. Ask me in the chat to look it up on the web." : "Aircraft don't send who is on board, only where they are." };
      if (on(`what (?:kind|type|sort) of (?:plane|aircraft|jet|airplane) is (?:it|that|this)|what plane is (?:it|that|this)|(?:what|which) (?:airline|flight) is (?:it|that|this)|whose plane is (?:it|that)`).test(low) && /aircraft|military/.test(it.layer)) { const [flight, type] = it.title.split(", "); return { say: `${type ? `It gives its type as ${type}` : "It doesn't give its type"}, and calls itself ${flight}. That is all it sends.` }; }
      if (on(`(?:when|where|how) (?:can|could|will|do|would) (?:i|we) (?:see|spot|find|watch) ${IT}(?: (?:tonight|from (?:here|my house|home)|today|in the sky|next|myself))?|can i see ${IT}(?: (?:tonight|from here|with my (?:own )?eyes|right now|now))?|when (?:does|will|is) ${IT} (?:pass|fly|go|come|be|coming|passing|flying) ?(?:over|by|above|visible)?(?: (?:me|us|here|my house|my town|home))?`).test(low) && it.id === "stations:25544") return { do: "pass" };
      if (on(`(?:follow|track|ride|chase|stay with|keep following) ${IT}|(?:ride|go) along(?: with it)?|(?:get|hop|jump) on(?: it| board)?|(?:show me )?(?:the )?(?:cockpit|view from (?:it|there|inside|the cockpit|on board))|what (?:does|do) (?:it|they) see`).test(low)) return { plan: { action: "ride", target: "chosen", mode: /cockpit|view|see|on\b/.test(low) ? "cockpit" : "follow" } };
      if (on("(?:get|hop|jump) off(?: it)?|stop (?:it|that)|let it go|leave it|(?:let me )?(?:get )?out(?: of (?:it|here))?").test(low)) return { plan: { action: "ride", target: null, mode: null } };
    }
    if (on(`(?:where(?:'s| is) (?:${IT}) (?:going|heading|headed|moving|flying|flying to|going to)|(?:which|what) (?:way|direction) is (?:${IT}) (?:going|moving|heading|headed|flying)(?: in)?|where(?:'s| is) it (?:going|headed)(?: next)?|is (?:it|that) moving|what(?:'s| is) its (?:path|track))`).test(low)) { const say = headingOf(it); if (say) return { say }; }
    const hit = kept("^(?:is|will|could|does|did|would|can) (?:it|that|this|the (?:storm|fire|hurricane|flood)) (?:going to |gonna )?(?:hit|reach|come to|get to|come|coming|heading|headed|going|threaten|make it to|come near|strike|affect)(?: (?:to|for|toward|towards|near|my|our|me|us|here))*(?: (?:way|house|home|area|town|city))?(?: (.{2,30}))?$", "i").exec(said);
    if (hit && kindOf(it) && it.layer !== "quakes") {
      const name = hit[1] ? placeSaid(hit[1]) : "";
      if (name) return { do: "comes", near: name };
      if (!hit[1]) return { do: "comes", near: HERE };
    }
    if (on("why|why is that|why so|what makes it (?:un)?safe|what(?:'s| is) the (?:reason|problem|danger)(?: there)?|what(?:'s| is) wrong there").test(low) && it.layer === "safety") return { say: it.facts.length > 1 ? `The State Department writes: ${stop(it.facts.filter(fact => !/^(?:US travel advice|Advice last|Political)/.test(fact)).join(" ") || it.facts[0])}` : "The list gives no reasons." };
  }
  if (c.safe?.length > 1 && on("which (?:one |country |of (?:them|those|the two) )?is (?:safer|safest|more dangerous|better|worse|the safest)|who(?:'s| is) safer|which (?:one )?(?:should i (?:pick|choose|go to)|would you (?:pick|choose))|compare them|so which is safer").test(low)) {
    const ranked = [...c.safe].filter(one => one.level).sort((a, b) => a.level - b.level || (b.score ?? 0) - (a.score ?? 0)), name = one => spokenCountry(one.country), [best, worst] = [ranked[0], ranked.at(-1)];
    if (ranked.length > 1) return { say: best.level === worst.level ? `The US travel advice puts ${listed(ranked.map(name))} at the same level, ${best.level} of 4.${finite(best.score) && finite(worst.score) && best.score !== worst.score ? ` For political stability the World Bank gives ${name(best)} ${best.score} of 100 and ${name(worst)} ${worst.score}.` : ""}` : `${upper(name(best))}: the US travel advice has it at level ${best.level} of 4, and ${listed(ranked.slice(1).map(one => `${name(one)} at level ${one.level}`))}. A lower level is safer.` };
  }

  // ── More of the same kind ────────────────────────────────────────
  const kind = c.told?.kind && KINDS.some(([id]) => id === c.told.kind) ? c.told.kind : it && kindOf(it), set = kind ? KINDS.find(([id]) => id === kind) : null;
  const all = set ? set[2].flatMap(c.items).filter(set[3]) : [];
  if (kind && all.length) {
    const big = on("(?:(?:was|were|is|are) there |have there been |what about )?(?:any )?(?:really )?(?:big|bad|strong|major|large|serious|dangerous|huge|worse) ones?( today| tonight| yesterday| this week| lately| recently| right now)?").exec(low);
    if (big) {
      const hours = /today|tonight|right now/.test(big[1] ?? "") ? 24 : 168, span = hours === 24 ? "in the last 24 hours" : "in the last 7 days", recent = all.filter(item => kind !== "quakes" || c.now - item.time <= hours * HOUR);
      if (kind === "quakes") {
        const top = recent.toSorted((a, b) => b.mag - a.mag), strong = top.filter(item => item.mag >= 6);
        if (!top.length) return { say: `No: USGS lists none of magnitude 2.5 or more ${span}.` };
        return { say: strong.length ? `Yes, ${strong.length === 1 ? "one" : strong.length} of magnitude 6 or more ${span}. ${strong.length === 1 ? "It was" : "The strongest was"} ${strong[0].title.toLowerCase().startsWith("magnitude") ? `magnitude ${strong[0].mag.toFixed(1)}, ${spokenPlace(strong[0].place)}` : strong[0].title}, ${ago(strong[0].time, c.now)}. ${shakes(strong[0].mag)}` : `No big ones ${span}. The strongest was magnitude ${top[0].mag.toFixed(1)}, ${spokenPlace(top[0].place)}, ${ago(top[0].time, c.now)}. ${shakes(top[0].mag)}`, pick: top[0].id, title: top[0].title };
      }
      const size = item => item.track?.at(-1)?.size ?? 0, top = recent.toSorted((a, b) => size(b) - size(a) || b.weight - a.weight)[0];
      return { say: `${size(top) ? "The biggest" : "The one that stands out"} is ${stop(top.title)} ${sizeOf(top)}`, pick: top.id, title: top.title };
    }
    if (on(`(?:when|where|what)(?:'s| was| is| were) the (?:last|latest|newest|most recent)(?: one| ${nameOfKind(kind)})?|(?:show me )?the (?:latest|newest|most recent)(?: one)?`).test(low)) { const last = all.toSorted((a, b) => (b.time ?? 0) - (a.time ?? 0))[0]; return { say: `The newest is ${last.title.replace(/^M(?=agnitude)/, "m")}, ${ago(last.time, c.now)}.`, pick: last.id, title: last.title }; }
    if (on(`(?:what|which|where)(?:'s| was| is| were| one (?:is|was)) the (?:biggest|strongest|worst|largest)(?: one)?(?: (?:this week|so far|right now|now|of (?:them|all)))*|(?:show me )?the (?:biggest|strongest|worst|largest)(?: one)?(?: (?:this week|so far|right now|now|of (?:them|all)))*`).test(low)) { const size = item => item.mag ?? item.track?.at(-1)?.size ?? item.weight, top = all.toSorted((a, b) => size(b) - size(a))[0]; return { say: `That is ${stop(top.title.replace(/^M(?=agnitude)/, "m"))} ${sizeOf(top)}`, pick: top.id, title: top.title }; }
    if (on("how many(?: (?:are|were|have) (?:there|been)(?: been)?)?(?: (?:today|this week|right now|now|in total|altogether))?").test(low)) { const today = /today/.test(low), found = today ? all.filter(item => c.now - item.time <= DAY) : all; return { say: `${found.length ? whole(found.length) : "None"}${kind === "quakes" ? ` of magnitude 2.5 or more in the last ${today ? "24 hours" : "7 days"}` : today ? " with a report in the last 24 hours" : " being followed now"}.` }; }
  }

  // "Can I see them from here", "what about over my house": the same, where the owner is.
  const mine = on("(?:(?:can|could|will|would) (?:i|we) (?:see|spot|get) (?:it|them|that|any|one)|what about|how about|(?:are there )?any|and|is (?:it|there any)|show me(?: the ones)?) ?(?:(?:from|over|near|around|above|in|at|close to) ?)?(?:here|me|us|my (?:house|home|place|town|city|area)|where (?:i|we) (?:am|are|live)|home)").test(low);
  if (mine && c.told?.kind === "layer" && c.told.plan) return { plan: { ...c.told.plan, near: HERE } };
  if (mine && kind === "quakes" && c.home) return { plan: { action: "quakes", name: c.home.name, hours: 168 } };
  if (mine && kind) return { do: "kind", kind, name: HERE };
  if (mine && c.told?.kind === "weather") return { do: "weather", name: HERE };
  if (c.told?.kind === "wind" && on("where(?:'s| is) (?:it|the wind) (?:the )?(?:strongest|windiest|fastest|worst|blowing (?:the )?(?:hardest|strongest|most))|how (?:strong|fast) is it").test(low)) return { plan: { ...c.told.plan, strongest: true } };
  const trip = /^(?:(?:i(?:'m| am| want| would like|'d like|'m thinking| am thinking)|we(?:'re| are| want)|my .{2,20} is) )?(?:going|go|flying|travell?ing|planning|moving|to go|to fly|to travel|to visit|visiting|about going|of going|of visiting)(?: (?:a trip|on vacation|on holiday))? ?(?:to )?(.{2,30}?)(?: (?:next|this|in) .{3,12})?,? (?:is (?:that|it) (?:safe|ok(?:ay)?|dangerous)(?: there| right now| now)?|should i (?:be )?worr(?:y|ied)|how safe is (?:that|it)(?: there)?)$/i.exec(said);
  if (trip && placeSaid(trip[1])) { const plan = parseWorldCommand(`is it safe to travel to ${placeSaid(trip[1])}`); if (plan?.action === "safety") return { plan }; }
  const worst = /^(?:what|which)(?:'s| is| are)? (?:the )?(safest|most dangerous|least safe|dangerous|worst)(?: (?:countries|country|ones?|places?))?(?: (?:in the world|to (?:go|travel)(?: to)?|right now|on earth|there is))*$/i.exec(said);
  if (worst && (c.told?.kind === "safety" || c.told?.plan?.layer === "safety" || /countr|place/i.test(said))) return { plan: { action: "layer", layer: "safety", on: true, ...(/^safest$/i.test(worst[1]) ? { pick: "safest" } : {}) } };
  // ── Another place, the same question ─────────────────────────────
  const other = /^(?:(?:what|how) about|what if i go to|try|do|check|same for|also|or)? ?(?:(?:in|near|over|around|for|at|by|to) )?(.{2,38})$/i.exec(said), lead = /^(?:what about|how about|try|check|same for|in |near |over |around |for )/i.test(said);
  const there = other && (lead || /^(?:and|or)\b/i.test(String(text).trim()) || c.told?.kind === "safety" || /\binstead\W*$/i.test(text)) ? placeSaid(other[1]) : "";
  if (there) {
    const same = c.told?.kind;
    if (same === "safety") { const plan = parseWorldCommand(`is it safe to travel to ${there}`); if (plan?.action === "safety") return { plan }; }
    if (same === "layer" && c.told.plan) return { plan: { ...c.told.plan, near: there } };
    if (same === "cameras") return { plan: { action: "cameras", name: there } };
    if (same === "weather") return { do: "weather", name: there };
    if (same === "time") return { do: "time", name: there };
    if (kind === "quakes") return { plan: { action: "quakes", name: there, hours: 168 } };
    if (kind) return { do: "kind", kind, name: there };
    return { plan: parseWorldCommand(`fly to ${there}`) };
  }
  const shifted = /^(.{6,70}?) (?:over|near|in|around|to|for|at) (.{2,30})$/i.exec(said);
  if (/\binstead\W*$/i.test(text)) { const plan = parseWorldCommand(said); if (plan && plan.action !== "ask" && !(plan.action === "find" && shifted && !placeSaid(plan.name))) return { plan }; }

  // ── "There" ──────────────────────────────────────────────────────
  const THERE = "(?:there|over there|in (?:that|this) (?:place|country|city|town|area|region)|here|around (?:there|here)|near(?: |by)?(?:there|here|it)?|in the area)";
  if (spot) {
    const title = spot.point && it?.layer === "quakes" ? "there" : spot.name ?? spot.title;
    if (on(`what(?:'s| is)? time(?: is it)?(?: now| right now)? (?:${THERE})(?: now| right now)?|what(?:'s| is) the (?:local time(?: ${THERE})?|time ${THERE})(?: now)?|(?:what is|what's) the time difference(?: to| with)?(?: ${THERE})?|is it (?:night|day|morning|dark|late)(?: ?time)? ${THERE}(?: now| right now)?`).test(low)) return { do: "time", spot };
    // "What's the weather", with Paris on the globe, is Paris; with an earthquake there it is at home.
    const bare = spot === place;
    if (on(`(?:what(?:'s| is)|how(?:'s| is)) (?:the )?(?:weather|temperature)(?: like)?(?: ${THERE})?(?: now| right now| today)?|(?:what(?:'s| is) it|how(?:'s| is) it) like (?:outside )?${THERE}(?: now| right now| today)?|(?:is it|how) (?:hot|cold|warm|raining|rainy|snowing|sunny|nice|windy|cloudy)(?: is it)? ?(?:${THERE})(?: now| right now| today)?|(?:the )?weather(?: there)?`).test(low) && (bare || on(`.* (?:${THERE})(?: now| right now| today)?|.*\\bit there.*`).test(low))) return { do: "weather", spot };
    const far = kept(`^how far(?: away)? (?:is|was|are|from here (?:is|to)) ?(?:${IT}|there|away)?(?: (?:away|from (?:here|me|us|home|my (?:house|home|place|town|city)|where i (?:am|live))))*$`, "i").test(low) && /\bhow far(?: away)?(?: from here)? ?(?:is|was|are|to)?/.test(low), from = kept(`^how far (?:is|was) (?:${IT}|there) from (.{2,38})$`, "i").exec(said);
    if (from && !/^(?:here|me|us|home|my |where i)/i.test(from[1]) && placeSaid(from[1])) return { do: "far", spot, from: placeSaid(from[1]) };
    if (far || on("how long (?:(?:does|would|will) it take(?: me| us)? to (?:fly|get|go) (?:there|to it)|is the flight(?: there)?)(?: from here)?|what(?:'s| is) the distance(?: (?:from here|to there|there))?").test(low)) return { do: "far", spot, from: HERE, flying: /fly|flight|long/.test(low) };
    const land = spot.country ?? null;
    if (on(`what(?:'s| is| was) (?:the|its) capital(?: (?:city|there|of (?:it|that|this|there)(?: country)?))?(?: called)?|(?:the )?capital(?: city)?|and the capital|which city is the capital`).test(low) && land) { const capital = capitalOf(spokenCountry(land).replace(/^the /, "")); if (capital) return { say: `The capital of ${spokenCountry(land)} is ${capital.name}${capital.note ? `; ${capital.note}` : ""}.` }; }
    if (place && spot === place && on(`(?:what|which) (?:country|state|continent|land) (?:is|are we in)(?: ${IT}| this)?(?: in)?|where(?:'s| is| are) (?:${IT}|we)(?: exactly| now| located)?|where in the world (?:is ${IT}|are we)|whose country is (?:it|this)`).test(low)) return { say: place.whole ? `This is ${spokenCountry(land)}. ${lineAbout(place.about?.summary, /\b(?:in|of|between)\b/)}`.trim() : land ? `${upper(place.name)} is in ${spokenCountry(land)}.` : `That is open water${place.sea ? `, about ${kilometres(place.sea.km)} kilometres from ${spokenCountry(place.sea.country)}` : ""}.` };
    const near = kept(`^(?:(?:show me |tell me about )?(?:are|were|is|was) there |have there been |do they (?:have|get) |show me |what about )?(?:any |the |some |many |a lot of )*(.{4,30}?)(?: (?:going on|burning|happening))? (?:${THERE})(?: (?:today|now|right now|lately|recently|this week))?$`, "i").exec(said);
    if (near) {
      const word = near[1].toLowerCase(), found = KINDS.find(([, pattern]) => on(pattern).test(word))?.[0];
      if (found === "quakes") return { plan: { action: "quakes", name: place?.name && spot === place ? place.name : title === "there" ? it.title : title, hours: /today|now/.test(low) ? 24 : 168, ...(spot.country ? {} : { point: spot }) } };
      if (found) return { do: "kind", kind: found, spot };
      if (on("(?:air ?)?planes?|flights?|aircraft|jets?").test(word)) return { plan: { action: "layer", layer: "aircraft", on: true, near: spot.point ? c.over(spot).replace(/^over /, "") : spot.name ?? spot.title } };
      if (on("(?:street |traffic |live )?(?:cameras?|webcams?)").test(word)) return { plan: { action: "cameras", name: spot.name ?? spot.title } };
      if (on("news|headlines|stories").test(word)) return { do: "news", spot };
    }
    if (on(`(?:what(?:'s| is)|read(?: me)?|tell me|show me|any) (?:the )?(?:latest )?(?:news|headlines)(?: (?:from|about|in|on) (?:there|it|that|this(?: place| country)?|here))|what(?:'s| is) (?:going on|happening|new) (?:${THERE})|what(?:'s| is) happening in (?:it|this country)`).test(low)) return { do: "news", spot };
    if (land && on(`(?:is|would|was) it (?:be )?safe (?:to (?:go|travel|visit|be|live|fly) )?(?:${THERE})?|(?:is|are) (?:that|it|this|there) (?:a )?(?:safe|dangerous)(?: (?:place|country|city))?|(?:can|could|should) (?:i|we) (?:go|travel|fly|visit)(?: (?:there|it))?(?: safely)?|how safe is (?:it|that|this|there)(?: there)?|is it dangerous(?: there)?|(?:do i|should i) (?:need to )?worry(?: there)?`).test(low)) return { plan: { action: "safety", country: land, ...(place?.town && spot === place && !place.whole ? { town: place.town } : {}) } };
    if (place && spot === place) {
      if (on(`what(?:'s| is) there to (?:see|do|visit)(?: ${THERE})?|what(?:'s| is| can i| could i| should i| do i) (?:see|visit|do|close|nearby|near|around|worth seeing)(?: ${THERE}| it| by)?|(?:show me |any )?(?:the )?(?:sights|landmarks|attractions)(?: ${THERE})?|what(?:'s| is) (?:around|nearby|near)(?: ${THERE}| it)?|what else is ${THERE}`).test(low)) { const spots = (place.nearby ?? []).filter(p => p.title !== place.about?.title && p.title !== place.town).slice(0, 5); if (spots.length) return { say: `Close by, Wikipedia knows ${listed(spots.map(p => p.title))}. ${spots.length > 1 ? "All of them lie" : "It lies"} within ${kilometres(Math.max(1, Math.ceil(spots.at(-1).km)))} kilometre${spots.at(-1).km > 1 ? "s" : ""}. Say “show me the ${spots[0].title.replace(/^the /i, "")}” and I fly there.` }; }
      if (more) { const line = place.about?.summary; if (line) return { say: `${line} That is from Wikipedia.` }; }
      if (finite(place.population) && FACTS[0][0].test(low)) return { say: `About ${whole(place.population)} people live in ${place.name}.` };
      for (const [asked, holds] of FACTS) if (asked.test(low) && (on(`.*\\b(?:${IT}|there|here|its?|the population)(?: (?:built|founded|finished|made|started|speak|spoken))?(?: ?(?:there|here))?|(?:what(?:'s| is) the )?population`).test(low) || low.endsWith(place.name.toLowerCase()))) { const line = lineAbout(place.about?.summary, holds); if (line) return { say: `${stop(line)} That is from Wikipedia.` }; }
    }
  }
  // "Go back to Paris", "back to Japan", "go back".
  const back = /^(?:(?:go|take me|fly|bring me|let's go) )?back(?: (?:there|one|again))?(?: to (?:the )?(.{2,38}))?$|^(?:the )?(?:last|previous) place$/i.exec(said);
  if (back) {
    const to = back[1]?.toLowerCase();
    if (to && /^(?:me|my (?:house|home|place|town|city)|home|where i (?:am|live)|here)$/.test(to)) return { do: "here" };
    if (to && /^(?:chat|talking|our chat|conversation|main screen|home screen|athena)$/.test(to)) return { do: "close" };
    if (to && /^(?:normal|natural|the normal view|start|beginning|whole (?:world|earth|globe))$/.test(to)) return { do: "reset" };
    if (to && /^(?:live|now|today|the present)$/.test(to)) return { plan: { action: "live" } };
    if (to && !/\b(?:one|first|second|third|last|previous|list|results?|search|games?|answer|question|page|story|news|colou?rs?|\d+%?)\b/.test(to)) { const plan = parseWorldCommand(`fly to ${back[1]}`); if (plan && plan.action !== "ask") return { plan }; }
    if (!to && c.before) return { do: "before" };
  }

  // ── The globe itself ─────────────────────────────────────────────
  if (on("where (?:am i|are we)(?: right now| now)?|(?:take|bring|fly) me home|(?:go|fly) home|(?:show me |go to |zoom (?:in )?(?:to|on) |find |fly to )?(?:my (?:house|home|town|city|place|location|area)|me|where i (?:am|live))(?: on here)?|show me where i (?:am|live)").test(low)) return { do: "here" };
  if (on("(?:show me |go to |where(?:'s| is) )?(?:the )?(?:night|dark) ?side|where(?:'s| is) it (?:night|dark)(?: ?time)?(?: right)?(?: now)?|make it (?:night|dark)|show me (?:the )?(?:night|city lights|lights at night|earth at night)|(?:the )?city lights|who(?:'s| is) (?:sleeping|asleep)(?: now)?").test(low)) return { do: "side", night: true };
  if (on("(?:show me |go to |where(?:'s| is) )?(?:the )?(?:day|sunny|light|bright) ?side|where(?:'s| is) it (?:day|light|sunny)(?: ?time)?(?: right)?(?: now)?|make it (?:day|light|bright)|where(?:'s| is) the sun(?: shining)?(?: right)?(?: now)?").test(low)) return { do: "side", night: false };
  if (on("(?:show me |turn to |go to )?the other side(?: of (?:the )?(?:world|earth|globe))?|turn (?:it|around)|flip it(?: over)?").test(low)) return { do: "other" };
  const nudge = /^(?:(?:move|go|turn|pan|spin|a bit|a little)(?: (?:it|the globe|a bit|a little|slightly|more|further|to the|to|over))* ?)(left|right|north|south|east|west|up|down)(?: a (?:bit|little))?$/i.exec(said);
  if (nudge && !/^(?:go|move|turn|spin)\b.*\b(?:up|down)\b/i.test(said)) return { do: "nudge", way: { left: [-1, 0], west: [-1, 0], right: [1, 0], east: [1, 0], up: [0, 1], north: [0, 1], down: [0, -1], south: [0, -1] }[nudge[1].toLowerCase()] };
  if (on("stop (?:spinning|turning|moving|rotating)(?: it| the globe)?|hold (?:it )?still|keep it still|don't move").test(low)) return { do: "still" };
  if (on("(?:which|what) way is (?:north|up)|where(?:'s| is) north|(?:turn|put|make|point) (?:it )?(?:to )?(?:the )?north(?: up)?|straighten it").test(low)) return { do: "north" };
  if (on("reset(?: (?:it|the view|the globe|everything))?|start over|(?:take me )?back to the start|clear (?:it|everything|the (?:globe|map|screen))").test(low)) return { do: "reset" };
  if (on("(?:go )?back to (?:the )?normal(?: view| look| colou?rs)?").test(low)) return { plan: { action: "look", look: "natural" } };
  if (on("(?:close|exit|leave|quit)(?: (?:this|the (?:globe|map|world|window)|world))?|(?:i'm|i am|we're) done(?: here| with (?:this|it|the globe))?|that's (?:all|enough)|close (?:it|that)|(?:go )?back to (?:the )?chat|bye|goodbye|get me out of here").test(low)) return { do: "close" };
  if (on("thanks?(?: you)?(?: so much| a lot| very much)?|thank you(?: so much| very much)?|(?:that's |that was |this is )?(?:cool|awesome|nice|great|amazing|beautiful|wow|interesting|so cool|pretty)").test(low)) return { here: true, say: /thank/.test(low) ? "You're welcome. Where to next?" : "I love it too. Where to next?" };
  if (on("what can (?:you|i) (?:show|do|ask|see|say)(?: (?:me|you|here|with this|on (?:this|here)))*|what (?:else )?can (?:you|i|it|this) (?:show|do)(?: me| here)?|help(?: me)?|how does this work|how do i use (?:this|it)|what can i do(?: here)?|what should i (?:ask|try|look at)").test(low)) return { here: true, say: CAN };
  if (on("what am i (?:looking at|seeing)(?: here)?|what are (?:we|you) (?:looking at|showing(?: me)?)|what(?:'s| is) (?:this|that|on(?: the (?:globe|map|screen))?|on here|all this|all that|turned on)|what(?:'s| are) (?:these|those)").test(low)) return { do: "describe" };
  if (on(`(?:what(?:'s| is| are| do| does)|explain) (?:the |this |that |these |those |all the )+(?:(?:red|orange|yellow|green|blue|white|gold|purple|pink|little|small|coloured|colored|glowing) )*(?:dots?|marks?|spots?|points?|colou?rs?|circles?|lights?|lines?|pins?|things?|symbols?)(?: (?:mean|stand for|for|on (?:the globe|here|it)|there))*`).test(low)) { const shown = c.on.filter(id => LEGEND[id]); return { here: true, say: shown.length ? `On the globe now: ${listed(shown.map(id => LEGEND[id]))}. Press a mark and I say what it is.` : "No marks are on right now. Press Layers to choose some." }; }
  // ── Layers by voice ──────────────────────────────────────────────
  const only = /^(?:(?:show(?: me)?|i want(?: to see)?|leave|keep) )?(?:only|just|nothing but) (?:show(?: me)? )?(?:the )?(.{3,50}?)(?: on)?$/i.exec(said) ?? (/\bjust\b/i.test(text) ? /^show(?: me)? (?:the )?(.{3,50})$/i.exec(said) : null), wanted = only && layersSaid(only[1]);
  if (wanted?.every(Boolean)) return { do: "only", layers: wanted.flatMap(id => (id === "satellites" ? ["stations", "starlink"] : [id])) };
  if (on("(?:turn|switch) (?:it all|everything|all of (?:it|them)|all(?: the)? (?:layers|marks|dots)|them all|all that) off|(?:turn|switch) off (?:everything|all(?: of (?:it|them))?(?: the)?(?: layers| marks)?|it all)|(?:hide|remove|clear)(?: away)? (?:everything|all(?: of (?:it|them))?(?: the)?(?: layers| marks| dots)?|the (?:marks|dots))|(?:show me )?(?:just )?the (?:plain |empty |bare )(?:earth|globe|world)|no (?:marks|dots|layers)").test(low)) return { do: "only", layers: [] };
  if (on("(?:show(?: me)?|turn on|switch on) (?:everything|all(?: of (?:it|them))?(?: the)?(?: layers)?|it all)|turn (?:everything|it all|them all) (?:back )?on|put (?:it|everything|them) back(?: on)?").test(low)) return { do: "everything" };
  const off = /^(?:hide|remove|turn off|switch off|get rid of|take away|no more|stop showing(?: me)?) (?:the |all the |all )*(.{2,50})$/i.exec(said) ?? /^(?:turn|switch|take) (?:the |all the )*(.{2,50}?) off$/i.exec(said);
  if (off) {
    const ids = on(IT).test(off[1]) ? [c.told?.plan?.layer ?? (it?.layer && it.layer !== "place" ? it.layer : null)] : layersSaid(off[1]);
    // A layer by its own name has had its switch since the first World.
    if (ids.every(Boolean) && (ids.length > 1 || ids[0] === "satellites" || parseWorldCommand(said)?.action !== "layer")) return { do: "off", layers: ids.flatMap(id => (id === "satellites" ? ["stations", "starlink"] : [id])) };
  }
  if (on("what(?:'s| is| layers are) (?:turned )?on(?: right now| now)?|which layers are on|what(?:'s| is) showing").test(low)) return { do: "describe" };
  // ── Weather on the globe ─────────────────────────────────────────
  const most = /\b(hottest|warmest|coldest|coolest|freezing|raining|snowing|windiest|storming|foggy|thunderstorms?)\b/i.exec(said);
  if (most && on("(?:where(?:'s| is| are)|what(?:'s| is)|which (?:place|city) is|show me)(?: (?:it|there|the))*(?: (?:right now|now))? (?:hottest|warmest|coldest|coolest|freezing|raining|snowing|windiest|storming|foggy|thunderstorms?)(?: (?:place|city|spot))?(?: (?:right now|now|today|on earth|in the world|on the planet))*").test(low)) return { do: "extreme", what: most[1].toLowerCase() };
  const weather = /^(?:what(?:'s| is)|how(?:'s| is)|show me|is it) (?:the )?(?:weather|temperature|it|raining|snowing|hot|cold|warm|sunny|windy)(?: like)?(?: right now| now| today)? (?:in|at|near) (.{2,38}?)(?: right now| now| today)?$/i.exec(said), where = weather && placeSaid(weather[1]);
  if (where) return { do: "weather", name: where };
  const clock = /^what(?:'s| is)?(?: the)? time(?: is it)?(?: right now| now)? in (.{2,38}?)(?: right now| now)?$/i.exec(said), city = clock && placeSaid(clock[1]);
  if (city) return { do: "time", name: city };
  const between = /^how far (?:is|are)(?: it)?(?: from)? (.{2,38}?) (?:from|to|and) (.{2,38})$/i.exec(said), away = /^how far (?:away )?(?:is|are) (.{2,38}?)(?: away)?$/i.exec(said);
  if (between && placeSaid(between[1])) { const here = /^(?:here|me|us|home|my )/i.test(between[2]); if (here || placeSaid(between[2])) return { do: "far", name: placeSaid(between[1]), from: here ? HERE : placeSaid(between[2]) }; }
  if (away && placeSaid(away[1])) return { do: "far", name: placeSaid(away[1]), from: HERE };
  const head = /^what(?:'s| is| was) the capital (?:city )?of (?:the )?(.{3,30})$/i.exec(said), land = head && countryCalled(head[1]), capital = land && capitalOf(spokenCountry(land).replace(/^the /, ""));
  if (capital) return { say: `The capital of ${spokenCountry(land)} is ${capital.name}${capital.note ? `; ${capital.note}` : ""}.` };
  // "Any floods in Bangladesh", "are there fires in Greece": quakes have their own reader.
  const named = /^(?:(?:are|were|is|was) there |have there been |do they have |show me |what about )?(?:any |the |some |many )*(.{4,24}?)(?: (?:going on|burning|happening|active))? (?:in|near|around|close to) (.{2,30}?)(?: (?:today|now|right now|lately|recently|this week))?$/i.exec(said), sort = named && KINDS.find(([id, pattern]) => id !== "quakes" && on(pattern).test(named[1]))?.[0];
  if (sort && placeSaid(named[2])) return { do: "kind", kind: sort, name: placeSaid(named[2]) };
  // ── Time travel, within the week the sources keep ────────────────
  if (on("(?:go back|show me|what (?:was|happened|did it look like)|rewind(?: to)?|how was it) ?(?:to )?(?:yesterday|a day|one day|(?:\\d|two|three|four|five|six|seven) days(?: (?:ago|back))?|last week|a week(?: ago)?|(?:\\d+|a few|two|three|six|twelve) hours(?: (?:ago|back))?)").test(low)) {
    const n = /(\d+|two|three|four|five|six|seven|twelve|a few)/.exec(low)?.[1], count = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, twelve: 12, "a few": 3 }[n] ?? Number(n ?? 1);
    const hours = /week/.test(low) ? 167 : /hours/.test(low) ? count : count * 24;
    return { do: "then", hours: Math.min(167, hours) };
  }
  if (on("(?:replay|play(?: back)?|show me) (?:(?:the )?(?:last|past|whole) (?:week|7 days|seven days)|the week|time ?lapse|a time ?lapse|the replay)(?: over)?|replay").test(low)) return { do: "replay" };
  if (on("(?:turn off|mute|switch off) (?:your voice|the (?:sound|voice)|yourself)|mute|be quiet|don't talk|stop talking|shut up|silence|turn your voice off").test(low)) return { do: "mute", on: true };
  if (on("unmute|(?:turn|switch) (?:your voice|the sound|the voice) (?:back )?on|talk (?:to me )?again|turn on your voice").test(low)) return { do: "mute", on: false };
  return null;
}

/** "Any fires there": what of one kind lies at a place, in words. */
export function kindThere(id, c, name, lies, where = "in") {
  const set = KINDS.find(([key]) => key === id), found = set[2].flatMap(c.items).filter(item => set[3](item) && finite(item.lat) && lies(item)).sort((a, b) => (b.time ?? 0) - (a.time ?? 0));
  const from = [...new Set(set[2].map(layer => ({ events: "NASA EONET", disasters: "GDACS", quakes: "USGS" })[layer]))];
  if (!found.length) return { list: found, text: `${listed(from)} ${from.length > 1 ? "list" : "lists"} no ${many(id)} ${/^that area/.test(name) ? "in" : where} ${name} right now.` };
  return { list: found, text: `${found.length === 1 ? "One" : whole(found.length)} ${/^that area/.test(name) ? "in" : where} ${name}: ${found.slice(0, 4).map(item => `${item.title}, ${ago(item.time, c.now)}`).join("; ")}.` };
}
/** Where it is hottest, or where it rains, among the airports that report. */
export function extremeOf(what, items, fahrenheit) {
  const warm = temp => (fahrenheit ? `${Math.round(temp * 9 / 5 + 32)} degrees Fahrenheit, which is ${Math.round(temp)} Celsius` : `${Math.round(temp)} degrees Celsius, which is ${Math.round(temp * 9 / 5 + 32)} Fahrenheit`), from = `Of the ${items.length} cities whose airports report to me`;
  const wet = { raining: /rain|shower|drizzle/i, snowing: /snow/i, storming: /thunder/i, thunderstorm: /thunder/i, thunderstorms: /thunder/i, foggy: /fog|mist/i }[what];
  if (wet) { const list = items.filter(e => wet.test(e.sky ?? "")); return { list, text: list.length ? `${from}, ${list.length === 1 ? "one says so" : `${list.length} say so`} now: ${listed(list.slice(0, 6).map(e => e.city))}${list.length > 6 ? ` and ${list.length - 6} more` : ""}.` : `${from}, none says so right now.` }; }
  if (what === "windiest") { const wind = e => Number(/Wind ([\d,]+)/.exec(e.facts.join(" "))?.[1] ?? 0), top = items.toSorted((a, b) => wind(b) - wind(a))[0]; return { list: [top], text: `${from}, it is windiest in ${top.city}: ${/(Wind [^,]+(?:, gusts [^,]+)?)/.exec(top.facts.join("; "))?.[1].toLowerCase().split(";")[0]}.` }; }
  const cold = /cold|cool|freez/.test(what), ranked = items.toSorted((a, b) => (cold ? a.temp - b.temp : b.temp - a.temp)), [top, next] = ranked;
  return { list: ranked.slice(0, 5), text: `${from}, it is ${cold ? "coldest" : "hottest"} in ${top.city}: ${warm(top.temp)}.${next ? ` Then comes ${next.city} with ${fahrenheit ? Math.round(next.temp * 9 / 5 + 32) : Math.round(next.temp)}.` : ""}` };
}
/** How far, in words people use. */
export function farWords(name, from, a, b, { flying = false, wide = false, fahrenheit = false } = {}) {
  const km = distanceKm(a, b), step = value => (value < 20 ? 1 : value < 100 ? 5 : value < 600 ? 10 : 50), near = value => whole(Math.round(value / step(value)) * step(value)), miles = km / 1.609344;
  if (km < 8) return `That is where you are, as far as I know: ${from}.`;
  const air = miles / 500 + 0.5, hours = Math.round(air * 2) / 2;
  return `${wide ? `The middle of ${name}` : upper(name)} is about ${fahrenheit ? `${near(miles)} miles, or ${near(km)} kilometres,` : `${near(km)} kilometres, or ${near(miles)} miles,`} from ${from} in a straight line.${flying || miles > 400 ? miles > 120 ? ` A direct flight would take about ${air < 1.75 ? `${Math.round(air * 6) * 10} minutes` : `${hours} hours`} in the air.` : " That is too short for a flight." : ""}`;
}
export { comes as comesWords };
