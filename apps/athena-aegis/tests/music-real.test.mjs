// MUSIC-REAL-1: music the way people ask for it, while it plays, once it has stopped and out of nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pieceById } from "../ui/music-pieces.mjs";
import { musicReal, onYouTube, songByName } from "../ui/music-real.mjs";
import { findSongs, songOfFolder } from "../ui/music-songs.mjs";
import { createPlayer, musicAnswer, parseMusicKind, parseMusicRequest, songOfPiece } from "../ui/music-source.mjs";
import { parseMusicTalk } from "../ui/music-talk.mjs";
import { parseMusicStop } from "../ui/music-until.mjs";

const now = new Date(2027, 0, 5, 10, 5).getTime(), MIN = 60_000, night = songOfPiece(pieceById("night")), canon = songOfPiece(pieceById("canon")), rain = songOfPiece(pieceById("rain"));
const OWN = ["Adele/21/01 - Rolling in the Deep.mp3", "Adele/25/01 - Hello.mp3", "Johnny Cash/Hits/Ring of Fire.mp3", "Johnny Cash/Hits/Hurt.mp3", "Queen/Best/Bohemian Rhapsody.mp3", "Queen/Best/Dont Stop Me Now.mp3", "Kids/Baby Shark.mp3"].map(path => songOfFolder({ path, size: 5, away: false }, async () => new ArrayBuffer(0)));
const named = title => OWN.find(s => s.name === title), names = request => request?.songs?.map(s => s.name);
/** The older readers in the order the app asks them. */
const older = (song, last) => said => parseMusicStop(said, { playing: !!song, now: new Date(now) }) ?? parseMusicTalk(said, { playing: !!song, last }) ?? parseMusicRequest(said, { playing: !!song, piece: song?.piece }) ?? parseMusicKind(said);
const ask = (said, here = {}) => { const all = { song: null, last: false, now, volume: 0.8, ...here }; return musicReal(said, { queue: all.song ? [all.song] : [], read: older(all.song, all.last), ...all }); };
const on = (said, here = {}) => ask(said, { song: night, last: true, ...here });

test("a reason around the order does not hide it", () => {
  for (const [said, want] of Object.entries({
    "turn it down im on the phone": "softer", "a bit softer please, my daughter is on a zoom call": "softer", "turn it down because the baby is sleeping": "softer", "ok thats enough music for today": "stop", "no more music": "stop", "music off": "stop", "i dont want music anymore": "stop", "im done listening": "stop",
    "im on the phone": "pause", "hold on": "pause", "someone is at the door": "pause", "go back": "previous", "not this one": "next", "i hate this song": "next", "play the other one": "next", "when does it stop": "left", "what was that one called": "name", "its too quiet in here": "louder", "make it a bit louder than that": "louder",
  })) assert.equal(on(said)?.control, want, said);
  for (const [said, piece] of Object.entries({ "i cant sleep play something": "night", "im having people over, put some music on": "morning", "im studying, can you put on some music": "focus", "stressed out, play something calm": "sea", "i have a headache, play something soft": "sea", "my kid wants music": "morning" })) assert.equal(ask(said)?.piece, piece, said);
  assert.equal(on("im having people over put some music on")?.piece, "morning", "also while something else plays"); assert.equal(ask("ok then something like it", { last: true, lately: { play: false, lacks: "jazz" } })?.piece, "night");
});

test("softer for the phone, and back to what it was afterwards", () => {
  assert.equal(on("im off the phone now", { on: false })?.control, "resume"); assert.equal(on("im off the phone", { on: true, lower: true })?.control, "back"); assert.equal(on("ok she's done, put it back to normal", { on: true, lower: true })?.control, "back"); assert.equal(on("ok im off the phone, turn it back up", { on: true, lower: true })?.control, "back"); assert.equal(on("turn it back up", { on: true })?.control, "back");
  assert.equal(on("half that")?.to, 0.4); assert.equal(on("twice as loud")?.to, 1); assert.equal(musicAnswer({ control: "back" }, night, 0.8), "Back to 80%.");
  assert.equal(musicAnswer({ control: "louder" }, night, 1, null, { was: 0.8 }), "Louder. That is all the way up."); assert.equal(musicAnswer({ control: "louder" }, night, 1, null, { was: 1 }), "That is as loud as it goes.");
});

