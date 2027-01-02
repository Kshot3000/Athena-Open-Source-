// CARRY-ON-1 browser proof: what an answer leads to, as whole talks in the real page.
// Usage: NODE_PATH=$(npm root -g) node tests/carry-on-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/carry-on", { answer: prompt => { asked.push(String(prompt)); return "Warm socks."; } });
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
  // A trip and its gas.
  await say("how far is chicago from st louis", /280 to 340 miles/); await say("how much is gas for that", /miles does yours go on a gallon/); await say("my car gets 28 miles a gallon", /gallons/); await say("gas is 3.10", /\$31\.00 to \$37\.64/); await say("and back", /\$62\.00 to \$75\.29/); await say("split it between 3 people", /\$20\.67 to \$25\.10/); await shot(`${size}-gas`);
  // Fractions.
  await fresh(); await say("whats 1/2 plus 1/3", /5\/6/); await say("give him a practice problem", /1\/4 \+ 1\/3/); await say("he says 2/7", /Not yet/); await say("he says 7/12", /Right!/); await say("another one", /1\/2 \+ 1\/5/); await say("thats too hard", /an easier one/); await shot(`${size}-fractions`);
  // Days.
  await fresh(); await say("remind me to run monday wednesday and friday at 6", /Every Monday, Wednesday and Friday at 6:00 pm/); await say("remind me to call mom monday and dad tuesday", /Monday.*call mom.*Tuesday.*call dad/); await say("wake me at 630", /6:30 am/); await say("only on weekdays", /Every weekday at 6:30 am/); await shot(`${size}-days`);
  await fresh(); await say("how much ibuprofen can i take", /200 mg/); await say("i took 2 at noon", /4 PM/); await say("remind me then", /4:00 pm.*ibuprofen/); await shot(`${size}-dose`);
  await fresh(); await say("i ran 1 mile today in 12 minutes", /Shall I write down/); await say("what pace is that", /12:00\s+a mile/); await say("i ran 1 mile today in 12 minutes", /Shall I write down/); await say("yes", /Written down/); await say("add call the electric company", /to-do list/);
  assert.deepEqual(errors, [], `${size}: no errors`); await page.context().close();
}
try { for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); } finally { await app.close(); }
console.log("carry-on proof passed"); process.exit(0);
