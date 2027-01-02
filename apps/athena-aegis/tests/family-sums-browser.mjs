// FAMILY-SUMS-1 and GREETINGS-1 browser proof: sums and greetings stand there
// without her model, a repeating reminder ends on its day, "cancel that" takes
// back what was just set, and a letter that isn't called one is still a letter.
// Usage: NODE_PATH=$(npm root -g) node tests/family-sums-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/family-sums", { answer: prompt => { asked.push(prompt); return "Dear landlord, the heater has been broken for three days."; }, native: command => /^calendar_(?:links|events)$/.test(command) ? [] : null });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
for (const [text, words, name] of [
  ["our flight is at 645 am how early do i set the alarm, airport is 50 min away", /3:10 AM/, "flight"], ["what time is it in manila", /Manila/, ""], ["when should i call them so its morning there", /Call at[^]*Manila/, "manila"],
  ["we spent 640 on gifts budget was 500 how much over in percent", /28% over/, ""], ["split rent 1850 between 3 but one has the big room", /\$694[^]*\$578/, "rent"], ["drank 3 glasses wine can i drive in 2 hours", /No, please don't/, "wine"],
  ["translate merry christmas grandma we miss you to spanish", /¡Feliz Navidad, abuela! ¡Te extrañamos mucho!/, "spanish"], ["n polish", /Wesołych Świąt, babciu!/, "polish"],
]) { await say(text); assert.match(await lastReply(), words, text); if (name) await shot(name); }

// Every day until a day, and taken back.
const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.routines.v1") ?? "{}").routines ?? []);
await say("remind me every day at 8 am to take my pill"); await say("only till sunday"); const [pill] = await kept();
assert.ok(pill.until, "it knows its last day"); assert.match(await lastReply(), /until|Sunday/i); await shot("till-sunday");
await say("cancel that"); assert.equal((await kept()).length, 0); await shot("cancelled");
await say("remind me to take amoxicillin twice a day for 10 days"); const [pills] = await kept(); assert.ok(pills?.until, "ten days, then it ends"); await shot("ten-days");
assert.equal(asked.length, 0, "none of this needs her model");

await say("write to my landlord heater broken 3 days, nice but serious"); await page.waitForFunction(() => /heater[^]*\[your name\]/i.test([...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent)); assert.equal(asked.length, 0, "a letter to the landlord stands at once"); await shot("letter");
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Family sums: every check passed.");
