/**
 * PLANETS-TOLD-1: the moon, the sun and the planets, asked in plain talk.
 *
 * The real 4B on a PC, 2027-01-01: the moon is "roughly the same size as our planet". The Solar system page knows better, and
 * only its own follow-ups could ask it. Here the same figures (solar-source.mjs, NASA) answer a plain question, in miles and in
 * kilometers, and go along as facts when her model tells more. No model, no DOM.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { BODIES, PLANETS, bodyById, distanceAU, lightTime, the, AU_KM } from "./solar-source.mjs";
import { withTopic } from "./it-is.mjs";

const NAMES = BODIES.map(b => b.id).join("|"), count = n => Math.round(n).toLocaleString("en-US");
const start = text => text[0].toUpperCase() + text.slice(1);
const round = n => { const step = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 2); return Math.round(n / step) * step; };
const big = n => n >= 1e9 ? `${Number((n / 1e9).toFixed(2))} billion` : n >= 1e6 ? `${Number((n / 1e6).toPrecision(3))} million` : count(round(n));
const both = km => `${big(km / 1.609344)} miles (${big(km)} km)`;
/** "430 °C by day" as "805 °F (430 °C) by day". */
const heat = b => b.heat.replace(/(−?)([\d,]+) °C/g, (_, minus, digits) => { const c = Number(digits.replace(",", "")) * (minus ? -1 : 1), f = c * 9 / 5 + 32, step = Math.abs(f) > 1000 ? 100 : Math.abs(f) > 100 ? 5 : 1, near = Math.round(f / step) * step; return `${near < 0 ? "−" : ""}${count(Math.abs(near))} °F (${minus}${digits} °C)`; });
const wide = b => { const times = b.km / 6371; return b.id === "earth" ? "" : times >= 1.15 ? `${times < 10 ? times.toFixed(1) : Math.round(times)} times as wide as the Earth` : times > 0.9 ? "nearly as wide as the Earth" : times > .45 ? "about half as wide as the Earth" : times > .3 ? `a little over a third as wide as the Earth` : times > .24 ? "about a quarter as wide as the Earth" : `about ${Math.round(times * 100)} percent as wide as the Earth`; };
const size = b => `${both(b.km * 2)} across${wide(b) ? `, ${wide(b)}` : ""}`;
const away = (b, now) => distanceAU(b.id, "earth", now) * AU_KM;
const moons = b => b.moons === "none" ? "no moons" : b.moons === "one" ? "one moon" : /^two, /.test(b.moons) ? b.moons.replace("two,", "two moons,") : /known$/.test(b.moons) ? b.moons.replace("known", "known moons") : `${b.moons} moons`;

const AGE = { sun: "about 4.6 billion years old", moon: "about 4.5 billion years old, only a little younger than the Earth" };
const PULL = { moon: 1 / 6, mars: .38, mercury: .38, venus: .9, jupiter: 2.5, saturn: 1.07, uranus: .89, neptune: 1.14, pluto: .06, sun: 28 };
const TRIP = {
  moon: "About three days. That is how long the Apollo crews took.", mars: "About seven months, the way spacecraft fly today. They can set out only every 26 months, when the two planets stand right for it.",
  venus: "About four months for a spacecraft.", mercury: "Several years, although it is not that far. A spacecraft has to lose a lot of speed to stay there: the first one to circle it took six and a half years.",
  jupiter: "About five to six years for a spacecraft that stays there. One that only flew past made it in under two.", saturn: "About seven years. That is how long the Cassini spacecraft took.",
  uranus: "Eight and a half years. Only one spacecraft has ever been there, Voyager 2.", neptune: "Twelve years. Only one spacecraft has ever been there, Voyager 2.", pluto: "Nine and a half years. That is how long New Horizons took.",
  sun: "No one can land there, but a spacecraft, the Parker Solar Probe, flew close by after about three months.",
};
const WATER = { mars: "Yes, as ice, at its poles and under the ground. Long ago it had rivers and lakes. Today its air is too thin for water to stay liquid.", moon: "Yes, a little, as ice in deep craters near its poles where the sun never shines. There are no lakes or rivers.", venus: "No. It is far too hot, only a trace of steam is left in its air.", europa: "Very likely a whole ocean of it, under the ice.", mercury: "A little ice, in craters near its poles that never see the sun.", jupiter: "No seas, only some water vapor in its clouds.", pluto: "Yes, frozen as hard as rock." };
const AIR = { moon: "No. The moon has no air to breathe.", mars: "No. Its air is very thin and almost all carbon dioxide. You would need a space suit.", venus: "No. Its air is almost all carbon dioxide, hot enough to melt lead, and it presses 90 times as hard as ours.", mercury: "No. It has almost no air at all." };
const LIFE = { mars: "None has been found so far. Mars was warmer and wetter long ago, so rovers are looking for traces of tiny living things from back then.", moon: "No. Nothing lives there: it has no air and no liquid water.", venus: "None has been found. The ground is hot enough to melt lead.", europa: "Nobody knows yet. Its hidden ocean is one of the best places to look." };
const RINGS = { saturn: "Yes, the brightest there are. They are mostly water ice.", jupiter: "Yes, but they are thin and dark, so they are very hard to see.", uranus: "Yes, 13 narrow, dark ones are known.", neptune: "Yes, a few faint ones." };

