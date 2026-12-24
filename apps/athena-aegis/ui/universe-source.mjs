/**
 * UNIVERSE-1: the places beyond the planets, where they are, and what is true
 * of them. No drawing. Distances are in light years, directions are right
 * ascension and declination (J2000) in degrees.
 */
import { starAt } from "./solar-source.mjs";

export const SUN_KM = 695700, LY_KM = 9.4607e12, SUN_LY = SUN_KM / LY_KM;
/** The scales, from home outward. `span` is how much is in sight to each side of the middle, `at` what the eye circles. */
export const SCALES = Object.freeze([
  { id: "planets", name: "Planets" },
  { id: "stars", name: "Stars", at: "home", span: 14, pitch: 0.42, title: "The stars next door", tell: "Every dot is a real star in its real place. The nearest one is so far that its light needs more than four years to reach us." },
  { id: "galaxy", name: "Milky Way", at: "center", span: 50000, pitch: 0.62, title: "The Milky Way", tell: "This is our galaxy, with at least 100 billion stars. Light needs about 100,000 years to cross it. The Sun is one small dot, a little more than halfway out." },
  { id: "galaxies", name: "Galaxies", at: "between", span: 1.75e6, pitch: 0.5, title: "Our neighborhood of galaxies", tell: "The Milky Way and Andromeda are the two big ones here. They are falling toward each other and may merge billions of years from now." },
  { id: "universe", name: "Universe", at: "home", span: 4.65e10, pitch: 0.32, title: "Everything we can see", tell: "This is the whole universe that light has had time to show us, about 93 billion light years across. Galaxies hang together in threads, with great empty spaces between." },
].map(Object.freeze));
export const scaleById = id => SCALES.find(s => s.id === id) ?? null;