test("how long it still plays is changed the way one says it", () => {
  const until = now + 20 * MIN;
  for (const [said, want] of Object.entries({ "add 10 more minutes": 30, "give it 15 more minutes": 35, "another half hour": 50, "keep it on for another hour": 80, "make it 30 minutes": 30, "30 minutes should be enough": 30, "play it for 45 minutes": 45, "actually make it an hour": 60 })) { const got = on(said, { until }); assert.equal(got?.control, "until", said); assert.equal((got.until - now) / MIN, want, said); }
  assert.deepEqual(on("how much time is left", { until }), { control: "left" });
  // A kitchen timer that runs is asked for first, unless the music was just spoken of.
  assert.equal(on("how much time is left", { until, timers: true, last: false }), null); assert.equal(on("add 10 more minutes", { until, timers: true, last: false }), null);
  const good = on("goodnight"); assert.match(good.say, /^Good night\. .*45 minutes\?$/); assert.equal(on("yes please", { lately: good }).until, now + 45 * MIN); assert.equal(on("no thanks", { lately: good }).say, "All right."); assert.equal(on("goodnight", { until }).say, "Good night. The music plays until 10:25 am."); assert.equal(ask("goodnight", { last: true }), null);
  // "Stop the music at 10" is a time and no reason.
  for (const text of ["stop the music at 10", "stop the music in 30 mins", "pause the music"]) assert.equal(on(text), null, text);
});

test("what is played next is put behind this one", () => {
  const hello = { song: named("Hello"), songs: OWN, queue: [named("Hello")] };
  for (const said of ["then play hurt", "play hurt after this", "when this is over play hurt", "after that hurt", "queue up hurt", "play hurt next"]) { const got = on(said, hello); assert.equal(got?.control, "follow", said); assert.deepEqual(names(got), ["Hurt"], said); }
  assert.deepEqual(names(on("play some queen after this", hello)), ["Bohemian Rhapsody", "Dont Stop Me Now"]); assert.equal(on("then play thriller", hello).say, "No song of yours is called Thriller, so nothing was added.");
  assert.deepEqual(names(on("play more like this", hello)), ["Rolling in the Deep"]); assert.match(on("play more like this").say, /^Gladly\. When Night over Olympus ends/); assert.equal(on("then play amazing grace", { song: canon })?.songs[0].piece, "grace");
  assert.deepEqual(names(on("no the johnny cash one", hello)), ["Ring of Fire", "Hurt"]); assert.deepEqual(names(on("go back to ring of fire", hello)), ["Ring of Fire"]); assert.equal(on("play the second one", { ...hello, queue: OWN }).at, 1);
});

test("once it has stopped she still knows what it was", () => {
  const before = { play: true, piece: "rain", until: now + MIN }, past = rain, was = { before, past, last: true };
  for (const said of ["start it again", "play it again", "play the last one again", "turn the music back on", "play it", "once more"]) { const got = ask(said, was); assert.equal(got?.piece, "rain", said); assert.equal(got.until, undefined, "the old end is over"); }
  assert.deepEqual(ask("can you play it on repeat", was).then, { control: "repeat", on: true }); assert.notEqual(ask("something else", was).piece, "rain"); assert.equal(ask("what was that", was).say, "That was Rain."); assert.equal(ask("start it again", { last: true }), null);
  assert.equal(ask("play it again", { ...was, last: false }), null, "after something else \"it\" is that");
  const tune = { tune: { id: "canon", name: "Canon", by: "Johann Pachelbel" } }; assert.equal(ask("who wrote it", { lately: tune }).say, "That was Canon, by Johann Pachelbel."); assert.match(ask("when was it written", { lately: tune }).say, /1690/); assert.equal(ask("play it again", { lately: tune }), "play canon");
});

