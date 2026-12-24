// CLOCKS-1 browser proof, in the real page with a stand-in model: a timer runs down above the Ask bar, is paused and goes on
// by a press or by words, and rings when its time is up. The stopwatch, the next reminder, and "be quiet".
// Usage: NODE_PATH=$(npm root -g) [SHARP=1] node tests/clocks-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/clocks", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
// The page's own clock starts on a Wednesday, half past eleven in the morning, and can be put forward.
const init = () => {
  const Real = Date, began = Real.now(), base = new Real(2026, 11, 23, 11, 30).getTime(); globalThis.ahead = 0;
  globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(base + globalThis.ahead + Real.now() - began); } static now() { return base + globalThis.ahead + Real.now() - began; } };
  // The bell is the only sound here with this pitch.
  globalThis.bells = 0; const set = AudioParam.prototype.setValueAtTime; AudioParam.prototype.setValueAtTime = function (value, ...rest) { if (Math.abs(value - 880 * 2.76) < 1) globalThis.bells++; return set.call(this, value, ...rest); };
};
const sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {}, PC = { viewport: { width: 1396, height: 889 } };
async function room(options, more) {
  const got = await app.open({ ...options, ...sharp }, { init, ...more }), { page } = got;
  const told = async (words, reply) => { const seen = await page.locator("#messages .message-athena").count(); await got.say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, seen); if (reply) assert.match(await got.lastReply(), reply, words); };
  const clocks = () => page.$$eval("#running-clocks:not([hidden]) .clock", all => all.map(node => `${node.querySelector("strong").textContent} ${node.querySelector(".clock-time").textContent} ${node.dataset.state}`));
  const held = () => page.evaluate(() => (JSON.parse(localStorage.getItem("athena.reminders.v1") ?? "{}").reminders ?? []).map(r => r.text));
  const forward = ms => page.evaluate(by => { globalThis.ahead += by; }, ms), bells = () => page.evaluate(() => globalThis.bells);
  return { ...got, told, clocks, held, forward, bells };
}