const place = (id, name, scale, kind, ra, dec, ly, more) => Object.freeze({ id, name, scale, kind, ra, dec, ly, ...more });
/** `size` is the radius in light years. `look` is for the drawing. */
export const PLACES = Object.freeze([
  place("proxima", "Proxima Centauri", "stars", "red dwarf star", 217.429, -62.6795, 4.2465, { size: 0.154 * SUN_LY, wide: "about 1.5 times as wide as Jupiter", heat: "about 2,700 °C", look: { tint: "#ff7a45" }, tell: "It is the closest star to the Sun, yet too faint to see without a telescope. At least one planet about the size of Earth goes around it." }),
  place("alpha-centauri", "Alpha Centauri", "stars", "star much like the Sun", 219.902, -60.834, 4.37, { size: 1.22 * SUN_LY, wide: "1.2 times as wide as the Sun", heat: "about 5,500 °C", look: { tint: "#ffe2a6" }, tell: "It looks like one star, but it is two suns that circle each other every 80 years, with Proxima as a third far out." }),
  place("sirius", "Sirius", "stars", "white star", 101.287, -16.716, 8.6, { size: 1.71 * SUN_LY, wide: "1.7 times as wide as the Sun", heat: "about 9,600 °C", look: { tint: "#b9d4ff" }, tell: "It is the brightest star in our night sky. A dead star the size of Earth goes around it." }),
  place("trappist", "TRAPPIST-1", "stars", "red dwarf with seven planets", 346.622, -5.041, 40.7, { size: 0.119 * SUN_LY, wide: "a little wider than Jupiter", heat: "about 2,300 °C", look: { tint: "#ff5d38", planets: [11.5, 15.8, 22.3, 29.3, 38.5, 46.8, 61.9] }, tell: "Seven worlds about the size of Earth crowd around this small red star, all closer to it than Mercury is to the Sun." }),
  place("betelgeuse", "Betelgeuse", "stars", "red supergiant star", 88.793, 7.407, 548, { size: 764 * SUN_LY, wide: "about 750 times as wide as the Sun", heat: "about 3,300 °C", look: { tint: "#ff8a45", rough: 1 }, tell: "In place of the Sun it would reach past the orbit of Mars. One day, perhaps in 100,000 years, it will blow up and shine in our sky by day." }),
  place("pleiades", "Pleiades", "galaxy", "star cluster", 56.87, 24.11, 444, { size: 9, wide: "about 17 light years across", look: { form: 0, near: "#9cc4ff", deep: "#2d5cff", thin: 1 }, tell: "People call them the Seven Sisters, but there are more than a thousand. They are young, and the dust they pass through glows blue in their light." }),
  place("orion-nebula", "Orion Nebula", "galaxy", "cloud where stars are born", 83.82, -5.39, 1344, { size: 13, wide: "about 25 light years across", look: { form: 0, near: "#9ff0e0", deep: "#ff4f7d" }, tell: "Hundreds of new stars light up this cloud of gas. You can see it without a telescope, as a soft spot under Orion's belt." }),
  place("pillars", "Pillars of Creation", "galaxy", "dust columns in the Eagle Nebula", 274.7, -13.81, 5700, { size: 4, wide: "about 4 light years high", look: { form: 2, near: "#7fe0d0", deep: "#d98a3f" }, tell: "Cold gas and dust stand here like towers, while hot young stars wear them away. New stars are forming inside." }),
  place("crab", "Crab Nebula", "galaxy", "remains of an exploded star", 83.633, 22.014, 6500, { size: 5.5, wide: "about 11 light years across", look: { form: 1, near: "#8fc6ff", deep: "#ff7a3c" }, tell: "In the year 1054 people saw a star explode here, bright enough to see by day. What is left at the middle is as small as a city and turns 30 times a second." }),
  place("black-hole", "Sagittarius A*", "galaxy", "black hole at the heart of the Milky Way", 266.4168, -29.0078, 26700, { size: 1.342e-6, wide: "about 25 million kilometers across", weighs: "4.3 million Suns", look: { hole: true }, tell: "Nothing that falls in comes back, not even light. The bright ring is hot gas behind it, whose light is bent up and over by gravity." }),
  place("lmc", "Large Magellanic Cloud", "galaxies", "small galaxy near ours", 80.89, -69.76, 160000, { size: 16000, wide: "about 32,000 light years across", look: { arms: 0, tilt: 35, turn: 122 }, tell: "From the southern half of Earth it looks like a piece torn off the Milky Way. In 1987 a star exploded in it that people could see with the naked eye." }),
  place("andromeda", "Andromeda", "galaxies", "spiral galaxy", 10.685, 41.269, 2.5e6, { size: 76000, wide: "about 152,000 light years across", look: { arms: 2, tilt: 77, turn: 35, wound: 0.19, gold: 1.3 }, tell: "It is the farthest thing most people can see with the naked eye. The light you see tonight left it before there were people like us." }),
  place("triangulum", "Triangulum", "galaxies", "spiral galaxy", 23.462, 30.66, 2.73e6, { size: 30000, wide: "about 60,000 light years across", look: { arms: 3, tilt: 54, turn: 23, wound: 0.42, gold: 0.4 }, tell: "It is the third largest galaxy in our neighborhood. One of its clouds of newborn stars is about forty times as wide as the one in Orion." }),
  place("whirlpool", "Whirlpool Galaxy", "universe", "spiral galaxy", 202.47, 47.195, 2.8e7, { size: 38000, wide: "about 76,000 light years across", look: { arms: 2, tilt: 22, turn: 163, wound: 0.33, gold: 0.9 }, tell: "It was the first galaxy in which people saw spiral arms, in 1845. A smaller galaxy passing by has pulled the arms into shape." }),
  place("sombrero", "Sombrero Galaxy", "universe", "spiral galaxy seen from the side", 189.998, -11.623, 3.1e7, { size: 25000, wide: "about 50,000 light years across", look: { arms: 2, tilt: 84, turn: 90, wound: 0.12, gold: 2.6, dust: 2.2 }, tell: "A broad brim of dark dust goes around a bright, round middle. The black hole inside weighs about a billion Suns." }),
  place("virgo", "Virgo Cluster", "universe", "swarm of galaxies", 187.706, 12.391, 5.4e7, { size: 7e6, wide: "about 15 million light years across", look: { swarm: 6.2e7 }, tell: "More than a thousand galaxies live here together. Their gravity is pulling on the Milky Way too." }),
  place("mapped", "Map of galaxies", "universe", "9,680 galaxies in their real places", 0, 0, 0, { size: 4e8, wide: "about a billion light years across", look: { swarm: 1.15e9 }, tell: "Each dot is a whole galaxy with billions of stars, placed by how fast it is moving away from us. The dark bands are where the dust of the Milky Way blocks our view." }),
].map(p => Object.freeze({ ...p, at: Object.freeze(p.ly ? starAt(p.ra, p.dec).map(n => n * p.ly) : [0, 0, 0]) })));
const BY_ID = new Map(PLACES.map(p => [p.id, p])); export const placeById = id => BY_ID.get(id) ?? null;
export const placesOf = scale => PLACES.filter(p => p.scale === scale);
export const CENTER = placeById("black-hole").at;
/** The Milky Way's own north, and the radius it is drawn with. */
export const GALAXY = Object.freeze({ north: Object.freeze(starAt(192.859, 27.128)), radius: 52000 });
/** As far as light can have come from, in light years as they are today. */
export const EDGE_LY = 4.65e10;

