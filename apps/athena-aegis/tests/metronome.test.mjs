// METRONOME-1: the clicks come exactly when they should, whatever is changed
// under them, and only somebody who wants a beat gets one.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FASTEST, MOST_BEATS, SLOWEST, accentsFor, createBeat, createTaps, held, speedName } from "../ui/metronome-beat.mjs";
import { SOUNDS, clickSound, strengthOf } from "../ui/metronome-sound.mjs";
import { hearMetronome, metronomeAnswer, parseMetronomeRequest } from "../ui/metronome-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { routeOf } from "./everyday/route.mjs";

const plan = (bpm, beats = 4, more = {}) => ({ bpm, accents: accentsFor(beats), parts: 1, climb: null, ...more });
/** Asked for in small steps, the way the page does. */
const played = (beat, from, to, step = .04, ahead = .2) => { const all = []; for (let now = from; now < to; now += step) all.push(...beat.before(now + ahead, now)); return all; };
test("the beat does not drift, not even after ten minutes", () => {
  for (const bpm of [SLOWEST, 97, 120, FASTEST]) { const beat = createBeat(plan(bpm)); beat.start(5); const all = played(beat, 5, 605); for (const [nr, each] of all.entries()) assert.ok(Math.abs(each.at - 5 - nr * 60 / bpm) < 1e-6, `${bpm}: ${nr}`); assert.ok(all.length >= bpm * 10); assert.deepEqual(all.slice(0, 5).map(each => each.strength), [2, 1, 1, 1, 2]); }
});
test("clicks between the beats, silent beats and a changed bar", () => {
  const three = plan(60, 3, { parts: 3 }), beat = createBeat(three); beat.start(0); const all = beat.before(2.99); assert.deepEqual(all.map(each => Math.round(each.at * 100) / 100), [0, .33, .67, 1, 1.33, 1.67, 2, 2.33, 2.67]); assert.deepEqual(all.map(strengthOf), ["strong", "small", "small", "plain", "small", "small", "plain", "small", "small"]);
  three.accents[1] = 0; const next = beat.before(5.99); assert.deepEqual(next.map(each => [each.beat, each.strength]), [[0, 2], [0, .5], [0, .5], [1, 0], [2, 1], [2, .5], [2, .5]], "a silent beat has nothing in between either, but is still shown");
  three.accents = accentsFor(2); assert.deepEqual(beat.before(8.99).filter(each => !each.part).map(each => each.beat), [0, 1, 0]); three.parts = 1; assert.deepEqual(beat.before(11.99).map(each => Math.round(each.at)), [9, 10, 11]);
  assert.deepEqual(accentsFor(1), [1]);
});
test("a new speed is heard from the next beat, and a missed moment keeps the beat", () => {
  const own = plan(60), beat = createBeat(own); beat.start(0); beat.before(1.5); own.bpm = 120; assert.deepEqual(beat.before(3.9).map(each => each.at), [2, 2.5, 3, 3.5]);
  const late = createBeat(plan(60)); late.start(0); late.before(1); const got = late.before(10.5, 9.2); assert.deepEqual(got.map(each => [each.at, each.beat]), [[10, 2]], "nothing is played all at once afterwards");
});
test("it gets faster every four bars and stops at the goal", () => {
  const own = plan(100, 2, { climb: { by: 5, bars: 4, to: 108 } }), said = [], beat = createBeat(own, bpm => said.push(bpm)); beat.start(0); const all = played(beat, 0, 40);
  assert.deepEqual(said, [105, 108]); assert.equal(all.findIndex(each => Math.abs(each.long - 60 / 105) < 1e-9), 8); assert.equal(own.bpm, 108);
});
test("tapping finds the speed, and a pause begins again", () => {
  const taps = createTaps(); assert.equal(taps.tap(0), null); let got; for (const at of [510, 990, 1505, 2000]) got = taps.tap(at); assert.equal(got, 120);
  assert.equal(taps.tap(9000), null); assert.equal(taps.tap(10000), 60); assert.equal(taps.tap(11000), 60); assert.equal(taps.tap(12000), 60);
  assert.equal(taps.tap(12400), 150, "somebody taps another speed"); assert.equal(taps.tap(12800), 150);
  taps.clear(); taps.tap(0); assert.equal(taps.tap(40), FASTEST); assert.deepEqual([held(1), held(1000), held(90.4), held(NaN)], [SLOWEST, FASTEST, 90, SLOWEST]);
  assert.deepEqual([35, 50, 70, 100, 112, 140, 180, 220].map(speedName), ["Grave", "Largo", "Adagio", "Andante", "Moderato", "Allegro", "Presto", "Prestissimo"]);
});
test("every click is short, clean and as loud as its place in the bar", () => {
  for (const { id } of SOUNDS) for (const rate of [44100, 48000]) { const loud = ["strong", "plain", "small"].map(each => { const data = clickSound(id, each, rate); assert.ok(data.every(Number.isFinite)); assert.ok(Math.abs(data[0]) < .01 && Math.abs(data.at(-1)) < .001, "no crack at its ends"); return data.reduce((most, one) => Math.max(most, Math.abs(one)), 0); }); assert.ok(loud[0] <= 1 && loud[0] > loud[1] && loud[1] > loud[2] && loud[2] > .1, `${id}: ${loud}`); }
});
test("asked for in plain words", () => {
  for (const [ask, wish] of [["metronome at 90", { bpm: 90 }], ["Hey Athena, start a metronome at 120 bpm please", { bpm: 120 }], ["set the metronome to 72 beats per minute", { bpm: 72 }], ["metronome 100", { bpm: 100 }], ["metronome at one twenty", { bpm: 120 }], ["metronome at ninety five", { bpm: 95 }], ["metronome at a hundred and ten", { bpm: 110 }], ["Can you give me a click track at 140 in 3/4?", { bpm: 140, beats: 3 }], ["metronome in 6/8 at 80", { bpm: 80, beats: 6 }], ["metronome at 80 in three", { bpm: 80, beats: 3 }], ["metronome at 60 with triplets", { bpm: 60, parts: 3 }], ["give me a waltz metronome at 100", null], ["start the metronome in waltz time", { beats: 3 }], ["metronome at andante", { bpm: 92 }], ["slow metronome", null], ["start a metronome at a slow tempo", { bpm: 60 }],
    ["start a metronome at 60 and speed up to 120", { bpm: 60, to: 120 }], ["metronome from 80 to 120", null], ["keep time for me at 88", { bpm: 88 }], ["keep the beat", {}], ["give me a beat at 100 bpm", { bpm: 100 }], ["start the metronome", {}], ["metronome", { look: true }], ["open the metronome", { look: true }],
    ["metrónomo a 90", { bpm: 90 }], ["pon el metrónomo a 100", { bpm: 100 }], ["métronome à 80", { bpm: 80 }], ["lance le métronome", {}], ["Metronom mit 120", { bpm: 120 }], ["starte das Metronom", {}], ["metronomo a 70 in 3/4", { bpm: 70, beats: 3 }], ["metrônomo em 110", { bpm: 110 }], ["öffne das Metronom", { look: true }],
    ["metronome at 400", { limits: true, bpm: 250 }], ["metronome at 10", { limits: true, bpm: 30 }]]) assert.deepEqual(parseMetronomeRequest(ask), wish, ask);
  for (const ask of ["who invented the metronome", "metronome app for my phone", "what is a metronome", "buy a metronome", "my heart rate is 90 bpm", "how do I practice with a metronome", "metronome sheet music", "keep the beat of my heart in 3 poems", "give me a beat", "give me the time", "play a song at 120 bpm", "start a timer for 90 seconds", "remind me at 90", "beat eggs for 3 minutes", "metronome\nat 90", ""]) assert.equal(parseMetronomeRequest(ask), null, ask);
  for (const [ask, way] of [["metronome at 90", "metronome"], ["metronome", "metronome"], ["open the metronome", "metronome"], ["start a metronome at 120 bpm", "metronome"], ["set the metronome to 72", "metronome"], ["click track at 140 in 3/4", "metronome"], ["give me a beat at 100 bpm", "metronome"], ["keep the beat for me", "metronome"], ["start the metronome in waltz time", "metronome"], ["metronome in 6/8 at 80", "metronome"], ["tune my guitar", "tuner"], ["remind me to buy a metronome tomorrow at 5", "reminder"], ["add a metronome to my shopping list", "list"]]) assert.equal(routeOf(ask), way, ask);
});
test("what is said while it beats", () => {
  for (const [ask, wish] of [["stop", { do: "stop" }], ["Stop the metronome.", { do: "stop" }], ["pause", { do: "stop" }], ["start again", { do: "go" }], ["faster", { by: 10 }], ["a little faster", { by: 4 }], ["a bit slower please", { by: -4 }], ["much faster", { by: 20 }], ["slow down", { by: -10 }], ["speed up", { by: 10 }], ["faster by 5", { by: 5 }], ["double it", { times: 2 }], ["half speed", { times: .5 }], ["100", { bpm: 100 }], ["set it to 96", { bpm: 96 }], ["make it one ten", { bpm: 110 }], ["in three", { beats: 3 }], ["in 3/4", { beats: 3 }], ["with triplets", { parts: 3 }], ["up to 140", { to: 140 }], ["schneller", { by: 10 }], ["un poco más lento", { by: -4 }], ["plus vite", { by: 10 }], ["metronome at 60", { bpm: 60 }]]) assert.deepEqual(hearMetronome(ask), wish, ask);
  for (const ask of ["what's the weather", "open my calendar", "how fast is a cheetah", "go home", "play something calm", ""]) assert.equal(hearMetronome(ask), null, ask);
});
test("everything it shows is there in the other languages", async () => {
  const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), part = page.slice(page.indexOf('<dialog id="metronome"'), page.indexOf("</dialog>", page.indexOf('<dialog id="metronome"')));
  const words = [...part.matchAll(/aria-label="([^"]+)"|>([^<>]*[A-Za-z]{2}[^<>]*)</g)].map(hit => (hit[1] ?? hit[2]).trim()).concat(SOUNDS.map(each => each.name), "Stop", "Beat 3: strong", "Beat 1: plain", "Beat 2: silent", "Tap again, in time", "5 faster every 4 bars, up to 140", "Press Start to hear the beat.", "The sound could not be played on this device.", ...[{}, { bpm: 90 }, { to: 120 }, { look: true }, { limits: true }].map(metronomeAnswer));
  assert.ok(words.length > 28); for (const code of ["es", "fr", "de", "it", "pt"]) { const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of words) assert.ok(say(text), `${code}: ${text}`); }
});
test("nothing is kept, sent or listened to, and a child may use it", () => {
  for (const file of ["beat", "sound", "source", "view"]) assert.doesNotMatch(readFileSync(new URL(`../ui/metronome-${file}.mjs`, import.meta.url), "utf8"), /https?:|localStorage|deviceStorage|fetch\(|innerHTML|getUserMedia|invoke/);
  assert.ok(CHILD_SCREENS.includes("nav-metronome")); assert.ok(MOST_BEATS >= 12);
});
