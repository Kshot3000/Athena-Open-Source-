// node tests/times-real-browser.mjs [folder for pictures]
// TIMES-REAL-1 in the page, on a PC and a phone: reminders and entries told the way people tell them, what is put right afterwards, and both pages.
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const NOW = new Date(2027, 0, 5, 10, 5), TALKS = {
  reminders: [["remind me this friday at 2 to call the school", /Friday[\s\S]*2:00 pm/], ["trash day is every thursday, remind me the night before", /every Wednesday at 8:00 pm/], ["remind me to take my medicine at 8 for the next 5 days", /8:00 am/], ["remind me on the 15th and the 30th to pay rent", /January 30/], ["remind me every month on the second tuesday for book club", /second Tuesday of every month/]],
  calendar: [["add yoga every monday at 6pm", /every Monday/], ["yoga is on tuesday next week", /Tuesday/], ["what days is yoga", /Yoga, every Monday from 6 pm/], ["i work monday to friday 9 to 5, add it to my calendar", /every weekday/], ["when is my next day off", /On Saturday/]],
  trip: [["add a trip to Denver from march 5 to march 9", /March 9/], ["make it one day longer", /March 10/], ["when do we get back", /Trip to Denver ends on Wednesday, March 10/], ["show me march 2027 on my calendar", /Trip to Denver/], ["add dentist friday at 2", /Friday/], ["can we do it at 1 instead", /1 pm/], ["its in room 12", /room 12/i]],
};
const clock = `{const R=Date,off=${NOW.getTime()}-R.now();class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/times-real", app = await launch(out, { answer: () => "From her model." });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone, reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } }); await page.waitForTimeout(1500);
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
  for (const [ask, file, parts] of [["open my reminders", "page-reminders", ["call the school", "trash day is tomorrow", "take my medicine", "book club"]], ["open my calendar to march 5", "page-calendar", ["Trip to Denver"]]]) {
    await shut(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter"); await page.waitForTimeout(1500); await page.screenshot({ path: join(out, `${name}-${file}.png`) });
    const shown = await page.evaluate(() => [...document.querySelectorAll("dialog[open]")].map(open => open.innerText).join("\n")); for (const part of parts) assert.ok(shown.toLowerCase().includes(part.toLowerCase()), `${name}: ${ask}: ${part}\n${shown.slice(0, 1500)}`);
  }
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: reminders and the calendar as they are in real life`);
}));
await app.close();