/** Which way a galaxy's flat side looks, from how it lies in our sky: `tilt` from face-on, `turn` from north through east. */
export function facing({ ra, dec, look }) {
  const to = starAt(ra, dec), east = starAt(ra + 90, 0), north = cross(to, east), t = look.tilt * Math.PI / 180, a = look.turn * Math.PI / 180;
  const across = north.map((n, k) => -n * Math.sin(a) + east[k] * Math.cos(a)); return to.map((n, k) => -n * Math.cos(t) + across[k] * Math.sin(t));
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const round = n => Number(n.toPrecision(n < 10 ? 2 : 3)), count = n => n >= 1e9 ? `${round(n / 1e9)} billion` : n >= 1e6 ? `${round(n / 1e6)} million` : n >= 1000 ? round(n).toLocaleString("en-US") : String(round(n));
/** How far in words a person says: kilometers near home, then light years. */
export function farWords(ly) {
  if (ly < 0.01) return `${count(ly * LY_KM)} km`; const said = count(ly); return `${said} light ${said === "1" ? "year" : "years"}`;
}
export function factsOfPlace(id) {
  const p = placeById(id); return [["what", p.kind], ["size", p.wide], ...(p.weighs ? [["weighs", p.weighs]] : []), ...(p.ly ? [["from Earth", farWords(p.ly)], ["its light left", `${count(p.ly)} years ago`]] : []), ...(p.heat ? [["heat", p.heat]] : [])];
}
export function tellOfPlace(id) { const p = placeById(id); return p.ly ? `This is ${sayName(p)}, ${farWords(p.ly)} away. ${p.tell}` : p.tell; }
const ARTICLE = new Set(["pleiades", "orion-nebula", "pillars", "crab", "lmc", "whirlpool", "sombrero", "virgo"]);
export const sayName = p => `${ARTICLE.has(p.id) ? "the " : ""}${p.name}`;
export const scaleTell = id => scaleById(id).tell;
/** From home to the edge, one stop for every step. */
export const JOURNEY = Object.freeze(["stars", "proxima", "orion-nebula", "black-hole", "galaxy", "galaxies", "andromeda", "mapped", "universe"]);
export const journeyLine = id => scaleById(id)?.tell ?? tellOfPlace(id);

// ---- Asked for in the chat, or typed in the view. ----
const ALSO = { proxima: "proxima|nearest star|closest star", "alpha-centauri": "alpha cen", trappist: "trappist|trappist 1|trappist one|seven planets", betelgeuse: "beetlejuice", pleiades: "seven sisters", "orion-nebula": "orion's nebula|orion cloud", pillars: "pillars|eagle nebula", "black-hole": "black hole|a black hole|sagittarius a|sagittarius a star|center of the milky way|center of the galaxy|center of our galaxy|centre of the galaxy|heart of the milky way|heart of the galaxy", lmc: "magellanic cloud|magellanic clouds", andromeda: "andromeda galaxy", triangulum: "triangulum galaxy", whirlpool: "whirlpool", sombrero: "sombrero", virgo: "virgo galaxies", mapped: "map of the galaxies", crab: "supernova remnant" };
const WIDE = { stars: "nearby stars|nearest stars|closest stars|stars next door|stars around us|neighboring stars", galaxy: "milky way|milky way galaxy|our galaxy|galaxy", galaxies: "galaxies|other galaxies|nearby galaxies|local group|nearest galaxies", universe: "universe|whole universe|entire universe|observable universe|cosmos|edge of the universe|cosmic web|everything" };
const plain = text => String(text ?? "").toLowerCase().replace(/[’]/g, "'").replace(/[*?!.,]+/g, " ").replace(/-/g, " ").replace(/\s+/g, " ").trim().replace(/^(?:the|our) /, "");
const NAMES = new Map([...PLACES.flatMap(p => [p.name, p.id, ...(ALSO[p.id]?.split("|") ?? [])].map(name => [plain(name), { place: p.id }])), ...Object.entries(WIDE).flatMap(([scale, words]) => words.split("|").map(word => [plain(word), { scale }]))]);
/** A name typed in the view: { place } or { scale }, else null. */
export function findPlace(text) { const said = plain(text); return NAMES.get(said) ?? (said.length > 3 ? [...NAMES].find(([name]) => name.startsWith(said))?.[1] : null) ?? null; }
/** { place } or { scale } for "take me to Andromeda" or "show me the universe". A constellation or a star "tonight" is for the Night sky. */
export function parseUniverseRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /[\n\r]/.test(raw)) return null;
  const text = plain(raw).replace(/^(?:hey |ok |okay )?(?:athena )?(?:(?:can|could|would|will) you )?(?:please )?/, "").replace(/ (?:please|now|right now|in 3d|up close|in space)$/, "");
  if (/^\/universe$/.test(text)) return { scale: "universe" };
  const go = /^(?:(?:take|fly|bring) me (?:to|through|across|into)|fly (?:to|through|into)|go to|travel (?:to|through)|visit|zoom (?:in |out )?(?:to|on)|explore|tour|open|let's (?:go to|visit|fly to|explore)) (.+)$/.exec(text)?.[1], see = /^(?:show me|let me see|let's see|pull up|bring up|what does) (.+?)(?: look like)?$/.exec(text)?.[1]; if (!go && !see) return null;
  const found = NAMES.get(plain(go ?? see)); if (!found) return null;
  // Bright stars and star pictures that people look up at stay with the Night sky unless she is asked to go there.
  return see && !go && ["sirius", "betelgeuse", "pleiades", "stars"].includes(found.place ?? found.scale) ? null : /^(?:everything|galaxy|pillars|crab|nearest star)$/.test(plain(go ?? see)) && !go ? null : found;
}
export const universeAnswer = request => request.scale ? scaleById(request.scale).tell : tellOfPlace(request.place);
