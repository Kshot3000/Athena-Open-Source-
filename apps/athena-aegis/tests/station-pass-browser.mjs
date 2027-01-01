// STATION-PASS-1 browser proof: "when can I see the space station" is answered from its orbit, drawn in the Night sky,
// and the next sentences follow it. No model is asked, and the place never leaves the app.
// Usage: NODE_PATH=$(npm root -g) node tests/station-pass-browser.mjs [folder]   (ONLY=pc, phone, lost or asks)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PHONE, launch } from "./view-harness.mjs";

const START = Date.parse("2027-01-01T11:00:00Z"), orbit = readFileSync(new URL("./fixtures/station-orbit.csv", import.meta.url), "utf8"), requests = [];
const town = JSON.stringify({ results: [{ name: "Fresno", admin1: "California", country: "United States", country_code: "US", latitude: 36.75, longitude: -119.77, timezone: "America/Los_Angeles" }] });
let down = false;
const native = (command, { id, kind } = {}) => {
  if (command === "world_feed" && id === "stations") { if (down) throw new Error("Athena could not resolve that host."); return { text: orbit, fetched_at: START, stale: false, note: "" }; }
  if (command === "now_feed" && kind === "place") return { text: town, fetched_at: START, stale: false, note: "" };
  throw new Error("Not in this stand-in");
};
const clock = `{ const Real = Date, shift = ${START} - Real.now(); globalThis.Date = class extends Real { constructor(...all) { if (all.length) super(...all); else super(Real.now() + shift); } static now() { return Real.now() + shift; } }; }`;
const app = await launch(process.argv[2] ?? "/tmp/station-pass", { native, answer: (last, request) => { requests.push(request); return "A guess."; } }), want = name => !process.env.ONLY || process.env.ONLY === name;
const begin = async (device, zone, more = {}) => {
  const all = await app.open({ ...device, timezoneId: zone }, { init: clock, ...more }), { page, say } = all;
  const told = async pattern => { await page.waitForFunction(source => new RegExp(source).test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? ""), pattern.source, { timeout: 20_000 }).catch(async () => assert.fail(`${pattern} is not in: ${await all.lastReply()}`)); };
  const back = async () => { if (await page.locator("#sky[open]").count()) { await page.locator('[data-sky="close"]').click(); await page.waitForSelector("#sky", { state: "hidden" }); } };
  return { ...all, back, ask: async (text, pattern) => { await back(); await say(text); await told(pattern); } };
};
try {
  if (want("pc")) {
    const { page, ask, back, shot, errors, calls, context } = await begin({ viewport: { width: 1396, height: 889 } }, "Asia/Singapore", { storage: { "athena.now.place.v1": JSON.stringify({ name: "Singapore", region: "", country: "Singapore", code: "SG", lat: 1.29, lon: 103.85, zone: "Asia/Singapore", guess: false }) } });
    await ask("when can I see the space station", /You can next see the space station from Singapore tonight at 8:49/); await page.waitForTimeout(6000); await shot("pc-passing");
    assert.match(await page.locator('[data-sky="detail"]').innerText(), /Space station[\s\S]*Tonight at 8:49[\s\S]*Starts[\s\S]*Other times/);
    assert.match(await page.locator('[data-sky="labels"]').innerText(), /Space station/);
    await page.locator('.sky-passes button').nth(2).click(); await page.waitForTimeout(3500); await shot("pc-other");
    assert.match(await page.locator(".sky-where").innerText(), /Monday at 8:00/); await back(); await shot("pc-chat");
    await ask("where do I look", /look to the southwest/); await ask("and the one after that", /The one after that is tomorrow at 8:01/); await ask("how long will it be visible", /^For about 4 minutes/);
    await ask("remind me 15 minutes before", /7:46/); await page.waitForTimeout(300); await shot("pc-remind");
    assert.match(await page.evaluate(() => JSON.stringify(localStorage)), /see the space station at 8:01/);
    await ask("when does the ISS fly over Fresno", /from Fresno, California/); await ask("what about tomorrow", /Fresno, California/);
    await ask("is the space station visible tonight", /from Singapore tonight at 8:49/); await back();
    await page.evaluate(() => document.getElementById("nav-sky").click()); await page.locator('[data-sky="soon"]').click(); await page.waitForTimeout(800); await shot("pc-coming");
    await page.locator('[data-sky="events"] button').first().click(); await page.waitForSelector(".sky-facts"); await page.keyboard.press("Escape"); assert.equal(await page.locator('[data-sky="detail"]').isVisible(), false);
    await page.fill("#sky-find", "ISS"); await page.press("#sky-find", "Enter"); await page.waitForSelector(".sky-facts");
    for (const [command, args] of calls.filter(([command]) => command === "world_feed")) assert.deepEqual(args, { id: "stations" }, command);
    assert.deepEqual(requests, []); assert.deepEqual(errors, []); await context.close();
  }
  if (want("phone")) {
    const { page, ask, shot, errors, context } = await begin(PHONE, "Asia/Tokyo");
    await ask("when is the next ISS pass", /I took Tokyo, the city of your time zone/); await page.waitForTimeout(5000); await shot("phone-passing");
    await page.locator('[data-sky="detail"]').evaluate(node => { node.scrollTop = 400; }); await shot("phone-card");
    assert.deepEqual(requests, []); assert.deepEqual(errors, []); await context.close();
  }
  if (want("lost")) {
    down = true; const { page, ask, shot, context } = await begin({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, "America/Denver");
    await ask("when can I see the ISS", /I can't reach the internet right now/); await page.waitForSelector("text=Try again"); await shot("pc-lost");
    down = false; await page.locator('[data-sky="detail"] button', { hasText: "Try again" }).click(); await page.waitForSelector(".sky-facts"); await page.waitForTimeout(1500); await shot("pc-still");
    await ask("remind me when the space station passes over", /space station at 4:5\d/); await context.close();
  }
  if (want("asks")) {
    // The owner wants to be asked before anything comes from the internet: nothing is fetched until the button is pressed.
    const { page, ask, calls, lastReply, shot, context } = await begin({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, "Asia/Singapore", { storage: { "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "ask" }) } });
    await ask("remind me when the space station passes over", /Press Look it up there/); await shot("pc-asks"); assert.equal(calls.filter(([command]) => command === "world_feed").length, 0);
    await page.locator('[data-sky="detail"] button', { hasText: "Look it up" }).click(); await page.waitForSelector(".sky-facts"); assert.match(await lastReply(), /tonight at 8:49[\s\S]*No reminder is set yet/);
    await ask("remind me", /space station at 8:49/); await context.close();
  }
  console.log("station pass: ok");
} finally { await app.close(); }