/** PLANET-TALK-1: can people live there, its color, what it is made of. Rings, air and ground: NASA Solar System Exploration. */
const LIVE = { mercury: "No. It has no air to breathe, and it goes from 805 °F (430 °C) by day to 290 below zero (−180 °C) at night.", venus: "No. It is hot enough to melt lead, and its air is almost all carbon dioxide and presses 90 times as hard as ours.", earth: "Yes, and it is the only place we know of where we can.", moon: "Not without a base. There is no air, and the Sun's rays hit the ground unchecked. The Apollo crews stayed three days at most.",
  mars: "Not outside. The air is far too thin, it is about 80 below zero (−60 °C) on average, and there is a lot of radiation. People would need sealed homes and space suits. No person has been there.", jupiter: "No. There is no ground to stand on, only gas that gets thicker and hotter the deeper you fall.", saturn: "No. There is no ground to stand on, only gas that gets thicker and hotter the deeper you fall.", uranus: "No. There is no ground to stand on, and it is bitterly cold.", neptune: "No. There is no ground to stand on, it is bitterly cold, and the winds blow at more than 1,000 miles an hour.",
  pluto: "No. It has hardly any air, and it is about 380 below zero (−230 °C).", europa: "No, Jupiter's radiation would kill a person there within a day. But its hidden ocean is one of the best places to look for tiny life.", sun: "No. Nothing could: its surface is about 10,000 °F (5,500 °C)." };
const COLOR = { sun: "It is white. Through our air it looks yellow, and red when it is low, because the air scatters the blue light away.", mercury: "Gray, like our Moon: it is bare rock.", venus: "Pale yellow. Its thick clouds of acid throw most of the sunlight back, which is why it is so bright.", earth: "Blue, from the seas, with white clouds over it.", moon: "Gray. The dark patches are old lava. It only looks white or yellow because the sky around it is so dark.", mars: "Red, because the iron in its dust has rusted.", jupiter: "Striped, in white, tan and brown. The stripes are bands of clouds that race around it in opposite directions. Nobody knows for sure what makes the Great Red Spot red.", saturn: "Pale gold, from a haze of ammonia high in its clouds.",
  uranus: "Pale blue-green. There is methane in its air, which swallows the red light.", neptune: "Blue. There is methane in its air, which swallows the red light.", pluto: "Tan and reddish brown, with a big pale heart of frozen nitrogen." };
const MADE = { sun: "Almost all hydrogen and helium, so hot that it glows.", mercury: "Rock around a very large core of iron.", venus: "Rock around a core of iron, much like the Earth, under a thick blanket of carbon dioxide.", earth: "Rock around a core of iron, with a thin skin of water and air.", moon: "Rock, with a small core of iron. Not cheese.", mars: "Rock around a core of iron, covered in rusty dust.", jupiter: "Almost all hydrogen and helium, the same as the Sun. There is no ground to stand on.", saturn: "Almost all hydrogen and helium. Its rings are pieces of water ice.", uranus: "Water, ammonia and methane, squeezed into a hot, thick fluid, under hydrogen and helium.", neptune: "Water, ammonia and methane, squeezed into a hot, thick fluid, under hydrogen and helium.", pluto: "Rock and ice. Its mountains are water ice, hard as stone.", europa: "Rock, under an ocean and a shell of ice." };
const MADE_RINGS = { saturn: "Pieces of water ice with a little rock and dust, from grains like sand to chunks as big as a house. They are about 175,000 miles (280,000 km) wide and mostly only about 30 feet thick.", jupiter: "Fine dark dust, knocked off its small inner moons.", uranus: "Dark chunks, most of them the size of a bowling ball or bigger.", neptune: "Dust and small, dark pieces of ice." };
const GONE = { moon: "The nights would be much darker, and the tides only about a third as high, because then only the Sun pulls at the sea. Over millions of years the Earth would begin to wobble, and our seasons with it.", sun: "For about eight minutes we would not notice. Then it would go dark, and the Earth would drift straight off into space. Within a week it would be below freezing almost everywhere." };

