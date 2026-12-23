// HANDS-FREE-1 browser proof: the real app page, with the real wake word,
// speech recognition and voice models answering through eval/speech_server.py.
// Usage: ATHENA_SPEECH_URL=http://127.0.0.1:8861 node tests/hands-free-browser.mjs [output folder]
// The language model's replies and the microphone are scripted: other Kokoro
// voices speak into it, and her own voice leaks back in as from a loudspeaker
// with no echo removal. It says nothing about a real room or device.
import { openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const server = process.env.ATHENA_SPEECH_URL;
if (!server) { console.log("Set ATHENA_SPEECH_URL to a running eval/speech_server.py."); process.exit(1); }
const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "hands-free-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const ask = async (path, body) => Buffer.from(await (await fetch(server + path, { method: "POST", body })).arrayBuffer());
const HERS = 22, OWNER = 16, GUEST = 3;

// Drawing her in 3D without a graphics card holds the page up so long that the
// microphone loses sound, which is this machine and not the app.
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--disable-3d-apis"], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(process.env.STILL ? { reducedMotion: "reduce" } : {}) });
await context.route("**/*", async route => {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); }
  catch { await route.fulfill({ status: 404, body: "" }); }
});
const page = await context.newPage(), errors = [];
page.setDefaultTimeout(20000);
process.on("uncaughtException", async error => { console.log(error.stack.split("\n").filter(l => l.includes("hands-free-browser")).slice(-1), await page.evaluate(() => window.seen), await page.evaluate(() => [rig.calls, document.querySelector("#composer-hint").textContent, document.querySelector("#olympus").dataset.state, document.querySelector("#oly-calm").textContent, rig.openMics()]).catch(String), errors); process.exit(1); });
page.on("pageerror", error => errors.push(String(error)));
await page.exposeFunction("speech", async (path, base64) => (await ask(path, Buffer.from(base64, "base64"))).toString("base64"));
await page.addInitScript(() => {
  const rig = window.rig = { replies: [], held: [], calls: [], echo: 0 };
  const b64 = bytes => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""));
  const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const tracks = []; let room = null, mic = null;
  const open = () => { room ??= new AudioContext(); mic ??= room.createGain(); return room; };
  navigator.mediaDevices.getUserMedia = async () => {
    const into = open().createMediaStreamDestination();
    mic.connect(into);
    // A real room is never perfectly silent.
    const hiss = room.createBufferSource(), noise = room.createBuffer(1, room.sampleRate * 2, room.sampleRate);
    noise.getChannelData(0).forEach((_, i, data) => { data[i] = (Math.random() - .5) * .002; });
    hiss.buffer = noise; hiss.loop = true; hiss.connect(into); hiss.start();
    tracks.push(...into.stream.getTracks());
    return into.stream;
  };
  rig.openMics = () => tracks.filter(track => track.readyState === "live").length;
  rig.play = async (wav, gain = 1) => {
    const buffer = await open().decodeAudioData(bytes(wav).buffer), node = room.createBufferSource(), loud = room.createGain();
    node.buffer = buffer; loud.gain.value = gain; node.connect(loud).connect(mic); node.start();
    rig.began = performance.now();
    return buffer.duration;
  };
  // When her voice was lowered.
  const glide = AudioParam.prototype.setTargetAtTime;
  AudioParam.prototype.setTargetAtTime = function (to, ...rest) { if (to < 1) rig.softened = performance.now(); return glide.call(this, to, ...rest); };
  // What leaves her loudspeaker also reaches the microphone.
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (rig.echo && to instanceof AudioDestinationNode && this instanceof GainNode && this.context !== room) {
      const leak = this.context.createMediaStreamDestination(); connect.call(this, leak);
      const back = open().createMediaStreamSource(leak.stream), quiet = room.createGain(); quiet.gain.value = rig.echo;
      connect.call(connect.call(back, quiet), mic);
    }
    return connect.call(this, to, ...rest);
  };
  const status = () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" });
  const hold = (name, value) => new Promise((resolve, reject) => rig.held.push({ name, resolve: () => resolve(value), reject }));
  rig.release = name => rig.held.splice(rig.held.findIndex(item => item.name === name), 1)[0].resolve();
  const commands = {
    qwen_status: status, start_qwen: status,
    cancel_generation: () => { for (const item of rig.held.splice(0)) item.reject(new Error("Generation cancelled")); },
    athena_voice_status: () => ({ available: true, reason: "Test voice." }),
    athena_hearing_status: () => ({ available: true, reason: "Test hearing." }),
    athena_hearing_warm: () => null,
    athena_speak: async ({ text }) => [...bytes(await speech("/speak?voice=22", b64(new TextEncoder().encode(text))))],
    athena_wake_start: async () => { await speech("/start", ""); return null; },
    athena_wake_hear: async pcm => JSON.parse(atob(await speech("/wake", b64(pcm)))),
    athena_hear: async pcm => { const words = JSON.parse(new TextDecoder().decode(bytes(await speech("/hear", b64(pcm))))); rig.calls.push(words); return words; },
    tool_get_weather: () => { rig.weather = true; return { text: "Chicago: 31 F.", summary: "Weather" }; },
    async qwen_chat_stream({ onEvent }) {
      const reply = rig.replies.shift();
      if (reply.hold) await hold("reply");
      if (reply.content) onEvent.onmessage({ kind: "delta", text: reply.content });
      return reply;
    },
  };
  class Channel { onmessage() {} }
  window.__TAURI__ = { core: { Channel, invoke: async (name, args) => { if (!commands[name]) throw new Error(`no ${name}`); return commands[name](args); } }, event: { listen: async () => () => {} } };
});
await page.goto("http://localhost/");
await page.evaluate(() => { window.seen = []; const t0 = performance.now(); new MutationObserver(() => { const now = document.querySelector("#olympus").dataset.state; if (seen.at(-1)?.[1] !== now) seen.push([Math.round(performance.now() - t0), now]); }).observe(document.querySelector("#olympus"), { attributes: true, attributeFilter: ["data-state"] }); });
const shot = name => page.screenshot({ path: join(out, `${name}.png`) });
const reaches = (state, timeout = 20000) => page.waitForFunction(want => document.querySelector("#olympus").dataset.state === want, state, { timeout, polling: 20 });
const state = () => page.$eval("#olympus", node => node.dataset.state);
const asked = () => page.$$eval("#messages .message-user .message-content", nodes => nodes.map(node => node.textContent.trim()));
const mics = () => page.evaluate(() => rig.openMics());
const reply = value => page.evaluate(item => { rig.replies.push(item); }, value);
const say = async (text, voice = OWNER, gain = .8) => { const wav = (await ask(`/speak?voice=${voice}`, text)).toString("base64"); return page.evaluate(([clip, level]) => rig.play(clip, level), [wav, gain]); };
// How long after the last clip began the screen showed what we wait for.
const since = () => page.evaluate(() => Math.round(performance.now() - rig.began));
const calm = () => page.waitForFunction(() => /Say “Athena”/.test(document.querySelector("#oly-calm").textContent));
const LONG = "Here is a full answer. Sunlight looks white, but it holds every color. As it passes through the air, tiny molecules scatter the short blue waves far more than the long red ones. That scattered blue light reaches you from every direction. At sunset the light crosses much more air. Most of the blue is lost on the way, so you see orange and red instead.";
const checks = [];
const passed = text => { checks.push(text); console.log("ok", text); };

