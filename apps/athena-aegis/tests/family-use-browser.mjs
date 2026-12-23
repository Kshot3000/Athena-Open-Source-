// FAMILY-USE-1 browser proof: what a family typed on the test PC. Distances
// and food without her model, "actually it's Friday", "delete the dentist",
// "delete that one", and "make it shorter and save it as word" in one go.
// Usage: NODE_PATH=$(npm root -g) node tests/family-use-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const letter = "I have not set any reminder for you.\nHere is the letter:\n\nDear Ms. Smith,\n\nMy son Tom is sick with the flu and stays home until Friday. Please send his homework with his sister.\n\nKind regards,\n[your name]";
const asked = [], answers = [letter, "Dear Ms. Smith,\n\nTom has the flu and stays home until Friday.\n\nKind regards,\n[your name]"];
const app = await launch(process.argv[2] ?? "/tmp/family-use", { answer: prompt => { asked.push(prompt); return answers.shift() ?? "Fine."; }, native: command => /^calendar_(?:links|events)$/.test(command) ? [] : null });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
const kept = name => page.evaluate(name => JSON.parse(Object.entries(localStorage).find(([key]) => key.includes(name))?.[1] ?? "null"), name);
const told = async words => { for (let tries = 60; tries--; await page.waitForTimeout(100)) if (words.test(await lastReply())) return; assert.match(await lastReply(), words); };

await say("how far is denver from chicago"); assert.match(await lastReply(), /roughly 1,000 to 1,200 miles/); await shot("distance");
await say("chicken was in the fridge 5 days raw still ok?"); assert.match(await lastReply(), /Throw it away\./); await shot("chicken");

await say("put dentist thursday 3pm in my calendar"); await told(/It is on your calendar: Dentist/);
const first = new Date((await kept("calendar")).events[0].start); assert.equal(first.getDay(), 4);
await say("actually its friday"); await told(/Changed\. It is on your calendar: Dentist/); await shot("friday");
const second = new Date((await kept("calendar")).events[0].start); assert.equal(second.getDay(), 5); assert.equal(second.getHours(), 15);
await say("how do you spell necessary"); await say("delete the dentist"); await told(/Should I remove this\?/); await shot("dentist");
await page.getByRole("button", { name: "Remove it" }).click(); await page.waitForFunction(() => !JSON.parse(Object.entries(localStorage).find(([key]) => key.includes("calendar"))[1]).events.length);
await page.keyboard.press("Escape");

await say("remind me to call mom at 11:30 pm"); await say("what reminders do i have"); await say("delete that one"); await told(/Cancelled\./);
assert.equal(asked.length, 0, "nothing so far needed her model");

await say("write a letter to my sons teacher, hes sick with the flu until friday"); await told(/Ms\. Smith/);
assert.doesNotMatch(await page.locator("#messages").textContent(), /I have not set any reminder/); await shot("letter");
await say("make it shorter and save it as word"); await page.locator("#studio[open]").waitFor();
assert.match(await page.locator("#studio").textContent(), /Save as Word/); assert.match(await page.locator("#studio").innerHTML(), /Tom has the flu/); await shot("word");
assert.equal(asked.length, 2); assert.doesNotMatch(JSON.stringify(asked[1]), /save it as word/);
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Family use: every check passed.");
