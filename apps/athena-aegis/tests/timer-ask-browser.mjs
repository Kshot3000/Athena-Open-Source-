// TIMER-ASK-1 and MONEY-1 browser proof: she asks how long, "10" sets the timer,
// and money sums come at once, all without her model.
// Usage: NODE_PATH=$(npm root -g) node tests/timer-ask-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/timer-ask", { answer: prompt => { asked.push(prompt); return "Dry pasta takes 8 to 12 minutes."; }, native: () => null });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
const reminders = () => page.evaluate(() => JSON.parse(Object.entries(localStorage).find(([key]) => /reminder/i.test(key) && !/seen|told/i.test(key))?.[1] ?? "[]"));
await say("start a timer for the pasta"); assert.match(await lastReply(), /How long should the pasta timer run\?/);
await say("10"); assert.match(await lastReply(), /^Your pasta timer is set: 10 minutes/); assert.match(JSON.stringify(await reminders()), /pasta timer/); await shot("pasta");
await say("set a timer"); await say("never mind"); assert.match(await lastReply(), /All right, no timer\./);
// Something else instead of a time is answered as always.
await say("set a timer"); await say("how long does dry pasta take"); await page.waitForFunction(() => /8 to 12 minutes/.test(document.querySelector("#messages")?.textContent)); assert.equal(asked.length, 1);
await say("how much should i tip on 64.50"); assert.match(await lastReply(), /20% is \$12\.90, \$77\.40 in all/);
await say("i owe 4200 on a credit card at 24% how long if i pay 150 a month"); assert.match(await lastReply(), /About 42 months.*\$2,019 in interest/); await shot("money");
assert.equal(asked.length, 1); assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Timers without a time: every check passed.");
