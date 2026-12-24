// TIMER-WORDS-1 browser proof, in the real page with a stand-in model: short asks for a timer really start one, on a PC and a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/timer-words-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/timer-words", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
for (const [name, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]]) {
  const got = await app.open(options), { page, errors, shot } = got, answers = page.locator("#messages .message-athena");
  const told = async (words, reply, more = 1) => { const seen = await answers.count(); await got.say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length >= n, seen + more); assert.match(await got.lastReply(), reply, words); };
  const clocks = () => page.$$eval("#running-clocks:not([hidden]) .clock strong", all => all.map(node => node.textContent));
  await told("egg timer", /^How long should the egg timer run\?/); await told("6", /^Your egg timer is set: 6 minutes, until/);
  await told("timer 10", /^Your timer is set: 10 minutes, until/);
  await told("cancel all timers", /./); await page.waitForTimeout(300); assert.deepEqual(await clocks(), []);
  await told("timers for 18 minutes for the rice and 9 for the pasta", /^Your pasta timer is set: 9 minutes, until/, 2);
  await page.waitForTimeout(2500); assert.deepEqual((await clocks()).sort(), ["Pasta", "Rice"]); await shot(name);
  assert.deepEqual(asked, [], "her model was asked for none of it"); assert.deepEqual(errors, []); await page.close();
}
await app.close(); console.log("timer words proof passed");