await page.waitForSelector("#voice-in:visible");
assert.equal(await mics(), 0);
passed("off until switched on");
await openAbility(page, "nav-wake");
await calm(); assert.equal(await mics(), 1); assert.equal(await page.textContent("#wake-state"), "On");
await page.waitForTimeout(900); await shot("waiting-for-her-name");
passed("switched on, and the screen says the microphone is on");

await page.waitForTimeout((await say("I think we should have pasta tonight, and maybe a salad.", GUEST)) * 1000 + 1800);
assert.deepEqual([await page.evaluate(() => rig.calls.length), await state(), await asked()], [0, "standby", []]);
passed("other talk in the room is never turned into words");

await reply({ content: LONG });
await say("Athena, how do birds find their way home?");
await reaches("listening"); await shot("she-heard-her-name");
await reaches("speaking");
assert.match((await asked()).at(-1), /^How do birds find their way home\??$/i);
passed(`one breath: asked "${(await asked()).at(-1)}"`);

// Now with her own voice leaking back.
await page.waitForTimeout(1500);
await reply({ content: "Raindrops bend the light and split it into its colors." });
const length = await say("Actually, how do fish sleep in cold water?");
await reaches("listening"); const cut = await since(), softened = await page.evaluate(() => Math.round(rig.softened - rig.began));
assert.ok(softened > 0 && softened < 1200, `${softened} ms`);
assert.ok(cut < length * 1000 + 1500, `${cut} ms`);
await shot("cut-in");
await reaches("speaking");
assert.match((await asked()).at(-1), /how do fish sleep in cold water/i);
passed(`her voice dropped ${softened} ms and stopped ${cut} ms after the owner started a ${Math.round(length * 1000)} ms sentence, and the new question was asked`);
await reaches("listening"); passed("then it is the owner's turn again, with no press");
await calm(); passed("and with nobody speaking she goes back to waiting for her name");

