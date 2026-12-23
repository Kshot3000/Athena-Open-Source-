// DICTATE-1 in a real browser: a voice through the page's own audio, cut into
// stretches, and the words typed into a stand-in for another program (the real
// typing is tested on Windows, src-tauri/src/dictate.rs).
//   NODE_PATH=$(npm root -g) node tests/dictate-browser.mjs <folder>
import assert from "node:assert/strict";
import { join } from "node:path";
import { launch } from "./view-harness.mjs";

let main, line, word = "", front = true, taken = [], sizes = [], said = [], heard = [], shown = null, done = 0, drawn = [];
const tell = (page, name, payload = null) => page.evaluate(([name, payload]) => globalThis.heard?.[name]?.({ payload }), [name, payload]);
const refused = [], native = async (command, args = {}) => {
  if ("zoom" in args && !(Number.isFinite(args.zoom) && args.zoom >= 1)) { refused.push([command, args.zoom]); throw new Error("Rust takes a number here and refuses anything else"); }
  if (command === "set_text_size") return void sizes.push(args.percent);
  if (command === "dictate_keys") return args.keys.find(key => !taken.includes(key)) ?? "";
  if (command === "dictate_line") { shown = args.state; return void await tell(line, "dictate-state", args.state ?? { phase: "start" }); }
  if (command === "dictate_hello") return shown;
  if (command === "dictate_drawn") return void drawn.push(await line.textContent("#line-text"));
  if (command === "dictate_done") return void done++;
  if (command === "dictate_type") { if (!front) return { how: "elsewhere", count: 0 }; word += args.words; return { how: "typed", count: [...args.words].length }; }
  if (command === "dictate_back") { word = [...word].slice(0, -args.count).join(""); return true; }
  if (command === "athena_hear") { heard.push(args.bytes); return said.shift() ?? ""; }
  if (command === "athena_hearing_status" || command === "athena_voice_status") return { available: true };
  if (/^athena_(hearing_warm|wake_start|wake_stop)$/.test(command)) return null;
  if (command === "athena_wake_hear") return { heard: false };
  throw new Error("Not in this stand-in");
};
// A microphone that hears what the test plays, and Windows' events.
const init = () => {
  globalThis.heard = {}; globalThis.__TAURI__.event = { listen: async (name, then) => { globalThis.heard[name] = then; return () => {}; } };
  const real = globalThis.__TAURI__.core.invoke; globalThis.__TAURI__.core.invoke = (command, args) => real(command, /_hear$/.test(command) ? { bytes: args.byteLength ?? args.length } : args);
  const tracks = []; let room, voice;
  navigator.mediaDevices.getUserMedia = async () => {
    room ??= new AudioContext(); if (!voice) { const tone = room.createOscillator(); tone.type = "sawtooth"; tone.frequency.value = 180; voice = room.createGain(); voice.gain.value = 0; tone.connect(voice); tone.start(); }
    const into = room.createMediaStreamDestination(); voice.connect(into); tracks.push(...into.stream.getTracks()); return into.stream;
  };
  globalThis.speak = on => { voice.gain.value = on ? .25 : 0; };
  globalThis.mics = () => tracks.filter(track => track.readyState === "live").length;
};
const h = await launch(process.argv[2] ?? "/tmp/p-dictate", { native, args: ["--autoplay-policy=no-user-gesture-required"] });
main = await h.open({ viewport: { width: 1396, height: 889 }, ...(process.env.SHARP ? { deviceScaleFactor: 2 } : {}) }, { init, storage: { "athena.wake-word.v1": "on" } });
line = await main.context.newPage(); line.on("pageerror", error => main.errors.push(`line: ${error}`)); await line.setViewportSize({ width: 440, height: 56 });
await line.exposeFunction("athenaNative", async (command, args) => native(command, args));
await line.addInitScript(() => { globalThis.heard = {}; globalThis.__TAURI__ = { core: { invoke: (command, args) => globalThis.athenaNative(command, args ?? {}) }, event: { listen: async (name, then) => { globalThis.heard[name] = then; return () => {}; } } }; });

