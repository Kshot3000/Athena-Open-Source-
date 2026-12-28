// VOICE-ASKS-1 browser proof: "slower", "wait", "go on" and "turn it down",
// typed and spoken while she reads an answer, are done where she is. She goes on
// from the sentence she was in, nothing is added to the chat, and her model
// hears none of it.
// Usage: NODE_PATH=$(npm root -g) node tests/voice-asks-browser.mjs [folder]
// The microphone, what it hears, her voice and her answers are stand-ins: a
// tone as long as the words, with the number of the passage in its first sample.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const BREAD = "Bread needs four things, and none of them is hard to find in a kitchen. Mix flour, water, salt and a little yeast, and knead the dough until it is smooth. Let it rise under a cloth for an hour, until it has doubled. Then bake it in a hot oven until the crust is brown. Let it cool on a rack before you cut it, because the middle is still setting. Wrap what is left in a cloth, and it keeps for three days.";
const RATE = 8000, made = [], asked = [], volume = []; let hears = "", percent = 60;
function tone(text) {
  const length = Math.round(RATE * text.length * .03), wav = Buffer.alloc(44 + length * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + length * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(length * 2, 40);
  for (let i = 0; i < length; i++) wav.writeInt16LE(Math.round(Math.sin(i * .2) * 6000), 44 + i * 2);
  wav.writeInt16LE(made.length, 44); return [...wav];
}
const native = (command, args) => {
  if (command === "athena_voice_status" || command === "athena_hearing_status") return { available: true, reason: "Test" };
  if (command === "athena_speak") { made.push(args); return tone(args.text); }
  if (command === "athena_hear") return hears;
  if (command === "pc_volume") { volume.push(args); percent += args.by ?? 0; return { percent, muted: false }; }
  if (/^athena_(hearing|voice)_warm$/.test(command)) return null;
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/voice-asks", { args: ["--autoplay-policy=no-user-gesture-required"], native,
  answer: words => { asked.push(words); return BREAD; } });
const init = () => {
  for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) kind.prototype[name] = () => {};
  const names = new WeakMap(), decode = BaseAudioContext.prototype.decodeAudioData, start = AudioBufferSourceNode.prototype.start; globalThis.heard = [];
  BaseAudioContext.prototype.decodeAudioData = function (bytes, ...rest) { const id = new DataView(bytes).getInt16(44, true); return decode.call(this, bytes, ...rest).then(sound => { names.set(sound, id); return sound; }); };
  AudioBufferSourceNode.prototype.start = function (...rest) { if (names.has(this.buffer)) globalThis.heard.push(names.get(this.buffer)); return start.apply(this, rest); };
  let room, mic;
  navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); return into.stream; };
  // Somebody speaks for this long.
  globalThis.speak = seconds => { const voice = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; voice.frequency.value = 180; voice.connect(loud).connect(mic); voice.start(); voice.stop(room.currentTime + seconds); };
};

