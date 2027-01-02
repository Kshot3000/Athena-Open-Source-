// ERRAND-TALK-1 browser proof: a budget line by line, a party, the car, a landlord, a trip, as whole talks in the real page.
// Usage: NODE_PATH=$(npm root -g) node tests/errand-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/errand-talk", { answer: prompt => { asked.push(String(prompt)); return "Warm socks."; } });
async function talk(size, options) {
  const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, {});
  const say = async (text, answer) => {
    const before = await page.$$eval("#messages .message", all => all.length);
    await page.evaluate(text => { for (const each of document.querySelectorAll("dialog[open]")) if (!/flash|music|invoice|lessons/.test(each.id)) each.close(); const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
    await page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length === n + 2 && new RegExp(source, "is").test(all.at(-1).innerText); }, [before, answer.source], { timeout: 15000 }).catch(async () => { throw new Error(`${size}: “${text}” got “${await page.$$eval("#messages .message", all => all.at(-1)?.innerText)}”`); });
    // The chat keeps the owner's own words, not the sentence the tools read.
    assert.equal(await page.$$eval("#messages .message-user .message-content", all => all.at(-1).innerText.trim()), text, size);
  };
  const fresh = () => page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); document.getElementById("new-chat")?.click(); });
  // A month's money, line by line.
  await say("can you help me with my budget", /what comes in/); await say("i make 3200 a month", /\$3,200 a month comes in/); await say("rent is 1100", /\$2,100\s+is left/); await say("car is 340", /\$1,760\s+is left/); await say("food is about 500", /\$1,260\s+is left/); await say("whats left", /\$1,260\s+is left.*\$500 for food/); await say("put 400 a month in savings how long till 5000", /13 months/); await shot(`${size}-budget`); await say("make a chart of it", /pie chart/); await shot(`${size}-chart`);
  // A party: nobody says a comma.
  await fresh(); await say("make a guest list with jake emma tyler and ava", /jake, emma, tyler and ava/); await say("how many is that", /4 things/); await say("cross off tyler he cant come", /Done: Tyler/); await say("im planning my sons birthday party on saturday at 2", /.{10}/); await say("now make an invitation", /Here it is, with what you told me/); await shot(`${size}-invitation`); await say("make a list of milk eggs bread balloons cups and plates", /milk, eggs, bread, balloons, cups and plates/);
  // The car.
  await fresh(); await say("when did i last change the oil", /isn't written down here/); await say("i changed the oil today at 84500 miles", /Shall I remember that/); await say("yes", /I will remember that/); await say("when is the next one", /89,500 to 92,000 miles/); await say("remind me in 3 months", /Change the oil/);
  await say("its parked at joes bar on 5th", /Shall I remember that/); await say("where did i park", /joes bar on 5th/i); await shot(`${size}-car`);
  // The heater, a trip, an interview.
  await fresh(); await say("my landlord wont fix the heater", /heat/); await say("write him a letter", /Dear \[landlord's name\].*heater/);
  await fresh(); await say("were driving to denver tomorrow", /.{10}/); await say("how far is it", /Denver/);
  await fresh(); await say("i have a job interview on tuesday at 9", /on your calendar/); await say("what should i wear", /.{10}/); await say("remind me the night before", /Job interview/); await shot(`${size}-interview`);
  // Spanish on cards.
  await fresh(); await say("translate where is the bathroom to spanish", /baño/); await say("how do i say thank you", /Gracias/); await say("make flash cards with those", /2 cards/); await shot(`${size}-cards`);
  assert.deepEqual(errors, [], `${size}: no errors`); await page.context().close();
}
try { for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); } finally { await app.close(); }
console.log("errand-talk proof passed"); process.exit(0);
