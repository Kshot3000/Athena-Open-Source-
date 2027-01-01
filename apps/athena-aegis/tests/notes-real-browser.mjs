// node tests/notes-real-browser.mjs [folder for pictures]
// NOTES-REAL-1 in the page, on a PC and a phone: notes as people really use them.
import assert from "node:assert/strict";
import { join } from "node:path";
import { NOW, notesStore } from "./kept-notes.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const TALKS = {
  lines: [["start a note called packing tips", /I started the note “Packing tips”/], ["roll shirts instead of folding", /It says now/], ["and put socks in the shoes", /Put socks in the shoes/], ["done", /^All right\. It says/], ["read me packing tips", /^“Packing tips: roll shirts/]],
  changed: [["whats the gate code again", /4411/], ["they changed it, its 5522 now", /Shall I change it to “The gate code is 5522”\?/], ["yes", /^Changed/], ["oops undo that", /It says again: “The gate code is 4411”/], ["what did the mechanic say", /480/], ["he came down to 420", /Shall I change it/], ["no", /stays as it is/]],
  asked: [["when does maya fly", /^“Maya flies to Lisbon on March 14\.”/], ["what day is that", /is a Sunday/], ["remind me a week before", /March 7/], ["whats the living room color", /Sea Salt/], ["what store was it", /^The note doesn't say/]],
  days: [["what have i written down in the last two weeks", /^6 notes in the last two weeks/], ["which of those are about the brakes", /mechanic/], ["whats that book i wanted to read", /Overstory/], ["i finished it, take it off", /^Forgotten\. Book/], ["put my gift ideas on a list", /headlamp/]],
};
const clock = `{const R=Date,off=${NOW.getTime()}-R.now();class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/notes-real", app = await launch(out, { answer: () => "From her model." });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone, reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on", ...notesStore() } }); await page.waitForTimeout(1500);
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  for (const [talk, lines] of Object.entries(TALKS)) {
    await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); await page.waitForFunction(() => !document.querySelector("#messages .message"));
    for (const [ask, form] of lines) {
      await shut(); const before = await page.locator("#messages .message").count(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
      await page.waitForFunction(([count, source]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > count + 1 && new RegExp(source, "i").test(all.at(-1).innerText.trim()); }, [before, form.source], { timeout: 15000 })
        .catch(async () => assert.fail(`${name}: ${ask}\n${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.innerText)}`));
    }
    await shut(); await page.waitForTimeout(500); await page.screenshot({ path: join(out, `${name}-${talk}.png`) });
  }
  // What she kept stands in Memory, and is there after the app was opened again.
  await page.evaluate(() => document.getElementById("nav-memory")?.click()); await page.waitForSelector("#memory-list li"); await page.waitForTimeout(400); await page.screenshot({ path: join(out, `${name}-memory.png`) });
  const held = await page.evaluate(() => JSON.parse(localStorage.getItem("athena.memory.v1")).notes.map(note => note.text)); assert.ok(held.includes("Packing tips: roll shirts instead of folding. Put socks in the shoes.")); assert.ok(held.includes("The gate code is 4411.")); assert.ok(!held.some(text => /Overstory/.test(text)));
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: notes as they are in real life`);
}));
await app.close();
