// SPOKEN-SHARE-1 browser proof: in a spoken conversation a long answer stops after
// its first part, she asks "Shall I go on?", "yes" reads the rest from there and
// "no" ends it. Nothing is added to the chat and her model hears none of it. The
// same answer to a typed question is read whole.
// Usage: NODE_PATH=$(npm root -g) node tests/spoken-share-browser.mjs [folder]
// The microphone, what it hears, her voice and her answers are stand-ins.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const BREAD = "People have baked bread for more than ten thousand years, and the smell alone is half the reason. When dough is hot enough, sugars and proteins on the outside turn brown, and hundreds of small molecules rise from the crust. Your nose knows many of them from toast, coffee and roasted nuts. Then there is the sound of a crust that breaks, and the soft inside behind it. Bread is also cheap, it fills you up, and it goes with almost everything on the table. Most families have a loaf they grew up with, so one bite can bring back a kitchen from thirty years ago. Baking it yourself adds one more thing: you work with your hands, you wait, and something alive grows under the cloth. That is slow in a good way. And a loaf is easily shared, which may be the oldest reason of all.";
const RATE = 8000, made = [], asked = [], volume = []; let hears = "", percent = 60;
function tone(text) {
  const length = Math.round(RATE * text.length * .014), wav = Buffer.alloc(44 + length * 2);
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
const app = await launch(process.argv[2] ?? "/tmp/spoken-share", { args: ["--autoplay-policy=no-user-gesture-required"], native,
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
  const { page, shot, errors } = await app.open({ ...options, reducedMotion: "reduce" }, { init, storage: { "athena.tour": "done", "athena.voice.settings.v1": JSON.stringify({ autoSpeak: true }), "athena-aegis.quick-replies.v1": "off" } });
  const stream = want => page.waitForFunction(want => document.querySelector("#messages").dataset.speechStream === want, want, { timeout: 20_000, polling: 20 });
  const heard = async () => (await page.evaluate(() => globalThis.heard)).map(id => made[id - 1].text);
  const messages = () => page.locator("#messages .message").count();
  const listening = () => page.waitForFunction(() => document.querySelector("#composer").dataset.voiceIn === "listening", null, { timeout: 15_000 });
  const say = async (words, seconds = .8) => { await listening(); await page.waitForTimeout(500); hears = words; await page.evaluate(seconds => speak(seconds), seconds); };
  const written = () => page.evaluate(() => document.querySelector("#messages .message:last-child .message-body, #messages .message:last-child").textContent);

  // Typed, with answers read aloud: all of it, without a question.
  await page.fill("#prompt", "why is sourdough so popular"); await page.press("#prompt", "Enter"); await stream("speaking"); await stream("done");
  assert.equal((await heard()).join(" "), BREAD);

  await page.click("#voice-in");
  // A long answer, and "yes". Her own answers have a short form of their own since SPOKEN-SHORT-2.
  let from = (await heard()).length, questions = asked.length + 1;
  await say("Why is sourdough so popular?"); await stream("speaking"); await stream("interrupted");
  let first = (await heard()).slice(from); assert.equal(first.at(-1), "Shall I go on?", first.join(" | ")); assert.ok(first.join(" ").length < 700);
  const count = await messages(); assert.ok((await written()).includes(BREAD.slice(-40)), "the whole answer is on the screen"); await shot(`${name}-asks`);
  await say("Yes, please.", .6); await stream("speaking"); await stream("done");
  let all = (await heard()).slice(from), rest = all.slice(first.length); assert.ok(!rest.includes("Shall I go on?"), "she asks once"); assert.ok(!first.join(" ").includes(rest[0].slice(0, 40)), "nothing twice"); assert.ok(BREAD.endsWith(rest.at(-1)));
  assert.equal(await messages(), count); assert.equal(asked.length, questions, "her model heard none of it");

  // SPOKEN-SHORT-1: the gist of a list, her own question last. "Tell me more" reads the rest, and "yes" would be an answer to her.
  from = (await heard()).length; await say("My dad keeps forgetting things.", 1); await stream("speaking"); await stream("done");
  from = (await heard()).length; await say("He got lost yesterday.", 1); await stream("speaking"); await stream("interrupted");
  let short = (await heard()).slice(from).join(" "); assert.match(short, /^Then call his doctor this week[^]*First, [^]*Third, [^]*Would he go, if you ask him\?$/); assert.doesNotMatch(short, /Tuesday|Shall I go on/); assert.match(short, /I can say more about each of them/);
  assert.match(await written(), /Tuesday/, "the details are on the screen"); await shot(`${name}-short`);
  const lines = await messages(); from = (await heard()).length; await say("Tell me more.", .7); await stream("speaking"); await stream("done");
  const more = (await heard()).slice(from).join(" "); assert.match(more, /^First, Write down for two weeks[^]*Tuesday[^]*Would he go/); assert.equal(await messages(), lines);
  from = (await heard()).length; await say("He drives every day.", 1); await stream("speaking"); await stream("interrupted"); short = (await heard()).slice(from).join(" "); assert.doesNotMatch(short, /I can say more/, "said once in a chat");
  await say("Yes, he did.", .7); await stream("speaking"); assert.ok(await messages() > lines + 2, "an answer to her question, not a wish for more"); await stream("interrupted");

  // ALLERGY-ALOUD-1 and HEAVY-ALOUD-1: dishes without the list of what hides where, and a heavy talk with every number in it.
  for (const [line, has, not] of [["Dinner ideas, my son is allergic to peanuts.", /Tacos\. [^]*That list is on the screen: look at it before you shop/, /enchilada/], ["I have a gambling problem.", /Ask the bank to block gambling payments\. [^]*1-800-697-3738[^]*988[^]*when you're sad\?$/, /Many can do it in the app|Shall I go on/]]) {
    from = (await heard()).length; await say(line, 1); await stream("speaking"); await stream("interrupted"); short = (await heard()).slice(from).join(" "); assert.match(short, has); assert.doesNotMatch(short, not);
  }

  // An answer of her model, and "no".
  from = (await heard()).length; await say("Why do people love bread so much?", 1); await stream("speaking"); await stream("interrupted");
  first = (await heard()).slice(from); assert.equal(first.at(-1), "Shall I go on?"); assert.ok(BREAD.startsWith(first.slice(0, -1).join(" ")));
  const now = await messages(), before = asked.length; await say("No, that's enough.", .7); await stream("idle"); await page.waitForTimeout(600);
  assert.equal((await heard()).length, from + first.length, "she is quiet"); assert.equal(await messages(), now); assert.equal(asked.length, before); await listening();

  // Something else after her question is simply the next question.
  from = (await heard()).length; await say("Tell me why bread smells good.", 1); await stream("speaking"); await stream("interrupted");
  const next = asked.length; await say("What about rye?", .7); await stream("speaking"); assert.equal(asked.length, next + 1);
  assert.deepEqual(errors, []);
}
try {
  const only = process.env.ONLY;
  if (only !== "phone") await person("pc", { viewport: { width: 1396, height: 889 } });
  if (only !== "pc") await person("phone", PHONE);
  console.log("spoken share: ok");
} finally { await app.close(); }