/** "Tell me about Mars". Her small model read the figures out like a table, or got them wrong: "just a little older than the Earth". */
const miles = (id, now) => `${big(away(bodyById(id), now) / 1.609344)} miles`;
const TOLD = {
  moon: now => `The Moon is the only other world people have walked on. Twelve did, between 1969 and 1972, and their footprints are still there, because no wind blows them away.\n\nIt very likely formed when something the size of Mars struck the young Earth, about four and a half billion years ago. It is a quarter as wide as the Earth and ${miles("moon", now)} away today. We always see the same face of it, and its pull makes our tides.`,
  sun: () => "The Sun is a star like the ones you see at night, only very much closer. It is so big that 109 Earths would fit side by side across it, and it holds more than 99 percent of everything in the solar system.\n\nDeep inside, hydrogen turns into helium. That makes its light, which takes about eight minutes to reach us. It is 4.6 billion years old, about halfway through its life.",
  mercury: () => "Mercury is the smallest planet and the fastest: it goes around the Sun in only 88 days. It has almost no air to hold its heat, so it is 805 °F by day and 290 below zero at night.\n\nIt looks a lot like our Moon, gray and full of craters. Some of those near its poles never see the Sun, and there is ice in them.",
  venus: () => "Venus is almost as big as the Earth, and the hottest planet of all, at about 870 °F. Its thick clouds let the heat in and don't let it out again.\n\nIt turns backwards, so there the Sun rises in the west, and it turns so slowly that one day is longer than its whole year, measured by the stars. From here it is the brightest thing in the night sky after the Moon.",
  earth: () => "The Earth is the only place we know of with life, and the only planet with seas open to the sky. Water covers about seven tenths of it.\n\nIt is about four and a half billion years old and 7,900 miles across. It goes around the Sun at about 67,000 miles an hour, and we don't feel a thing, because everything moves along with us.",
  mars: now => `Mars is the red planet: there is iron in its dust, and it has rusted. It is about half as wide as the Earth, very cold, and its air is far too thin to breathe.\n\nLong ago it had rivers and lakes. Rovers are driving around up there now, looking for traces of tiny life from that time. It also has the tallest volcano we know, about 14 miles high. Right now it is ${miles("mars", now)} away.`,
  jupiter: () => "Jupiter is the giant: eleven Earths would fit side by side across it, and it outweighs all the other planets put together. There is no ground to stand on, it is mostly gas.\n\nThe Great Red Spot is a storm wider than the Earth that has gone on for well over a hundred years. Jupiter has more than 100 moons, and one of them, Europa, very likely hides an ocean under its ice.",
  saturn: () => "Saturn is the one with the rings. They are mostly pieces of water ice, very wide and very thin: in most places only about 30 feet.\n\nIt is nine times as wide as the Earth, but so light for its size that it would float in water. It has more than 280 moons. One of them, Titan, has lakes and rain, only it isn't water, it is liquid natural gas.",
  uranus: () => "Uranus is tipped right over, so it rolls around the Sun on its side. Each of its poles gets about 42 years of daylight and then 42 years of night.\n\nIt is a pale blue-green ball, four times as wide as the Earth and bitterly cold. Only one spacecraft has ever been there, Voyager 2, in 1986.",
  neptune: () => "Neptune is the farthest planet, blue and very cold, with the fastest winds of any of them, well over 1,000 miles an hour.\n\nIt was found with a pencil: Uranus was not quite where it should have been, so people worked out where another planet must be pulling on it, and in 1846 there it was. One year there lasts 165 of ours.",
  pluto: () => "Pluto was called the ninth planet until 2006. Now it counts as a dwarf planet, because it shares its path with many other icy bodies.\n\nIt is smaller than our Moon. When New Horizons flew past in 2015 after nine and a half years, its pictures showed mountains of ice and a pale plain in the shape of a heart. It has five moons.",
};
/** Forms with IT in them: [what is asked, the answer about `b`]. */
const ABOUT = [
  ["(?:something |a (?:little|bit) |everything )?about IT|what do you know about IT|(?:teach|talk to) me (?:something )?about IT|describe IT|what is IT|whats IT", (b, now, _, __, raw) => b.id === "earth" && /^what/.test(raw) || b.id === "mercury" && !/planet/.test(raw) ? /* the metal */ "" : TOLD[b.id]?.(now) ?? ""],
  ["(?:can|could) (?:you|we|i) (?:even )?see IT (?:from (?:here|(?:the )?earth)|with (?:the|my|your) (?:naked |bare )?eyes?|without a telescope)", b => b.kind !== "planet" || b.id === "earth" ? b.id === "pluto" ? "No, only with a large telescope." : "" : b.id === "neptune" ? "Not with your eyes alone. You need good binoculars or a telescope, and then it is a tiny blue dot." : b.id === "uranus" ? "Just barely, as a very faint dot, where the sky is really dark. Binoculars make it easy." : `Yes, with your eyes alone, as a bright ${b.id === "mars" ? "reddish " : ""}dot, when it is up at night. ${b.id === "mercury" || b.id === "venus" ? "It is always near the Sun, so look soon after sunset or shortly before sunrise." : "It doesn't twinkle the way stars do."} The Night sky page shows where it is right now.`],
  ["why is IT (?:so )?red", b => b.id === "mars" ? "There is a lot of iron in its rocks and dust, and that iron has rusted, like an old nail. The wind carries the red dust everywhere, and it even colors the sky." : ""],
  ["why does IT change (?:its )?shape|why does IT have phases|what causes the phases of IT", b => b.id === "moon" ? "It doesn't really. The Sun always lights one half of it. As the Moon goes around us, about once a month, we see more or less of that bright half: first a thin sliver, then half, then all of it, and then less again." : ""],
  ["how (?:big|large|wide) is IT|what(?:s| is) the (?:size|diameter) of IT|what size is IT", b => `${start(the(b))} is ${size(b)}.`],
  ["is IT (bigger|larger|smaller) than (?:the )?(?:planet )?(OTHER)", (b, now, [more, id]) => { const o = bodyById(id); if (o === b) return ""; const larger = b.km > o.km, times = Math.max(b.km, o.km) / Math.min(b.km, o.km), word = (more === "smaller") !== larger ? "Yes" : "No"; return `${word}. ${start(the(larger ? b : o))} is ${times < 1.15 ? "a little wider than" : `${times < 10 ? times.toFixed(1).replace(".0", "") : Math.round(times)} times as wide as`} ${the(larger ? o : b)}.`; }],
  ["how far(?: away)? is IT from the sun", b => b.id === "sun" ? "" : `${start(the(b))} is ${both(distanceAU(b.of ?? b.id, "sun", new Date()) * AU_KM)} from the Sun right now.`],
  ["how far(?: away)? is IT(?: away)?(?: from (?:here|us|(?:the )?earth))?|how (?:far|many miles)(?: away)? (?:is it )?to IT|how many miles(?: away)? is IT|what(?:s| is) the distance to IT|how close is IT", (b, now) => b.id === "earth" ? "" : b.id === "moon" ? `The Moon is about ${both(away(b, now))} from us today. On average it is 239,000 miles.` : `${start(the(b))} is about ${both(away(b, now))} from us ${b.id === "sun" ? "today" : "right now"}. ${b.id === "sun" ? "" : "That changes as both planets go around the Sun. "}Its light takes ${lightTime(distanceAU(b.id, "earth", now))} to get here.`.replace("both planets go", b.kind === "planet" ? "both planets go" : "we go")],
  ["how old is IT", b => `${start(the(b))} is ${AGE[b.id] ?? "about 4.5 billion years old"}.`],
  ["how (?:hot|cold|warm) is IT|how (?:hot|cold) does IT get|how (?:hot|cold|warm) is it on IT|what(?:s| is) the temperature (?:on|of) IT|is IT (?:hot|cold)", b => `The temperature on ${the(b)}: ${heat(b)}.`],
  ["how many moons does IT have|does IT have (?:any |a )?moons?", b => b.moons ? `${start(the(b))} has ${moons(b)}.` : ""],
  ["does IT have rings|how many rings does IT have", b => b.kind === "star" || b.kind === "moon" ? "" : `${RINGS[b.id] ?? "No. Jupiter, Saturn, Uranus and Neptune have rings."}`],
  ["how long is (?:a|one) year on IT|how long does (?:it take IT|IT take) to (?:go|orbit|get|travel) (?:around )?the sun", b => b.year && !b.of ? `One year on ${the(b)} lasts ${b.year}.` : ""],
  ["how long is (?:a|one|the) day on IT", b => b.day && b.id !== "sun" ? `One day on ${the(b)} lasts ${b.day}.` : ""],
  ["how long (?:does|would|will) it take (?:(?:us|me|you|a rocket|a spaceship|a spacecraft|astronauts) )?to (?:get|fly|go|travel) to IT|how long (?:is the (?:trip|flight)|does it take) to IT", b => TRIP[b.id] ?? ""],
  ["is there (?:any )?water on IT|does IT have (?:any )?water", b => WATER[b.id] ?? ""],
  ["is there (?:any )?(?:air|oxygen) on IT|does IT have (?:any )?(?:air|oxygen)|(?:can|could) (?:you|we|i|people|humans) breathe on IT", b => AIR[b.id] ?? ""],
  ["is there (?:any )?life on IT|does (?:anything|anyone|anybody) live on IT|are there (?:any )?aliens on IT", b => LIFE[b.id] ?? ""],
  ["(?:can|could|would|will) (?:people|we|humans|anyone|anybody|somebody|someone|i|you|a person|a human) (?:ever |actually |really )?(?:live|survive|stay|move|stand|walk)(?: there)?(?: on| to)? IT|(?:is|could) IT (?:be )?(?:habitable|livable)|is it possible to live on IT", b => LIVE[b.id] ?? ""],
  ["what colou?r is IT|(?:why|how come) (?:is|does) IT (?:so |look )?(?:so )?(?:red|blue|green|yellow|orange|gr[ae]y|white|brown|striped|bright|pale|that colou?r)|why does IT have stripes", b => COLOR[b.id] ?? ""],
  ["what (?:are|is) (?:the )?rings (?:of|around|on) IT(?: made (?:out )?of| made from)?|what are IT rings made (?:out )?of", b => MADE_RINGS[b.id] ?? RINGS[b.id] ?? ""],
  ["what(?:s| is) IT made (?:out )?(?:of|from)|what(?:s| is) (?:inside|in) IT|is IT (?:made of )?(?:gas|rock|solid|ice)", b => MADE[b.id] ?? ""],
  ["how many (?:earths|planet earths) (?:would |could |can |will )?(?:fit|go) (?:in(?:side|to)?|within) IT|how many earths (?:is|are) (?:in )?IT", b => { const n = (b.km / 6371) ** 3; return b.id === "earth" ? "" : n < 1 ? `It is the other way around: about ${count(round(1 / n))} of ${the(b)} would fit inside the Earth.`.replace("of the Moon", "Moons") : `About ${n > 9e5 ? "1.3 million" : count(round(n))}, if you could fill it to the top. Side by side across it, ${Math.round(b.km / 6371)}.`; }],
  ["when (?:will|is|does|would) IT (?:going to )?(?:burn out|die|explode|blow up|run out|end|go out|stop shining)|how (?:long|much longer) (?:will|does|is) IT (?:last|burn|shine|have left|going to last)|will IT (?:ever )?(?:burn out|die|explode|blow up|run out|go out)", b => b.id === "sun" ? "In about five billion years. First it swells up into a red giant, then it shrinks to a small, hot cinder. It is too light to explode. It is also getting slowly brighter, and in about a billion years the Earth will be too hot for seas." : ""],
  ["what (?:would|will|if) (?:happen )?(?:if )?IT (?:(?:was|were|is) (?:gone|not there|missing|to disappear)|disappear(?:s|ed)|vanish(?:es|ed)|blew up|blows up|explode[sd]?|went (?:out|away)|goes out|didnt exist)|what if (?:there (?:was|were) no|we didnt have a|we lost) IT", b => GONE[b.id] ?? ""],
  ["(?:has|have) (?:anyone|anybody|people|humans|someone|a person) (?:ever )?(?:been|walked|landed|gone)(?: on| to)+ IT", b => b.id === "moon" ? "Yes, twelve people, between 1969 and 1972. Neil Armstrong was the first." : b.id === "earth" || b.id === "sun" ? "" : `No, only robots and spacecraft. The Moon is the only other place people have walked on.`],
  ["how (?:much|heavy) (?:would|will|do) i (?:weigh|be) on IT", (b, now, _, weight) => !PULL[b.id] ? "" : `${weight ? `About ${count(weight[0] * PULL[b.id])} ${weight[1]}. T` : "T"}hings on ${the(b)} weigh ${b.id === "moon" ? "a sixth of" : `about ${PULL[b.id] >= 1 ? `${PULL[b.id]} times` : `${Math.round(PULL[b.id] * 100)} percent of`}`} what they weigh here.${weight ? "" : ` 150 pounds here is ${count(150 * PULL[b.id])} there.`}`],
  ["is IT a (planet|star)", (b, now, [kind]) => b.id === "pluto" ? "Since 2006 it has been called a dwarf planet: it is round and goes around the Sun, but it has not cleared other bodies out of its path." : b.id === "moon" ? "No, it is the Earth's moon: it goes around the Earth, not around the Sun on its own." : b.kind === kind ? `Yes, ${the(b)} is a ${kind}${b.of ? ` of ${bodyById(b.of).name}` : ""}.` : `No, ${the(b)} is a ${b.kind}${b.of ? `. It goes around ${bodyById(b.of).name}` : ""}.`],
];
const P = "(?:what|which)(?: one)?(?:s| is)? (?:the )?(?:planets? )?(?:is |in (?:the|our) solar system is )?(?:the )?", OWN = "(?: planet)?(?: (?:is it|in (?:the|our) solar system|of (?:all|them all)))?";
const PLAIN = [
  [`${P}(?:biggest|largest)${OWN}`, () => `Jupiter. It is ${size(bodyById("jupiter"))}.`], [`${P}(?:smallest|tiniest)${OWN}`, () => `Mercury. It is ${size(bodyById("mercury"))}.`],
  [`${P}hottest${OWN}`, () => `Venus, at ${heat(bodyById("venus"))}. Mercury is closer to the Sun, but the thick clouds on Venus hold the heat.`],
  [`${P}coldest${OWN}`, () => "Uranus has the lowest temperature ever measured on a planet, −371 °F (−224 °C). Neptune, farther out, is about as cold."],
  [`${P}(?:closest|nearest) (?:planet )?to the sun|(?:what|which) planet is (?:closest|nearest) to the sun`, () => "Mercury. It goes around the Sun in only 88 days."],
  [`${P}(?:farthest|furthest) (?:planet )?from the sun|(?:what|which) planet is (?:farthest|furthest) from the sun`, () => "Neptune. One trip around the Sun takes it 165 years. Pluto goes farther out, but it is a dwarf planet."],
  [`${P}(?:closest|nearest) (?:planet )?to (?:us|(?:the )?earth)|(?:what|which) planet is (?:closest|nearest) to (?:us|(?:the )?earth)`, now => { const near = PLANETS.filter(p => p.id !== "earth" && p.kind === "planet").map(p => [away(p, now), p]).sort((a, b) => a[0] - b[0])[0]; return `Right now it is ${near[1].name}, ${both(near[0])} away. No planet comes closer than Venus at its closest.`; }],
  ["(?:what|which)(?: one| planet)? has the most moons", () => `Saturn, with ${bodyById("saturn").moons}.`], ["(?:what|which) planets? (?:has|have) rings", () => "Jupiter, Saturn, Uranus and Neptune. Only Saturn's are easy to see."],
  ["(?:what|which) planet is (?:called |known as )?the red planet|(?:what|which) is the red planet", () => "Mars. Iron in its dust makes it red, much like rust."],
  ["how many planets are (?:there|in (?:the|our) solar system)(?: in (?:the|our) solar system)?|(?:what are|name)(?: all)?(?: of)? the planets(?: in order)?(?: from the sun)?|what(?:s| is) the order of the planets(?: from the sun)?|what order are the planets in", () => "Eight. From the Sun outward: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune."],
  ["who (?:was|is)(?: the)? first (?:(?:man|person|human|astronaut) )?(?:to (?:walk|step|land|be|set foot) )?on the moon|who (?:walked|landed|stepped) on the moon first|who (?:first )?(?:walked|landed|stepped) on the moon", () => "Neil Armstrong, on July 20, 1969. Buzz Aldrin followed about 20 minutes later, while Michael Collins stayed in orbit around the Moon."],
  ["when did (?:we|people|they|humans|man|neil armstrong|the us|america|apollo 11)(?: first)? (?:land|walk|step)(?: first)? on the moon|when was the(?: first)? moon landing|what year (?:was the(?: first)? moon landing|did (?:we|they|man) land on the moon)", () => "On July 20, 1969, with Apollo 11."],
  ["how many people (?:have )?(?:ever )?(?:walked|been|landed|stood) on the moon|how many people have (?:walked|been|landed) on the moon", () => "Twelve, all between 1969 and 1972."],
  ["(?:what|which)(?:s| is)? the (?:closest|nearest) star(?: to (?:us|(?:the )?earth))?", () => "The Sun. The next one is Proxima Centauri. Its light takes a little over four years to reach us."],
  ["how fast (?:is light|does light (?:travel|go|move))|what(?:s| is) the speed of light", () => "About 186,000 miles a second (300,000 km). It gets from the Moon to us in 1.3 seconds and from the Sun in about 8 minutes."],
  [`${P}(?:prettiest|most beautiful|coolest)${OWN}`, () => "Most people say Saturn, for its rings. I think so too."],
  [`(?:what|which)(?: one| planet)? (?:has|is) the (?:fastest|windiest|strongest winds?|fastest winds?)${OWN}`, () => "Mercury is the fastest on its way around the Sun: one trip takes only 88 days. Jupiter spins the fastest, once in under 10 hours, and Neptune has the fastest winds."],
  ["(?:what|which)(?: one| planet)? has the longest day(?:s)?", () => "Venus turns the slowest. From one noon to the next it takes 117 Earth days, and on Mercury even 176."],
  [`${P}(?:biggest|largest) moon${OWN}`, () => "Ganymede, a moon of Jupiter. It is wider than the planet Mercury."],
];
const flat = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim()
  .replace(/^(?:(?:hey|hi|ok|okay|so|and|but|wait|um|wow|cool|well|now|please|athena|can you tell me|could you tell me|tell me|do you know|i wonder|quick question|my (?:son|daughter|kid|grandson|granddaughter) (?:asks|asked|wants to know)) )+/, "").replace(/(?: (?:please|athena|right now|now|today|exactly|actually|anyway|really|though|again))+$/, "");
