// FAMILY-USE-4 browser proof: the app itself answers for the road, the plane and
// the frozen turkey, remembers the bird of the message before, sets a reminder
// for what just went on the calendar, and keeps the finished table one table.
// Usage: NODE_PATH=$(npm root -g) node tests/family-use-4-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [];
const TABLE = "Here are the dinners:\n\n| Day | Dinner |\n|---|---|\n| Monday | Lentil soup |\n| Tuesday | Pasta with tomatoes |\n| Wednesday | Bean chili |";
const app = await launch(process.argv[2] ?? "/tmp/family-use-4", { answer: prompt => { asked.push(prompt); return /dinners/.test(prompt.slice(-900)) ? TABLE : "I am here."; }, native: command => /^calendar_(?:links|events)$/.test(command) ? [] : null });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
await say("driving 300 miles tmrw to my sister, when should we leave to be there by 2"); assert.match(await lastReply(), /Leave at 8:45 AM/);
await say("gas is 3.29 and car does 28 mpg how much is that"); assert.match(await lastReply(), /\$35\.25/); await shot("gas");
await say("flight got cancelled what are my rights"); assert.match(await lastReply(), /Your money back/); await shot("flight");
await say("how long do i cook a 14 pound turkey"); assert.match(await lastReply(), /3¾ to 4¼ hours/);
await say("its still frozen!!"); assert.match(await lastReply(), /You can still save it.*6 to 8 hours/s); await shot("frozen");
await say("what time do i put it in if we eat at 5"); assert.match(await lastReply(), /12:15 PM.*still frozen when it goes in.*10:00 AM/s);
assert.equal(asked.length, 0);
await say("put mom flight arrives 3:40 pm tomorrow in calendar"); await page.waitForFunction(() => /on your calendar: /i.test([...document.querySelectorAll(".message")].at(-1)?.textContent ?? ""));
await say("remind me an hour before"); assert.match(await lastReply(), /2:40 PM.*flight/is); await shot("reminder");
// Her line for the model goes along, and is not on the screen.
await say("5 vegetarian dinners for the week as a table"); assert.match(asked.at(-1), /Every single dish is vegetarian/); assert.equal(await page.getByText("Every single dish").count(), 0);
await say("ok put that in a spreadsheet"); assert.match(await lastReply(), /“.*dinners.*” is in the Studio/i); assert.doesNotMatch(await lastReply(), /“Day”/); await page.keyboard.press("Escape");
const before = asked.length; await say("put that in a spreadsheet"); assert.match(await lastReply(), /“.*dinners.*” is in the Studio/i); assert.equal(asked.length, before); await shot("sheet");
await page.keyboard.press("Escape"); await say("play some christmas music"); await page.locator("#instruments[open]").waitFor(); await shot("carol");
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Two days before Christmas: every check passed.");
