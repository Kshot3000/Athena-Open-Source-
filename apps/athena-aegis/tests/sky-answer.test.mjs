// SKY-CARD-1: what stands on the card is her sentence, letter for letter, with the world she speaks of.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { moonIn, pairWidths, readPlanet, readSky, worldsIn } from "../ui/sky-answer.mjs";
import { readOrder, readScore, readTeams } from "../ui/game-answer.mjs";
import { planetAnswer, planetOf } from "../ui/planet-answers.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { BODIES, bodyById } from "../ui/solar-source.mjs";

const at = path => new URL(`../${path}`, import.meta.url), now = new Date("2027-01-02T03:30:00Z");
const whole = read => read.parts.map(({ text }) => text).join("") + (read.list ? read.list.join("") + read.end : ""), most = read => read?.parts.find(({ kind }) => kind === "most")?.text;
const card = ask => { const answer = planetAnswer(ask, [], now), about = planetOf(answer, ask, [], now); return { answer, about, read: answer.includes("\n") ? null : readPlanet(answer, about) }; };

test("a figure about a world stands large beside that world", () => {
  for (const [ask, figure, world] of [["how big is the moon", "2,160 miles", "moon"], ["how hot is venus", "about 870 °F", "venus"], ["how hot is mercury", "805 °F", "mercury"], ["how many moons does saturn have", "more than 280 moons", "saturn"], ["how long is a year on mars", "687 days", "mars"],
    ["how long is a day on jupiter", "9 hours 56 minutes", "jupiter"], ["how old is the sun", "about 4.6 billion years old", "sun"], ["what is the biggest planet", "Jupiter", "jupiter"], ["how long does it take to get to mars", "About seven months", "mars"], ["is there water on mars", "Yes", "mars"],
    ["how much would i weigh on the moon", "a sixth", "moon"], ["who was the first man on the moon", "Neil Armstrong", "moon"], ["how fast is light", "About 186,000 miles a second", "sun"]]) {
    const { answer, read } = card(ask); assert.equal(most(read), figure, ask); assert.deepEqual(read.worlds, [world], ask); assert.equal(whole(read), answer, ask);
  }
});

test("every answer about every world keeps its words, and never shows another world", () => {
  const asks = ["can you see IT from here", "how big is IT", "is IT bigger than earth", "how far is IT from the sun", "how far is IT", "how old is IT", "how hot is IT", "how many moons does IT have", "does IT have rings", "how long is a year on IT", "how long is a day on IT", "how long does it take to get to IT", "is there water on IT", "is there air on IT", "is there life on IT", "has anyone been to IT", "how much would i weigh on IT", "is IT a planet"]; let seen = 0;
  for (const { id } of BODIES) for (const form of asks) { const ask = form.replace("IT", id === "sun" || id === "moon" ? `the ${id}` : id), { answer, about, read } = card(ask); if (!answer) continue; seen++; assert.equal(about, id, ask); if (!read) continue; assert.equal(whole(read), answer, ask); if (!read.pair) assert.deepEqual(read.worlds, [id], ask); else assert.ok(read.pair.includes(id) && read.pair.includes("earth"), ask); }
  assert.ok(seen > 180, String(seen));
});

test("two worlds lie side by side as wide as they really are", () => {
  assert.deepEqual(card("is mars bigger than earth").read.pair, ["mars", "earth"], "the smaller one first"); assert.deepEqual(card("is the sun bigger than the moon").read.pair, ["moon", "sun"]);
  for (const small of BODIES) for (const large of BODIES) if (small.km < large.km) { const [a, b] = pairWidths([small.id, large.id]); assert.ok(Math.abs(b / a - large.km / small.km) < 1e-6 && a >= .3 && b < 200, `${small.id} ${large.id}`); }
  assert.deepEqual(card("what planets have rings").read.worlds, ["jupiter", "saturn", "uranus", "neptune"]); assert.equal(card("how many planets are there").read.list.filter((_, i) => i % 2 === 0).length, 8);
});

test("only what the app itself said gets a world: not her model's words, not another question", () => {
  assert.equal(planetOf("Mars is a fine name for a dog.", "how big is mars", [], now), null); assert.equal(planetOf(planetAnswer("how big is mars", [], now), "what is for dinner", [], now), null);
  assert.equal(planetOf(planetAnswer("how far is mars", [], new Date(+now + 9e7)), "how far is mars", [], now), "mars", "the distance moved on, the answer is the same one");
  assert.equal(planetOf(planetAnswer("is there water on it", ["how big is mars"], now), "is there water on it", ["how big is mars"], now), "mars", "what was asked before says which");
  assert.deepEqual(worldsIn("Marsha and the Sunday paper"), []); assert.equal(readPlanet("It is a lovely evening."), null);
});

