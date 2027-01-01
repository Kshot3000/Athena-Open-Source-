// MUSIC-REAL-1 browser proof: in the real page, music is asked for the way people talk, one thing plays at a
// time, and the owner's own folder is known by name. Usage: NODE_PATH=$(npm root -g) node tests/music-real-browser.mjs <outdir>
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const SONGS = ["Adele/21/01 - Rolling in the Deep.wav", "Adele/25/01 - Hello.wav", "Johnny Cash/Hits/Ring of Fire.wav", "Johnny Cash/Hits/Hurt.wav", "Queen/Best/Bohemian Rhapsody.wav", "Queen/Best/Dont Stop Me Now.wav"], asked = [];
const native = command => { if (command === "music_folder") return { name: "Music", more: false, songs: SONGS.map(path => ({ path, size: 960044, away: false })) }; throw new Error("Not in this stand-in"); };
const app = await launch(process.argv[2] ?? "/tmp/music-real-browser", { native, args: ["--autoplay-policy=no-user-gesture-required"], answer: prompt => { asked.push(prompt); return "I was asked."; } });
/** In the page: every song is two minutes of a soft tone. */
const folder = () => {
  const was = globalThis.__TAURI__.core.invoke, n = 8000 * 120, bytes = new ArrayBuffer(44 + n), view = new DataView(bytes), put = (at, text) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  put(0, "RIFF"); view.setUint32(4, 36 + n, true); put(8, "WAVEfmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, 8000, true); view.setUint32(28, 8000, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true); put(36, "data"); view.setUint32(40, n, true); for (let i = 0; i < n; i++) view.setUint8(44 + i, 128 + 20 * Math.sin(i / 8000 * 6.28 * 220));
  globalThis.__TAURI__.core.invoke = async (command, args) => command === "music_read" ? args.head ? bytes.slice(0, 65536) : bytes.slice(0) : was(command, args); document.querySelector("[data-music=folder]").click();
};
await Promise.all([["desktop", DESKTOP], ["phone", PHONE]].map(async ([name, options]) => {
  if (process.env.ONLY && process.env.ONLY !== name) return; const pc = name === "desktop", view = await app.open(options), { page: p } = view;
  const send = words => p.evaluate(text => { const box = document.querySelector("#prompt"); box.value = text; box.dispatchEvent(new Event("input", { bubbles: true })); box.form.requestSubmit(); }, words), last = () => p.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? "");
  const tell = async (words, pattern) => { const n = await p.locator("#messages .message").count(); await send(words); await p.waitForFunction(([source, n]) => document.querySelectorAll("#messages .message").length > n && new RegExp(source).test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? ""), [pattern.source, n], { timeout: 20000 }).catch(async () => assert.fail(`${name}: ${words}: ${await last()}`)); };
  const sounds = () => p.evaluate(() => document.querySelector("#music").hasAttribute("data-playing")), playing = () => p.waitForSelector("#music[data-playing]:not([data-loading])", { state: "attached", timeout: 60000 }), volume = () => p.inputValue("[data-music=volume]"), close = id => p.evaluate(id => document.getElementById(id).close(), id);
  await tell("i cant sleep play something", /^This is Night over Olympus/); await playing(); if (pc) await close("music");
  await tell("turn it down im on the phone", /^Softer\.$/); assert.equal(await volume(), "60"); await tell("ok im off the phone, turn it back up", /^Back to 80%\.$/); assert.equal(await volume(), "80");
  await tell("30 minutes should be enough", /^The music plays until/); await tell("add 10 more minutes", /^The music plays until/); await tell("play more like this", /^Gladly/);
  if (pc) { await view.shot("desktop-said"); await tell("play happy birthday for my mom", /^This is Happy Birthday/); await p.waitForSelector("#instruments[open]"); assert.equal(await sounds(), false, "one thing plays at a time"); await close("instruments"); await tell("ok keep playing", /./); }
  await tell("ok thats enough music for today", /^I stopped the music/); assert.equal(await sounds(), false); await tell("start it again", /^This is Night over Olympus/); await playing(); await tell("stop the music", /^I stopped/); await close("music");
  await tell("what can you play", /^I make up music myself/); await tell("play the second one", /^Here is Night over Olympus/); await playing(); await close("music");
  if (pc) {
    await p.evaluate(folder); await p.waitForFunction(() => document.querySelectorAll("[data-music=mine] .music-row").length === 6);
    await tell("do i have any johnny cash", /^Yes, 2: Hurt and Ring of Fire|^Yes, 2: Ring of Fire and Hurt/); await view.shot("desktop-own"); await tell("yes", /^Here is (?:Ring of Fire|Hurt)/); await playing(); await close("music");
    await tell("then play bohemian rapsody", /^After this comes Bohemian Rhapsody\.$/); await tell("whats next", /^Next comes Bohemian Rhapsody/); await tell("skip", /^Next comes Bohemian Rhapsody/); await playing(); await tell("play dont stop me now and turn it up", /^Here is Dont Stop Me Now\. Louder\. That is all the way up\.$/); await playing(); assert.equal(await volume(), "100");
  }
  await close("music"); await tell("do you have spotify", /^I cannot play inside Spotify/); await tell("how do i add my own music", /^Press Choose/); await p.waitForSelector("#music[open]"); await p.waitForTimeout(700); await view.shot(`${name}-add`);
  const box = await p.locator("[data-music=choose]").boundingBox(), view_ = p.viewportSize(); assert.ok(box.y > 0 && box.y + box.height <= view_.height, `${name}: the button to choose songs can be seen`);
  assert.deepEqual(view.errors, []); await view.context.close();
}));
assert.deepEqual(asked, [], "her model was never asked"); await app.close(); console.log("Music: reasons, more time, what comes next, the owner's songs by name, and one thing at a time.");
process.exit(0);