await page.evaluate(() => { rig.echo = .2; });
await page.reload(); await page.waitForSelector("#voice-in:visible"); await calm();
await page.evaluate(() => { rig.echo = .2; });
passed("the choice is kept for the next start");
await reply({ content: LONG }); await say("Hey Athena, explain the color of the sky.");
await reaches("speaking");
await page.waitForTimeout(9000);
assert.equal(await state(), "speaking"); assert.match((await asked()).at(-1), /^explain the color of the sky/i);
passed(`9 s of her own voice in the microphone did not stop her (heard: ${JSON.stringify(await page.evaluate(() => rig.calls.slice(1)))})`);
// Loud echo can hide her name, so the owner may have to say it again.
let calls = 0, hushed = false;
while (!hushed && calls++ < 3) {
  await say("Athena, stop.", OWNER, 1);
  hushed = await page.waitForFunction(() => document.querySelector("#olympus").dataset.state !== "speaking", null, { polling: 20, timeout: 4000 }).then(() => true, () => false);
}
const hush = await since();
assert.ok(hushed, "she never heard her name over the echo");
passed(`her name stopped her ${hush} ms after the owner began, over that echo, on try ${calls}`);
// The word after her name can drown in that echo. Then she asks to go ahead.
assert.equal((await asked()).length, 1, "nothing was sent");
await calm();
await page.evaluate(() => { rig.echo = 0; });

await reply({ hold: true, content: "Never shown." });
await say("Athena, write me a long story."); await reaches("thinking");
await say("Athena, stop."); await calm();
passed("stopped while thinking");

const count = (await asked()).length;
await say("Athena.", OWNER); await reaches("listening");
await page.waitForFunction(() => /Go ahead/.test(document.querySelector("#composer-hint").textContent));
await reply({ content: "Homer is said to have written it." }); await page.waitForTimeout(500);
await say("Who wrote the Odyssey?", OWNER); await reaches("speaking");
assert.equal((await asked()).length, count + 1);
passed("only her name opens a turn");
await reaches("listening"); await say("Never mind."); await calm();
passed("never mind ends it");

await reply({ content: "", tool_call: { id: "c1", name: "get_weather", arguments: JSON.stringify({ place: "Chicago, IL", latitude: 41.88, longitude: -87.63 }) } });
await say("Athena, please look something up for me.");
await page.waitForSelector("#oly-aegis >> text=Allow once");
await say("Athena, yes, allow it."); await page.waitForTimeout(5000);
assert.equal(await page.evaluate(() => rig.weather), undefined);
assert.ok(await page.isVisible("#oly-aegis >> text=Allow once"));
passed("a voice cannot approve a request");
await say("Athena, stop."); await calm();

await openAbility(page, "nav-wake");
await page.waitForFunction(() => rig.openMics() === 0);
passed("switched off, the microphone is closed");
assert.deepEqual(errors, []);
await browser.close();
console.log(`${checks.length} checks passed`);