const whole = form => new RegExp(`^(?:${form})$`);
const ready = new Map();
const match = (form, said) => { if (!ready.has(form)) ready.set(form, whole(form)); return ready.get(form).exec(said); };
// Not the car, the candy, the god, the dog or the metal in a thermometer.
const BODY = new RegExp(`\\b(${NAMES})\\b`);

/** "How long would it take to get there", "is there water on it", after a line about one of them. */
function onIt(said, earlier) {
  if (!/\b(?:it|there)\b/.test(said)) return said;
  for (const line of earlier.slice(-3).reverse()) {
    const before = flat(line), id = BODY.exec(before)?.[1];
    if (id) return planetAnswer(line, earlier.slice(0, earlier.lastIndexOf(line))) || planetFacts(line) ? said.replace(/\bto get there$/, "to get to it").replace(/\bon there$|\bthere$/, "on it").replace(/^((?:is|are) there (?:any )?\w+)$/, "$1 on it").replace(/\bit\b(?!.*\bit\b)/, id) : said;
    // "Which planet is the biggest?" names none, its answer does.
    const told = id ? null : planetAnswer(line, []), named = told && BODY.exec(flat(told))?.[1]; if (named) return said.replace(/\bto get there$/, "to get to it").replace(/\bon there$|\bthere$/, "on it").replace(/\bit\b(?!.*\bit\b)/, named);
    if (!/\b(?:it|there)\b/.test(before)) return said;
  }
  return said;
}
/** The answer to a plain question about the sun, the moon or a planet, or "". `earlier` are the owner's own lines, oldest first. */
export function planetAnswer(text, earlier = [], now = new Date()) {
  const raw = String(text ?? ""); if (!raw || raw.length > 140) return "";
  let said = flat(raw), weight = null;
  const heavy = /^(?:if )?i weigh (?:about )?(\d{2,3}) ?(pounds|lbs?|kg|kilos?|kilograms)? ?(?:and |then |so )?/.exec(said); if (heavy) { said = said.slice(heavy[0].length).replace(/^(?:what|how much) (?:is that|would that be) on /, "how much would i weigh on "); weight = [Number(heavy[1]), /^k/.test(heavy[2] ?? "") ? "kg" : "pounds"]; }
  // "What about Jupiter", after "how big is Mars".
  const other = kept(`^(?:what about |how about |and )?(?:the )?(?:planet )?(${NAMES})$`).exec(said)?.[1], asked = other && earlier.at(-1);
  if (asked && asked !== text) { const was = flat(asked), id = BODY.exec(was)?.[1]; if (id && id !== other && planetAnswer(asked, [], now)) return planetAnswer(was.replace(id, other), [], now) || (TOLD[other]?.(now) ?? ""); }
  if (said.length < 9 || !/^(?:how|whats?|which|who|when|why|about|something|a|everything|teach|talk|describe|is|does|do|has|have|can|could|are|name)\b/.test(said)) return "";
  if (!BODY.test(said)) said = flat(withTopic(said, earlier)) || onIt(said, earlier);
  if (/\b(?:planets?|moon|star|light|solar)\b/.test(said)) for (const [form, tell] of PLAIN) if (match(form, said)) return tell(now);
  const id = BODY.exec(said.replace(/ (?:bigger|larger|smaller) than .*/, ""))?.[1]; if (!id) return "";
  const b = bodyById(id);
  for (const [form, tell] of ABOUT) { const hit = match(form.replaceAll("IT", `(?:the )?(?:planet )?${id}`).replaceAll("OTHER", NAMES), said); if (hit) { lastAbout = id; return tell(b, now, hit.slice(1), weight, said); } }
  return "";
}
let lastAbout = "";
const unnumbered = text => text.replace(/\d[\d.,]*/g, "0").replace(/\s+/g, " ").trim();
/**
 * SKY-CARD-1: whether `answer` is what this file says to `text`, and which world it is about: "mars", or "" where the
 * answer names it itself. null when somebody else wrote it. Distances change while time goes by, so figures may differ.
 */