test("the Moon shows as much light as her sentence says", () => {
  const lit = degrees => (1 - Math.cos(degrees * Math.PI / 180)) / 2;
  for (const [text, share, waning] of [["Tonight the Moon is a waning crescent, 27 percent lit, and shrinking. It rises at 2:51 AM tomorrow.", .27, true], ["Right now the Moon is a waxing gibbous, 80 percent lit, and growing.", .8, false], ["Right now the Moon is a last quarter, 49 percent lit, and shrinking.", .49, true], ["Right now the Moon is full, 100 percent lit.", 1, false]]) { const turn = moonIn(text); assert.ok(Math.abs(lit(turn) - share) < .001, text); if (share < 1) assert.equal(turn > 180, waning, text); const read = readSky(text); if (read) assert.equal(whole(read), text); }
  assert.equal(moonIn("The next full Moon is on January 22 at 6:17 AM, in 21 days. It rises around sunset and shines all night."), 180); assert.equal(moonIn("The next new Moon is on January 7 at 2:25 PM, in 6 days."), 0); assert.equal(moonIn("The Moon is not up yet."), null);
  const full = readSky("The next full Moon is on January 22 at 6:17 AM, in 21 days. It rises around sunset and shines all night."); assert.equal(most(full), "January 22 at 6:17 AM");
  assert.equal(most(readSky("Tonight the Moon is a waning crescent, 27 percent lit, and shrinking. It rises at 2:51 AM tomorrow.")), "a waning crescent, 27 percent lit");
  assert.deepEqual(readSky("From Chicago at 9:32 PM: That steady light low in the east is Jupiter. Its light left 38 minutes ago.").worlds, ["jupiter"]); assert.equal(readSky("Orion is high in the south tonight."), null);
});

test("teams, an order and the score are read whole or not at all", () => {
  const joined = ({ head, join, names, stop }) => head + join + names.join("") + stop;
  for (let i = 0; i < 20; i++) {
    const teams = parseQuickRequest("split Anna, Ben, Carl, Dana, Eve and Finn into 3 teams", now).answer, read = readTeams(teams); assert.equal(read.length, 3); assert.equal(read.map(joined).join(" "), teams);
    const order = parseQuickRequest("shuffle Anna, Ben, Carl and Dana", now).answer; assert.equal(joined(readOrder(order)), order); assert.equal(readOrder(order).names.length, 7);
  }
  const text = "Ben leads with 20. The score: Ben 20, Anna 15, Carl 15, Mom and Dad -3. Say “open the score keeper” to go on with it.", score = readScore(text);
  assert.deepEqual(score.rows, [{ name: "Ben", sum: "20", place: 1 }, { name: "Anna", sum: "15", place: 2 }, { name: "Carl", sum: "15", place: 2 }, { name: "Mom and Dad", sum: "-3", place: 4 }]); assert.equal(score.before + score.head + score.rows.map(({ name, sum }) => `${name} ${sum}`).join(", ") + score.stop + score.after, text);
  for (const [line, figure] of [["Carl has 17 now. Ben leads with 20.", "17 now"], ["You have 30 now and lead.", "30 now"], ["The score of Ben: 20.", "20"], ["Your score: 12.", "12"]]) { const one = readScore(line); assert.equal(most(one), figure); assert.equal(whole(one), line); }
  for (const line of ["I am keeping score. Say it like this: Anna gets 5.", "There is nothing to take back.", "Your score is fine."]) assert.equal(readScore(line), null, line); assert.equal(readTeams("Team 1: Ben."), null);
});

const SIGHTS = ["meteors", "moon-total", "moon-partial", "sun-total", "sun-partial", "sun-annular"];
test("a meteor shower and an eclipse: which one, its day, and the sight beside it", () => {
  for (const [line, event, when, sight] of [
    ["Seen from Chicago: Quadrantids meteor shower, 9:30 PM tomorrow. Peaks around this time. The streaks seem to come from Boötes. Best late at night, away from lights.", "Quadrantids meteor shower", "9:30 PM tomorrow", "meteors"],
    ["Seen from St. Louis: Partial eclipse of the Moon, January 11, 2028, 10:13 PM. Seen from here if the sky is clear. Safe to watch with your eyes.", "Partial eclipse of the Moon", "January 11, 2028, 10:13 PM", "moon-partial"],
    ["Seen from Madrid: Annular eclipse of the Sun, January 26, 2028, 5:05 PM. At most 80% of the Sun is covered here. Never look at it without proper eclipse glasses.", "Annular eclipse of the Sun", "January 26, 2028, 5:05 PM", "sun-annular"],
    ["The next total eclipse of the Sun is on August 2, 2027. It is total along a narrow path over Spain. It can't be seen from Chicago. Never look at the Sun without proper eclipse glasses.", "The next total eclipse of the Sun", "August 2, 2027", "sun-total"],
  ]) { const read = readSky(line); assert.equal(read.parts.map(({ text }) => text).join(""), line); assert.equal(read.parts.find(({ kind }) => kind === "event").text, event); assert.equal(read.parts.find(({ kind }) => kind === "most").text, when); assert.deepEqual(read.worlds, [sight]); }
  const none = "No big one tonight. A few single shooting stars cross any dark night. The next shower is the Lyrids, April 22 at 11:00 PM."; assert.equal(readSky(none).parts.map(({ text }) => text).join(""), none); assert.deepEqual(readSky(none).worlds, ["meteors"]);
});

test("each world has its small picture, and a recipe that draws it again", () => {
  const there = readdirSync(at("ui/assets/worlds")).sort(), recipe = readFileSync(at("release/abilities/worlds.py"), "utf8");
  assert.deepEqual(there, [...BODIES.map(({ id }) => id), ...SIGHTS].map(id => `${id}.webp`).sort()); for (const file of there) { assert.ok(statSync(at(`ui/assets/worlds/${file}`)).size < 14_000, file); assert.ok(recipe.includes(`"${file.replace(".webp", "")}"`), file); }
  assert.match(readFileSync(at("ui/vendor/planets/LICENSE"), "utf8"), /assets\/worlds/, "who made the maps is said"); assert.ok(existsSync(at("ui/assets/start/scores.webp"))); assert.equal(bodyById("saturn").id, "saturn");
});
