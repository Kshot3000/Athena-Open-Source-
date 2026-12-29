// MUSIC-ASK-1: what people say to the music, when it stops, and the sounds.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createPlayer, musicAnswer, parseMusicKind, parseMusicRequest, songOfPiece } from "../ui/music-source.mjs";
import { notesOf, pieceById } from "../ui/music-pieces.mjs";
import { createStudio } from "../ui/music-render.mjs";
import { SOUNDS, makeSound } from "../ui/music-sounds.mjs";
import { FADE, clockWords, fadeAt, parseMusicStop, takeUntil } from "../ui/music-until.mjs";
import { routeOf } from "./everyday/route.mjs";

const now = new Date(2026, 11, 23, 21, 0), at = (h, m, day = 23) => new Date(2026, 11, day, h, m).getTime(), ask = text => parseMusicRequest(text, { now }) ?? parseMusicKind(text, { now });

test("music for a set time is given an end, not only started", () => {
  for (const [text, want] of Object.entries({
    "play music for 30 minutes": { play: true, until: at(21, 30) }, "play calm music for 20 minutes please": { play: true, piece: "sea", until: at(21, 20) }, "Play rain for an hour and a half.": { play: true, piece: "rain", until: at(22, 30) },
    "play music until 10:30": { play: true, until: at(22, 30) }, "play rain until 6 am": { play: true, piece: "rain", until: at(6, 0, 24) }, "play music until I fall asleep": { play: true, piece: "night", until: at(21, 45) },
    "play some music and stop in an hour": { play: true, until: at(22, 0) }, "play rain sounds and turn it off after 45 minutes": { play: true, piece: "rain", until: at(21, 45) },
  })) assert.deepEqual(ask(text), want, text);
  assert.deepEqual(ask("play beethoven for 20 minutes"), { play: true, pieces: ["elise", "ode"], until: at(21, 20) });
  // She cannot pause for a while, so she does not say she does; and "while I sleep" is the whole night.
  assert.equal(ask("pause the music for 5 minutes"), null); assert.deepEqual(ask("play music while I sleep"), { play: true, piece: "night" });
  assert.equal(takeUntil("play chess", now), null); assert.equal(ask("play chess for 30 minutes"), null); assert.equal(ask("play a game until dinner"), null);
  assert.equal(musicAnswer({ play: true, piece: "rain", until: at(22, 45) }), "Here is Rain. It plays until 10:45 pm."); assert.equal(musicAnswer({ play: true, piece: "rain" }), "Here is Rain. It goes on until you stop it.");
});

test("a stop time is about the music; words that could mean something else need music playing", () => {
  const stop = (text, more = {}) => parseMusicStop(text, { now, playing: true, ...more });
  for (const [text, until] of [["stop the music in 20 minutes", at(21, 20)], ["turn the music off at 11", at(23, 0)], ["turn off the music in half an hour", at(21, 30)], ["In 20 minutes turn off the music", at(21, 20)]]) { assert.deepEqual(stop(text), { control: "until", until }, text); assert.deepEqual(stop(text, { playing: false }), { control: "until", until }, text); }
  for (const [text, until] of [["turn it off in 30 minutes", at(21, 30)], ["set a sleep timer for 30 minutes", at(21, 30)], ["sleep timer 45 minutes", at(21, 45)], ["45 minute sleep timer", at(21, 45)], ["set a sleep timer", at(21, 30)], ["stop the rain at midnight", at(0, 0, 24)]]) { assert.deepEqual(stop(text), { control: "until", until }, text); assert.equal(stop(text, { playing: false }), null, text); }
  for (const text of ["cancel the sleep timer", "don't stop the music", "keep playing"]) { assert.deepEqual(stop(text, { until: 1 }), { control: "stay" }, text); assert.equal(stop(text), null, text); }
  for (const text of ["when will the music stop", "how long until the music stops"]) assert.deepEqual(stop(text), { control: "left" }, text);
  for (const text of ["set a timer for 30 minutes", "stop the timer in 5 minutes", "turn off the lights in 10 minutes", "remind me to stop the music in 20 minutes", "at 11 call mom", "when does the store close", "stop"]) assert.equal(stop(text, { until: 1 }), null, text);
  assert.match(musicAnswer({ control: "until" }, null), /No music is playing/); assert.equal(musicAnswer({ control: "until" }, songOfPiece(pieceById("rain")), 1, at(23, 5)), "The music plays until 11:05 pm. It gets softer at the end.");
  assert.equal(clockWords(at(0, 5)), "12:05 am"); assert.equal(clockWords(at(12, 0)), "12:00 pm");
});

