// MUSIC-TALK-1: the music does what people say to it, and she is honest about
// songs she has not.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parsePageRequest, videoSearch } from "../ui/app-asks.mjs";
import { pieceById } from "../ui/music-pieces.mjs";
import { createPlayer, musicAnswer, songOfPiece } from "../ui/music-source.mjs";
import { parseMusicTalk, parseMusicWanted, takesYouTube } from "../ui/music-talk.mjs";
import { parseSongRequest } from "../ui/songbook-source.mjs";
import { routeOf } from "./everyday/route.mjs";

const said = (text, more = {}) => parseMusicTalk(text, { playing: true, ...more });

test("louder and softer come in three sizes, and a number is that number", () => {
  for (const [text, want] of Object.entries({
    "turn it up": ["louder", 0.2], "Turn the volume up.": ["louder", 0.2], "turn it up a bit": ["louder", 0.1], "a little louder please": ["louder", 0.1], "way louder": ["louder", 0.4], "can you make the music louder": ["louder", 0.2], "I can't hear it": ["louder", 0.2],
    "turn it down a little": ["softer", 0.1], "lower the volume": ["softer", 0.2], "it's too loud": ["softer", 0.2], "that’s way too loud": ["softer", 0.4], "turn the music down a lot": ["softer", 0.4], "make it quieter": ["softer", 0.2],
  })) assert.deepEqual(said(text), { control: want[0], by: want[1] }, text);
  for (const [text, to] of Object.entries({ "volume 50": 0.5, "set the volume to 30": 0.3, "set the music to 30 percent": 0.3, "turn it down to 20": 0.2, "music volume 40%": 0.4, "full volume": 1, "turn it all the way up": 1, "half volume": 0.5, "turn it all the way down": 0.05, "volume 0": 0 })) assert.deepEqual(said(text), { control: "level", to }, text);
  assert.equal(said("volume 500"), null); assert.deepEqual(said("how loud is the music"), { control: "volume" });
});

test("again, repeat, another one, further on, and what is on", () => {
  for (const [want, texts] of [
    [{ control: "again" }, ["play that again", "play it again", "restart the song", "start the song over", "play it from the beginning"]],
    [{ control: "repeat", on: true }, ["repeat this song", "put this on repeat", "loop this", "repeat"]], [{ control: "repeat", on: false }, ["stop repeating", "turn off repeat"]],
    [{ control: "mix", on: true }, ["shuffle", "turn on shuffle"]], [{ control: "mix", on: false }, ["turn off shuffle", "don't shuffle"]],
    [{ control: "next", other: true }, ["play something else", "I don't like this song", "change the song", "play a different song", "skip that one"]],
    [{ control: "seek", by: 30 }, ["skip ahead 30 seconds", "skip 30 seconds"]], [{ control: "seek", by: -10 }, ["go back 10 seconds"]], [{ control: "seek", by: 60 }, ["fast forward a minute"]], [{ control: "seek", by: -15 }, ["rewind"]], [{ control: "seek", to: 150 }, ["go to 2:30"]],
    [{ control: "coming" }, ["what's the next song", "what comes next"]], [{ control: "name" }, ["who sings this song", "what's playing"]], [{ control: "length" }, ["how long is this song"]],
    [{ control: "mute" }, ["mute", "mute it"]], [{ control: "unmute" }, ["unmute", "unmute the music"]], [{ control: "stop" }, ["stop", "turn it off", "that's enough", "no more music"]], [{ control: "pause" }, ["pause that"]],
  ]) for (const text of texts) assert.deepEqual(said(text), want, text);
  // Paused, "play" goes on; heard, it asks for nothing.
  assert.deepEqual(said("play", { on: false }), { control: "resume" }); assert.equal(said("play"), null);
});

