// CARD-ARRIVE-1 browser proof: an answer that has just come arrives with a movement and then stands still; the same answer
// looked at again, one with less motion and one about an emergency do not move at all.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone] node tests/card-arrive-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/card-arrive"), only = process.env.ONLY?.split(",");
const day = back => Date.now() - back * 864e5 - 60_000, items = [[20, 900, "rent"], [5, 48, "gas"], [4, 64.2, "groceries"], [3, 38, "shoes"], [2, 22.5, "movie tickets"]].map(([back, value, text], i) => ({ id: `a${i}`, kind: "money", at: day(back), made: day(back), value, unit: "$", text }));
// Every movement an answer makes, held still at once, so it can be looked at at any moment.
const init = `globalThis.moved=[];{const real=Element.prototype.animate;Element.prototype.animate=function(frames,how){const it=real.call(this,frames,how);if(this.closest?.(".message-content")){moved.push({it,what:this.className,keys:Object.keys(frames),pseudo:how.pseudoElement??""});if(globalThis.holdStill)it.pause();}return it;};}`;
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]].filter(([label]) => !only || only.includes(label))) {
  const storage = { "athena.sounds.v1": "off", "athena.tour": "done", "athena.track.v1": JSON.stringify({ v: 1, items }) };
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "no-preference" }, { init, storage });
  const ask = async words => { const before = await page.evaluate(() => { moved.length = 0; return document.querySelectorAll("#messages .message").length; }); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForTimeout(250); };
  const came = () => page.evaluate(() => moved.map(({ what, keys, pseudo }) => `${what} ${keys} ${pseudo}`));
  await page.evaluate(() => { globalThis.holdStill = true; });
  await ask("what do I spend the most on?");
  assert.ok((await came()).some(each => /opacity,translate,scale $/.test(each)), `${label}: what the owner says rises too`);
  const money = await came(); assert.ok(money.filter(each => /money-row.* --part/.test(each)).length >= 3, `${label}: the bars grow: ${money.join(" | ")}`); assert.ok(money.some(each => /money-row.* opacity,translate/.test(each)), `${label}: rows come in turn`);
  for (const [nr, at] of [0, 180, 360, 620, 1600].entries()) { await page.evaluate(at => { for (const { it } of moved) it.currentTime = at; }, at); await page.waitForTimeout(80); await shot(`${label}-money-${nr}`); }
  assert.ok(await page.evaluate(() => [...document.querySelectorAll(".money-row")].every(row => getComputedStyle(row).opacity === "1" && Math.abs(Number(getComputedStyle(row).getPropertyValue("--part")) - Number(row.style.getPropertyValue("--part"))) < .01)), `${label}: in the end everything stands where it belongs`);
  await ask("set a timer for 45 minutes"); const timer = await came(); assert.ok(timer.some(each => /^set-dial .*--part/.test(each)), `${label}: the dial fills: ${timer.join(" | ")}`);
  for (const [nr, at] of [200, 500].entries()) { await page.evaluate(at => { for (const { it } of moved) it.currentTime = at; }, at); await page.waitForTimeout(80); await shot(`${label}-timer-${nr}`); }
  await page.evaluate(() => { globalThis.holdStill = false; for (const { it } of moved) it.play(); });
  await ask("what is 18% of 64"); assert.ok((await came()).length > 0); await page.waitForTimeout(1900);
  assert.equal(await page.evaluate(() => moved.filter(({ it }) => it.playState === "running").length), 0, `${label}: after two seconds everything stands still`);
  // An emergency is no time for a show.
  await ask("I think my dad is having a heart attack"); assert.deepEqual((await came()).filter(each => !/opacity,translate,scale $/.test(each)), [], `${label}: who to call stands there at once`);
  // Looked at again, it stands still.
  await page.waitForTimeout(4000); await page.evaluate(() => { moved.length = 0; }); await page.reload(); await page.waitForTimeout(1500); assert.deepEqual(await came(), [], `${label}: a chat that is opened again does not play it again`);
  assert.deepEqual(errors, []); await context.close();
  const still = await app.open({ ...options, reducedMotion: "reduce" }, { init, storage }); await still.say("what do I spend the most on?"); await still.page.waitForFunction(() => document.querySelector(".money-row")); await still.page.waitForTimeout(300);
  assert.deepEqual(await still.page.evaluate(() => moved.map(({ what }) => what)), [], `${label}: less motion`); await still.context.close();
}
await app.close(); console.log("CARD-ARRIVE-1 proof passed");
