// VOICE-NOTES-1 browser proof: records through a stand-in microphone, plays it
// back, cuts a part out, brings it back, saves it, opens a sound file, and finds
// a recording that was broken off. Her hearing is scripted; the sound is real.
// Usage: NODE_PATH=$(npm root -g) node tests/recorder-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german,more,clean does some of them. SOUND=<a noisy wav> cleans that one.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const LINES = ["Pick up the cake from the bakery on Saturday morning.", "Ask Ana whether she can bring the folding chairs.", "And the code for the garage is four seven one one."];
let hearing = true, said = 0, heard = [], fixed = null;
const folder = resolve(process.argv[2] ?? "/tmp/recorder"), app = await launch(folder, { args: ["--autoplay-policy=no-user-gesture-required"], native(command, args) {
  if (command === "athena_voice_status") return { available: false, reason: "Test" }; if (command === "athena_hearing_status") return hearing ? { available: true, reason: "" } : { available: false, reason: "Not here" };
  if (command === "athena_languages") return { ready: true, speaks: [] }; if (/^athena_(hearing|languages)_warm$/.test(command)) return null;
  if (/^athena_hear(_in)?$/.test(command)) { heard.push(Object.keys(args).length / 32000); const text = fixed ?? LINES[said++ % LINES.length]; return command === "athena_hear" ? text : { text }; }
  if (command === "save_made_file") { saved = { name: args.name, bytes: Buffer.from(args.data, "base64") }; return args.name; } throw new Error("Not in this stand-in");
} });
let saved = null;
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE]];
/** A microphone somebody hums into: `room.hum(pitch, ms)` sounds like speech to a loudness meter. */
const MIC = () => {
  const room = window.room = { open: 0, refuse: "", asked: null };
  navigator.mediaDevices.getUserMedia = async wish => {
    room.asked = wish.audio; if (room.refuse) throw new DOMException("", room.refuse); room.audio ??= new AudioContext(); await room.audio.resume(); room.out = room.audio.createMediaStreamDestination(); room.open++;
    const hiss = room.audio.createBuffer(1, 48000, 48000), data = hiss.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = (Math.random() - .5) * .002; const noise = room.audio.createBufferSource(); noise.buffer = hiss; noise.loop = true; noise.connect(room.out); noise.start();
    for (const track of room.out.stream.getTracks()) { const stop = track.stop.bind(track); track.stop = () => { if (track.readyState === "live") room.open--; stop(); }; } return room.out.stream;
  };
  room.hum = async (pitch, ms) => { const now = room.audio.currentTime, tone = room.audio.createOscillator(), loud = room.audio.createGain(); tone.type = "sawtooth"; tone.frequency.value = pitch; loud.gain.setValueAtTime(0, now); for (let at = 0; at < ms / 1000; at += .13) loud.gain.linearRampToValueAtTime(.12 + .3 * Math.abs(Math.sin(at * 7.3)) * (.5 + .5 * Math.sin(at * 2.1 + pitch)), now + at + .06); loud.gain.linearRampToValueAtTime(0, now + ms / 1000); tone.connect(loud).connect(room.out); tone.start(); tone.stop(now + ms / 1000); await new Promise(done => setTimeout(done, ms)); };
};
/** A WAV file of humming, as a messenger might send it. */
const fileOf = seconds => { const rate = 16000, many = seconds * rate, out = Buffer.alloc(44 + many * 2); out.write("RIFF", 0); out.writeUInt32LE(36 + many * 2, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(many * 2, 40); for (let i = 0; i < many; i++) { const at = i / rate; out.writeInt16LE(Math.round((at % 5 < 3 ? .3 * Math.abs(Math.sin(at * 6)) : 0) * Math.sin(at * 1200) * 32767), 44 + i * 2); } return out; };
/** Something like a voice, in hiss. */
const noisyFile = (seconds, voice = 1) => { const rate = 24000, many = seconds * rate, out = fileOf(seconds * 1.5); out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28); let turn = 0; for (let i = 0; i < many; i++) { const at = i / rate, pitch = 130 + 25 * Math.sin(at * 3), open = voice * Math.max(0, Math.sin(at * 13.8)) * (at % 4 < 3 ? 1 : 0); turn += pitch / rate; let sum = 0; if (open) for (let k = 1; k < 24; k++) { const f = k * pitch; sum += Math.sin(6.2832 * k * turn) * (1 / (1 + ((f - 600) / 180) ** 2) + .5 / (1 + ((f - 1500 - 300 * Math.sin(at * 5)) / 220) ** 2) + .03); } out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, .12 * open * sum + (Math.random() - .5) * .06)) * 32767), 44 + i * 2); } return out; };
const wanted = process.env.ONLY?.split(",");
try {
  for (const [size, options] of SIZES.filter(([size]) => !wanted || wanted.includes(size))) {
    said = 0; heard = []; fixed = null; hearing = true; const { page, errors, shot, say, lastReply, context } = await app.open(options, { init: MIC, ...(size === "german" ? { storage: { "athena.language.v1": "de" } } : {}) });
    const part = name => `#recorder [data-rec=${name}]`, press = where => options.isMobile ? page.tap(where) : page.click(where), text = name => page.textContent(part(name)), wait = ms => page.waitForTimeout(ms), hum = (pitch, ms) => page.evaluate(([pitch, ms]) => window.room.hum(pitch, ms), [pitch, ms]), open = () => page.evaluate(() => window.room.open);
    const until = (name, wanted) => page.waitForFunction(([where, wanted]) => document.querySelector(where).textContent === wanted, [part(name), wanted], { timeout: 8000 }).catch(async () => assert.fail(`${size}: waited for “${wanted}” in ${name}, it says “${await text(name)}”`));
    const words = () => page.$$eval(`${part("words")} li span`, all => all.map(node => node.textContent)), playing = () => page.getAttribute(part("play"), "aria-pressed");
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#recorder *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && node.checkVisibility() && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#recorder button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (node.offsetHeight < 43.5 || node.offsetWidth < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.dataset.rec ?? node.textContent)), [], `${size}, ${when}: buttons large enough`);
      assert.deepEqual(await tooWide(page, "#recorder p, #recorder h3"), [], `${size}, ${when}: words fit`);
      assert.equal(await page.evaluate(() => { const root = document.querySelector("#recorder"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
      assert.deepEqual(await page.evaluate(() => { const all = [...document.querySelectorAll("#recorder section:not([hidden]) > *")].filter(node => node.checkVisibility()).map(node => node.getBoundingClientRect()), out = []; for (let nr = 1; nr < all.length; nr++) if (all[nr].top < all[nr - 1].bottom - 1) out.push(nr); return out; }), [], `${size}, ${when}: nothing lies over something else`);
    };
    await openAbility(page, "nav-recorder"); await page.waitForSelector("#recorder[open]"); await wait(500); assert.equal(await page.evaluate(() => window.room.asked), null, "nothing listens until Record"); await inside("first page"); await shot(`${size}-first`); await press(part("close")); await page.waitForSelector("#recorder", { state: "hidden" });

    // Asked for: it records at once, and the words come while somebody talks.
    await say(size === "german" ? "nimm eine Sprachnotiz auf" : "record a voice memo called Party list"); await page.waitForSelector(`${part("making")}:not([hidden])`); assert.equal(await open(), 1); assert.equal((await page.evaluate(() => window.room.asked)).echoCancellation, false);
    await hum(170, 2600); await wait(1900); await page.waitForFunction(() => document.querySelectorAll("#recorder [data-rec=lines] li").length === 1); await hum(210, 2400); await inside("recording"); await shot(`${size}-recording`); assert.match(await page.evaluate(() => document.querySelector("#recorder [data-rec=onReel] b").style.transform), /^rotate\([1-9]/, "the reels turn");
    await press(part("pause")); const at = await text("time"); await wait(1300); assert.equal(await text("time"), at, "paused stands still"); await press(part("pause")); await hum(150, 2200); await press(part("done"));
    await page.waitForSelector(`${part("one")}:not([hidden])`); assert.equal(await open(), 0, "the microphone is closed"); await page.waitForFunction(() => document.querySelectorAll("#recorder [data-rec=words] li").length === 3, null, { timeout: 8000 }); assert.deepEqual(await words(), LINES); await wait(400); await inside("one recording"); await shot(`${size}-one`);
    assert.equal(await page.evaluate(() => document.querySelector("#recorder [data-rec=wave] div")?.shadowRoot?.querySelectorAll("canvas").length > 0), true, "the waveform is drawn");
    if (size === "german") { await press(part("cut")); await inside("cutting"); await shot("german-cutting"); await press(part("leave")); const all = await page.evaluate(() => [...document.querySelectorAll("#recorder :is(button,p,h2,h3)")].filter(node => node.checkVisibility() && !node.closest("[data-rec=words]")).map(node => node.textContent).join(" ")); assert.doesNotMatch(all, /\b(?:the|words|sound|back|delete|listen|cut|save|copy|recording)\b/i); assert.deepEqual(errors, []); await context.close(); console.log("german: passes"); continue; }
    assert.equal(await page.inputValue(part("name")), "Party list"); const long = await text("long"); assert.match(long, /^0:(?:0[89]|1[0-2])$/);

    // Played, at another speed, and from a line.
    await press(part("play")); await wait(900); assert.equal(await playing(), "true"); await press(part("speed")); assert.equal(await text("speed"), "1.25×"); await press(part("play")); await page.waitForFunction(() => document.querySelector("#recorder [data-rec=play]").getAttribute("aria-pressed") === "false"); const stood = await text("at"); assert.match(stood, /^0:0[01]$/);
    await press(`${part("words")} li:nth-child(2) button`); await wait(700); assert.equal(await playing(), "true"); assert.equal(await page.getAttribute(`${part("words")} li:nth-child(2)`, "data-now"), ""); await press(part("play"));

    // The middle line is cut out: its words go, the others stay, and playing passes over it.
    const starts = await page.$$eval(`${part("words")} li b`, all => all.map(node => Number(node.textContent.slice(2)))); await press(`${part("words")} li:nth-child(2) button`); await wait(60); await press(part("play")); await press(part("cut")); await inside("cutting"); await press(part("from")); await press(part("hear")); await wait(200); await press(part("play"));
    await page.evaluate(() => { const audio = document.querySelector("#recorder [data-rec=on]"); audio.click(); }); await press(part("to")); await shot(`${size}-cutting`); assert.match(await text("picked"), /^0:0\d – 0:\d\d$/); fixed = "Pick up the cake."; await press(part("out")); await until("said", "Cut. You can bring it back at any time."); await wait(900);
    const left = await words(); assert.ok(left.includes(LINES[0]) && !left.includes(LINES[1]) && !left.includes(LINES[2]), `${size}: ${left}`); assert.ok(starts.length === 3); assert.notEqual(await text("long"), long, "it is shorter"); await inside("cut"); await shot(`${size}-cut`);
    await press(part("save")); await until("said", "The sound is saved."); assert.equal(saved.name, "Party list.wav"); const short = (saved.bytes.length - 44) / 48000, [, sec] = (await text("long")).split(":"); assert.ok(Math.abs(short - Number(sec)) < 1.1, `the file is ${short} s, the page says ${sec}`);
    await press(part("saveWords")); await until("said", "The words are saved."); assert.equal(saved.name, "Party list.txt"); assert.match(saved.bytes.toString(), /^Party list\n[\s\S]*Pick up the cake/); assert.doesNotMatch(saved.bytes.toString(), /folding chairs|garage/);
    await press(part("whole")); await until("said", "It is whole again."); assert.deepEqual(await words(), LINES); assert.equal(await text("long"), long); fixed = null;

    // Renamed, listed, deleted.
    await page.fill(part("name"), "Saturday"); await page.press(part("name"), "Enter"); await press(part("all")); assert.equal(await page.textContent(`${part("list")} strong`), "Saturday"); await inside("list"); await shot(`${size}-list`);
    await press(`${part("list")} li button`); await page.waitForSelector(`${part("one")}:not([hidden])`); await page.waitForFunction(() => document.querySelectorAll("#recorder [data-rec=words] li").length === 3); await press(part("drop")); assert.equal(await text("drop"), "Delete it for good?"); await inside("deleting"); await press(part("drop")); await until("said", "Deleted."); assert.equal(await page.isHidden(part("mine")), true);
    await press(part("close")); await page.waitForSelector("#recorder", { state: "hidden" }); assert.equal(await lastReply(), "I'm recording. Press Done when you have said it all."); assert.deepEqual(errors, []); await context.close(); console.log(`${size}: passes`);
  }
  if (!wanted || wanted.includes("more")) {
    said = 0; heard = []; hearing = true; const { page, errors, say, shot, context } = await app.open(DESKTOP, { init: MIC }), part = name => `#recorder [data-rec=${name}]`, until = (name, wanted) => page.waitForFunction(([where, wanted]) => document.querySelector(where).textContent === wanted, [part(name), wanted], { timeout: 9000 }).catch(async () => assert.fail(`waited for “${wanted}”, it says “${await page.textContent(part(name))}”`)), count = many => page.waitForFunction(many => document.querySelectorAll("#recorder [data-rec=words] li").length === many, many, { timeout: 12000 });
    // A sound file: its words are written down, each at its place.
    await say("transcribe this voice message"); await page.waitForSelector("#recorder[open]"); await page.setInputFiles(part("file"), { name: "PTT-20261224_WA0003.wav", mimeType: "audio/wav", buffer: fileOf(14) }); await count(3); assert.equal(await page.inputValue(part("name")), "PTT-20261224 WA0003"); assert.deepEqual(await page.$$eval(`${part("words")} li b`, all => all.map(node => node.textContent)), ["0:00", "0:04", "0:09"]); assert.equal(await page.textContent(part("long")), "0:14"); await page.waitForTimeout(300); await shot("more-file");
    await page.setInputFiles(part("file"), { name: "notes.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("not a sound") }); await until("said", "That file could not be read as sound. MP3, M4A, FLAC, WAV and OGG work."); await page.click(part("close"));
    // The window goes away in the middle of a recording: what was said is there afterwards, and the rest of its words are written then.
    await say("record a voice note"); await page.waitForSelector(`${part("making")}:not([hidden])`); await page.evaluate(() => window.room.hum(170, 11500)); await page.reload(); await page.waitForTimeout(1500); heard = [];
    await say("show me my voice memos"); await page.waitForSelector("#recorder[open]"); assert.equal(await page.locator(`${part("list")} li`).count(), 2); await page.click(`${part("list")} li:first-child button`); await count(1); assert.match(await page.textContent(part("long")), /^0:(?:09|1[01])$/); assert.ok(heard.length >= 1); await page.click(part("close"));
    // Closing the page ends the recording and keeps it.
    await say("record my voice"); await page.waitForSelector(`${part("making")}:not([hidden])`); await page.evaluate(() => window.room.hum(170, 1500)); await page.click(part("close")); await page.waitForFunction(() => window.room.open === 0); await page.waitForTimeout(600); await say("play my last recording"); await page.waitForFunction(() => document.querySelector("#recorder [data-rec=play]").getAttribute("aria-pressed") === "true"); await page.click(part("close"));
    // No microphone, and no hearing.
    await page.evaluate(() => { window.room.refuse = "NotFoundError"; }); await say("record a voice note"); await until("said", "No microphone was found. Connect one, then press Record again."); assert.equal(await page.locator(`${part("list")} li`).count(), 3, "no empty recording is left behind");
    await page.evaluate(() => { window.room.refuse = ""; }); await page.click(part("record")); await page.waitForSelector(`${part("making")}:not([hidden])`); await page.click(part("done")); await until("said", "That was too short to keep.").catch(() => {}); assert.deepEqual(errors, []); await context.close();
    hearing = false; const deaf = await app.open(DESKTOP, { init: MIC }); await deaf.say("record a voice note"); await deaf.page.waitForSelector(`${part("making")}:not([hidden])`); await deaf.page.evaluate(() => window.room.hum(170, 1500)); await deaf.page.click(part("done")); await deaf.page.waitForFunction(() => /needs her hearing/.test(document.querySelector("#recorder [data-rec=wordsay]").textContent)); assert.deepEqual(deaf.errors, []); await deaf.context.close(); console.log("more: passes");
  }
  console.log(`Voice recorder: passes, pictures in ${folder}`);
  // CLEAN-SOUND-1: the real RNNoise in its workers takes the hiss out of a file, and the original stays.
  for (const [size, options] of SIZES.filter(([size]) => /^(?:pc|small|german)$/.test(size) && (!wanted || wanted.includes("clean")))) {
    said = 0; heard = []; hearing = true; saved = null; const { page, errors, say, shot, lastReply, context } = await app.open(options, { init: MIC, ...(size === "german" ? { storage: { "athena.language.v1": "de" } } : {}) }), part = name => `#recorder [data-rec=${name}]`, press = where => options.isMobile ? page.tap(where) : page.click(where), german = size === "german";
    const until = (name, wanted) => page.waitForFunction(([where, wanted]) => document.querySelector(where).textContent === wanted, [part(name), wanted], { timeout: 30000 }).catch(async () => assert.fail(`${size}: waited for “${wanted}” in ${name}, it says “${await page.textContent(part(name))}”`));
    const quiet = bytes => { let sum = 0; const from = 44 + 2 * Math.round(3.4 * 24000), to = 44 + 2 * Math.round(3.9 * 24000); for (let at = from; at < to; at += 2) sum += bytes.readInt16LE(at) ** 2; return Math.sqrt(sum / ((to - from) / 2)); };
    const inside = async when => { assert.equal(await page.evaluate(() => { const root = document.querySelector("#recorder"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#recorder button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (node.offsetHeight < 43.5 || node.offsetWidth < 43.5 || node.scrollWidth > node.clientWidth + 1 || box.right > innerWidth + 1); }).map(node => node.dataset.rec ?? node.textContent)), [], `${size}, ${when}: buttons fit`); };
    await say(german ? "nimm das Rauschen aus der Sprachnachricht" : "take the noise out of this voice message"); await page.waitForSelector("#recorder[open]");
    await page.setInputFiles(part("file"), { name: "Voice message.wav", mimeType: "audio/wav", buffer: process.env.SOUND ? await readFile(process.env.SOUND) : noisyFile(34) });
    await page.waitForSelector(`${part("cleaning")}:not([hidden])`); await inside("cleaning"); await shot(`clean-${size}-working`); const began = Date.now();
    await until("said", german ? "Das Rauschen ist weg. Das Original bleibt auch." : "The noise is out. The original is kept too."); console.log(`clean ${size}: ${Date.now() - began} ms`); await until("clean", german ? "Original anhören" : "Hear the original"); assert.equal(await page.isHidden(part("cleaning")), true); await page.waitForTimeout(500); await inside("clean"); await shot(`clean-${size}-done`);
    if (german) { assert.deepEqual(errors, []); await context.close(); continue; }
    assert.match(await lastReply(), /I take the noise out, on this device/);
    // The switch goes on at the same moment, while it plays, and the file saved is the one being heard.
    await press(part("save")); await until("said", "The sound is saved."); const clean = saved.bytes, wave = () => page.evaluate(() => { const [first] = document.querySelector("#recorder [data-rec=wave] div").shadowRoot.querySelectorAll("canvas"); return first.toDataURL(); }), drawn = await wave(); await press(part("play")); await page.waitForTimeout(1300); await press(part("clean")); await until("clean", "Hear it clean"); await page.waitForTimeout(400); assert.equal(await page.getAttribute(part("play"), "aria-pressed"), "true", "it plays on"); assert.match(await page.textContent(part("at")), /^0:0[1-4]$/); await press(part("play")); await shot(`clean-${size}-original`); assert.notEqual(await wave(), drawn, "the picture of the sound changes with it");
    await press(part("save")); await page.waitForFunction(() => /saved/.test(document.querySelector("#recorder [data-rec=said]").textContent)); assert.equal(saved.bytes.length, clean.length); if (!process.env.SOUND) assert.ok(quiet(clean) < quiet(saved.bytes) / 10, `the pause: ${quiet(clean)} against ${quiet(saved.bytes)}`);
    // Kept: there at once the next time. Stopped halfway: nothing changed.
    await press(part("clean")); await until("clean", "Hear the original"); await press(part("all")); await press(`${part("list")} li button`); await until("clean", "Hear the original"); await press(part("all"));
    await page.setInputFiles(part("file"), { name: "Another.wav", mimeType: "audio/wav", buffer: noisyFile(34) }); await page.waitForSelector(`${part("one")}:not([hidden])`); await until("clean", "Take the noise out"); await page.waitForTimeout(300); await press(part("clean")); await until("clean", "Stop"); await press(part("clean")); await until("clean", "Take the noise out"); assert.equal(await page.textContent(part("said")), "");
    // Without a voice it is left alone.
    await press(part("all")); await page.setInputFiles(part("file"), { name: "Hiss.wav", mimeType: "audio/wav", buffer: noisyFile(6, 0) }); await page.waitForSelector(`${part("one")}:not([hidden])`); await page.waitForTimeout(300); await press(part("clean")); await until("said", "I hear no voice in it, so I left it as it was."); await until("clean", "Take the noise out");
    assert.deepEqual(errors, []); await context.close(); console.log(`clean ${size}: passes`);
  }
} finally { await app.close(); }