{ // The window of a PC.
  const got = await room(PC), { page, errors, shot, told, clocks, held, forward, bells } = got;
  assert.equal(await page.isVisible("#running-clocks"), false, "nothing counts, so there is no row");
  await told("set a pasta timer for 10 minutes", /^Your pasta timer is set: 10 minutes, until 11:40 am\./);
  assert.match((await clocks()).join(), /^Pasta (?:10:00|9:5\d) runs$/); await shot("one");
  // By a press: it stands still, and is no longer among the reminders that ring.
  await page.getByRole("button", { name: "Pause", exact: true }).click(); const still = (await clocks())[0]; assert.match(still, /^Pasta 9:5\d held$/); assert.deepEqual(await held(), []);
  await forward(120_000); await page.waitForTimeout(400); assert.equal((await clocks())[0], still);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Go on", "the same button goes on");
  await told("how much time is left", /^Your pasta timer is paused, with 9 minutes and 5\d seconds left\.$/);
  await told("resume it", /^Your pasta timer goes on: 9 minutes and 5\d seconds, until 11:4\d am\.$/); assert.deepEqual(await held(), ["your pasta timer"]);
  await told("pause the pasta timer", /^Your pasta timer is paused, with 9 minutes/); await told("resume", /goes on/);
  await told("start a stopwatch", /^Go\. The stopwatch is running\.$/); await forward(74_000); await told("how long has it been", /^1 minute and 1[4-9] seconds so far\.$/); await told("lap", /^Lap 1: 1 minute and/);
  await told("set a timer for 25 minutes", /^Your timer is set: 25 minutes, until/); await page.waitForTimeout(500); assert.deepEqual((await clocks()).map(each => each.replace(/ \S+ /, " ")), ["Pasta runs", "Timer runs", "Stopwatch runs"]); await shot("three");
  await told("stop the stopwatch", /^Stopped at 1 minute and \d+ seconds\.\s*Lap 1:/); assert.match((await clocks())[2], /^Stopwatch 1:\d\d held$/);
  await page.getByRole("button", { name: "Put the stopwatch away" }).click(); assert.equal((await clocks()).length, 2);
  // It rings, again and again, until something is touched.
  assert.equal(await bells(), 0); await forward(9 * 60_000); await page.waitForFunction(() => /Pasta/.test(document.querySelector('.clock[data-state="done"]')?.textContent ?? ""), null, { timeout: 20_000 });
  assert.match((await clocks())[0], /^Pasta Done done$/); await page.waitForFunction(() => globalThis.bells >= 4, null, { timeout: 8000 }); await shot("rung");
  await page.keyboard.press("Shift"); const rang = await bells(); await page.waitForTimeout(4000); assert.equal(await bells(), rang, "a key ends it");
  assert.match(await got.lastReply(), /^Your pasta timer is done\.$/);
  // "Stop the timer" now is about the one that rang, and the other one runs on.
  await told("stop the timer", /^The timer is off\.$/); assert.deepEqual(await held(), ["your timer"]); assert.deepEqual((await clocks()).map(each => each.replace(/ \S+ /, " ")), ["Timer runs"]);
  await forward(17 * 60_000); await page.waitForSelector('.clock[data-state="done"]', { timeout: 20_000 }); await page.getByRole("button", { name: "OK", exact: true }).click(); assert.equal(await page.isVisible("#running-clocks"), false);
  await told("set a tea timer for 5 minutes"); await page.getByRole("button", { name: "Stop the timer" }).click(); assert.deepEqual(await held(), []); assert.equal(await page.isVisible("#running-clocks"), false);
  // Her model was not asked for any of this.
  assert.deepEqual(asked, []);
  // The next one, whether it comes once or every week.
  await told("remind me every sunday at 10 to water the plants"); await told("when is my next reminder", /^Your next reminder is .*Sunday.* at 10:00 am: water the plants\. It comes every Sunday at 10:00 am\.$/);
  await told("remind me tomorrow at 3pm to call the bank"); await told("what's my next reminder", /^Your next reminder is tomorrow at 3:00 pm: call the bank\.$/); await told("move it to 4", /tomorrow at 4:00 pm: call the bank/);
  await told("be quiet"); assert.deepEqual(asked, []);
  assert.deepEqual(errors, []); await page.close();
}
{ // A phone: the names and figures fit, and every button is large enough for a thumb.
  const { page, errors, shot, told } = await room(PHONE); await told("set a pasta timer for 10 minutes"); await told("set a timer for 2 hours"); await told("start a stopwatch");
  // The orb flies to its place in the Ask bar first.
  await page.waitForTimeout(2500); await shot("phone");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); for (const box of await page.$$eval(".clock button", all => all.map(node => node.getBoundingClientRect()).map(({ width, height }) => [width, height]))) assert.ok(box[0] >= 36 && box[1] >= 44, String(box));
  assert.deepEqual(errors, []); await page.close();
}
{ // In German the page says it in German, and the owner's own word stays.
  const { page, errors, told } = await room(PC, { storage: { "athena.language.v1": "de" } }); await told("set a pasta timer for 10 minutes", /^Dein Timer \(pasta\) läuft: 10 Minuten, bis 11:40 Uhr\. Du bekommst eine Mitteilung/); await told("start a stopwatch", /^Los\. Die Stoppuhr läuft\.$/);
  await page.waitForFunction(() => /Stoppuhr/.test(document.querySelector("#running-clocks").textContent)); assert.deepEqual(await page.$$eval("#running-clocks strong", all => all.map(node => node.textContent)), ["Pasta", "Stoppuhr"]);
  assert.deepEqual(await page.$$eval("#running-clocks button", all => all.map(node => node.getAttribute("aria-label"))), ["Pause", "Timer beenden", "Pause", "Stoppuhr schließen"]);
  assert.deepEqual(errors, []); await page.close();
}
await app.close(); console.log("clocks proof passed");