test("words that mean something else are left alone", () => {
  for (const text of ["turn it up", "volume 50", "mute", "stop", "play that again", "repeat this song", "what's next", "go to 2:30", "turn it off", "I hate this song", "how long is this song"]) assert.equal(parseMusicTalk(text), null, `nothing plays: ${text}`);
  for (const text of ["make it softer", "start over", "something else", "change it", "how long is it", "what's next", "again", "go back", "make it shorter", "stop talking", "stop the timer", "turn off the lights", "repeat after me", "mute my mic", "the volume is 50 cubic meters", "who made you", "how loud is a jet"]) assert.equal(said(text), null, text);
  for (const [text, control] of [["start over", "again"], ["again", "again"], ["what's next", "coming"], ["something else", "next"], ["how long is it", "length"]]) assert.equal(said(text, { last: true }).control, control, text);
});

test("a song, a singer, a kind and a service she has not", () => {
  for (const [text, wanted] of Object.entries({ "play Bohemian Rhapsody": "Bohemian Rhapsody", "play bohemian rhapsody by queen": "Bohemian Rhapsody by Queen", "play some taylor swift": "Taylor Swift", "play some Glenn Miller": "Glenn Miller", "put on some glenn miller": "Glenn Miller", "play some Norah Jones": "Norah Jones", "play the beatles": "The Beatles", "I want to listen to Adele": "Adele", "play a song by adele": "Adele", "play the song hello": "Hello", "play moonlight sonata": "Moonlight Sonata" })) assert.deepEqual(parseMusicWanted(text), { play: false, wanted }, text);
  assert.deepEqual(parseMusicWanted("play music on Spotify"), { play: false, service: "Spotify" }); assert.deepEqual(parseMusicWanted("play halloween music"), { play: false, lacks: "halloween music" }); assert.deepEqual(parseMusicWanted("play the radio"), { play: false, lacks: "the radio" }); assert.deepEqual(parseMusicWanted("play my playlist"), { play: true, mine: true });
  for (const text of ["play a game", "play 20 questions", "Play Simon Says", "play tic tac toe", "play hide and seek", "play a trick on my brother", "play it by ear", "play by the rules", "play dead", "listen to me", "let's hear it", "put on a sweater by the door", "play movie trailers", "play a song about rain", "I want to hear a story", "play something by the fire", "play me a song on the piano"]) assert.equal(parseMusicWanted(text), null, text);
  // What she can play never ends there.
  for (const [text, route] of [["play rain", "music"], ["play Silent Night", "play"], ["play some hymns", "song"], ["play some jazz", "musickind"], ["play chess", "chess"], ["play the news", "now"], ["play Hello by Adele", "musicwanted"]]) assert.equal(routeOf(text), route, text);
  assert.deepEqual(parseSongRequest("play some nursery rhymes"), { song: "", kind: "children" });
});

test("she offers YouTube, and takes a yes", () => {
  const answer = musicAnswer({ play: false, wanted: "Hello by Adele" }); assert.match(answer, /^I cannot play Hello by Adele, because I have no music service\. If you have .+ Shall I look for it on YouTube in your browser\?$/); assert.doesNotMatch(musicAnswer({ play: false, wanted: "Hello" }, null, 1, null, { child: true }), /YouTube/);
  assert.match(musicAnswer({ play: false, service: "Spotify" }), /Say "open Spotify"/); assert.equal(parsePageRequest("open Spotify").name, "Spotify"); assert.doesNotMatch(musicAnswer({ play: false, service: "Pandora" }), /open Pandora/);
  for (const text of ["yes", "Yes please.", "play it on YouTube", "ok"]) assert.equal(takesYouTube(text), true, text); for (const text of ["no", "play rain", "yes I have the file"]) assert.equal(takesYouTube(text), false, text);
  assert.equal(videoSearch("Hello & more").address, "https://www.youtube.com/results?search_query=Hello%20%26%20more");
  for (const text of ["play hello by adele on youtube", "search YouTube for hello by adele", "youtube hello by adele"]) assert.equal(parsePageRequest(text).address, "https://www.youtube.com/results?search_query=hello%20by%20adele", text);
  for (const text of ["youtube is down", "play it on youtube", "how do i cancel youtube premium", "make a youtube video"]) assert.equal(parsePageRequest(text), null, text); assert.equal(parsePageRequest("open youtube").address, "https://www.youtube.com/");
});

