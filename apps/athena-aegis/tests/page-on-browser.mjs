// PAGE-ON-1 browser proof: short sentences over an open page, as whole talks in the real page.
// Usage: NODE_PATH=$(npm root -g) node tests/page-on-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/page-on", { answer: prompt => { asked.push(String(prompt)); return "Warm socks."; } });
async function talk(size, options) {
  const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, {});
  const say = async (text, answer) => {
    const before = await page.$$eval("#messages .message", all => all.length);
    await page.evaluate(text => { for (const each of document.querySelectorAll("dialog[open]")) if (!/flash|music|invoice|lessons/.test(each.id)) each.close(); const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
    await page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length === n + 2 && new RegExp(source, "is").test(all.at(-1).innerText.replace(/\s+/g, " ")); }, [before, answer.source], { timeout: 15000 }).catch(async () => { throw new Error(`${size}: “${text}” got “${await page.$$eval("#messages .message", all => all.at(-1)?.innerText)}”`); });
    // The chat keeps the owner's own words, not the sentence the tools read.
    assert.equal(await page.$$eval("#messages .message-user .message-content", all => all.at(-1).innerText.trim()), text, size);
  };
  const fresh = () => page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); document.getElementById("new-chat")?.click(); });
  await say("track my water", /Water is open/); await say("i drank 2 glasses", /2 glasses of water/); await say("one more", /3 glasses today/); await say("how many is that today", /3 glasses of water today/); await shot(`${size}-water`);
  await fresh(); await say("spin the wheel for dinner", /stopped at/); await say("pizza tacos sushi", /stopped at\s+(?:Pizza|Tacos|Sushi)/); await say("again", /stopped at/); await say("take off pizza", /off the wheel now/); await say("spin", /stopped at\s+(?:Tacos|Sushi)/); await shot(`${size}-wheel`);
  await fresh(); await say("whats on my family tree", /still empty/); await say("add my mom ana", /Ana is in your family tree now/);
  await fresh(); await say("show me a water molecule", /Water/); await say("what is the angle", /104\.5/);
  await fresh(); await say("set a timer for 12 minutes", /12 minutes/); await say("make that 2 minutes less", /10 minutes left/); await say("tell me when theres 1 minute left", /1 minute is left/); await say("how long now", /(?:10|9) minutes left/);
  await fresh(); await say("my rent is going up 8 percent from 1450", /./); await say("how much is that", /\$1,566.*\$116 more/); await say("per year", /\$1,392/); await say("i make 4200", /./); await say("can i afford it", /37%/); await shot(`${size}-rent`);
  await fresh(); await say("summarize my last meeting", /no meeting notes yet/); await say("score 10 for me", /Who is playing/);
  assert.deepEqual(errors, [], `${size}: no errors`); await page.context().close();
}
try { for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); } finally { await app.close(); }
console.log("page-on proof passed"); process.exit(0);