test("the owner's own songs: what there is, by name, with a slip of the hand", () => {
  const mine = { songs: OWN };
  assert.equal(ask("what songs do i have", mine).say, "You have 7 songs here: Adele (2), Johnny Cash (2), Queen (2), and Kids (1). Say \"play\" and a name, or \"play my music\" for all of them.");
  const cash = ask("do i have any johnny cash", mine); assert.equal(cash.say, "Yes, 2: Ring of Fire and Hurt. Shall I play them?"); assert.deepEqual(names(ask("yes", { ...mine, lately: cash, last: true })), ["Ring of Fire", "Hurt"]); assert.equal(ask("the second one", { ...mine, lately: cash, last: true }).at, 1);
  assert.equal(ask("do i have any songs by drake", mine).say, "No, no song of yours is called Drake or by Drake."); assert.equal(ask("do i have any meetings tomorrow", mine), null); assert.equal(ask("do i have mail", { ...mine, last: true }), null);
  assert.deepEqual(names(ask("play songs for the kids", mine)), ["Baby Shark"]); assert.equal(names(ask("play adele and johnny cash", mine)).length, 4); assert.match(ask("make a playlist with adele and queen", mine).say, /^I keep no playlists, but here is everything of yours by Adele and Queen, 4 songs/); assert.equal(ask("make me a playlist for the road", mine), null, "ideas are her model's");
  const found = asked => findSongs(OWN, asked).map(s => s.name); assert.deepEqual(found("bohemian rapsody"), ["Bohemian Rhapsody"]); assert.deepEqual(found("don't stop me now by queen"), ["Dont Stop Me Now"]); assert.deepEqual(found("rolling in teh deep"), ["Rolling in the Deep"]); for (const none of ["thriller", "help", "fire truck videos"]) assert.deepEqual(found(none), [], none);
  assert.equal(musicAnswer({ play: true, mine: true, songs: OWN }), "Here is Rolling in the Deep. 6 more follow."); assert.match(musicAnswer({ play: true, mine: true }), /^There are no songs of yours here yet/);
  const loud = ask("play hurt and turn it up", mine); assert.deepEqual([names(loud), loud.then], [["Hurt"], { control: "louder", by: 0.2 }]); assert.deepEqual(ask("play some music quietly").then, { control: "level", to: 0.3 }); assert.deepEqual(ask("play rain at 30%").then, { control: "level", to: 0.3 });
});

test("wishes without the word play, and honest answers", () => {
  for (const [said, piece] of Object.entries({ "music to focus": "focus", "workout music": "morning", "i need some background noise": "white", "play white noise all night": "white", "something for a 3 year old": "morning" })) assert.equal(ask(said, { last: said.startsWith("something") })?.piece, piece, said);
  for (const said of ["i want to hear some music", "got any tunes", "we need some music in here", "play something without words"]) assert.equal(ask(said)?.play, true, said);
  assert.deepEqual(ask("wedding music").pieces, ["canon", "elise"]); assert.equal(ask("play soft piano").pieces[0], "prelude"); assert.equal(ask("dance music").lacks, "dance music"); assert.equal(ask("christmas music"), "play christmas music"); assert.ok(ask("anything but classical").piece);
  for (const said of ["do you have spotify", "can you connect to my spotify", "can you play spotify", "is there spotify on here"]) assert.deepEqual(ask(said), { play: false, service: "Spotify" }, said);
  assert.equal(ask("play it on youtube", { last: true }), null, "the song she offered"); assert.match(ask("what kind of music can you play").say, /^I make up music myself/); assert.match(ask("how do i add my own music", { folder: true }).say, /Choose a folder/); assert.match(ask("how do i add my own music", { phone: true }).say, /on your phone/);
  const wake = ask("wake me up with music at 7"); assert.match(wake.say, /cannot start music yet\. Shall I set a normal one for 7 am\?/); assert.equal(ask("yes", { lately: wake, last: true }), "set an alarm for 7 am"); assert.equal(ask("play rain and piano together").note, "I can only play one thing at a time.");
  assert.match(on("what album is it from").say, /on no album/); assert.match(on("when was this written", { song: canon }).say, /around 1690/); assert.match(on("what are the lyrics").say, /without words/); assert.match(on("play it on my bluetooth speaker").say, /this PC/);
});

