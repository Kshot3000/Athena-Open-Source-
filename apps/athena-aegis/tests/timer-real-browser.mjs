// node tests/timer-real-browser.mjs [folder for pictures]
// TIMER-REAL-1 and KITCHEN-REAL-1 in the page, on a PC and a phone: the oven, two timers, a different alarm for one day, and short questions beside the stove.
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const NOW = new Date(2027, 0, 5, 10, 5), RECIPE = "# Crepes\n\nServes 4\n\n## Ingredients\n- 2 cups flour\n- 2 tablespoons sugar\n- 1 tablespoon baking powder\n- 2 eggs\n- 1 1/2 cups milk\n\n## Instructions\n1. Whisk the dry things.\n2. Beat the eggs with the milk.\n3. Pour it together. Let it rest for 10 minutes.\n4. Cook for 2 minutes on each side.";
const TALKS = {
  timers: [["i put a pizza in the oven, tell me in 12 minutes", /pizza timer is set: 12 minutes, until 10:17 am/], ["set a 20 min timer and a 45 min timer", /45 minutes, until 10:50 am/], ["which one goes off first", /^The pizza timer, in 12 minutes.*the 20 minute timer/], ["cancel the 20 minute one", /Cancelled/], ["did my tea timer go off", /no tea timer set/]],
  alarms: [["set my alarm for 7:15 on weekdays", /Every weekday at 7:15 am/], ["set my alarm an hour earlier tomorrow", /tomorrow at 6:15 am/], ["what alarms do i have", /tomorrow at 6:15 am[\s\S]*not tomorrow/], ["what time should i set my alarm to get 8 hours of sleep if i go to bed at 11", /For 7:00 am.*Shall I set it/]],
  stove: [["what temp should steak be for medium rare", /medium rare steak is about 130°F/], ["and pork chops", /145°F/], ["how long to bake a potato", /400°F/], ["in the microwave", /turn it over/], ["how long is chicken good in the fridge", /1 to 2 days/], ["can i freeze it", /for a year and pieces for 9 months/]],
  recipe: [["give me a recipe for crepes", /Whisk the dry things/], ["i only have 1 egg", /make half of it[\s\S]*1 cup flour/], ["in grams please", /240 g flour/], ["whats step 3", /^Step 3 of 4/], ["set a timer for the rest", /rest timer is set: 10 minutes/], ["whats next", /^Step 4 of 4/]],
};
const clock = `{const R=Date,off=${NOW.getTime()}-R.now();class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/timer-real", app = await launch(out, { answer: body => /recipe for crepes/i.test(JSON.stringify(body)) ? RECIPE : "From her model." });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone, reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } }); await page.waitForTimeout(1500);
  for (const [talk, lines] of Object.entries(TALKS)) {
    await page.evaluate(() => document.getElementById("new-chat").click()); await page.waitForFunction(() => !document.querySelector("#messages .message"));
    for (const [ask, form] of lines) {
      const before = await page.locator("#messages .message").count(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
      await page.waitForFunction(([count, source]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > count + 1 && new RegExp(source, "i").test(all.at(-1).textContent.replace(/\s+/g, " ").trim()); }, [before, form.source], { timeout: 15000 })
        .catch(async () => assert.fail(`${name}: ${ask}\n${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.innerText)}`));
    }
    await page.waitForTimeout(500);
    // The newest answer is in sight, above the timers that run (SCROLL-SETTLE-1).
    if (talk === "recipe") assert.ok(await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).getBoundingClientRect().bottom <= document.querySelector("#running-clocks").getBoundingClientRect().top + 1), `${name}: the last answer is hidden`);
    await page.screenshot({ path: join(out, `${name}-${talk}.png`) });
  }
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: timers, alarms and the stove as they are in real life`);
}));
await app.close();
