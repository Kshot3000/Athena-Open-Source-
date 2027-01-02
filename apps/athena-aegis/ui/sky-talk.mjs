/**
 * SKY-TALK-1: what people say after something about the sky was told: "do I need
 * a telescope", "where do I look", "how many will I see", "what is it called",
 * "how long is it light". Everything is worked out here from the same figures as
 * the Night sky page, or stands in the lists below. No model, no network.
 *
 * Shower rates: International Meteor Organization, meteor shower calendar. Names
 * of full Moons: The Old Farmer's Almanac. Distances of stars: Hipparcos and Gaia,
 * rounded. Sun and eclipse glasses: NASA.
 */
import * as A from "./vendor/sky/astronomy.min.js";
import { kept } from "./kept-pattern.mjs";
import { bestTime, clock, compass, findTarget, observerAt, showersAhead, skyAt, targetById, whenLabel, whenSun, whereText } from "./sky-math.mjs";

const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
export const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim()
  .replace(/^(?:(?:hey|hi|ok|okay|so|and|but|wait|um|wow|cool|well|now|please|athena|oh|tell me|do you know) )+(?=\w)/, "").replace(/(?: (?:please|athena|exactly|actually|anyway|really|though))+$/, "");
const is = (form, said) => kept(`^(?:${form})$`).test(said);
const IT = "(?:it|that|this|that one|them|those|these|one)", SEE = "(?:see|look at|watch|find|spot|look for|view)";

/** How many an hour, under a perfect sky with the radiant overhead, and when in the night. */
const RATE = { Quadrantids: 80, Lyrids: 18, "Eta Aquariids": 50, Perseids: 100, Orionids: 20, Leonids: 10, Geminids: 150, Ursids: 10 };
const MOONS = ["the Wolf Moon", "the Snow Moon", "the Worm Moon", "the Pink Moon", "the Flower Moon", "the Strawberry Moon", "the Buck Moon", "the Sturgeon Moon", "the Corn Moon", "the Hunter's Moon", "the Beaver Moon", "the Cold Moon"];
const WHY = { 0: "because wolves were heard howling in the winter", 1: "after the snow of February", 2: "after the worms that come up when the ground thaws", 3: "after pink wildflowers that bloom then. It won't look pink", 4: "after the flowers of May", 5: "because strawberries are ripe then. It won't look red for that", 6: "because young bucks grow their antlers then", 7: "after the big fish that were caught in the Great Lakes in August", 8: "after the corn harvest", 9: "because people hunted then to store food for the winter", 10: "after the beavers that get ready for winter", 11: "after the long, cold nights" };
/** The Harvest Moon is the full Moon nearest to the start of fall, in September or October. */
export function moonName(date, place) {
  const month = Number(new Intl.DateTimeFormat("en-US", { timeZone: place.zone, month: "numeric" }).format(date)) - 1;
  if (month === 8 || month === 9) { const fall = whenSun(180, new Date(Date.UTC(date.getUTCFullYear(), 8, 1))); if (Math.abs(date - fall) <= 14.8 * DAY) return { name: "the Harvest Moon", why: "because its light helped farmers bring in the harvest after sunset" }; }
  return { name: MOONS[month], why: WHY[month] };
}
/** Light-years, rounded as well as they are known. */
const FAR = { Sirius: "8.6", "Rigil Kentaurus": "4.4", "Alpha Centauri": "4.4", Vega: "25", Arcturus: "37", Capella: "43", Rigel: "about 860", Betelgeuse: "somewhere between 500 and 700", Aldebaran: "65", Antares: "about 550", Spica: "about 250", Pollux: "34", Castor: "51", Deneb: "roughly 2,000", Altair: "17", Procyon: "11", Canopus: "about 310", Fomalhaut: "25", Regulus: "79", Polaris: "about 430", Achernar: "about 140" };
const SIGNS = [["Capricornus", 1, 19], ["Aquarius", 2, 18], ["Pisces", 3, 20], ["Aries", 4, 19], ["Taurus", 5, 20], ["Gemini", 6, 20], ["Cancer", 7, 22], ["Leo", 8, 22], ["Virgo", 9, 22], ["Libra", 10, 22], ["Scorpius", 11, 21], ["Sagittarius", 12, 21], ["Capricornus", 12, 31]];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const signOf = (month, day) => SIGNS.find(([, m, d]) => month < m || month === m && day <= d)[0];
const SIGN_NAMES = { capricorn: "Capricornus", scorpio: "Scorpius", aquarius: "Aquarius", pisces: "Pisces", aries: "Aries", taurus: "Taurus", gemini: "Gemini", cancer: "Cancer", leo: "Leo", virgo: "Virgo", libra: "Libra", sagittarius: "Sagittarius" };
const bornOn = text => { const [, name, day] = kept(`^(?:(?:my birthday is|i was born|its|on|im born) )*(?:on )?(?:the )?(${MONTHS.join("|")}|${MONTHS.map(m => m.slice(0, 3)).join("|")}) (\\d{1,2})(?:st|nd|rd|th)?(?: \\d{4})?$`).exec(text) ?? []; const month = name ? MONTHS.findIndex(m => m.startsWith(name.slice(0, 3))) + 1 : 0; return month && day > 0 && day < 32 ? signOf(month, Number(day)) : null; };

