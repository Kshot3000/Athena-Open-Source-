// HOUSE-CARD-1, on a PC, a phone and a small one: what stands how in the home, and where the wheel stopped.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong] node tests/house-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { homeThings } from "./fixtures/home.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const things = homeThings(), status = { linked: true, address: "http://homeassistant.local:8123/", at_home: true }, AFTER = { lock: "locked", open: "open", close: "closed", on: "on", off: "off" };
const native = (command, { ids = [], action, value } = {}) => {
  if (command === "home_status") return status; if (command === "home_things") return structuredClone(things);
  if (command === "home_do") { for (const thing of things) if (ids.includes(thing.id)) Object.assign(thing, action === "level" ? { level: value, state: "on" } : action === "target" ? { target: value } : { state: AFTER[action] ?? thing.state }); return null; }
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/house-answer", { native }), only = process.env.ONLY?.split(",");
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off" } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  const ask = async (words, until) => {
    await say(words); await page.waitForFunction(until => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.includes(until), until, { timeout: 15000 }); await page.waitForTimeout(500);
    return page.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(each => each.querySelector('[data-wheel="close"],[data-home="close"]')?.click()); const node = [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1); return { text: node.textContent.trim(), card: Boolean(node.querySelector(".house-card")), rows: [...node.querySelectorAll(".house-row")].map(row => [row.dataset.tone, [...row.querySelectorAll("i")].map(each => each.className.slice(6)).join("+")]) }; });
  };
  let got = await ask("turn on the bedroom light", "Bedroom light is on."); assert.deepEqual(got, { text: "Bedroom light is on.", card: true, rows: [["on", "light+lit"]] });
  got = await ask("turn off the bedroom light", "Bedroom light is off."); assert.deepEqual(got.rows, [["off", "light"]]);
  got = await ask("set the sofa lamp to 40%", "Sofa lamp is at 40%."); assert.deepEqual(got.rows, [["on", "light+lit"]]); await shot(`${label}-lamps`);
  got = await ask("what is the temperature in the house", "Main thermostat"); assert.equal(got.rows.length, 2); got = await ask("is the front door locked", "Front door is locked."); assert.deepEqual(got.rows, [["on", "lock"]]); await shot(`${label}-rooms`);
  got = await ask("close the living room blinds", "Living room blinds"); assert.equal(got.rows[0][1], "cover+blind"); got = await ask("is the kitchen window open", "Kitchen window is open."); assert.deepEqual(got.rows, [["on", "windowopen"]]); await shot(`${label}-doors`);
  got = await ask("spin the wheel: pizza, tacos or sushi", "The wheel stopped at"); assert.match(got.text, /^The wheel stopped at (?:Pizza|Tacos|Sushi)\.$/i); assert.ok(got.card); assert.ok(await page.locator(".wheel-thing").count(), `${label}: what it chose has a picture`); await page.keyboard.press("Escape"); await page.waitForFunction(() => !document.querySelector("dialog[open]")); await page.waitForTimeout(600); await shot(`${label}-wheel`);
  assert.ok(await page.evaluate(() => document.querySelector(".wheel-card").getBoundingClientRect().bottom <= document.querySelector("#composer").getBoundingClientRect().top), `${label}: back in the chat the whole card is in sight`);
  assert.deepEqual(await tooWide(page, ".message-content,.house-card,.house-row,.house-words"), [], `${label}: nothing is wider than the page`); assert.deepEqual(errors, []); await context.close();
}
await app.close(); console.log("HOUSE-CARD-1 proof passed");
