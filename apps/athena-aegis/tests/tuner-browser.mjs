// TUNER-1 browser proof: asked for in the chat and by hand, with recordings of
// real instruments, put out of tune on purpose, coming in through the microphone.
// Usage: NODE_PATH=$(npm root -g) node tests/tuner-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german,still does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, risen, tooWide } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/tuner"), app = await launch(folder, { args: ["--autoplay-policy=no-user-gesture-required"] });
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE], ["still", { ...DESKTOP, reducedMotion: "reduce" }]];
/** A microphone in front of which the recordings of the Instruments page are played. */
const MIC = () => {
  const room = { open: 0, refuse: "", audio: null, out: null, asked: null };
  window.room = room;
  navigator.mediaDevices.getUserMedia = async wish => {
    room.asked = wish; if (room.refuse) throw new DOMException("", room.refuse);
    room.audio ??= new AudioContext(); await room.audio.resume(); room.out = room.audio.createMediaStreamDestination(); room.open++;
    const hiss = room.audio.createBuffer(1, 48000, room.audio.sampleRate), data = hiss.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = (Math.random() - .5) * .002; const noise = room.audio.createBufferSource(); noise.buffer = hiss; noise.loop = true; noise.connect(room.out); if (!room.dead) noise.start();
    for (const track of room.out.stream.getTracks()) { const stop = track.stop.bind(track); track.stop = () => { if (track.readyState === "live") room.open--; stop(); }; } return room.out.stream;
  };
  /** One recorded note, moved by so many hundredths of a half step, again and again. */
  room.play = async (instrument, note, cents = 0, to = note) => {
    room.now?.stop(); room.now = null; if (!instrument) return; const got = await room.audio.decodeAudioData(await (await fetch(`./assets/instruments/${instrument}/${note}.ogg`)).arrayBuffer()), source = room.audio.createBufferSource();
    source.buffer = got; source.playbackRate.value = 2 ** ((to - note + cents / 100) / 12); source.loop = true; source.loopStart = .05; source.loopEnd = Math.min(got.duration, 1.6); source.connect(room.out); source.start(); room.now = source;
  };
};
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, lastReply, context } = await app.open(options, { init: MIC, ...(size === "german" ? { storage: { "athena.language.v1": "de" } } : {}) });
    const part = name => `#tuner [data-tuner=${name}]`, press = where => options.isMobile ? page.tap(where) : page.click(where), text = name => page.textContent(part(name)), play = (...given) => page.evaluate(given => window.room.play(...given), given), open = () => page.evaluate(() => window.room.open);
    const until = (name, wanted) => page.waitForFunction(([where, wanted]) => document.querySelector(where).textContent === wanted, [part(name), wanted], { timeout: 6000 }).catch(async () => assert.fail(`${size}: waited for “${wanted}”, it says “${await text("note")} ${await text("advice")}”`));
    const inside = async when => {
      await risen(page);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#tuner *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.equal(await page.evaluate(() => { const root = document.querySelector("#tuner"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#tuner button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
      assert.deepEqual(await tooWide(page, "#tuner p, #tuner h3"), [], `${size}, ${when}: words fit`);
      assert.equal(await page.evaluate(() => { const box = name => document.querySelector(`#tuner [data-tuner=${name}]`).getBoundingClientRect(), told = box("told"), line = box("advice"), wires = box("wires"); return line.bottom <= told.bottom + 1 && (!wires.height || line.bottom <= wires.top + 1) && (box("note").height === 0 || box("note").top >= told.top - 1); }), true, `${size}, ${when}: the words stay under the arc`);
    };
    // By hand: nothing listens until the button is pressed.
    await openAbility(page, "nav-tuner"); await page.waitForSelector("#tuner[open]"); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => window.room.asked), null); await inside("first page"); await shot(`${size}-first`);
    if (size === "german") {
      await press(part("listen")); await until("advice", "Spiel eine Saite"); await play("guitar", 45, -30); await until("advice", "Saite fester drehen"); await inside("a note"); await shot("german-note"); assert.doesNotMatch(await page.innerText("#tuner"), /\b(?:the|string|listening|sound|guitar)\b/i);
      for (const node of await page.$$("#tuner [data-tuning]")) { if (await node.isVisible()) { await node.tap(); await inside(await node.textContent()); } } assert.deepEqual(errors, []); await context.close(); continue;
    }
    for (const id of ["bass", "ukulele", "banjo", "any", "half", "guitar"]) { if (id === "half") await press("#tuner [data-tuning=guitar]"); await press(`#tuner [data-tuning=${id}]`); await inside(id); if (id === "any" || id === "half") await shot(`${size}-${id}`); }
    await press(part("close")); await page.waitForSelector("#tuner", { state: "hidden" });

    // Asked for: she listens at once, without the filters that would wipe out a held note.
    await say("tune my guitar"); await page.waitForSelector("#tuner[open]"); await until("advice", "Play one string"); assert.deepEqual(await page.evaluate(() => window.room.asked.audio), { echoCancellation: false, noiseSuppression: false, autoGainControl: false }); assert.equal(await open(), 1); await inside("listening");
    await play("guitar", 45, -35); await until("advice", "Tighten the string"); assert.equal(await text("note"), "A"); await inside("too low"); await page.waitForTimeout(400); await shot(`${size}-low`);
    await play("guitar", 45, 14); await until("advice", "Loosen a little");
    // The six strings, one after the other, brought to where they belong.
    const strings = [[38, 40, "E"], [45, 45, "A"], [49, 50, "D"], [55, 55, "G"], [59, 59, "B"], [63, 64, "E"]];
    for (const [nr, [note, to, letter]] of strings.entries()) { await play("guitar", note, 0, to); await page.waitForFunction(nr => document.querySelector("#tuner [data-tuner=strings]").children[nr].hasAttribute("data-done"), nr, { timeout: 6000 }).catch(async () => assert.fail(`${size}: string ${letter} ${to}: “${await text("note")} ${await text("advice")}”`)); assert.equal(await text("note"), letter); if (nr === 2) { await page.waitForTimeout(500); await inside("in tune"); await shot(`${size}-right`); } }
    await play(null); await until("advice", "Check the first string once more: turning one can move the others."); assert.equal(await text("note"), "All in tune"); await inside("all"); await page.waitForTimeout(1600); await shot(`${size}-done`);
    // A string of hers: she does not hear herself, and then waits for that one.
    await press("#tuner [data-tuner=strings] button:nth-child(5)"); assert.equal(await text("advice"), "This is how it should sound"); assert.equal(await text("note"), "B"); await inside("her string"); await page.waitForTimeout(300); await shot(`${size}-sound`); await until("advice", "Play the B string");
    await press("#tuner [data-tuner=strings] button:nth-child(5)"); await until("advice", "Check the first string once more: turning one can move the others.");
    await press(part("listen")); assert.equal(await open(), 0, "the microphone is closed"); assert.equal(await text("listen"), "Start listening"); await press(part("listen")); await page.waitForFunction(() => window.room.open === 1);
    await press(part("close")); await page.waitForSelector("#tuner", { state: "hidden" }); await page.waitForFunction(() => window.room.open === 0, null, { timeout: 3000 }); assert.equal(await open(), 0, "closed with the page"); assert.match(await lastReply(), /^Play one string at a time/);

    if (size === "pc") {
      await say("tune my cello"); await until("advice", "Play one string"); await play("cello", 43, -8); await until("advice", "Tighten a little"); assert.equal(await text("note"), "G"); await press(part("close"));
      await say("what note is this"); await until("advice", "Play or sing one note"); await play("flute", 72, 3); await until("note", "C"); await until("advice", "In tune"); await page.waitForTimeout(400); await shot("pc-any-note"); await press(part("close"));
      // No microphone, one that is not allowed, and one that is switched off.
      await page.evaluate(() => { window.room.refuse = "NotAllowedError"; }); await say("tune my violin"); await page.waitForFunction(() => /^I may not use the microphone\..*by ear\.$/.test(document.querySelector("#tuner [data-tuner=advice]").textContent)); await inside("not allowed"); await shot("pc-refused"); await press("#tuner [data-tuner=strings] button:nth-child(3)"); await until("note", "A"); await press(part("close"));
      await page.evaluate(() => { window.room.refuse = "NotFoundError"; }); await say("tune my violin"); await until("advice", "No microphone was found. You can still press a string and tune by ear."); await press(part("close"));
      await page.evaluate(() => { window.room.refuse = ""; window.room.dead = true; }); await say("tune my violin"); await page.waitForTimeout(3500); await until("advice", "Nothing comes from the microphone. Is it switched off?"); await press(part("close")); await page.waitForSelector("#tuner", { state: "hidden" }); await page.waitForFunction(() => window.room.open === 0, null, { timeout: 3000 }); assert.equal(await open(), 0);
    }
    if (size === "phone") { await say("open the tuner"); await page.waitForSelector("#tuner[open]"); assert.equal(await open(), 0, "only looking"); await press(part("close")); }
    assert.deepEqual(errors, []); await context.close(); console.log(`${size}: passes`);
  }
  console.log(`Tuner: passes, pictures in ${folder}`);
} finally { await app.close(); }