export function planetOf(answer, text, earlier = [], now = new Date()) {
  lastAbout = ""; const own = planetAnswer(text, earlier, now);
  return own && unnumbered(own) === unnumbered(answer) ? lastAbout : null;
}

const WIDE_ASK = /^(?:tell me (?:\w+ ){0,3}about|what do you know about|what (?:is|are)|whats|describe|explain|teach me (?:\w+ )?about|talk to me about|(?:\w+ ){0,3}(?:facts?|report) (?:about|on)|why (?:is|does|do|are) (?:the )?(?:moon|sun|mars|venus|mercury|jupiter|saturn|uranus|neptune|pluto)|i(?: just)? saw|have you heard of)\b/;
const OTHERWISE = /\b(?:bars?|candy|chocolate|car|cars|god|goddess|roman|greek|williams|thermometer|poison\w*|fish|fever|bruno|disney|dog|sunburn|sun(?:burn|screen)|full moon|honey ?moon|eclipse|zodiac|sign|retrograde|horoscope|used|story|poem|song|cat|kids?)\b/;
/** What is true of the one she is asked to tell about, for her model, or "". */
export function planetFacts(question, now = new Date()) {
  const said = flat(question), whole = String(question ?? "").toLowerCase().replace(/['’]/g, "").replace(/^(?:hey |ok |athena |please |can you |could you )+/, "");
  if (said.length > 120 || !(WIDE_ASK.test(said) || WIDE_ASK.test(whole)) || OTHERWISE.test(said)) return "";
  const id = BODY.exec(said)?.[1]; if (!id || id === "earth" && !/\b(?:planet|the) earth$|\babout (?:the )?earth$/.test(said) || id === "sun" && !/\bthe sun\b/.test(said)) return "";
  const b = bodyById(id);
  return `From Athena's own books about ${the(b)}, not from the owner: ${TOLD[id]?.(now).replaceAll("\n\n", " ") ?? b.tell} It is ${size(b)}.`;
}