test("the app asks this before a timer that rings is set, and an own song goes before a kind of music", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), send = app.slice(app.indexOf("async function sendMessage("));
  assert.ok(send.indexOf("parseMusicStop(said") > 0 && send.indexOf("parseMusicStop(said") < send.indexOf("parseReminderCommand(said")); assert.match(send, /\?\?music\.find\(asked\)\?\?parseMusicKind\(asked\)/);
  for (const text of ["play rain", "play music for 30 minutes", "white noise"]) assert.equal(routeOf(text), "music", text); for (const text of ["play some jazz", "play Beethoven"]) assert.equal(routeOf(text), "musickind", text);
  for (const [text, want] of [["set a timer for 30 minutes", "reminder"], ["play christmas music", "play"], ["play Taylor Swift", "musicwanted"], ["is it going to rain tomorrow", "now"], ["what's the sound of rain called", null], ["play movie trailers", null]]) assert.equal(routeOf(text), want, text);
});

test("rain, the sea and noise are sounds, not a harp piece", () => {
  for (const [text, piece] of Object.entries({ "play rain": "rain", "play the sound of rain": "rain", "rain sounds": "rain", "play nature sounds to help me sleep": "rain", "play rain on a tin roof": "rain", "play ocean sounds": "waves", "I want to hear waves": "waves", "play the sound of the ocean": "waves", "white noise": "white", "play some white noise": "white", "play brown noise": "brown", "play fan sounds": "brown", "play ocean music": "sea" })) assert.deepEqual(ask(text), { play: true, piece }, text);
  assert.deepEqual(ask("play fireplace sounds"), { play: false, lacks: "fireplace sounds" }); assert.match(musicAnswer(ask("play the sound of thunder")), /^I cannot make thunder sounds yet\. I have rain, sea waves/);
  for (const text of ["rain", "waves", "is it raining", "it was noise"]) assert.equal(ask(text), null, text); for (const text of ["stop the rain", "turn off the white noise"]) assert.deepEqual(parseMusicRequest(text, { playing: true }), { control: "stop" }, text); assert.equal(parseMusicRequest("stop the rain"), null);
});

test("she finds what she knows by kind and by composer, and says honestly what she has not", () => {
  for (const [text, first] of Object.entries({ "play some classical music": "prelude", "play Beethoven": "elise", "play something by Bach": "prelude", "play piano music": "prelude", "play relaxing piano music": "prelude", "play lullabies": "lullaby", "play romantic music": "canon", "play folk music": "greensleeves" })) assert.equal(ask(text)?.pieces?.[0] ?? ask(text)?.piece, first, text);
  for (const text of ["play some jazz", "play rock songs", "i want to listen to 80s music", "play lofi for an hour"]) { const got = ask(text); assert.equal(got?.play, false, text); assert.match(musicAnswer(got), /^I cannot play .+, because I have no music service\./, text); }
  for (const text of ["play a movie", "play a video game", "play house", "give me a rap", "give me a love song"]) assert.equal(ask(text), null, text); assert.equal(ask("play dance music").lacks, "dance music");
  assert.match(musicAnswer(ask("play something by Mozart")), /^I know nothing by Mozart\. I know pieces by Bach/); assert.equal(ask("play workout music").piece, "morning"); assert.equal(ask("play music while I work").piece, "focus");
});