const key = (what, more) => tell(main.page, "dictate", { do: what, ...more }), wait = ms => main.page.waitForTimeout(ms), speak = on => main.page.evaluate(on => globalThis.speak(on), on), mics = () => main.page.evaluate(() => globalThis.mics());
const until = async (test, what, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(40)) if (await test()) return; throw new Error(`${what}: ${JSON.stringify({ word, shown, said, heard })}`); };
const lineSays = want => until(async () => want.test(await line.textContent("#line-text")), `the line says ${want}`);
const shot = name => line.screenshot({ path: join(h.out, `${name}.png`) });

assert.deepEqual(main.calls.find(([command]) => command === "dictate_keys")[1], { keys: ["Alt+Shift+D", "Ctrl+Alt+D", "Ctrl+Alt+Shift+D"], ready: false });
await until(async () => await mics() === 1, "her name is listened for");

// The first press of all: the line's page comes after her first words, and is shown with them.
await key("start"); await until(() => shown?.phase === "listen", "she listens"); await wait(700); await line.goto("http://localhost/dictate.html"); await main.page.bringToFront();
await until(() => drawn.length === 1, "the line is there"); assert.match(drawn[0], /^Speak\. Press Alt \+ Shift \+ D when you are done\.$/, "never empty"); await key("drop"); await until(() => shown === null, "away"); done = 0;

// Hold, speak, let go.
said = ["um, i can come at five."]; await key("start"); await lineSays(/^Speak\. Press Alt \+ Shift \+ D when you are done\.$/); assert.equal(await mics(), 1, "only one microphone, for the dictation");
await key("held"); await lineSays(/^Speak, then let go\.$/); await speak(true); await until(async () => Number(await line.evaluate(() => document.querySelector(".line-orb").style.getPropertyValue("--level"))) > .3, "the ring follows the voice"); await wait(700); await shot("1-hold");
await key("release"); await speak(false); await until(() => word === "I can come at five.", "typed"); await until(() => shown === null, "the line goes away"); assert.equal(done, 1); assert.ok(heard[0] > 16000 && heard[0] < 90000, String(heard));
await until(async () => await mics() === 1 && !main.calls.some(([command]) => command === "qwen_chat_stream"), "her name is listened for again, and nobody asked her anything");

// One press, two sentences with a pause between them, one more press.
word = ""; heard = []; said = ["Dear Sam, new paragraph, thank you for the photos.", "See you on Monday.", "scratch that. See you on Tuesday."]; await key("start"); await lineSays(/^Speak\./);
await speak(true); await wait(900); await speak(false); await until(() => word === "Dear Sam\n\nThank you for the photos.", "the first stretch is written while she still listens"); assert.ok(shown?.phase === "listen");
await speak(true); await wait(700); await speak(false); await until(() => word.endsWith(" See you on Monday."), "the second one"); await speak(true); await wait(700); await key("stop"); await speak(false);
await until(() => word === "Dear Sam\n\nThank you for the photos. See you on Tuesday.", "the last one, without a pause after it"); assert.equal(heard.length, 3);

// Another window in front: she waits, and goes on when the owner is back.
word = ""; front = false; said = ["Hello there."]; await key("start"); await lineSays(/^Speak\./); await speak(true); await wait(700); await key("stop"); await speak(false); await lineSays(/^Go back to your window, and I write the rest\.$/); await shot("2-wait"); assert.equal(word, "");
front = true; await until(() => word === "Hello there.", "written after coming back");

// Esc, a program she may not type into, and no words.
await key("start"); await lineSays(/^Speak\./); await key("drop"); await until(() => shown === null, "Esc ends it");
await key("start", { locked: true }); await lineSays(/runs as administrator/); await shot("3-locked"); assert.ok(await line.evaluate(() => { const text = document.querySelector("#line-text"); return text.scrollHeight <= text.clientHeight + 1 && document.documentElement.scrollHeight <= 56; }), "the longest line fits");
await key("start"); await lineSays(/^Speak\./); await wait(200); await key("stop"); await lineSays(/^I heard no words/);

