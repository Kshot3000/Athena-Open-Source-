// TUNER-1: a string is heard to within a hundredth of a half step or two, the
// advice turns it the right way, and only somebody with an instrument gets it.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { CLOSE, NEAR, createFollower, hearPitch, hertzOf, pitchOf } from "../ui/tuner-pitch.mjs";
import { pluck } from "../ui/tuner-sound.mjs";
import { TUNINGS, adviceFor, letterOf, parseTunerRequest, tunerAnswer, tuningById } from "../ui/tuner-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { routeOf } from "./everyday/route.mjs";

const PITCHES = [...new Set(TUNINGS.flatMap(each => each.strings ?? []))], look = rate => 2 ** Math.ceil(Math.log2(rate * .08));
test("every string of every instrument is heard exactly, however the device records", () => {
  assert.deepEqual([pitchOf(440), hertzOf(69), Math.round(hertzOf(40) * 100) / 100, Math.round(hertzOf(28) * 10) / 10], [69, 440, 82.41, 41.2]);
  for (const rate of [48000, 44100, 16000]) for (const pitch of PITCHES) for (const off of [-.43, -.06, 0, .31]) {
    const sound = pluck(pitch + off, rate); for (const at of [.12, .6, 1.2]) { const from = Math.round(at * rate), got = hearPitch(sound.subarray(from, from + look(rate)), rate); assert.ok(got, `${pitch + off} at ${at}`); assert.ok(Math.abs(pitchOf(got.hertz) - pitch - off) < .02, `${rate}: ${pitch + off} heard as ${pitchOf(got.hertz)}`); }
  }
});
test("silence, a quiet room and noise are no notes, and noise beside a string does not move it", () => {
  let seed = 9; const chance = () => (seed = seed * 48271 % 2147483647) / 1073741823.5 - 1, noise = loud => Float32Array.from({ length: 4096 }, () => chance() * loud);
  assert.equal(hearPitch(new Float32Array(4096), 48000), null); assert.equal(hearPitch(noise(.001), 48000), null); for (let round = 0; round < 40; round++) assert.equal(hearPitch(noise(.3), 48000), null);
  const string = pluck(45, 48000).subarray(9600, 13696), both = string.map((each, nr) => each * .3 + noise(.02)[nr]), got = hearPitch(both, 48000); assert.ok(Math.abs(pitchOf(got.hertz) - 45) < .04);
  // The lowest note of a string can be weaker than its overtones, as on a phone's microphone.
  const thin = Float32Array.from({ length: 4096 }, (_, i) => [.05, .5, .4, .3].reduce((sum, loud, n) => sum + loud * Math.sin(2 * Math.PI * hertzOf(40) * (n + 1) * i / 48000), 0)); assert.ok(Math.abs(pitchOf(hearPitch(thin, 48000).hertz) - 40) < .02);
});
/** Looks every 50 ms at a string that sounds `pitch`. */
const hearing = (follow, pitch, from = 0, looks = 20) => { let got = null; for (let i = 0; i < looks; i++) got = follow.hear(hertzOf(pitch), from + i * 50); return got; };
test("which string it is, how far off, and when it counts as right", () => {
  const { strings } = tuningById("guitar"), follow = createFollower(strings);
  assert.deepEqual([44.7, 40.6, 63.6, 56.4].map((pitch, nr) => hearing(follow, pitch, nr * 5000).at), [1, 0, 5, 3]);
  const flat = hearing(follow, 49.8, 30000); assert.equal(Math.round(flat.cents), -20); assert.equal(flat.right, false);
  const quick = hearing(follow, 50.02, 40000, 5); assert.ok(quick.right && !quick.done, "right, but not for long enough"); assert.equal(hearing(follow, 50.02, 40250).done, true);
  assert.equal(follow.hear(hertzOf(50.07), 41300).right, true, "a hair outside keeps it, so it does not flicker"); assert.equal(hearing(createFollower(strings), 50.07).right, false);
  assert.equal(follow.hear(hertzOf(62), 41350), null, "one odd reading is thrown away"); assert.equal(hearing(createFollower(strings), 33), null, "a lamp's hum is not the lowest string");
  follow.pin(1); assert.equal(hearing(follow, 41.5, 60000).at, 1, "a very slack string, once she knows which"); assert.equal(Math.round(hearing(follow, 41.5, 60000).cents), -350);
  const any = hearing(createFollower(null), 61.1); assert.deepEqual([any.at, any.target, Math.round(any.cents)], [-1, 61, 10]);
});
test("the advice: too low is tightened, too high is loosened", () => {
  assert.deepEqual([-40, -10, 0, 10, 40].map(cents => adviceFor({ cents, right: Math.abs(cents) <= CLOSE }, NEAR)), ["Tighten the string", "Tighten a little", "In tune", "Loosen a little", "Loosen the string"]);
  assert.deepEqual([-40, -10, 0, 10, 40].map(cents => adviceFor({ cents, right: !cents }, NEAR, true)), ["Too low", "A little low", "In tune", "A little high", "Too high"]);
  const letters = id => tuningById(id).strings.map(pitch => letterOf(pitch, tuningById(id).flats)).join(" ");
  assert.deepEqual(["guitar", "dropd", "half", "bass", "ukulele", "violin", "viola", "cello", "banjo", "mandolin"].map(letters), ["E A D G B E", "D A D G B E", "E♭ A♭ D♭ G♭ B♭ E♭", "E A D G", "G C E A", "G D A E", "C G D A", "C G D A", "G D G B D", "G D A E"]);
});
test("asked for in plain words", () => {
  for (const [ask, tuning] of [["tune my guitar", "guitar"], ["Hey Athena, can you help me tune my guitar?", "guitar"], ["my guitar is out of tune", "guitar"], ["is my ukulele in tune", "ukulele"], ["guitar tuner", "guitar"], ["I need to tune my daughter's violin", "violin"], ["how do I tune a guitar", "guitar"], ["tune my bass guitar", "bass"], ["tune my guitar to drop D", "dropd"], ["tune my guitar half a step down", "half"], ["tune my guitar a half step down", "half"], ["tune my guitar to e flat", "half"], ["help me with tuning my cello", "cello"], ["i need a tuner", "any"], ["what note is this", "any"], ["what note am I singing?", "any"],
    ["afina mi guitarra", "guitar"], ["Afinar el ukelele", "ukulele"], ["accorde ma guitare", "guitar"], ["accorder mon violon", "violin"], ["stimme meine Gitarre", "guitar"], ["Geige stimmen", "violin"], ["Gitarrenstimmgerät", "guitar"], ["accorda la mia chitarra", "guitar"], ["accorda il mio violino", "violin"], ["afinar meu violão", "guitar"], ["afinar meu violoncelo", "cello"]]) assert.equal(parseTunerRequest(ask)?.tuning ?? null, tuning, ask);
  for (const ask of ["open the tuner", "tuner", "Stimmgerät", "ouvre l'accordeur", "abre el afinador"]) assert.equal(parseTunerRequest(ask)?.look, true, ask); assert.equal(parseTunerRequest("tune my guitar").look, undefined);
  for (const ask of ["tune my piano", "tune up my car", "how do I tune a guitar by ear without a tuner", "teach me the guitar", "play the guitar", "write a song about a guitar out of tune", "why does my guitar go out of tune", "what's a good tuner to buy", "fine-tune a model", "sing me a note", "take a note", "what note did I write yesterday", "stay tuned", "stimme ab", "tune\nmy guitar", ""]) assert.equal(parseTunerRequest(ask), null, ask);
  for (const [ask, way] of [["tune my guitar", "tuner"], ["open the tuner", "tuner"], ["guitar tuner", "tuner"], ["take me to the tuner", "tuner"], ["my ukulele is out of tune", "tuner"], ["what note is this", "tuner"], ["open the guitar", "play"], ["remind me to tune my guitar at 5", "reminder"], ["add guitar strings to my shopping list", "list"]]) assert.equal(routeOf(ask), way, ask);
});
test("everything she shows is there in the other languages", async () => {
  const words = [...TUNINGS.map(each => each.name), "Standard", "String 6: E", "Play the A string", "This is how it should sound", "Too low", "Too high", ...[-40, -10, 0, 10, 40].flatMap(cents => [true, false].map(any => adviceFor({ cents, right: !cents }, NEAR, any))), ...[{ tuning: "any" }, { tuning: "guitar" }, { look: true }].map(tunerAnswer)];
  // Every whole text the page itself can say.
  const view = readFileSync(new URL("../ui/tuner-view.mjs", import.meta.url), "utf8"); for (const [, text] of view.matchAll(/"([A-Z][a-z]*[' ][^"]{6,})"/g)) if (!/Error$/.test(text)) words.push(text);
  assert.ok(words.length > 35); for (const code of ["es", "fr", "de", "it", "pt"]) { const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of words) assert.ok(say(text), `${code}: ${text}`); }
});
test("the sound is measured and forgotten, and a child may use it", () => {
  for (const file of ["pitch", "sound", "source", "view"]) assert.doesNotMatch(readFileSync(new URL(`../ui/tuner-${file}.mjs`, import.meta.url), "utf8"), /https?:|localStorage|deviceStorage|fetch\(|innerHTML|MediaRecorder|invoke/);
  assert.ok(CHILD_SCREENS.includes("nav-tuner"));
});

test("SOUND-3D-1: every instrument and every style of beat has its picture", async () => {
  const { STYLES } = await import("../ui/beats-logic.mjs");
  for (const id of [...TUNINGS.filter(each => !each.of).map(each => each.id), ...Object.keys(STYLES), "empty"]) assert.ok(existsSync(new URL(`../ui/assets/sounds/${id}.webp`, import.meta.url)), id);
  for (const page of ["tuner", "beats"]) assert.match(readFileSync(new URL(`../ui/${page}-view.mjs`, import.meta.url), "utf8"), /--thing", `url\("\.\/assets\/sounds\//, page);
});