function audio() { const context = { currentTime: 0, destination: {}, started: [], level: 1, resume: async () => {}, suspend: async () => {}, createGain: () => ({ gain: { value: 1, setTargetAtTime(v) { context.level = v; } }, connect() {} }), createBuffer: (channels, length, rate) => ({ duration: length / rate, copyToChannel() {} }), createBufferSource: () => { const node = { connect() {}, disconnect() {}, stop() { node.stopped = true; }, start(when, offset) { node.offset = offset; context.started.push(node); } }; return node; } }; return context; }

test("the player grows softer and stops at the time, and rain goes round without an end", async () => {
  const context = audio(), asked = [], player = createPlayer({ makeContext: () => context, render: async what => { asked.push(what); return { left: new Float32Array(600), right: new Float32Array(600), rate: 10 }; }, seed: () => 7 });
  await player.setSongs([songOfPiece(pieceById("rain"))]); assert.deepEqual(asked, [{ sound: "rain", seed: 7 }]); assert.equal(context.started[0].loop, true); assert.equal(player.endless, true); context.currentTime = 130; assert.equal(player.time, 10); player.prepare(); assert.equal(asked.length, 1, "nothing to make ahead");
  player.stopAt(1_000_000, 0); assert.equal(player.fade(900_000), false); assert.equal(context.level, player.volume); player.fade(1_000_000 - FADE / 2); assert.equal(context.level, player.volume / 2); assert.equal(player.fade(1_000_001), true); assert.equal(player.song, null); assert.equal(player.until, null); assert.equal(context.level, player.volume, "the next song starts at full");
  await player.setSongs([songOfPiece(pieceById("sea"))]); assert.equal(context.started.at(-1).loop, false); player.stopAt(5000, 0); player.fade(4900); player.stopAt(null); assert.equal(context.level, player.volume); assert.equal(player.fade(9e9), false); assert.ok(player.song);
  player.stopAt(9e9); player.stop(); assert.equal(player.until, null); assert.equal(fadeAt(5, null), 1); assert.equal(fadeAt(0, 9000, 0), 1);
});

test("each sound is one minute that goes round, alike in loudness and different each time", () => {
  for (const { id } of SOUNDS) {
    const { left, right, rate } = makeSound(id, 3, { rate: 11025, seconds: 20 }); assert.equal(left.length, 20 * rate); let top = 0, sum = 0, step = 0; for (let i = 0; i < left.length; i++) { assert.ok(Number.isFinite(left[i]) && Number.isFinite(right[i]), id); top = Math.max(top, Math.abs(left[i]), Math.abs(right[i])); sum += left[i] ** 2; step = Math.max(step, i ? Math.abs(left[i] - left[i - 1]) : 0); }
    assert.ok(top <= 0.921, id); const loud = Math.sqrt(sum / left.length); assert.ok(loud > 0.06 && loud < 0.16, `${id} ${loud}`); assert.ok(Math.abs(left[0] - left.at(-1)) <= step, `${id} has a seam`);
    assert.notDeepEqual(makeSound(id, 4, { rate: 2000, seconds: 4 }).left, makeSound(id, 3, { rate: 2000, seconds: 4 }).left); assert.deepEqual(notesOf(pieceById(id), 5), { sound: id, seed: 5 });
  }
  assert.throws(() => makeSound("thunder"), /no such sound/); assert.throws(() => makeSound("constructor"), /no such sound/);
});

test("a sound needs no recordings", async () => {
  const sent = [], worker = { postMessage(data) { sent.push(data); worker.onmessage({ data: { id: data.id, left: 1, right: 2, rate: 3 } }); }, terminate() {} }, studio = createStudio({ load: () => assert.fail("loads nothing"), decoder: () => assert.fail("decodes nothing"), makeWorker: () => worker });
  assert.equal((await studio.render({ sound: "rain", seed: 1 })).rate, 3); assert.deepEqual(sent[0].notes, { sound: "rain", seed: 1 });
});
