// MUSIC-TALK-1 browser proof: in the real page, what is said to the music
// happens to the sound, and a song she has not is offered on YouTube.
// Usage: NODE_PATH=$(npm root -g) node tests/music-talk-browser.mjs <outdir>
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], opened = [], app = await launch(process.argv[2] ?? "/tmp/music-talk-browser", { native: (command, args) => { if (command !== "page_open") throw new Error("Not in this stand-in"); opened.push(args.url ?? args.address); return null; }, args: ["--autoplay-policy=no-user-gesture-required"], answer: prompt => { asked.push(prompt); return "The model answered."; } });
const listen = () => { const connect = AudioNode.prototype.connect; globalThis.ears = []; AudioNode.prototype.connect = function (to, ...rest) { if (to instanceof AudioDestinationNode) { const ear = this.context.createAnalyser(); connect.call(this, ear); globalThis.ears.push(ear); } return connect.call(this, to, ...rest); }; };
const loud = page => page.evaluate(() => Math.max(0, ...globalThis.ears.map(ear => { const row = new Float32Array(ear.fftSize); ear.getFloatTimeDomainData(row); return Math.sqrt(row.reduce((sum, v) => sum + v * v, 0) / row.length); })));
await Promise.all([["desktop", DESKTOP], ["phone", PHONE]].map(async ([name, options]) => {
  if (process.env.ONLY && process.env.ONLY !== name) return;
  const view = await app.open(options, { init: listen }), { page: p } = view;
  // With the page of the music open she is spoken to, and what was heard is sent this way.
  const send = words => name === "desktop" ? view.say(words) : p.evaluate(text => { const box = document.querySelector("#prompt"); box.value = text; box.dispatchEvent(new Event("input", { bubbles: true })); box.form.requestSubmit(); }, words);
  const tell = async (words, pattern) => { await send(words); await p.waitForFunction(source => new RegExp(source).test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? ""), pattern.source, { timeout: 20000 }).catch(async () => assert.fail(`${name}: "${words}" got: ${await p.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent)}`)); };
  const volume = () => p.inputValue("[data-music=volume]"), playing = () => p.waitForSelector("#music[data-playing]:not([data-loading])", { timeout: 60000 });
  await tell("play rain", /^Here is Rain/); await playing(); if (name === "phone") await view.shot(`${name}-rain`);
  // On a phone closing the view ends the music, so there she is spoken to with it open.
  if (name === "desktop") await p.click("[data-music=close]");
  await tell("volume 50", /^The music is at 50%\.$/); assert.equal(await volume(), "50"); await tell("turn it down a bit", /^Softer\.$/); assert.equal(await volume(), "40"); await tell("turn the volume up", /^Louder\.$/); assert.equal(await volume(), "60");
  await p.waitForTimeout(900); const before = await loud(p); assert.ok(before > 0.02); await tell("mute", /^The music is muted/); await p.waitForTimeout(1500); assert.ok(await loud(p) < 0.002, "muted"); await tell("unmute", /^The music is back\.$/); await p.waitForTimeout(1500); assert.ok(await loud(p) > 0.02, "heard again");
  await tell("play Beethoven", /^Here is Für Elise/); await playing(); if (name === "desktop") await p.click("[data-music=close]");
  await tell("skip ahead 30 seconds", /^It is at 0:3\d of \d:\d\d\.$/); await tell("play that again", /^From the beginning\.$/); await tell("repeat this song", /^Für Elise repeats until/); await tell("what's the next song", /^This one again/); await tell("stop repeating", /^It no longer repeats/); await tell("what's next", /^Next comes Ode to Joy, by Ludwig van Beethoven/);
  await tell("play something else", /^Next comes Ode to Joy/); if (name === "desktop") await view.shot(`${name}-said`); await tell("that's enough", /^I stopped the music/);
  await tell("play Hello by Adele", /^I cannot play Hello by Adele.*YouTube/); await view.shot(`${name}-wanted`); await tell("yes", /press Open|YouTube is open/); await p.waitForTimeout(400); await view.shot(`${name}-youtube`); if (name === "desktop") assert.deepEqual(opened, ["https://www.youtube.com/results?search_query=Hello%20by%20Adele"]);
  assert.deepEqual(view.errors, []); await view.context.close();
}));
assert.deepEqual(asked, [], "her model was never asked"); await app.close(); console.log("Music: louder, softer, muted, again, repeated, another one, and YouTube offered.");
process.exit(0);
