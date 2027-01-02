// SHEET-REAL-1, STAGE-TALK-1 browser proof: a spreadsheet, a sheet in the Studio, the teleprompter and the rep counter,
// talked to as people do, one sentence after another. Her small model only makes the speech shorter.
// Usage: NODE_PATH=$(npm root -g) node tests/stage-sheet-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
// The camera stays off: what is counted in front of it is tests/reps-browser.mjs.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], SHORT = "Hello everyone. Thank you for coming.";
const app = await launch(process.argv[2] ?? "/tmp/stage-sheet", { answer: prompt => { asked.push(String(prompt)); return SHORT; } });
async function talk(size, options) {
  const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, {});
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  /** Says it in the chat, with the page left as it is, and waits for the answer under it. */
  const say = async (text, answer) => {
    const before = await page.$$eval("#messages .message", all => all.length);
    await page.evaluate(text => { const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
    await page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length > n + 1 && new RegExp(source, "s").test(all.at(-1).innerText); }, [before, answer.source], { timeout: 30000 }).catch(async () => assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1)?.innerText ?? ""), answer, `${size}: ${text}`));
  };
  const fresh = async () => { await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); }, see = async name => { await page.waitForTimeout(500); await shot(`${size}-${name}`); };
  const cells = () => page.$$eval("#sheet .sht-cell", all => all.map(node => node.textContent.trim()).filter(Boolean)), holds = (...want) => page.waitForFunction(want => { const all = [...document.querySelectorAll("#sheet .sht-cell")].map(node => node.textContent.trim()); return want.every(one => all.includes(one)); }, want, { timeout: 5000 }).catch(async () => assert.fail(`${size}: ${want} not all in ${await cells()}`));

  // ── A spreadsheet ──
  await say("make a blank spreadsheet", /./); await page.waitForSelector("#sheet[open]"); await say("rent 1200 food 450 gas 120", /./); await holds("Rent", "1200", "Gas"); await say("add a total", /1,770/); await holds("1770");
  await say("gas went up to 140", /140/); await holds("140", "1790"); await say("how much is rent and food together", /1,650/); await say("which ones are over 400", /Rent with 1,200 and Food with 450/); await say("add internet 60 and phone 45", /./); await holds("1895"); await say("undo that", /./); await holds("1790");
  await say("make the top row bold", /bold/i); await say("make the numbers dollars", /./); await holds("$1,200.00", "$1,790.00"); await say("make the rent red", /./); await say("make the columns wider", /wider/i); await see("sheet"); const kept = await cells();
  for (const [other, answer] of [["what's 15% of 80", /12/], ["flip a coin", /heads|tails/i]]) await say(other, answer); assert.deepEqual(await cells().then(all => all.length ? all : kept), kept, `${size}: other talk writes nothing into the sheet`); await fresh();
  await say("make a blank spreadsheet", /./); await say("clear it", /./); await say("anna worked 40 hours at 18", /720/); await say("add dave 20 hours at 15", /added Dave/); await holds("Dave", "720", "300"); await say("how much do i owe them in total", /1,020/); await say("anna worked 2 more hours", /./); await holds("42", "756"); await see("sheet-pay"); await fresh();
  // ── The same in the Studio, from the figures themselves ──
  await say("make a spreadsheet of my workout monday 30 minutes tuesday 45 wednesday 20", /./); await say("how many minutes is that in all", /95/); await see("studio"); assert.match(await page.$eval("#studio", node => node.innerText), /from the figures you gave/, `${size}: whose figures they are`); await fresh(); assert.deepEqual(asked, [], `${size}: none of it went to her model`);

  // ── The teleprompter ──
  const words = () => page.$eval("#prompter textarea", node => node.value), rolls = () => page.$eval("#prompter", node => node.dataset.page);
  await say("open the teleprompter", /Paste or type/); await say("how long will it take", /nothing on the teleprompter yet/); await say("Hello everyone and welcome to my wedding. I want to thank all of you for coming from so far away.", /20 words, about 9 seconds/); assert.match(await words(), /^Hello everyone and welcome/); await see("prompter");
  await say("i have 20 seconds", /60 words a minute/); await say("add God bless you all at the end", /added/); assert.match(await words(), /God bless you all$/); await say("change wedding to party", /party/); assert.match(await words(), /my party/);
  await say("start", /Here we go/); assert.equal(await rolls(), "roll"); await page.waitForFunction(() => document.querySelector("#prompter").hasAttribute("data-rolling"), null, { timeout: 8000 }); await say("the text is too small", /Larger letters\./); await see("prompter-rolls"); await say("pause", /Stopped/); assert.equal(await page.$eval("#prompter", node => node.hasAttribute("data-rolling")), false); await say("where was i", /You are at/); await say("start over", /Back at the top/); await shut();
  await say("make it a bit shorter", /Thank you for coming/); assert.match(asked.at(-1), /This is my speech[^]*my party/, `${size}: her model is given the speech`); await say("use that one", /on the teleprompter/); assert.equal(await words(), SHORT); await say("bring it back", /from before/); assert.match(await words(), /my party/); await say("take it off", /It is empty/); assert.equal(await words(), ""); await fresh(); asked.length = 0;

  // ── The rep counter, the camera off ──
  await say("count my push-ups", /Turn on camera/); await page.waitForSelector("#reps[open]"); await say("do squats instead", /Squats\./); await say("count to 20", /count to 20/); assert.match(await page.$eval("#reps", node => node.innerText + [...node.querySelectorAll("input,select")].map(one => one.value).join(" ")), /20/); await see("reps"); await say("how many did i do", /not counted any yet/); await say("it's not counting", /camera has to be on.*head to toe/); await say("does it record me", /No\. The pictures/); await say("save it", /nothing to write down yet/);
  assert.equal(await page.$eval("#reps", node => !!node.querySelector("video")?.srcObject), false, `${size}: talk never turns the camera on`); await say("how many push-ups did i do yesterday", /written down/); assert.deepEqual(asked, [], `${size}: the rep counter needs no model`);
  assert.deepEqual(errors.filter(one => !/WebGL/.test(one)), [], `${size}: no errors`); await page.context().close();
}
try { await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size).map(one => talk(...one))); } finally { await app.close(); }
console.log("stage-sheet proof passed"); process.exit(0);
