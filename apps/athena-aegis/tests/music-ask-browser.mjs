// MUSIC-ASK-1 browser proof: rain that sounds, music that stops when it was
// told to, a sleep timer that does not ring, and the button for it.
// Usage: NODE_PATH=$(npm root -g) node tests/music-ask-browser.mjs <outdir>
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/music-ask-browser", { args: ["--autoplay-policy=no-user-gesture-required"], answer: () => "The model answered." });
const listen = () => { const connect = AudioNode.prototype.connect; globalThis.ears = []; AudioNode.prototype.connect = function (to, ...rest) { if (to instanceof AudioDestinationNode) { const ear = this.context.createAnalyser(); connect.call(this, ear); globalThis.ears.push(ear); } return connect.call(this, to, ...rest); }; };
const loud = page => page.evaluate(() => Math.max(0, ...globalThis.ears.map(ear => { const row = new Float32Array(ear.fftSize); ear.getFloatTimeDomainData(row); return Math.sqrt(row.reduce((sum, v) => sum + v * v, 0) / row.length); })));
for (const [name, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  const view = await app.open(options, { init: listen }), { page: p } = view, reply = pattern => p.waitForFunction(source => new RegExp(source).test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? ""), pattern.source, { timeout: 20000 });
  const playing = () => p.waitForSelector("#music[data-playing]:not([data-loading])", { timeout: 60000 }), wide = () => p.evaluate(() => [...document.querySelectorAll("#music, #music :not(.sr-only)")].filter(node => node.checkVisibility() && node.clientWidth > 1 && node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).textOverflow !== "ellipsis").map(node => node.outerHTML.slice(0, 160)));
  await view.say("play rain for 30 minutes"); await playing(); await reply(/^Here is Rain\. It plays until \d+:\d\d [ap]m\.$/); assert.match(await p.textContent("[data-music=by]"), /^Plays until \d/); assert.equal(await p.locator(".music-line").evaluate(node => getComputedStyle(node).visibility), "hidden");
  await p.waitForTimeout(1200); assert.ok(await loud(p) > 0.02, "rain is heard"); await view.shot(`${name}-rain`);
  await p.mouse.move(200, 300); await p.click("[data-music=show-rest]"); await p.waitForTimeout(300); assert.equal(await p.isVisible("[data-music=unend]"), true); assert.deepEqual(await wide(), []); await view.shot(`${name}-stop-after`);
  await p.click("[data-music=unend]"); assert.equal(await p.textContent("[data-music=by]"), "Goes on until you stop it"); await p.click("[data-music=show-rest]"); await p.click("[data-music=ends] button:nth-child(1)"); assert.match(await p.textContent("[data-music=by]"), /^Plays until/);
  await p.click("[data-music=home]"); await p.waitForTimeout(300); assert.equal(await p.locator("[data-music=sounds] .music-row").count(), 4); assert.deepEqual(await wide(), []); await view.shot(`${name}-page`); if (name === "phone") { await p.locator("[data-music=sounds]").scrollIntoViewIfNeeded(); await view.shot(`${name}-page-sounds`); }
  if (name === "desktop") {
    // Closed, the music goes on beside the chats, and hears about its end there.
    await p.click("[data-music=close]"); await view.say("set a sleep timer for 20 minutes"); await reply(/^The music plays until/); await view.say("cancel the sleep timer"); await reply(/^The music goes on until you stop it/); assert.equal(await p.evaluate(() => Object.keys(localStorage).some(key => /remind/i.test(key) && /sleep/i.test(localStorage.getItem(key)))), false, "no timer that rings");
    await view.say("stop the music in 8 seconds"); await reply(/^The music plays until/); await p.waitForTimeout(6800); const low = await loud(p); assert.ok(low < 0.09, `softer: ${low}`); await p.waitForSelector("#music-chip", { state: "hidden", timeout: 6000 });
    await view.say("play some jazz"); await reply(/^I cannot play jazz/); await p.waitForSelector("#music[open]"); await p.click("[data-music=close]");
    await view.say("play Beethoven"); await reply(/^Here is Für Elise, by Ludwig van Beethoven\. One more follows\.$/); await playing(); await p.waitForTimeout(1500); assert.ok(await loud(p) > 0.003, "the piano is heard"); await p.click("[data-music=close]"); await view.say("stop the music"); await reply(/^I stopped the music/);
  }
  assert.deepEqual(view.errors, []); await view.context.close();
}
await app.close(); console.log("Music: rain sounds, the end comes when it was asked for, nothing rings.");
process.exit(0);
