// TONES-1: soft sounds that answer real events, with a mute.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REST_AFTER, SCORE, SOUNDS_KEY, createTones } from "../ui/tones.mjs";

function rig(options = {}) {
  const heard = [], kept = new Map(), gains = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime(value) { gains.push(value); } });
  const wires = [], node = more => { const made = { connect: next => { wires.push([made, next]); return next; }, ...more }; return made; };
  const context = { state: options.state ?? "running", currentTime: 0, sampleRate: 100, destination: node(), resume: async () => {},
    createGain: () => node({ gain: param() }), createConvolver: () => node({ hall: true }), createBuffer: (_, length) => ({ getChannelData: () => new Float32Array(length) }),
    createOscillator: () => node({ frequency: param(), start: at => heard.push(at), stop() {} }) };
  const clock = { time: 0 }, state = { quiet: false };
  const storage = options.storage ?? { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  const tones = createTones({ storage, quiet: () => state.quiet, makeContext: () => context, now: () => clock.time });
  return { tones, heard, kept, gains, clock, state, wires, context };
}

test("the wake confirmation honours mute and stays out of the speech fade", () => {
  const { tones, heard, gains } = rig();
  tones.set(false);
  assert.equal(tones.play("wake"), false);
  assert.equal(heard.length, 0);
  tones.set(true);
  assert.ok(tones.play("wake"));
  tones.hush();
  assert.equal(heard.length, SCORE.wake.length);
  assert.equal(gains.length, 0);
});

test("a timer bell rings in the room, and the wake sound leaves no echo for the microphone", () => {
  const rings = play => {
    const { tones, wires } = rig(); play(tones);
    const reaches = from => Boolean(from.hall) || wires.some(([a, b]) => a === from && reaches(b));
    return wires.filter(([from]) => from.start).map(([from]) => reaches(from));
  };
  assert.ok(rings(tones => tones.play("bell", { asked: true })).every(Boolean));
  assert.ok(rings(tones => tones.play("wake")).every(heard => !heard));
});

test("with the window hidden the wake sound still answers, and the soft sounds do not", () => {
  const rule = /createTones\(\{storage:deviceStorage\(\),quiet:(name=>.*?)\}\);/.exec(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"))[1];
  const quiet = (hidden, speaking, name, language = false, recording = false) =>
    new Function("document", "state", "clipPlaying", "talkingNow", "languagePlaying", "recorder", `return ${rule}`)(
      { hidden }, { speechStream: speaking ? "speaking" : "idle" }, false, () => true, language, { listening: recording })(name);
  assert.equal(quiet(false, false, "wake", true), true);
  assert.equal(quiet(false, false, "wake", false, true), true);
  assert.equal(quiet(true, false, "wake"), false);
  assert.equal(quiet(false, true, "wake"), true);
  assert.equal(quiet(true, false, "answer"), true);
});

test("each tone plays its notes, and a burst of the same event is one tone", () => {
  const { tones, heard, clock } = rig();
  for (const name of Object.keys(SCORE)) { heard.length = 0; assert.equal(tones.play(name), true); assert.equal(heard.length, SCORE[name].length); }
  assert.equal(tones.play("reach"), false);
  clock.time = 500;
  assert.equal(tones.play("reach"), true);
  assert.equal(tones.play("nothing-real"), false);
});

test("she and the owner are never talked over", () => {
  const { tones, heard, state, gains } = rig();
  state.quiet = true;
  assert.equal(tones.play("answer"), false);
  assert.equal(heard.length, 0);
  state.quiet = false;
  tones.play("awaken");
  tones.hush();
  assert.equal(gains.at(-1), 0, "a tone already ringing fades");
});

test("mute is remembered, and a blocked device stays silent instead of late", () => {
  const { tones, kept, heard } = rig();
  assert.equal(tones.on, true);
  tones.set(false);
  assert.equal(kept.get(SOUNDS_KEY), "off");
  assert.equal(tones.play("reach"), false);
  assert.equal(rig({ storage: { getItem: () => "off" } }).tones.on, false);
  assert.equal(rig({ storage: { getItem() { throw new Error("no storage"); } } }).tones.on, true);
  assert.equal(rig({ state: "suspended" }).tones.play("awaken"), false);
  assert.equal(heard.length, 0);
});

test("tones are short, soft and only for real events", () => {
  for (const [name, notes] of Object.entries(SCORE)) for (const note of name === "bell" ? [] : notes) {
    assert.ok(note.loud <= .5 && note.at + note.rise + note.fade <= 5, name);
    assert.ok(note.hz >= 100 && note.hz <= 1400, `${name} is never shrill`);
  }
  const view = readFileSync(new URL("../ui/olympus.mjs", import.meta.url), "utf8");
  assert.deepEqual([...view.matchAll(/host\.tone\("(\w+)"\)/g)].map(match => match[1]).sort(), ["answer", "awaken", "keep", "reach"]);
});

test("the bell of a kitchen timer is louder, and rings with the sounds off, in her talk and behind a window", () => {
  const strokes = [...new Set(SCORE.bell.map(note => note.at))]; assert.equal(strokes.length, 2); assert.ok(Math.max(...SCORE.bell.map(note => note.loud)) > 1);
  const played = [], param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} }), node = extra => ({ connect: to => to, ...extra });
  const context = { state: "running", sampleRate: 100, currentTime: 0, destination: {}, createGain: () => node({ gain: param() }), createConvolver: () => node({}), createBuffer: (_, length) => ({ getChannelData: () => new Float32Array(length) }), createOscillator: () => node({ frequency: param(), start: at => played.push(at), stop() {} }) };
  const tones = createTones({ storage: { getItem: () => "off", setItem() {} }, quiet: () => true, makeContext: () => context, now: () => 1000 });
  assert.equal(tones.play("answer"), false); assert.equal(played.length, 0); assert.equal(tones.play("bell", { asked: true }), true); assert.equal(played.length, SCORE.bell.length);
});