// The small window: the key, trying it there, copying, changing it, switching it off.
const view = "#dictate[open]"; await main.say("how do i dictate in word"); await main.page.waitForSelector(view); await wait(400); assert.match(await main.lastReply(), /Alt \+ Shift \+ D/);
await main.page.click("#dictate-here"); said = ["This is easy."]; word = ""; await key("start", { own: true }); await lineSays(/^Speak\./); assert.equal(await main.page.evaluate(() => document.activeElement.id), "dictate-here"); await speak(true); await wait(600); await key("stop"); await speak(false); await until(() => word === "This is easy.", "tried in her own window");
await main.page.fill("#dictate-here", word); await main.page.click("#dictate [data-quick=close]"); await wait(200); await main.page.evaluate(() => document.querySelector("#nav-dictate").click()); await main.page.waitForSelector(view); await wait(400);
assert.equal(await main.page.textContent("#dictate [data-quick=words]"), "This is easy."); await main.shot("4-window");
assert.ok(await main.page.evaluate(() => { const box = document.querySelector("#dictate"); return box.scrollWidth <= box.clientWidth + 1; }));
taken = ["Ctrl+Alt+J"]; const status = want => until(async () => want.test(await main.page.textContent("#dictate [data-quick=status]")), `the window says ${want}`);
await main.page.click("#dictate [data-quick=change]"); await main.page.keyboard.press("Control+Alt+J"); await status(/already uses Ctrl \+ Alt \+ J/); await main.page.click("#dictate [data-quick=change]"); await main.page.keyboard.press("Control+Alt+K"); await status(/^Done\. Ctrl \+ Alt \+ K writes what you say now\.$/);
assert.deepEqual(JSON.parse(await main.page.evaluate(() => localStorage.getItem("athena.dictate.v1"))), { on: true, key: "Ctrl+Alt+K", used: true });
await main.page.click("#dictate [data-quick=switch]"); await wait(150); assert.deepEqual(main.calls.filter(([command]) => command === "dictate_keys").at(-1)[1].keys, []);
// A larger text and more contrast reach the line, though it is loaded already.
await main.page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); }); await main.say("make the text bigger"); await main.say("turn on high contrast"); await wait(200);
sizes = []; await key("start"); await lineSays(/^Speak\./); await until(() => sizes.length === 1 && sizes[0] > 100, "the line's text grows"); assert.equal(await line.evaluate(() => document.documentElement.dataset.contrast), "more"); assert.ok(main.calls.filter(([command]) => command === "dictate_line").at(-1)[1].zoom > 1); await key("drop");
assert.deepEqual(refused, []);
assert.deepEqual(main.errors, []);

// Every sentence the line can say fits on it, in every language.
const LINES = ["Speak, then let go.", "Speak. Press Ctrl + Alt + Shift + D when you are done.", "You have moved since, so I left it there.", "That window was closed. Your words are under Dictate anywhere.", "I stopped waiting. Your words are under Dictate anywhere.",
  "Let go of the keys, and I write it.", "Go back to your window, and I write the rest.", "This program runs as administrator. Windows won't let me type there.", "I heard no words. Nothing was written.", "She is taking meeting notes. Finish them first.", "The translator is listening. Stop it first.", "Speech recognition is not installed. Get her hearing under Downloads first."];
for (const code of ["en", "de", "es", "fr", "it", "pt"]) {
  const page = await main.context.newPage(); await page.setViewportSize({ width: 440, height: 56 });
  await page.addInitScript(code => { localStorage.setItem("athena.language.v1", code); globalThis.heard = {}; globalThis.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async (name, then) => { globalThis.heard[name] = then; return () => {}; } } }; }, code);
  await page.goto("http://localhost/dictate.html"); await page.waitForTimeout(250);
  for (const text of LINES) {
    await tell(page, "dictate-state", { phase: "note", text }); await page.waitForTimeout(40);
    const { shows, fits } = await page.evaluate(() => { const box = document.querySelector("#line-text"); return { shows: box.textContent, fits: box.scrollHeight <= box.clientHeight + 1 }; });
    assert.ok(fits, `${code}: ${shows}`); assert.equal(shows !== text, code !== "en", `${code}: ${text}`);
  }
  await page.close();
}
await h.close(); console.log(`Dictate anywhere: every check passed. Pictures in ${h.out}`);
