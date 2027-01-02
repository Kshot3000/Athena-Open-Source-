// HOME-TALK-1 browser proof: a whole talk about the home in the chat, on a pretend home.
// Usage: NODE_PATH=$(npm root -g) node tests/home-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
// Linking, the page and the yes card: tests/home-browser.mjs. More sentences: tests/home-talk.test.mjs.
import assert from "node:assert/strict";
import { homeThings } from "./fixtures/home.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

let things = homeThings(), sent = []; const asked = [], STATES = { unlock: "unlocked", lock: "locked", open: "open", close: "closed" };
const app = await launch(process.argv[2] ?? "/tmp/home-talk", { answer: prompt => { asked.push(String(prompt)); return "Paris."; }, native: (command, { ids, action, value } = {}) => {
  if (command === "home_status") return { linked: true, address: "http://ha/", at_home: true }; if (command === "home_things") return structuredClone(things); if (command !== "home_do") throw new Error(`Not in this stand-in: ${command}`);
  sent.push([action, ...(value === null ? [] : [value]), ...ids].join(" ")); for (const thing of things) if (ids.includes(thing.id)) { if (action === "level") Object.assign(thing, { level: value, state: "on" }); else if (action === "target") thing.target = value; else if (action !== "color") thing.state = STATES[action] ?? action; } return null;
} });
async function talk(size, options) {
  things = homeThings(); sent = []; const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, {});
  const say = async (text, answer, does = "") => {
    const before = await page.$$eval("#messages .message", all => all.length), from = sent.length;
    await page.evaluate(text => { const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
    await page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length > n + 1 && new RegExp(source, "is").test(all.at(-1).innerText); }, [before, answer.source], { timeout: 15000 }).catch(async () => assert.fail(`${size}: ${text}: ${await page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1)?.innerText)}`));
    assert.equal(sent.slice(from).join("; "), does, `${size}: ${text}`);
  };
  await say("turn on the living room lights", /are\s+on/, "on light.sofa light.lr"); await say("a little brighter", /at 65%/, "level 65 light.sofa; level 100 light.lr"); await say("make it blue", /blue/, "color blue light.sofa light.lr");
  await say("what's the capital of France", /Paris/); await say("turn them off", /off/, "off light.sofa light.lr"); await say("turn them back on", /at 65%/, "level 65 light.sofa; level 100 light.lr");
  await say("did i lock the front door", /locked/); await say("it's too cold in here", /Shall I set it to 72/); await shot(`${size}-offer`); await say("yes please", /72 degrees/, "target 72 climate.main");
  await say("turn on the porch light", /no porch light/); await say("turn off the tv and the lights", /off/, "off light.sofa light.lr".replace(/^/, "off media_player.tv; ") + " light.bed"); await shot(`${size}-done`);
  await say("unlock the front door", /One moment/); await page.waitForSelector("#home[open]"); assert.match(await page.locator("#home").innerText(), /unlocks Front door/); assert.ok(!sent.some(each => /unlock/.test(each)), `${size}: a door waits for the yes`); await shot(`${size}-door`);
  assert.deepEqual(errors.filter(one => !/WebGL/.test(one)), [], `${size}: no errors`); await page.context().close();
}
try { for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); assert.ok(asked.every(one => /France/.test(one)), "her model was asked about France alone"); } finally { await app.close(); }
console.log("home-talk proof passed"); process.exit(0);
