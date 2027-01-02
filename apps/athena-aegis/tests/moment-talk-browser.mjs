// MOMENT-TALK-1 browser proof: what is said a moment later, over many tools, as whole talks in the real page.
// Usage: NODE_PATH=$(npm root -g) node tests/moment-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/moment-talk", { answer: prompt => { asked.push(String(prompt)); return "About six, I would say."; } });
async function talk(size, options) {
  const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, {});
  const say = async (text, answer) => {
    const before = await page.$$eval("#messages .message", all => all.length);
    await page.evaluate(text => { const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
    await page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length > n + 1 && new RegExp(source, "is").test(all.at(-1).innerText); }, [before, answer.source], { timeout: 15000 }).catch(async () => { throw new Error(`${size}: “${text}” was answered with: ${await page.$$eval("#messages .message", all => all.at(-1)?.innerText.slice(0, 300))}`); });
    // The chat keeps the owner's own words, not the sentence the tools read.
    assert.equal(await page.$$eval("#messages .message-user .message-content", all => all.at(-1).innerText.trim()), text, size);
  };
  await say("remind me to call mom tomorrow", /9:00 am/); await say("what time", /Tomorrow at 9:00 am: Call mom/); await say("7", /7:00 am/); await say("actually make it the evening", /7:00 pm/); await shot(`${size}-reminder`);
  await say("set an alarm for 6 30 every weekday", /6:30 am/); await say("set a timer for 10 minutes", /10 minutes/); await say("add 5", /15 minutes left/); await say("cancel the timer", /Cancelled/);
  await say("add eggs to the list", /I put eggs/); await say("how many do i need", /About six/); await say("put cheese instead", /changed eggs to cheese/); await say("read me the list", /1 thing.*Cheese/); await shot(`${size}-list`);
  await say("lunch with sarah thursday at noon", /12 pm to 1 pm/); await say("where should we go", /About six/); await say("add the address 45 main street", /at 45 main street/); await say("move it an hour later", /1 pm to 2 pm/); await say("cancel it", /off your calendar/); await shot(`${size}-calendar`);
  await say("i weigh 180 today", /180 pounds/); await say("log 179 for today instead", /Changed to 179/); await say("i took my pills", /you took your pills/); await say("did i take them yesterday", /did not tell me/); await say("remind me again tonight", /Take my pills/);
  await say("set a budget of 300 a week", /\$300 a week/); await say("i spent 40 on gas", /\$260/); await say("whats left", /\$260 left/); await shot(`${size}-track`);
  await say("whats 15 percent of 80", /12/); await say("add that to 80", /92/); await say("which planet is the biggest", /Jupiter/); await say("how far is it", /Jupiter is about/); if (size === "pc") { await say("make the text bigger", /115%/); await say("go back", /100%/); }
  await say("when is moms birthday", /not told me/); await say("its may 3", /birthday is May 3/);
  await say("how do i make pancakes", /Ingredients/); await say("double it", /twice the amounts/);
  await shot(`${size}-words`);
  assert.deepEqual(errors, [], `${size}: no errors`); await page.context().close();
}
try { for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); assert.ok(asked.every(one => /how many do i need|where should we go/.test(one)), `her brain was asked two things alone: ${asked.map(one => one.slice(-80)).join(" | ")}`); } finally { await app.close(); }
console.log("moment-talk proof passed"); process.exit(0);
