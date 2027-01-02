// PC-REAL-2: the computer, the way people talk about it: a full disk, the volume, a program to close, and what is said about the files just found.
import test from "node:test";
import assert from "node:assert/strict";
import { notHere, openedRow, pcTalk, phoneTalk, planAsked } from "../ui/pc-talk.mjs";
import { pcReal } from "../ui/pc-real.mjs";
import { parseHowTo } from "../ui/pc-howto.mjs";
import { describeFind } from "../ui/pc-work.mjs";
import { smallPc } from "./small-pc.mjs";

const now = new Date(2027, 0, 5, 13), pc = smallPc(now, { allowed: true }), GB = 1024 ** 3;
const row = name => pc.files.find(file => file.name === name), list = ["setup.exe", "Holiday clip.mp4", "Invoice 311.pdf", "Beach.jpg"].map(row);
const some = (files = list, more = {}) => ({ found: files, all: files, file: null, total: files.length, hidden: 0, sought: "my downloads", add: false, read: false, ...more });
const say = (text, ctx = {}) => pcReal(text, ctx.here ?? null, now) ?? pcTalk(text, { now, ...ctx });
const one = name => ({ here: some([row(name)], { file: row(name) }) });

test("a full disk: how much is left, what takes it, what may go", () => {
  for (const said of ["my computer is full", "my laptop says low disk space", "I'm almost out of space", "the c drive is nearly full"]) assert.deepEqual(say(said), { pc: { do: "state", about: "space" } }, said);
  for (const said of ["what is taking up so much space", "what takes the most space", "what's using all my storage"]) assert.equal(say(said).request.description, "biggest files", said);
  const space = (free, all = 500) => ({ told: { kind: "state", about: "space", s: { disk_bytes: all * GB, disk_free_bytes: free * GB } } });
  assert.match(say("is that a lot", space(12)).reply, /^It is little/); assert.match(say("is that a lot", space(300)).reply, /^It is plenty/);
  const may = say("what can i delete", { here: some() }); assert.match(may.reply, /Recycle Bin[^]*“setup\.exe”[^]*“Holiday clip\.mp4”/); assert.equal(may.page, "cleanup");
  for (const said of ["i emptied the recycle bin", "how much do i have now", "did that help"]) assert.deepEqual(say(said, { told: { kind: "room" } }), { pc: { do: "state", about: "space" } }, said);
  for (const said of ["what can i get rid of", "what now", "emptied the dishwasher", "i deleted a chat by accident", "how much is left"]) assert.equal(say(said), null, `${said}: not about the disk by itself`);
  assert.equal(say("emptied the dishwasher", space(12)), null);
});

test("the volume goes on from where it is", () => {
  const up = { told: { kind: "volume", by: 16, back: 0 } }, down = { told: { kind: "volume", by: -16, back: 0 } }, does = (text, ctx) => { const { do: what, ...rest } = say(text, ctx).pc; assert.equal(what, "volume"); return rest; };
  assert.deepEqual(does("a bit more", up), { by: 6 }); assert.deepEqual(does("a bit more", down), { by: -6 }, "more of turning it down is down"); assert.deepEqual(does("still too loud", down), { by: -12 });
  assert.deepEqual(does("half", up), { to: 50 }); assert.deepEqual(does("make it 30", up), { to: 30 }); assert.deepEqual(does("mute it", up), { mute: true }); assert.deepEqual(does("back on", up), { mute: false });
  for (const said of ["and 20", "no more", "cool down", "at 3", "make it 300"]) assert.equal(say(said, up), null, said);
  assert.equal(say("a bit more", { told: { kind: "volume", by: 16, back: 2 } }), null, "only right after it");
});

