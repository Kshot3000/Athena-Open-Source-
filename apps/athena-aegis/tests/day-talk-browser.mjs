// DAY-TALK-1 browser proof: a parent's morning, a handyman's workday and a student's evening, as whole talks in the real page.
// Usage: NODE_PATH=$(npm root -g) node tests/day-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/day-talk", { answer: prompt => { asked.push(String(prompt)); return "Warm socks."; } });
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
  // The morning.
  await say("add a dentist appointment tomorrow at 10", /on your calendar/); await say("when do i need to leave for the dentist", /How long is the way there/); await say("25 minutes", /Tomorrow at 9:35 am/); await say("morning what have i got today", /calendar/);
  await say("set bedtime reminder for 10", /10:00 pm.*Go to bed/); await say("make that 1030 on weekends", /Every Saturday and Sunday at 10:30 pm/); await shot(`${size}-morning`);
  await say("start a packing list for the beach", /is ready/); await say("sunscreen towels and swimsuits", /sunscreen, towels and swimsuits/); await say("make the same list for the mountains", /Packing for mountains/); await shot(`${size}-lists`);
  await say("take a note the wifi code is on the fridge", /I will remember/); await say("where is the wifi code", /On the fridge/); await say("change that its in the drawer now", /now says: “The wifi code is in the drawer/); await say("delete that", /Forgotten/); await say("no wait keep it", /I have it back/);
  // The workday.
  await fresh(); await say("i have a customer at 2 on main street", /2 pm to 3 pm|on your calendar/); await say("bill him 450 for the deck repair", /Who is it for/); await say("dave", /invoice for Dave.*\$450/);
  await say("how much is 12 by 14 feet in square yards", /18\.67 square yards/); await say("at 32 dollars a yard", /\$597\.44/); await say("add 10 percent for waste", /\$657\.18/); await say("and tax at 7 percent", /\$703\.18/); await shot(`${size}-floor`); await say("write that up as an estimate", /Who is the estimate for/); await say("for the millers", /estimate for The Millers.*\$703\.18/); await shot(`${size}-estimate`);
  await say("i drove 48 miles for work today", /add up your work miles/); await say("yes", /written|journal|down/i); await say("how many this month", /48 work miles this month/); await say("whats that worth at 70 cents a mile", /\$33\.60/);
  // The evening.
  await fresh(); await say("whats 3/8 plus 1/4", /5\/8/); await say("show me how", /same bottom number/); await say("and as a percent", /62\.5%/);
  await say("help me study for my bio test on friday", /What is the bio test on/); await say("its on photosynthesis", /making your lesson/); await fresh();
  await say("show me the moon", /Moon/); await say("how long would it take to drive there", /about 166 days/); await fresh();
  await say("lets play chess", /board is set/); await say("another one but easier", /Gentle/);
  assert.deepEqual(errors, [], `${size}: no errors`); await page.context().close();
}
try { for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); } finally { await app.close(); }
console.log("day-talk proof passed"); process.exit(0);
