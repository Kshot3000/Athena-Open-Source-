// TALK-WORDS-1 browser proof: a spoken conversation on the Talk screen. The
// orb takes what was said so far, the screen shows what she heard, and her
// words light up while a recording of known timing says them.
// Usage: NODE_PATH=$(npm root -g) node tests/talk-words-browser.mjs [folder]
// The microphone, her voice and her answer are stand-ins: tones, one per word.
import assert from "node:assert/strict";
import { faintest } from "./faintest.mjs";
import { launch, PHONE, tooWide } from "./view-harness.mjs";

const RATE = 24000, REST = .25, ASKED = "How do birds find their way home?";
const ANSWER = "Birds use the **sun**, the stars and the Earth's magnetic field to find their way home.\n\n- Music and World are two words of the menu.\n- As it passes through the air, tiny specks scatter the short blue waves far more than the long red ones.\n\nThat is all.";
const long = word => .08 + word.replace(/[^\p{L}]/gu, "").length * .045, rests = word => /[.,;:]$/.test(word);
/** A tone for each word and a silence after each comma and full stop, and when each word begins. */
function voice(text) {
  const words = text.split(/\s+/).filter(Boolean), sound = [], starts = []; let at = .2;
  const tone = (seconds, loud) => { for (let i = 0; i < Math.round(seconds * RATE); i++) sound.push(loud ? Math.sin(i * .06) * 9000 : 0); };
  tone(.2, false);
  for (const word of words) { starts.push(at); tone(long(word), true); at += long(word); if (rests(word)) { tone(REST, false); at += REST; } }
  const wav = Buffer.alloc(44 + sound.length * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + sound.length * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(sound.length * 2, 40);
  sound.forEach((sample, i) => wav.writeInt16LE(Math.round(sample), 44 + i * 2));
  return { wav, starts };
}
const native = command => {
  if (command === "athena_voice_status" || command === "athena_hearing_status") return { available: true, reason: "Test" };
  if (command === "athena_hear") return ASKED;
  if (command === "athena_languages") return { ready: true, speaks: ["es", "fr"] };
  if (command === "athena_hear_in") return { text: ASKED };
  if (/^athena_(hearing|languages)_warm$/.test(command)) return null;
  throw new Error("Not in this stand-in");
};
const said = []; let answer;   // she thinks until the proof lets her answer
const app = await launch(process.argv[2] ?? "/tmp/talk-words", { args: ["--autoplay-policy=no-user-gesture-required"],
  native: (command, args) => { if (command !== "athena_speak") return native(command); said.push(args.text); return [...voice(args.text).wav]; },
  answer: () => new Promise(done => { answer = () => done(ANSWER); }) });
const init = () => {
  const tracks = []; let room, mic;
  navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); tracks.push(...into.stream.getTracks()); return into.stream; };
  // Somebody who does not pause: only a touch can end this.
  globalThis.talk = on => { if (!on) return globalThis.tone.stop(); const tone = globalThis.tone = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; tone.frequency.value = 180; tone.connect(loud).connect(mic); tone.start(); };
  globalThis.openMics = () => tracks.filter(track => track.readyState === "live").length;
  // Which words are lit at which moment of the recording that plays.
  const start = AudioBufferSourceNode.prototype.start; globalThis.lit = []; let passage = -1;
  AudioBufferSourceNode.prototype.start = function (...rest) {
    const context = this.context, began = context.currentTime, box = document.querySelector("#oly-voice-words"), mine = this.buffer.duration > .5 ? ++passage : -1, ends = this.buffer.duration;
    const look = () => { const at = context.currentTime - began - (context.outputLatency || 0); if (mine !== passage || at > ends - .1) return; globalThis.lit.push([mine, box.innerText.trim(), at, box.querySelectorAll(".said").length]); setTimeout(look, 40); };
    if (mine >= 0) look();
    return start.apply(this, rest);
  };
};
const state = (page, want) => page.waitForFunction(want => document.querySelector("#olympus").dataset.state === want, want, { timeout: 20_000, polling: 20 });
const text = (page, id) => page.textContent(`#oly-voice-${id}`);