test("programs: what she can't do is said, with the way to do it", () => {
  assert.match(say("close spotify").reply, /can open programs, but not close[^]*Alt \+ F4/); assert.match(say("close it", { told: { kind: "app", name: "word" } }).reply, /top right of Word/);
  assert.match(say("what should i close").reply, /Task Manager/); assert.match(say("close all my programs").reply, /Windows \+ D/);
  assert.match(notHere("photoshop"), /can't find Photoshop/); assert.equal(notHere("the window"), ""); assert.match(say("install it for me", { told: { kind: "missing", name: "photoshop" } }).reply, /Get Photoshop from/);
  assert.match(say("shut it down in 30 minutes").reply, /shutdown \/s \/t 1800[^]*without asking[^]*shutdown \/a/); assert.match(say("restart my computer in an hour").reply, /shutdown \/r \/t 3600/);
  for (const said of ["close the garage door", "close the deal", "close my eyes", "install the shelf", "download the recipe", "close this chat"]) assert.equal(say(said), null, said);
});

test("steps she gave: asked to do them, and where the picture went", () => {
  const shot = { told: { kind: "howto", asked: "take a screenshot" } }, page = { told: { kind: "howto", asked: "turn on bluetooth", page: "bluetooth" } };
  assert.match(say("where did it go", shot).reply, /Pictures[^]*Screenshots/); assert.match(say("can you do it for me", page).reply, /say “open it”/); assert.match(say("i don't see it", page).reply, /open the page/);
  // Questions handed to the other readers are ones they know.
  for (const [said, ctx] of [["what windows version do i have"], ["is my usb stick safe to pull out"], ["zip my taxes folder"], ["put it to sleep", { told: { kind: "state", about: "slow" } }], ["lock it", { told: { kind: "state", about: "slow" } }], ["turn it off", { told: { kind: "state", about: "slow" } }]]) assert.ok(parseHowTo(say(said, ctx).order), said);
});

test("what is said about the files found", () => {
  const here = { here: some() };
  assert.deepEqual(say("sort them by size", here).files.map(f => f.name), ["Holiday clip.mp4", "setup.exe", "Beach.jpg", "Invoice 311.pdf"]); assert.equal(say("sort them by name", here).files[0].name, "Beach.jpg"); assert.equal(say("oldest first", here).files[0].name, "setup.exe");
  assert.equal(say("what about that video", here).file.name, "Holiday clip.mp4"); assert.equal(say("it was a pdf", here).file.name, "Invoice 311.pdf"); assert.equal(say("not that one the newer one", here).file.name, "Holiday clip.mp4");
  assert.equal(say("play the video", here).request.what, "Downloads/Holiday clip.mp4", "the video is the video, not the first file"); assert.match(say("delete the video", here).reply, /Holiday clip/);
  assert.match(say("is it safe to delete the setup file", here).reply, /installer/); assert.deepEqual(say("open the folder", here).request, { action: "open", what: "Downloads", sure: true });
  assert.match(say("move them to a folder called beach", here).reply, /one by one[^]*Ctrl \+ X/); assert.equal(say("how much is it", here).file, undefined); assert.equal(say("how many", here).reply, "4 files.");
  const bill = one("Invoice 311.pdf"); for (const said of ["how much is it", "when is it due", "who is it from"]) assert.deepEqual(say(said, bill).read, { path: "Downloads/Invoice 311.pdf", question: said });
  assert.match(say("zip it", bill).reply, /Compressed \(zipped\) folder/); assert.match(say("make it a pdf", bill).reply, /already/); assert.match(say("make a copy", bill).reply, /Ctrl \+ C/); assert.match(say("use it as my wallpaper", one("Beach.jpg")).reply, /Set as desktop background/);
  assert.match(say("is it a virus", one("setup.exe")).reply, /Scan with Microsoft Defender/); assert.match(say("how long is it", one("Holiday clip.mp4")).reply, /can't see/);
  for (const said of ["put them in alphabetical order", "put these in a table: apples 3, pears 4", "pack the tent", "make this pdf smaller", "what does it mean when a cat purrs", "what about going to the movies", "got it", "what about the day before"]) assert.equal(say(said, here), null, said);
  assert.equal(say("save that as a pdf", { here: some([row("Invoice 311.pdf")], { file: row("Invoice 311.pdf"), read: true }) }), null, "after she read it, that is her answer");
});

test("searches people begin with, and photo work that is no search", () => {
  for (const [said, words] of [["i need my lease", "my lease"], ["find pictures of the beach", "pictures of the beach"], ["which files did i change today", "files from today"], ["find the newest thing i downloaded", "the newest file in my downloads"], ["find old files i dont need", "files older than a year"], ["delete the setup file", "setup"]]) {
    const { request } = say(said); assert.equal(request.description, words, said); const want = describeFind(words, now); assert.ok(want.words.length || want.types.length || want.after !== null || want.before !== null || want.order, `${said}: something to look for`); }
  assert.equal(say("look in downloads too", { here: some([], { sought: "my resume" }) }).request.description, "my resume in my downloads");
  assert.deepEqual(say("open my documents").request, { action: "open", what: "Documents", sure: false, place: true });
  for (const said of ["remove the background from my photo", "remove the watermark from a pdf", "remove the password from my pdf", "remove the location from my photos", "delete the exif data from this picture", "get my photos from my phone", "i need the receipt for that", "find pictures of cats"]) assert.equal(say(said), null, said);
});

test("a question about the plan on the card leaves the card where it is", async () => {
  const look = { groups: [{ folder: "Pictures", files: ["a.jpg"] }] };
  assert.match(planAsked("what will you move", look), /on the card/); assert.match(planAsked("is anything deleted", look), /^Nothing is deleted/); assert.match(planAsked("can i undo it", look), /^Yes/); assert.match(planAsked("what is this", { open: "Word" }), /I open Word/);
  for (const said of ["yes", "no", "wait", "what's the weather", "delete them all", "tell me a joke"]) assert.equal(planAsked(said, look), "", said); assert.equal(planAsked("what will you move", null), "");
  const found = await openedRow(async (command, args) => pc.native(command, args), { open: "Boiler letter.txt", place: "Documents/Home" }); assert.equal(found.path, "Documents/Home/Boiler letter.txt");
});

test("on a phone: Android's own way, and never a Windows key", () => {
  for (const [said, answer] of [["my storage is full", /Settings[^]*Storage/], ["what is taking up space on my phone", /Storage/], ["what can i delete", /Free up space/], ["close spotify", /swipe Spotify up/], ["close all my apps", /Clear all/], ["what apps do i have", /home screen/], ["install whatsapp", /Play Store/], ["what version of android do i have", /About phone/], ["do i need an antivirus", /Play Protect/], ["which app uses the most battery", /Battery usage/], ["my battery dies so fast", /Battery usage/], ["where did the screenshot go", /Screenshots/]]) { assert.match(phoneTalk(said), answer, said); assert.doesNotMatch(phoneTalk(said), /Ctrl|Windows|Task Manager/); }
  for (const said of ["my computer is full", "what windows version do i have", "close the door", "install the shelf", "my car battery died", "what phone should i buy", "my glass is full"]) assert.equal(phoneTalk(said), "", said);
});
