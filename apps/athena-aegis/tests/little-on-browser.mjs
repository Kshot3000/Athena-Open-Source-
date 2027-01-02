// LITTLE-ON-1 browser proof: small words that lean on the answer before, as whole talks in the real page.
// Usage: NODE_PATH=$(npm root -g) node tests/little-on-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/little-on", { answer: prompt => { asked.push(String(prompt)); return "Warm socks."; } });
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
  await say("were moving on the 1st", /Warm socks/); await say("remind me a week before", /at 9:00 am.*Get ready: moving on/); await shot(`${size}-before`);
  await fresh(); await say("my mom takes 3 pills in the morning and 2 at night", /Warm socks/); await say("set that up for her", /8:00 am.*give my mom 3 pills.*9:00 pm.*give my mom 2 pills/); await shot(`${size}-pills`);
  await fresh(); await say("lets have pot roast for dinner", /./); await say("start it at 530 so its ready at 630", /5:30 [ap]m.*Start dinner/);
  await fresh(); await say("what is 12 times 14", /168/); await say("in words", /One hundred sixty-eight/); await say("add 10 percent", /^(?!.*\$).*184\.8/); await say("round it", /185/); await say("divide that by 3", /61\.[67]/);
  await fresh(); await say("how many days until christmas", /days/); await say("and weeks", /weeks/); await say("what about easter", /days.*Sunday/);
  await fresh(); await say("im out of milk", /milk/); await say("add it", /already on your shopping list/); await say("and eggs", /eggs on your shopping list/); await say("what was on there again", /2 things:.*Milk.*Eggs/); await shot(`${size}-list`);
  await fresh(); await say("i spent 40 on gas", /\$40/); await say("and 12 on lunch", /\$52 today/); await say("take the lunch off", /Taken out/); await say("how much is that now", /\$40\s+this month/);
  await fresh(); await say("make flash cards for the state capitals", /Alabama/); await say("just 5 questions", /All right, 5.*Alabama/); await shot(`${size}-cards`);
  await fresh(); await say("i have a dentist appointment tuesday at 2", /on your calendar/); await say("how long does it take to get there", /address/); await say("remind me to leave at 130", /Tuesday, January \d+ at 1:30 pm.*Leave/);
  await fresh(); await say("what time is it in london", /in London/); await say("and tokyo", /in Tokyo/); await say("whats the difference", /London is\s+\d+ hours\s+behind Tokyo/); await say("if its 3 here what is it there", /3:00 PM here is/);
  await fresh(); await say("how old is my dog in human years", /How old is yours/); await say("hes 7", /A dog of 7.*49/); await say("and my cat is 4", /A cat of 4.*32/);
  await fresh(); await say("split 86.40 three ways", /28\.80/); await say("with 20 percent tip", /34\.56/); await say("i only had a salad for 12", /14\.40.*44\.64/); await shot(`${size}-salad`);
  await fresh(); await say("how much paint for a 12 by 14 room", /2 gallons/); await say("one coat", /1 gallon\s+for one coat/); await say("how much does that cost", /\$30 to \$60/); await say("add it to my list", /1 gallon of paint/);
  await fresh(); await say("what day is the 4th of july", /Sunday, July 4/); await say("put it on my calendar", /July 4.*all day/); await say("bbq at 4", /Bbq.*4 pm to 5 pm/);
  await fresh(); await say("make a card for my wife", /Here is your card/); await say("its our 10th anniversary", /Here is your card/); await shot(`${size}-card`);
  await fresh(); await say("whats my schedule tomorrow", /tomorrow/); await say("add gym at 7", /Gym.*tomorrow from 7/); await say("and lunch with amy at 12", /Lunch with amy.*tomorrow from 12 pm/);
  await fresh(); await say("i owe mike 30 dollars", /./); await say("i paid him back 10", /./); await say("how much do i still owe", /\$20 still/); await shot(`${size}-debt`);
  await fresh(); await say("my trash goes out tuesday night", /./); await say("remind me", /Every Tuesday at 7:00 pm/);
  assert.deepEqual(errors, [], `${size}: no errors`); await page.context().close();
}
try { for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); } finally { await app.close(); }
console.log("little-on proof passed"); process.exit(0);