test("language playback owns the music fade until the latest phrase ends", async () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  const code = app.slice(app.indexOf("let languagePlaying="), app.indexOf("const translator="));
  const pending = [], levels = [], state = { speechStream: "idle" };
  const player = { stop() {}, speakChunk: () => new Promise(done => pending.push(done)) };
  const { sayInTongue, stopLanguage } = new Function("state", "music", "translatePlayer", `
    let translateStop=0,translateLang,translatePace,clipPlaying=false;
    ${code}
    return { sayInTongue, stopLanguage };`)(state, { player: { duck: on => levels.push(on) } }, player);
  const first = sayInTongue(["one"], "en"), next = sayInTongue(["two"], "en");
  pending.shift()(false); await first;
  assert.deepEqual(levels, [true, true]);
  pending.shift()(true); await next;
  assert.equal(levels.at(-1), false);
  const last = sayInTongue(["three"], "en");
  state.speechStream = "speaking";
  stopLanguage(); pending.shift()(false); await last;
  assert.equal(levels.at(-1), true);
  state.speechStream = "idle";
  stopLanguage();
  assert.equal(levels.at(-1), false);
});

test("SOUND-REST-1: the sound card is let go in silence, and the next tone is heard at once", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { tones, heard, clock, context } = rig();
  const asked = [];
  context.suspend = async () => { asked.push("suspend"); context.state = "suspended"; };
  context.resume = async () => { asked.push("resume"); context.state = "running"; };
  const [name] = Object.keys(SCORE).filter(name => name !== "wake"), longest = Math.max(...Object.values(SCORE).flat().map(({ at, rise, fade }) => at + rise + fade));
  assert.ok(REST_AFTER / 1000 > longest + 3, "no tone and no echo is cut off");
  assert.ok(tones.play(name));
  t.mock.timers.tick(REST_AFTER - 1); assert.deepEqual(asked, []);
  t.mock.timers.tick(1); assert.deepEqual(asked, ["suspend"]);
  const before = heard.length; clock.time = 60_000;
  assert.equal(tones.play(name), true); assert.ok(heard.length > before); assert.deepEqual(asked, ["suspend", "resume"]);
  // One that the device itself holds back still stays silent.
  context.state = "suspended"; clock.time = 120_000;
  assert.equal(tones.play(name), false);
});