const spell = ms => { const h = Math.floor(ms / HOUR), m = Math.round(ms % HOUR / MINUTE); return m === 60 ? h ? `${h + 1} hours` : "1 hour" : !h ? `${m} minute${m === 1 ? "" : "s"}` : `${h} hour${h === 1 ? "" : "s"}${m ? ` and ${m} minute${m === 1 ? "" : "s"}` : ""}`; };
/** Sunrise, sunset and the time between, `days` from today; null where the Sun does not rise or set that day. */
export function daylight(now, place, days = 0) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: place.zone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(now).map(p => [p.type, Number(p.value)]));
  const midnight = new Date(now.getTime() - (parts.hour * 60 + parts.minute) * MINUTE + days * DAY), observer = observerAt(place);
  const rise = A.SearchRiseSet(A.Body.Sun, observer, 1, midnight, 1)?.date, set = rise && A.SearchRiseSet(A.Body.Sun, observer, -1, rise, 1)?.date;
  return rise && set ? { rise, set, long: set - rise } : null;
}
function dayTold(now, place, days) {
  const day = daylight(now, place, days), next = daylight(now, place, days + 1); if (!day) return `In ${place.name} the Sun does not both rise and set ${days ? "that day" : "today"}.`;
  const change = next ? Math.round((next.long - day.long) / MINUTE) : 0, word = days === 1 ? "Tomorrow" : "Today";
  return `${word} the Sun is up for ${spell(day.long)} in ${place.name}, from ${clock(day.rise, place)} to ${clock(day.set, place)}. It is light for about half an hour longer at each end.${days ? "" : change > 0 ? ` Tomorrow has ${change} minute${change === 1 ? "" : "s"} more.` : change < 0 ? ` Tomorrow has ${-change} minute${change === -1 ? "" : "s"} less.` : ""}`;
}
function longer(now, place) {
  const a = daylight(now, place, 0), b = daylight(now, place, 7), turn = [90, 270].map(at => whenSun(at, now)).sort((x, y) => x - y)[0];
  if (!a || !b) return ""; const week = Math.round((b.long - a.long) / MINUTE), up = week > 0;
  return `${up ? "Yes, they are getting longer" : "No, they are getting shorter"}: ${place.name} ${up ? "gains" : "loses"} ${Math.abs(week) < 2 ? "only about a minute" : `about ${Math.abs(week)} minutes`} in the next week. That goes on until ${new Intl.DateTimeFormat("en-US", { timeZone: place.zone, month: "long", day: "numeric" }).format(turn)}, the ${up ? "longest" : "shortest"} day.`;
}