function audio() { const context = { currentTime: 0, destination: {}, started: [], level: 1, resume: async () => {}, suspend: async () => {}, createGain: () => ({ gain: { value: 1, setTargetAtTime(v) { context.level = v; } }, connect() {} }), createBuffer: (channels, length, rate) => ({ duration: length / rate, copyToChannel() {} }), createBufferSource() { const node = { connect() {}, disconnect() {}, start(_, at) { node.offset = at; context.started.push(node); }, stop() {} }; return node; } }; return context; }

test("muted goes on in silence at the same volume, and a mood she made up can be heard again", async () => {
  const context = audio(), made = [], player = createPlayer({ makeContext: () => context, render: async what => { made.push(what); return { left: new Float32Array(600), right: new Float32Array(600), rate: 10 }; }, seed: () => 7 });
  await player.setSongs([songOfPiece(pieceById("sea"))]); player.setVolume(0.6);
  player.muted = true; assert.equal(context.level, 0); assert.equal(player.playing, true); assert.equal(player.volume, 0.6); player.muted = false; assert.equal(context.level, 0.6);
  player.muted = true; player.step(0.2); assert.ok(context.level > 0.7, "louder is heard"); player.muted = true; player.stop(); assert.equal(player.muted, false);
  await player.setSongs([songOfPiece(pieceById("sea"))]); const rendered = made.length; player.once = true; context.currentTime = 50; player.prepare(); context.started.at(-1).onended(); await new Promise(done => setTimeout(done, 5));
  assert.equal(made.length, rendered, "the same notes, not another piece"); assert.equal(context.started.at(-1).offset, 0); context.currentTime = 70; player.toggle(); player.again(); assert.equal(player.playing, true); assert.equal(context.started.at(-1).offset, 0);
  player.stop(); assert.equal(player.once, false, "the next song is not repeated");
});

test("she says what is so now", () => {
  const sea = songOfPiece(pieceById("sea")), rain = songOfPiece(pieceById("rain")), say = (request, song = sea, more = {}, volume = 0.3) => musicAnswer(request, song, volume, null, { time: 80, length: 190, ...more });
  assert.equal(say({ control: "level", to: 0.3 }), "The music is at 30%."); assert.match(say({ control: "level", to: 0 }, sea, {}, 0), /silent now/); assert.equal(say({ control: "seek", by: 30 }), "It is at 1:20 of 3:10."); assert.match(say({ control: "again" }, sea, { length: 0 }), /still opening/);
  assert.equal(say({ control: "repeat", on: true }), 'Calm sea repeats until you say "stop repeating".'); assert.equal(say({ control: "repeat", on: true }, rain), "It goes on until you stop it."); assert.match(say({ control: "mix", on: true }, sea, { few: true }), /^There is nothing to mix/);
  assert.equal(say({ control: "coming" }), "When this one ends, I make up another like it."); assert.equal(say({ control: "coming" }, { name: "One" }, { next: { name: "Hello", by: "Adele" } }), "Next comes Hello, by Adele."); assert.match(musicAnswer({ control: "louder" }, null), /^No music is playing/);
});

test("every new sentence is there in the five other languages", async () => {
  const texts = ["The music is muted.", 'Say "unmute" to hear it again.', "The music is at {}%.", "It is at {} of {}.", '{} repeats until you say "stop repeating".', "Next comes {}, by {}.", "I cannot play inside {}.", "Shall I look for it on YouTube in your browser?", "If you have the song as a file, add it in Music and I will play it by name."];
  for (const code of ["es", "fr", "de", "it", "pt"]) { const { default: pack } = await import(`../ui/lang/${code}.mjs`); for (const text of texts) assert.ok(pack[text], `${code}: ${text}`); }
});

test("the app asks the music first and the songs she has not last", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), send = app.slice(app.indexOf("async function sendMessage("));
  assert.ok(send.indexOf("parseMusicTalk(said") < send.indexOf("parseMusicRequest(asked")); assert.ok(send.indexOf("parseSongRequest(asked") < send.indexOf("parseMusicWanted(said")); assert.ok(send.indexOf("parseStudioRequest(") < send.indexOf("parseMusicWanted(said"));
});
