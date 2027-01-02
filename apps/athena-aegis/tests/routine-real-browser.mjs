// ROUTINE-REAL-1 browser proof: a routine made in three short sentences, moved,
// paused, asked about, made into two and taken back, all by saying so, on a PC
// and on a phone; and sentences for other tools beside it go to those tools.
// Usage: NODE_PATH=$(npm root -g) node tests/routine-real-browser.mjs [folder]
import assert from "node:assert/strict";
import * as F from "./now-fixtures.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

// Saturday, January 2 2027, 06:58. The page can move its clock on.
const clock = "{const Real=Date;let shift=new Real(2027,0,2,6,58).getTime()-Real.now();globalThis.skip=ms=>{shift+=ms;};globalThis.Date=class extends Real{constructor(...a){super(...(a.length?a:[Real.now()+shift]));}static now(){return Real.now()+shift;}};}";
const app = await launch(process.argv[2] ?? "/tmp/routine-real", { answer: () => "ASKED HER MODEL", native: (command, args) => {
  const found = { place: F.place, weather: F.weather() }[command === "athena_live_feed" ? args?.feed ?? args?.kind : ""]; if (found) return { text: typeof found === "string" ? found : JSON.stringify(found), fetched_at: Date.now(), stale: false, note: "" }; throw new Error("Not in this stand-in");
} });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { context, page, errors, shot } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off" } });
    const last = () => page.$$eval("#messages .message-athena .message-content", nodes => nodes.at(-1)?.textContent.replace(/\s+/g, " ").trim() ?? "");
    const ask = async (words, want) => { const count = await page.locator("#messages .message").count(); await page.evaluate(words => { const box = document.querySelector("#prompt"); box.value = words; box.form.requestSubmit(); }, words); await page.waitForFunction(count => document.querySelectorAll("#messages .message").length >= count + 2, count, { timeout: 15_000 }); await page.waitForTimeout(250); const reply = await last(); assert.match(reply, want, `${size}: ${words}`); return reply; };
    const fresh = async () => { await page.evaluate(() => { for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close(); document.getElementById("new-chat").click(); }); await page.waitForTimeout(200); }, kept = () => page.evaluate(() => JSON.parse(localStorage["athena.routines.v1"] ?? "{\"routines\":[]}").routines);

    await ask("set up a morning routine", /^Gladly\. What should I tell you every morning\?/); await ask("a joke and my calendar", /^A joke and your calendar, every morning\. At what time\?/); assert.equal((await kept()).length, 0, "nothing is kept before the time is known");
    await ask("at 7", /^Every day at 7:00 am I will do this by myself: a joke and your calendar/); await ask("half an hour later", /every day at 7:30 am/); await ask("when is the next one", /^Today at 7:30 am/); await ask("on weekends at 9", /every weekday at 7:30 am.*every Saturday and Sunday at 9:00 am/); await shot(`${size}-two`);
    assert.equal((await kept()).length, 2); await ask("undo", /^As it was/); assert.equal((await kept()).length, 1); await ask("did it run today", /^Not yet today/);

    // It comes, and she knows that it did.
    await page.evaluate(() => skip(33 * 60_000)); await page.waitForFunction(() => JSON.parse(localStorage["athena.routines.v1"]).routines[0].ran, null, { timeout: 60_000 }); await page.waitForTimeout(3000); await fresh(); await ask("did my routine run today", /^Yes\. I did it today at 7:3\d am: a joke and your calendar/); await shot(`${size}-ran`);

    await fresh(); await ask("every friday at 5 remind me to take out the trash", /^Every Friday at 5:00 pm I will remind you/); await ask("what are my routines", /take out the trash/); await ask("pause them until monday", /Monday/); await ask("turn them all back on", /comes again|on again|back on|as before/i); await ask("cancel the trash one", /^Cancelled/); assert.equal((await kept()).length, 1);
    await fresh(); await ask("every night at 9 back up my photos", /^By myself I only tell you things.*Should I remind you instead, every day at 9:00 pm: back up my photos\?/); await shot(`${size}-honest`); assert.equal((await kept()).length, 1, "offered, not kept"); await ask("yes", /^Every day at 9:00 pm I will remind you: back up my photos/); await ask("run it now", /^Then you read and hear: “Back up my photos”/);

    // Beside it, the other tools still get what is theirs.
    await ask("add milk to my shopping list", /milk/i); await ask("set a timer for 9 minutes", /9 minutes/i); await ask("cancel it", /timer|9 minutes/i); assert.equal((await kept()).length, 2, "the timer was meant"); await ask("what time is it", /\b7:\d\d/);
    assert.deepEqual(await tooWide(page, "#messages"), []); assert.deepEqual(errors, []); await context.close(); console.log(`${size}: made, moved, asked about, paused and ended by talking`);
  }));
} finally { await app.close(); }