const moonNow = now => { const turn = A.MoonPhase(now); return { turn, lit: Math.round(A.Illumination(A.Body.Moon, now).phase_fraction * 100), growing: turn < 180 }; };
const kindOf = about => about.coming === "meteors" || /^(?:shower|meteors)$/.test(about.ask ?? "") ? "meteors" : about.coming === "moon" || /^(?:phase|isPhase|moon|moonrise|noMoon)$/.test(about.ask ?? "") || about.target === "body:Moon" ? "moon"
  : /^(?:eclipse|lunar|solar)$/.test(about.coming ?? "") || about.ask === "total" ? "eclipse" : /^(?:season|sun)$/.test(about.ask ?? "") || about.target === "body:Sun" ? "sun" : about.ask === "milky" ? "milky" : about.target ? "thing" : "sky";

/** With what a thing is seen. */
function seenWith(target) {
  if (target.id === "body:Neptune") return "You need a telescope for it, or good binoculars and a very dark place. Even then it is only a tiny blue dot.";
  if (target.id === "body:Uranus") return "Binoculars are best. With your eyes alone it is just barely there, and only in a really dark place.";
  const more = { "body:Jupiter": " With binoculars you can also see its four big moons, as tiny dots in a row beside it.", "body:Saturn": " For its rings you need a small telescope. Binoculars don't show them.", "body:Venus": " In a small telescope it has the shape of a little moon.", "body:Mars": " In a telescope it is a small orange disk." }[target.id];
  return target.kind === "constellation" ? `No, just your eyes. Binoculars are too close up: they show only a piece of ${target.name}.` : `No, your eyes are enough.${more ?? ""}`;
}

/** The eclipse she named: when it begins and ends. */
function eclipseLong(about, now, place) {
  const moon = A.SearchLunarEclipse(now); let e = moon; const sun = A.SearchLocalSolarEclipse(now, observerAt(place));
  for (let i = 0; i < 6 && (e.kind === "penumbral" || skyAt(e.peak.date, place).bodies.Moon.alt < 3); i++) e = A.SearchLunarEclipse(new Date(e.peak.date.getTime() + 10 * DAY));
  const solar = about.coming === "solar" || about.of === "sun" || about.coming === "eclipse" && sun.peak.time.date < e.peak.date;
  if (solar) { const from = sun.partial_begin.time.date, to = sun.partial_end.time.date; return { solar, text: `From start to end about ${spell(to - from)}: from ${clock(from, place)} to ${clock(to, place)}.${sun.total_begin && sun.kind === "total" ? ` The Sun is fully covered for only ${Math.round((sun.total_end.time.date - sun.total_begin.time.date) / 6000) / 10} minutes of it.` : ` The most of it is at ${clock(sun.peak.time.date, place)}.`}` }; }
  const half = e.sd_partial * MINUTE, from = new Date(e.peak.date - half), to = new Date(e.peak.date.getTime() + half);
  return { solar, text: `About ${spell(2 * half)}: from ${clock(from, place)} to ${clock(to, place)}.${e.sd_total ? ` For ${Math.round(e.sd_total * 2)} minutes of it the whole Moon is dark red.` : " Only a part of the Moon goes dark."}` };
}