test("a name in small letters, and YouTube said shortly", () => {
  for (const [said, want] of Object.entries({ "play hotel california": "Hotel California", "play baby shark": "Baby Shark", "can you play dancing in the rain": "Dancing in the Rain" })) assert.deepEqual(songByName(said), { play: false, wanted: want }, said);
  for (const said of ["play dead", "play with me", "play a game", "play 20 questions", "play simon says", "play by the rules", "play tic tac toe", "play wordle", "play it cool", "play devils advocate"]) assert.equal(songByName(said), null, said);
  assert.ok(onYouTube("yeah on youtube") && onYouTube("youtube is fine") && !onYouTube("what is youtube"));
});

test("everything else people say is left alone", () => {
  // Every everyday request, with nothing playing and right in the middle of a song.
  const lines = [...new Set(readFileSync(new URL("./everyday/requests.txt", import.meta.url), "utf8").split("\n").map(l => l.split("|").pop().trim()).filter(Boolean))], ABOUT = /\b(?:music|songs?|tunes?|lullaby|good ?night|playlist|noise|jazz|spotify|sing|at the door)\b/i; assert.ok(lines.length > 500);
  for (const line of lines) { if (ABOUT.test(line)) continue; for (const here of [{}, { song: night }, { song: named("Hello"), queue: OWN, songs: OWN }]) { const got = ask(line, here); if (got?.songs || got && older(here.song ?? null, false)(line)) continue; assert.equal(got, null, `${line} ${JSON.stringify(got)}`); } }
  for (const said of ["good morning", "add milk to the list", "put it back", "stop the sauce", "pause my water reminder", "mute my mic", "make it shorter", "delete that", "my heart is racing and wont stop", "find me a hotel", "that's it"]) assert.equal(on(said, { songs: OWN }), null, said);
});

test("the player puts songs behind the one that plays, also in a mixed order", async () => {
  const node = () => ({ connect: to => to, disconnect() {}, gain: { value: 1, cancelScheduledValues() {}, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, start() {}, stop() {}, buffer: null }), context = { currentTime: 0, state: "running", destination: {}, resume: async () => {}, suspend: async () => {}, createGain: node, createBufferSource: node, createAnalyser: node, createDynamicsCompressor: () => ({ ...node(), threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} }), decodeAudioData: async () => ({ duration: 100 }) };
  const file = { size: 4, arrayBuffer: async () => new ArrayBuffer(4) }, song = name => ({ name, file }), [a, b, c, d] = ["A", "B", "C", "D"].map(song), player = createPlayer({ makeContext: () => context });
  await player.setSongs([a, b, c], 0); player.follow([d]); assert.deepEqual([player.song.name, ...player.coming.map(i => player.songs[i].name)], ["A", "D", "B", "C"]); player.follow([c]); await player.next(1); assert.equal(player.song.name, "C");
  player.mixed = true; player.once = true; player.follow([b]); assert.equal(player.once, false); await player.next(1); assert.equal(player.song.name, "B"); assert.equal(player.songs.length, 4, "nothing stands there twice"); player.stop(); player.follow([a]); assert.equal(player.songs.length, 0);
});
