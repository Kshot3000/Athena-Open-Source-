// WORLD-TALK-1 browser proof: what is said about the thing on the globe is answered from it, in World and, once
// World is closed, in the chat; the small model is asked only for what nobody else knows.
// Usage: NODE_PATH=$(npm root -g) node tests/world-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
// A large window is slow to draw in software: on the PC the long part runs on the list, without the 3D globe.
// Every source is a stand-in (small-world.mjs). Drawn in software, so this says nothing about speed.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { WORLD_ON, smallWorld } from "./small-world.mjs";

const world = smallWorld(), asked = [];
const open = args => launch(process.argv[2] ?? "/tmp/world-talk", { native: (command, args) => world.native(command, args), answer: prompt => { asked.push(String(prompt)); return "MODEL"; }, args });
const SOFT = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], FLAT = ["--disable-3d-apis"];
async function talk(app, size, options, { short = false, flat = false } = {}) {
  const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: WORLD_ON });
  const words = () => page.$eval("#world [data-w=caption]", node => node.textContent), card = () => page.$eval("#world [data-w=card]", node => node.hidden ? "" : node.querySelector("h2").textContent);
  /** Types into World's own field and waits for the words. */
  const say = async (text, answer) => { await page.fill("#world-input", text); await page.press("#world-input", "Enter"); await page.waitForFunction(source => new RegExp(source).test(document.querySelector("#world [data-w=caption]").textContent), answer.source, { timeout: 20_000 }).catch(async () => assert.fail(`${size}: ${text} gave: ${await words()}`)); };
  await page.evaluate(() => document.getElementById("nav-world").click()); await page.waitForSelector(flat ? "#world-input" : "#world .w-globe canvas");
  await say("take me to paris", /^This is Paris, France/); await say("how far is that from here", /^Paris is about 4,150 miles, or 6,650 kilometres, from Chicago/); if (!flat) await shot(`${size}-far`);
  if (short) { await say("show me the earthquakes", /^USGS lists 4 earthquakes/); await say("any big ones today", /^Yes, one of magnitude 6 or more/); await page.waitForTimeout(400); await shot(`${size}-big-ones`); assert.deepEqual(errors, []); return page.context().close(); }
  await say("whats the capital", /capital of France is Paris/); await say("what is there to see", /Louvre and Notre-Dame/); await say("show me the eiffel tower", /^This is the Eiffel Tower/); await say("how tall is it", /330 metres high, finished in 1889\. That is from Wikipedia/); await say("go back to paris", /^This is Paris/);
  await say("show me the earthquakes", /^USGS lists 4 earthquakes/); await say("any big ones today", /^Yes, one of magnitude 6 or more/); await page.waitForTimeout(400); if (!flat) await shot(`${size}-big-ones`);
  // On a phone a card takes the place of her words: here the words are the answer.
  assert.equal(await card(), size === "pc" ? "Magnitude 6.3, 82 km SSW of Kushiro, Japan" : ""); assert.ok(await page.isVisible("#world [data-w=caption]"));
  await say("was anyone hurt", /^I don't know\. USGS measures/); await say("what about in california", /within 500 kilometres of California/); await say("when was the last one", /^The newest is magnitude 2\.9/);
  await say("is it safe to travel to mexico", /^Mexico\. US travel advice: level 2/); await say("what about egypt", /^Egypt\. US travel advice/); await say("and japan", /^Japan\. US travel advice: level 1/); await say("which is safer", /^Japan: the US travel advice has it at level 1/);
  await say("show me planes over chicago", /kilometres of Chicago/); await say("what about over paris", /kilometres of Paris/); await say("how high is it", /^31,000 feet, or 9\.4 kilometres/); await say("turn them off", /^Turned off: Aircraft in view/);
  await say("where is the space station", flat ? /could not read the space station's orbit/ : /following the International Space Station/); await say("how fast is it going", /kilometres an hour/); await say("when can i see it", /from Chicago/);
  await say("only earthquakes", /^Only this is on now: Earthquakes/); assert.equal(await page.$eval("#world [data-w=layer-news] input", box => box.checked), false); await say("show everything", /live layers are on/); await say("where am i", /^This is Chicago/);
  await say("set a timer for 5 minutes", /timer is set: 5 minutes/); assert.deepEqual(asked, [], `${size}: none of it went to her model`);
  await say("who painted it", /^MODEL$/); assert.match(asked.join(), /looking at this on my World globe: Chicago/); asked.length = 0;
  // An opening that is talked over leaves no Back and Next behind.
  await say("whats going on in the world", /^Here is what's happening/); await say("what can you show me", /^Ask me for a place/); await page.waitForTimeout(600); assert.equal(await page.isVisible("#world [data-w=steer]"), false);
  await say("tell me more about the first one", /^Japan opens a new railway/); await say("where is that", /^That story is about Japan/); await say("next", /^France votes/); await shot(`${size}-story`);

  // ── World closed: the talk goes on in the chat ──
  await page.click("#world [data-w=close]"); await page.evaluate(() => document.getElementById("new-chat").click());
  const chat = async (text, answer, open) => { await page.evaluate(text => { const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text); await page.waitForFunction(source => new RegExp(source).test([...document.querySelectorAll("#messages .message")].at(-1)?.innerText.replace(/\s+/g, " ") ?? ""), answer.source, { timeout: 20_000 }).catch(async () => assert.fail(`${size} chat: ${text} gave: ${await page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1)?.innerText)}`)); await page.waitForTimeout(200); assert.equal(await page.$eval("#world", dialog => dialog.open), open, `${size} chat: ${text}`); };
  const close = () => page.evaluate(() => document.querySelector("#world").close());
  await chat("show me the earthquakes", /USGS lists 4 earthquakes/, true); await close();
  await chat("any big ones today", /Yes, one of magnitude 6 or more/, false); await chat("was anyone hurt", /I don't know\. USGS measures/, false); await chat("how far is that from here", /miles, or .* from Chicago/, false); await shot(`${size}-chat`);
  await chat("show me on the globe", /82 kilometres south-southwest of Kushiro/, true); assert.equal(await words(), "82 kilometres south-southwest of Kushiro, Japan."); await close(); assert.deepEqual(asked, []);
  await chat("tell me a joke about cheese", /./, false); assert.ok(!/globe/.test(asked.join())); asked.length = 0;
  assert.deepEqual(errors, [], `${size}: no errors`); await page.context().close();
}
if (process.env.ONLY !== "pc") { const app = await open(SOFT); try { await talk(app, "phone", PHONE); } finally { await app.close(); } }
if (process.env.ONLY !== "phone") {
  const app = await open(SOFT); try { await talk(app, "pc", DESKTOP, { short: true }); } finally { await app.close(); }
  const list = await open(FLAT); try { await talk(list, "pc", DESKTOP, { flat: true }); } finally { await list.close(); }
}
console.log("world-talk proof passed"); process.exit(0);