/** First sentences about daylight and the signs, which need no talk before them. `{say}`, `{say, asks}` or `{request}`. */
export function skyStart(content, { now = new Date(), place }) {
  const text = plain(content); if (!text || text.length > 90) return null; const when = / tomorrow$/.test(text) ? 1 : 0, said = text.replace(/ (?:tomorrow|today|here|right now|now|in total)$/, "").replace(/ (?:today|here)$/, "");
  if (is("how (?:long|many hours)(?: of (?:day ?light|sun ?light|light))? (?:is|are|does|will) (?:it|there|the (?:day|sun|daylight)|we)(?: (?:be|have|get|stay|last))?(?: (?:light|up|out|light out|light outside|left))?|how (?:much|many hours of) (?:day ?light|sun ?light)(?: (?:do we (?:have|get)|is there|are there|is left))?|how long is the day|how long are the days(?: (?:right now|this time of year))?", said) && !/^how long is (?:it|there)$|^how long (?:is|will) (?:it|there) (?:be|last|stay)$|^how long does (?:it|there)/.test(said)) return { say: dayTold(now, place, when), about: { ask: "sun", light: true, days: when } };
  if (is("(?:are|is|when do) the days? (?:getting|becoming|get|start getting|starting to get)(?: any)? (?:longer|shorter)(?: (?:again|yet|already))*", said)) return { say: longer(now, place), about: { ask: "sun", light: true, days: 0 } };
  const sign = kept(`^(?:im|i am) an? (${Object.keys(SIGN_NAMES).join("|")})(?: (?:and )?(?:where is (?:it|that|my (?:sign|constellation))|can i see (?:it|my (?:sign|constellation))|show (?:it to me|me(?: it)?)))$`).exec(text)?.[1]; if (sign) return { request: { target: findTarget(SIGN_NAMES[sign])?.id } };
  if (is("(?:what(?:s| is)|which is|where is|show me|can i see) my (?:(?:star )?(?:constellation|sign) in the sky|constellation)", text)) return { say: "That depends on your birthday. What day is it?", asks: true };
  return null;
}
/** The answer to "what day is it" above. */
export const skyBorn = content => { const sign = bornOn(plain(content)); return sign ? { request: { target: findTarget(sign)?.id } } : null; };

/** Is this "what can I see in the sky tonight" in one of its many forms? They open the same view. */
export const skyAsked = content => { const text = plain(content); return is("what (?:can|could|will|would|should) (?:i|we|you) (?:be able to )?(?:see|look (?:at|for)|watch|find|spot)(?: up)? (?:in the (?:night )?sky|up there|in the stars)(?: (?:tonight|right now|now|this evening|today))?|what (?:can|could|will) (?:i|we) see (?:tonight|up there|up there tonight)|what (?:can|could|will) (?:i|we) (?:see|look at)(?: (?:tonight|this evening))? in the (?:night )?sky(?: tonight)?|(?:is there )?anything (?:good|interesting|cool|fun|special|worth seeing) (?:in the (?:night )?sky|up there)(?: (?:tonight|right now|now|this evening))?|whats (?:good|interesting|cool|special|going on|happening) in the (?:night )?sky(?: (?:tonight|right now|now|this evening))?", text); };

/**
 * @param about the sky she spoke about last: the request the Night sky page answered
 * @returns {{say}|{ask}|{request}|null} `ask` is a whole question for the readers after this one
 */