async function conversation(name, options, storage = {}) {
  const { page, shot, errors, context } = await app.open({ reducedMotion: "reduce", ...options }, { init, storage });
  const english = !storage["athena.language.v1"]; said.length = 0;
  await page.waitForSelector("#voice-in:visible"); await page.click("#voice-in"); await state(page, "listening"); await page.waitForFunction(() => globalThis.openMics() === 1); await page.waitForTimeout(400);
  const orb = () => page.evaluate(() => { const { x, y, width } = document.querySelector("#oly-voice-close").getBoundingClientRect(); return [x + width / 2, y].map(Math.round); }), at = await orb();
  if (english) assert.deepEqual([await text(page, "does"), await text(page, "heard"), await text(page, "words")], ["Listening", "Go ahead. Your voice stays on this device.", "Tap the orb to end the talk"]);
  await shot(`${name}-listening`);

  // Talking without a pause: a touch on the orb sends what was said.
  await page.evaluate(() => talk(true));
  await page.waitForFunction(() => document.querySelector("#composer").dataset.voiceIn === "hearing"); await page.waitForTimeout(600);
  if (english) assert.equal(await text(page, "words"), "Tap the orb to send it now");
  await page.click("#oly-touch"); await state(page, "thinking"); await page.evaluate(() => talk(false));
  await page.waitForFunction(asked => document.querySelector("#oly-voice-heard").textContent.replace(/^[“„](.*)[”“]$/s, "$1") === asked, ASKED);
  assert.equal(await page.evaluate(() => globalThis.openMics()), 0); await shot(`${name}-thinking`); answer();

  await state(page, "speaking"); await page.waitForFunction(() => document.querySelectorAll("#oly-voice-words .said").length > 4); await shot(`${name}-speaking`);
  assert.equal((await text(page, "heard")).slice(1, -1), ASKED); assert.equal(await page.isVisible("#oly-voice-does"), false);
  assert.ok((await orb()).every((value, i) => Math.abs(value - at[i]) <= 1), "nothing under the orb jumps"); assert.deepEqual(await tooWide(page, "#oly-voice, #oly-voice *"), []);
  await page.waitForFunction(() => /menu/.test(document.querySelector("#oly-voice-words").textContent) && document.querySelectorAll("#oly-voice-words .said").length > 12); await shot(`${name}-second`);
  const box = await page.evaluate(() => { const words = document.querySelector("#oly-voice-words").getBoundingClientRect(), close = document.querySelector("#oly-voice-close").getBoundingClientRect(), bar = document.querySelector("#composer").getBoundingClientRect(); return [words.bottom <= close.top, close.bottom <= bar.top]; });
  assert.ok(await page.evaluate(() => { const bar = document.querySelector("#composer").getBoundingClientRect(); return [...document.querySelectorAll("#composer button")].filter(node => node.checkVisibility()).every(node => node.getBoundingClientRect().right <= bar.right); }), "every button stays in the Ask bar");
  assert.deepEqual(box, [true, true], "the words end above the button, and the button above the Ask bar");
  await state(page, "listening"); assert.equal(await page.evaluate(() => document.querySelectorAll("#oly-voice-words .said").length), 0);

  // Against the recording: how far the lit words were from the ones being said.
  const seen = (await page.evaluate(() => globalThis.lit)).filter(([, , now]) => now > .15); assert.ok(seen.length > 60, `${seen.length} looks`);
  assert.equal(seen.at(-1)[0], said.length - 1); assert.deepEqual(seen.filter(([passage, words]) => words !== said[passage]), [], "each passage is shown whole, and while she says it");
  assert.doesNotMatch(said.join(" "), /\*/); assert.match(said.join(" "), /Music and World are/);
  const off = seen.map(([, words, now, lit]) => Math.abs(lit - voice(words).starts.filter(start => start <= now).length)).sort((a, b) => a - b);
  assert.ok(off[Math.floor(off.length * .9)] <= 1 && off.at(-1) <= 3, `words off: 90% ${off[Math.floor(off.length * .9)]}, worst ${off.at(-1)}`);

  // The touch that ends the talk, with nothing said.
  await page.waitForFunction(() => globalThis.openMics() === 1); await page.click("#oly-touch"); await page.waitForFunction(() => globalThis.openMics() === 0);
  assert.deepEqual(errors, []); await context.close();
  console.log(`${name}: ${said.length} passages, ${seen.length} looks, ${Math.round(off.filter(count => !count).length / off.length * 100)}% on the word, worst ${off.at(-1)}`);
}
/** TALK-SCENE-1: in front of the sunset, the brightest sky there is, the world goes quiet, every word is easy to read, and the world comes back. */
async function evening(name, options) {
  const { page, shot, errors, context } = await app.open({ reducedMotion: "reduce", ...options }, { init, storage: { "athena.home.sky.v1": "sunset", "athena.tour": "done" } });
  const light = async () => page.evaluate(async picture => {   // how bright the sky is at the right, over the temple and clear of the orb
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), c => c.charCodeAt(0))])), pen = new OffscreenCanvas(image.width, image.height).getContext("2d"); pen.drawImage(image, 0, 0);
    const { data } = pen.getImageData(image.width * .9, image.height * (image.width > image.height ? .3 : .55), image.width * .08, image.height * .12); return data.reduce((sum, value, i) => i % 4 === 3 ? sum : sum + value, 0) / data.length;
  }, (await page.screenshot()).toString("base64"));
  const words = async () => { const least = (await faintest(page, ".oly-voice :is(p,span,button)"))[0]; assert.ok(least.contrast >= 4.5, `${name}: ${JSON.stringify(least)}`); await page.evaluate(() => { document.adoptedStyleSheets = []; }); return least.contrast; };
  await page.waitForSelector("#voice-in:visible"); await page.waitForTimeout(3000); const before = await light();
  await page.click("#voice-in"); await state(page, "listening"); await page.waitForTimeout(1200); const during = await light(), listens = await words();
  assert.ok(during < before * .75, `${name}: the sky goes from ${before} to ${during}`);
  await page.evaluate(() => talk(true)); await page.waitForFunction(() => document.querySelector("#composer").dataset.voiceIn === "hearing"); await page.waitForTimeout(600);
  await page.click("#oly-touch"); await state(page, "thinking"); await page.evaluate(() => talk(false)); await page.waitForFunction(() => document.querySelector("#oly-voice-heard").textContent.length > 5); answer();
  await state(page, "speaking"); await page.waitForFunction(() => document.querySelectorAll("#oly-voice-words .said").length > 4); await shot(`${name}-sunset`);
  const [said, next] = await page.evaluate(() => [".said", "span>span:not(.said)"].map(which => getComputedStyle(document.querySelector(`#oly-voice-words ${which}`)).color)); assert.notEqual(said, next);
  const speaks = await words();
  await page.click("#voice-in"); await page.waitForFunction(() => document.querySelector("#olympus").dataset.state === "standby"); await page.evaluate(() => document.querySelector("#new-chat").click());
  await page.waitForFunction(() => document.querySelector("#olympus").dataset.view === "home"); await page.waitForTimeout(1500); const after = await light();
  assert.ok(Math.abs(after - before) < before * .15, `${name}: the sky came back to ${after} from ${before}`); assert.deepEqual(errors, []); await context.close();
  console.log(`${name} at sunset: sky ${before.toFixed(0)}, in the talk ${during.toFixed(0)}, after it ${after.toFixed(0)}; faintest word ${listens} and ${speaks}`);
}
const only = process.env.ONLY?.split(","), part = (name, ...rest) => !only || only.includes(name) ? conversation(name, ...rest) : null;
try {
  await part("pc", { viewport: { width: 1396, height: 889 } });
  await part("large", { viewport: { width: 2560, height: 1369 } });
  await part("german", { viewport: { width: 1280, height: 720 } }, { "athena.language.v1": "de" });
  await part("phone", { viewport: { width: 390, height: 844 }, hasTouch: true }); await part("small", { viewport: { width: 360, height: 740 }, hasTouch: true });
  if (!only || only.includes("evening")) await evening("pc", { viewport: { width: 1396, height: 889 } });
  if (!only || only.includes("evening-phone")) await evening("phone", PHONE);
} finally { await app.close(); }