async function person(name, options) {
  const phone = options === PHONE;
  const { page, shot, errors } = await app.open({ ...options, reducedMotion: "reduce" }, { init, storage: { "athena.tour": "done", "athena.voice.settings.v1": JSON.stringify({ autoSpeak: true }), "athena-aegis.quick-replies.v1": "off" } });
  const stream = want => page.waitForFunction(want => document.querySelector("#messages").dataset.speechStream === want, want, { timeout: 30_000, polling: 20 });
  const heard = async () => (await page.evaluate(() => globalThis.heard)).map(id => made[id - 1]);
  const passages = count => page.waitForFunction(count => globalThis.heard.length >= count, count, { timeout: 30_000, polling: 20 });
  const hint = want => page.waitForFunction(want => document.querySelector("#composer-hint").textContent.includes(want), want, { timeout: 8000, polling: 20 });
  const messages = () => page.locator("#messages .message").count(), type = async words => { await page.fill("#prompt", words); await page.press("#prompt", "Enter"); };
  const fresh = async () => { if (await page.locator("#new-chat").isVisible()) await page.click("#new-chat"); else await page.evaluate(() => document.querySelector("#new-chat").click()); await page.waitForTimeout(200); };
  /** She is past her first sentence of a new answer. Gives how many passages began before it. */
  const reading = async words => { await fresh(); const from = (await heard()).length; await type(words); await stream("speaking"); await passages(from + 2); await page.waitForTimeout(300); return from; };
  /** From where she was stopped she says the rest, and no sentence before it. */
  const theRest = async (from, was) => {
    await stream("done"); const said = (await heard()).slice(from).map(each => each.text), again = said.slice(was).join(" ");
    assert.ok(BREAD.endsWith(again), `She reads the rest: ${again}`); assert.ok(BREAD.startsWith(said.slice(0, was).join(" ")), "What came before was the beginning"); assert.ok(BREAD.indexOf(again) >= BREAD.indexOf(said[was - 1]), `Nothing from before the passage she was in is said twice: ${again}`);
  };

  // Typed "slower": she never stops, and every word is still said once.
  let from = await reading("tell me how to bake bread"), count = await messages(), questions = asked.length;
  await type("slow down a bit"); await hint("I speak slower now."); await shot(`${name}-slower`);
  assert.equal(await page.evaluate(() => document.querySelector("#messages").dataset.speechStream), "speaking"); assert.equal(await page.inputValue("#prompt"), "");
  await stream("done"); let said = (await heard()).slice(from);
  assert.equal(said.map(each => each.text).join(" "), BREAD); assert.deepEqual([said[0].pace, said.at(-1).pace], [1, .87]); assert.equal(await messages(), count, "nothing is added to the chat");

  // "Wait", and "go on" with the sentence she was in.
  from = await reading("tell me once more"); count = await messages();
  await type("hold on a second"); await stream("interrupted"); await hint("I wait."); await shot(`${name}-waits`); let was = (await heard()).length - from;
  await page.waitForTimeout(700); assert.equal((await heard()).length - from, was, "she is quiet while she waits");
  await type("go on"); await stream("speaking"); await theRest(from, was);
  // The same after a plain "stop".
  from = await reading("and a third time"); await type("stop"); await stream("interrupted"); was = (await heard()).length - from;
  await type("keep reading"); await stream("speaking"); await theRest(from, was); assert.equal(await messages(), count);

  // How loud: the PC's own volume, and on a phone the buttons at its side.
  from = await reading("bread again please"); volume.length = 0; await type("turn it down");
  if (phone) { await hint("The volume buttons on the side of your phone"); assert.deepEqual(volume, []); } else { await hint("The volume is at 44%."); assert.deepEqual(volume.map(each => each.by), [-16]); }
  assert.deepEqual(await tooWide(page, "#composer, #composer *:not(#prompt)"), []); await stream("done"); assert.equal((await heard()).slice(from).map(each => each.text).join(" "), BREAD);

  // Once more and slower: only this once.
  from = (await heard()).length; await type("say that again slower"); await stream("speaking"); await stream("done"); said = (await heard()).slice(from);
  assert.equal(said.map(each => each.text).join(" "), BREAD); assert.ok(said.every(each => each.pace === .75)); from = (await heard()).length;
  await type("say that again"); await stream("speaking"); await passages(from + 1); assert.equal((await heard())[from].pace, .87); await type("stop"); await stream("interrupted");

  // In a quiet moment the same words are a setting, with an answer.
  await fresh(); await type("too fast"); await page.waitForFunction(() => /I speak slower now/.test(document.querySelector("#messages").textContent)); await stream("done");
  assert.equal(asked.length, questions + 3, `Her model was asked for bread only: ${asked.slice(questions)}`);

  // Spoken over her voice. Typed words are not touched by it.
  await page.click("#voice-in"); await page.waitForFunction(() => document.querySelector("#composer").dataset.voiceIn === "listening");
  hears = "How do I bake bread?"; from = (await heard()).length; questions = asked.length; await page.waitForTimeout(500); await page.evaluate(() => speak(1));
  await stream("speaking"); await passages(from + 2); assert.equal(asked.length, questions + 1); count = await messages(); await page.waitForTimeout(600);
  hears = "Faster."; await page.evaluate(() => speak(.6)); await hint("I speak faster now."); await stream("speaking"); await shot(`${name}-spoken`);
  await page.waitForTimeout(900); was = (await heard()).length; hears = "Hold on."; await page.evaluate(() => speak(.6)); await hint("I wait.");
  await page.waitForFunction(() => document.querySelector("#composer").dataset.voiceIn === "listening"); await page.waitForTimeout(500);
  hears = "Okay, go on."; await page.evaluate(() => speak(.7)); await stream("speaking"); await stream("done");
  said = (await heard()).slice(from); assert.ok(BREAD.endsWith(said.slice(-2).map(each => each.text).join(" ")), "She reads to the end"); assert.equal(said.at(-1).pace, .87);
  assert.equal(await messages(), count); assert.equal(asked.length, questions + 1, `None of it went to her model: ${asked.slice(questions + 1)}`);
  assert.deepEqual(errors, []);
}
try {
  const only = process.env.ONLY;
  await Promise.all([!only || only === "pc" ? person("pc", { viewport: { width: 1396, height: 889 } }) : null, only === "phone" ? person("phone", PHONE) : null]);
  if (!only) await person("phone", PHONE);
  console.log("voice asks: ok");
} finally { await app.close(); }