export function skyMore(content, about, { now = new Date(), place }) {
  const text = plain(content); if (!about || about.ask === "station" || !text || text.length > 80) return null;
  const kind = kindOf(about), target = about.target ? targetById(about.target) : null, tonight = /\b(?:tonight|this evening)\b/.test(text), bare = text.replace(/ (?:tonight|this evening|then|there|that night|right now|now)$/, "");
  // Clouds are the weather's.
  if (is(`(?:is it|will it|its|is it going to|is the sky|will the sky|are there|will there be)(?: going to)?(?: be| stay)? (?:cloudy|clear|overcast|any clouds|clouds|clear skies)(?: (?:tonight|then|that night|tomorrow))?|what about (?:the )?clouds|is the weather (?:good|ok|okay|clear)(?: for (?:it|that))?`, text)) return { ask: `is it going to be cloudy ${/tomorrow/.test(text) ? "tomorrow night" : "tonight"}` };
  if (kind === "meteors") {
    const event = showersAhead(now, place).find(e => about.shower ? e.name.toLowerCase().includes(about.shower) : e.seen), from = event && targetById(event.target).name; if (!event) return null;
    if (is(`where (?:do|should|can) (?:i|we) (?:look|see ${IT})(?: for ${IT})?|(?:which|what) (?:way|direction|part of the sky)(?: (?:do|should) i look)?|where (?:is|are|will) (?:it|they|that)(?: be)?|where in the sky(?: (?:is|are) (?:it|they))?`, bare)) { const local = Number(new Intl.DateTimeFormat("en-US", { timeZone: place.zone, hour: "numeric", hourCycle: "h23" }).format(event.date)), night = new Date(event.date.getTime() + ((27 - local) % 24) * HOUR), at = skyAt(night, place).at(targetById(event.target)); return { say: `No single place: the streaks cross the whole sky. Lie back, so that you see as much of it as you can, and face the darkest part. They seem to come from ${from}${at.alt > 10 ? `, which stands ${whereText(at)} at 3 in the morning` : ""}.` }; }
    if (is(`(?:what|whats the best|when is the best|whats a good) time(?: is (?:it )?best| (?:should|do) i (?:go out|look|go outside|watch)| to (?:see ${IT}|go(?: out(?:side)?)?|look|watch))?|when (?:should|do) i (?:go out|look|watch|go outside)|when is (?:it|that|the best)(?: best)?|how late`, bare)) return { say: `After midnight, until it begins to get light. Then your side of the Earth runs into them head on. ${event.name === "Geminids" ? "The Geminids are good earlier too, from about 10 PM. " : ""}This time they peak ${whenLabel(event.date, place, now, true)}, and the nights before and after are worth a look as well.` };
    if (is(`how many(?: (?:of them|meteors|shooting stars|streaks|stars))?(?: (?:will|can|could|do|would) (?:i|we|you)(?: be able to)? (?:see|expect)| are there| an hour| per hour)*`, bare)) { const n = RATE[event.name], lit = moonNow(event.date).lit; return { say: `Under a perfectly dark sky up to about ${n} an hour. From a yard near a town it is a fraction of that, maybe ${n >= 50 ? `${Math.round(n / 50) * 10} or so` : "a few"}.${lit > 60 ? ` The Moon is ${lit} percent lit that night, and it will hide the faint ones.` : " The Moon won't bother you much this time."} Give it half an hour: they come in bursts.` }; }
    if (is(`(?:do|will|would) i need (?:a |any |my )?(?:telescope|binoculars|special equipment|equipment|glasses|anything)(?: for (?:it|that|them))?|can i see (?:it|them) (?:without (?:a )?(?:telescope|binoculars)|with my (?:own |naked )?eyes?)`, text)) return { say: "No, and a telescope would only be in the way: they cross the whole sky in a second. Just your eyes, a dark place, and about twenty minutes without your phone, so that they get used to the dark." };
    if (is("(?:can|will) (?:i|we) (?:be able to )?see (?:it|them)(?: from (?:here|my (?:house|yard|backyard)|home))?|(?:is|are) (?:it|they) visible(?: from here)?", bare)) return { say: event.seen ? `Yes, from ${place.name} you can, when the sky is clear. The farther from streetlights, the more you see.` : `Hardly. ${from} does not climb high enough over ${place.name}.` };
    if (is("what (?:causes|makes) (?:it|them|that)|what (?:are|is) (?:they|it|a meteor shower|shooting stars)(?: made of)?|where do they come from|are they (?:really )?stars", bare)) return { say: "They are not stars but crumbs of dust, most no bigger than a grain of sand. A comet left them along its path, and each year the Earth runs through them. They burn up about 60 miles (100 km) above you." };
    if (is("(?:is it|are they|is that) (?:dangerous|safe)|can (?:it|they|one) (?:hit|hurt) (?:me|us|the earth)|(?:will|do) they (?:hit|reach|land on)(?: the)? (?:earth|ground|us)", bare)) return { say: "No danger at all. The crumbs burn up about 60 miles (100 km) above the ground." };
    if (is(`(?:remind|tell|alert|wake) me (?:(?:about|of) (?:it|that|them)|then|that (?:night|day|evening)|when it (?:is|starts|happens|comes)|to (?:look(?: at it| for them)?|watch(?: it| them)?|see it|go out(?:side)?)|on the (?:day|night))(?: then| that night)?|set a reminder(?: for (?:it|that|then|that night))?`, text)) return { ask: "remind me about the next meteor shower" };
  }
  if (kind === "moon") {
    const coming = about.coming === "moon" || about.ask === "phase" && about.phase === "full";
    if (is("(?:what(?:s| is) (?:it|that|this|that one|this moon|the moon) called|(?:does|has|did) it (?:have|got) a name|what(?:s| is) (?:its|the) name(?: of (?:it|that|this moon))?|what do they call it|which moon is (?:it|that)|what (?:kind of )?moon is (?:it|that|this))", bare)) { const date = coming ? A.SearchMoonPhase(180, now, 40)?.date : null, phase = moonNow(now); if (date || phase.turn > 173 && phase.turn < 187) { const named = moonName(date ?? now, place); return { say: `It is ${named.name}, ${named.why}. The old names come from Native American and early American farmers' calendars.` }; } }
    if (is("(?:is it|is the moon|its) (?:waxing|waning|growing|shrinking|getting (?:bigger|smaller|fuller))(?: or (?:waxing|waning|growing|shrinking|(?:getting )?(?:bigger|smaller)))?", bare)) { const m = moonNow(now); return { say: m.turn < 4 || m.turn > 356 ? "Right now it is a new Moon, so from tomorrow on it is waxing: it grows." : m.turn > 176 && m.turn < 184 ? "Right now it is full, so from here on it is waning: it shrinks." : m.growing ? `Waxing: it is growing. ${m.lit} percent of it is lit now.` : `Waning: it is shrinking. ${m.lit} percent of it is lit now.` }; }
    if (is("how (?:full|much of it|bright) is (?:it|the moon)(?: lit)?|how much(?: of it)? is lit", bare)) return { say: `${moonNow(now).lit} percent of it is lit now.` };
    if (is("(?:do|will) i need (?:a )?(?:telescope|binoculars)(?: for (?:it|that))?", bare)) return { say: "No, your eyes are enough. Binoculars show you its craters. They look best along the line between light and dark, so around half Moon and not when it is full." };
    if (is("(?:remind|tell|alert) me (?:(?:about|of) (?:it|that)|then|that (?:night|day|evening)|when it (?:is|happens|comes)|on the (?:day|night))|set a reminder(?: for (?:it|that|then|that night))?", text) && coming) return { ask: "remind me about the next full moon" };
    if (is("why is (?:it|the moon) (?:so )?(?:big|large|huge|low)", bare)) return { say: "It isn't bigger. Near the horizon your eyes compare it with houses and trees, and it seems huge. Hold up your thumb: it covers the Moon just as well when it is high." };
    if (is("why is (?:it|the moon) (?:so )?(?:orange|red|yellow)", bare)) return { say: "Because it is low. Its light then comes through much more air, which takes out the blue and leaves the orange. Smoke and dust do the same." };
  }
  if (kind === "eclipse") {
    if (is("how long(?: (?:does|will|is|would) (?:it|that|the eclipse)(?: (?:last|take|go on|be))?)?|(?:when|what time) does (?:it|that) (?:start|begin|end)", bare)) return { say: eclipseLong(about, now, place).text };
    if (is("(?:can|will|could) (?:i|we) (?:be able to )?see (?:it|that)(?: from (?:here|home|my (?:house|yard)))?|is (?:it|that) visible(?: from here)?|will it be visible(?: from)? here", bare)) return { say: about.ask === "total" ? null : `Yes. I only named one that you can see from ${place.name}, if the sky is clear.` };
    if (is("(?:is|will) (?:it|that)(?: be)? (?:safe|dangerous|bad)(?: (?:to (?:look at|watch|see)(?: it)?|for (?:my|your|the) eyes))?|(?:can|should|may) i look (?:at it|directly at it|straight at it)|do i need (?:special |eclipse |any )?(?:glasses|a telescope|equipment|binoculars)(?: for (?:it|that))?|will it hurt my eyes", bare)) return { say: eclipseLong(about, now, place).solar ? "Not without eclipse glasses. Sunglasses don't help, however dark, and a camera or binoculars make it worse. The glasses must say ISO 12312-2. Without them, let the Sun shine through a small hole in a card and look at the spot on the ground." : `${/need/.test(bare) ? "No, it is" : "Yes,"} quite safe. It is only the Moon going into the shadow of the Earth. You need nothing but your eyes.` };
    if (is("(?:remind|tell|alert) me (?:(?:about|of) (?:it|that)|then|that (?:night|day|evening)|when it (?:is|happens|comes))|set a reminder(?: for (?:it|that|then|that night))?", text)) return { ask: "remind me about the next eclipse" };
  }
  if (kind === "sun") {
    if (is("(?:what about|and|how about) tomorrow|tomorrow", text) && about.light) return { say: dayTold(now, place, 1), days: 1 };
    if (is("how long is it (?:light|up)(?: (?:out|outside|for))?|how long is (?:it up|the day)", bare)) return { say: dayTold(now, place, about.days === 1 ? 1 : 0) };
    if (is(`(?:when|what time) (?:does|will) (?:it|the sun) (?:come up|rise|get light|go down|set|get dark)`, bare)) { const day = daylight(now, place, about.days === 1 || /tomorrow/.test(text) ? 1 : 0); return day ? { say: `${about.days === 1 ? "Tomorrow" : "Today"} the Sun ${/up|rise|light/.test(bare) ? `comes up at ${clock(day.rise, place)}` : `goes down at ${clock(day.set, place)}`} in ${place.name}.` } : null; }
  }
  if (target && kind !== "sun") {
    const name = target.kind === "moon" ? "the Moon" : target.name, Name = name[0].toUpperCase() + name.slice(1);
    if (is(`how (?:do|can|would|will) i (?:find|spot|recogni[sz]e|know) ${IT}(?: in the sky| when i see it)?|how will i know(?: (?:its|which one) (?:it|it is|is it))?|what does it look like(?: (?:in the sky|from here))?|what am i looking for`, bare)) return target.kind === "planet" && target.id !== "body:Uranus" && target.id !== "body:Neptune" ? { request: { target: target.id }, more: " It shines steadily and doesn't twinkle the way stars do." } : { request: { target: target.id } };
    if (is(`is (?:it|that|this) (?:a|an|really a) (?:planet|star|constellation|plane|satellite)(?: or (?:a |an )?(?:planet|star|constellation|plane|satellite))*`, bare) && about.ask !== "bright") return { say: target.kind === "planet" ? `${Name} is a planet. That is why it shines steadily. A star twinkles.` : target.kind === "star" ? `${Name} is a star, a sun far away. That is why it twinkles.` : target.kind === "constellation" ? `${Name} is a constellation: a figure that people saw in a group of stars.` : "The Moon is neither. It goes around the Earth." };
    if (is(`(?:do|will|would) i need (?:a |any |my )?(?:telescope|binoculars|special equipment|equipment|anything)(?: for (?:it|that)| to see it)?|(?:can|could) i see ${IT} (?:without (?:a )?(?:telescope|binoculars)|with my (?:own |naked |bare )?eyes?|with(?:out)? binoculars)|is it visible to the naked eye`, bare)) return { say: target.id === "body:Moon" ? "No, your eyes are enough. Binoculars show you its craters." : seenWith(target).replace(/^No, (?=just|your)/, /^(?:can|is)/.test(bare) ? "Yes, " : "No, ") };
    if (/^(?:can|could|will) (?:i|we) (?:be able to )?see (?:its|the|his|her|saturns) rings$/.test(bare) && target.id === "body:Saturn") return { say: "With a small telescope, yes, from about 25 times upward, and it is a sight you don't forget. With your eyes or binoculars it is only a bright dot." };
    if (/^(?:can|could|will) (?:i|we) (?:be able to )?see (?:its|the|jupiters) moons$/.test(bare) && target.id === "body:Jupiter") return { say: "Yes, four of them, with binoculars held very still: tiny dots in a row beside it. They move from one night to the next." };
    if (is(`how far(?: away)?(?: is ${IT}| are (?:they|its stars))?(?: away| from (?:here|us|earth))?`, bare) && (target.kind === "star" || target.kind === "constellation")) { if (target.kind === "star") return FAR[target.name] ? { say: `${Name} is ${FAR[target.name]} light-years away. The light you see left it that long ago.`.replace(/(between .+? light-years away)\. The light.*/, "$1. It is hard to measure.") } : null; return { say: `There is no one distance: its stars are far apart from each other and only seem close together from here.${{ Orion: " In Orion, red Betelgeuse is somewhere between 500 and 700 light-years away and blue Rigel about 860.", "Ursa Major": " Most of the Big Dipper's stars are about 80 light-years away.", "Ursa Minor": " The North Star is about 430 light-years away." }[target.name] ?? ""}` }; }
  }
  if (about.ask === "bright" && is("(?:is|could|might|can) (?:it|that)(?: be)? (?:a|an) (?:planet|star|plane|airplane|satellite|drone|ufo)(?: or (?:a |an )?(?:planet|star|plane|airplane|satellite|drone|ufo))*|what if it (?:moves|blinks|is moving|is blinking)|it(?:s| is)? (?:moving|moves|blinking|blinks)|how (?:can|do) i tell(?: the difference)?|are you sure", bare)) return { say: /mov/.test(text) ? "Then it is no star and no planet. If it moves evenly and never blinks, it is a satellite. If it blinks red or green, it is a plane." : /blink/.test(text) ? "Then it is a plane, or a drone if it stands still and turns." : "Watch it for a minute. If it moves, it is a satellite or, when it blinks, a plane. If it stands still and twinkles, it is a star. If it stands still and shines steadily, it is a planet." };
  if (kind === "sky" || about.ask === "planets" || about.ask === "milky") {
    if (is(`(?:do|will|would) i need (?:a |any |my )?(?:telescope|binoculars|special equipment|equipment|anything)(?: for (?:it|that|them))?|(?:can|could) i see ${IT}(?: all)? (?:without (?:a )?(?:telescope|binoculars)|with my (?:own |naked )?eyes?)`, bare)) return { say: kind === "milky" ? "No, your eyes are best for it. What you need is a really dark place, far from any town, and no bright Moon."   : `${/^(?:can|could)/.test(bare) ? "Yes," : "No,"} you can see all of that with your eyes. Go where it is dark and give them about twenty minutes. Binoculars add the craters of the Moon and the four big moons of Jupiter.` };
    if (is("(?:what|whats the best|when is the best|whats a good) time(?: is (?:it )?best| (?:should|do|can) i (?:go out|look|go outside|watch|see (?:it|them))| to (?:go(?: out(?:side)?)?|look|see (?:it|them)))?|when (?:should|do|can) i (?:go out|look|watch|go outside|see (?:it|them))", bare)) { const best = bestTime(now, place); return { say: best.why === "now" ? "Now is a good time: it is dark." : `From about ${whenLabel(best.date, place, now, true).replace(/^at /, "")}, when it is properly dark.` }; }
    if (is("where (?:do|should) i (?:look|go|start)|(?:which|what) (?:way|direction)(?: do i look)?", bare)) { const sky = skyAt(bestTime(now, place).date, place), top = ["Venus", "Jupiter", "Saturn", "Mars"].map(each => ({ each, at: sky.bodies[each] })).filter(({ at }) => at.alt > 8 && at.mag < 1.5).sort((a, b) => a.at.mag - b.at.mag)[0]; return { say: top ? `Start in the ${compass(top.at.az)}, where ${top.each} shines brightest. On the Night sky page you can drag the sky around and see what stands where.` : "On the Night sky page you can drag the sky around: what you see there stands in the same direction outside." }; }
  }
  return null;
}
