// SHOP-TALK-1 browser proof: a whole talk about an app she built, and orders that need a website.
// Usage: NODE_PATH=$(npm root -g) node tests/shop-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
// The model's code is scripted and the websites are a stand-in. The frame and real Python: workshop-browser.mjs, real pages: site-use-browser.mjs.
import assert from "node:assert/strict";
import { tipApp } from "./fixtures/tip-app.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

let wrote = 0, sent = []; const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/shop-talk", { args: ["--disable-3d-apis"], answer: prompt => {
  prompt = String(prompt); if (/^This is the small web app/.test(prompt) || !/app/i.test(prompt) || !/file|code/i.test(prompt)) { asked.push(prompt); return "It splits the bill."; }
  return `\`\`\`html\n${tipApp().replace("<title>", `<!-- ${++wrote} --><title>`)}\n\`\`\``;
}, native: (command, args) => { if (/^site_/.test(command)) { sent.push(`${command} ${args.url ?? ""}`.trim()); return command === "site_look" ? new Promise(() => {}) : null; } if (command === "save_made_file") { sent.push(`saved ${args.name}`); return args.name; } throw new Error(`Not in this stand-in: ${command}`); } });
async function talk(size, options) {
  sent = []; const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, {}), phone = size === "phone";
  const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1)?.innerText), type = text => page.evaluate(text => { const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
  const until = (n, answer, what) => page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length > n && new RegExp(source, "is").test(all.at(-1).innerText); }, [n, answer.source], { timeout: 15000 }).catch(async () => assert.fail(`${size}: ${what}: ${await last()}`));
  const count = () => page.$$eval("#messages .message", all => all.length), say = async (text, answer) => { const n = await count(); await type(text); await until(n + 1, answer, text); }, later = async (answer, what) => until(0, answer, what);
  await say("make me a tip calculator app", /building it|I made/); await later(/I made .*Tip Splitter/, "built");
  await say("can you make the button bigger", /changing|I changed/); await later(/I changed .*Tip Splitter/, "changed"); await say("save it", /Here it goes/); assert.ok(sent.includes("saved tip-splitter.html"), `${size}: the file was saved`);
  await say("what does it do", /splits the bill/);  await say("open it again", /Here is Tip Splitter/); await page.waitForSelector("#workshop[open] .workshop-frame"); await page.waitForTimeout(1200); await shot(`${size}-app`);
  await say("it doesnt work", /What did you press/); await say("undo that", /version before/); await say("show me the code", /code is under it/); await page.waitForSelector("#workshop [aria-label='The code']"); await shot(`${size}-code`);
  await say("add milk to my list", /milk/); await page.evaluate(() => { for (const one of document.querySelectorAll("dialog[open]")) one.close(); });
  if (phone) { await say("order me a pizza", /on your PC/); await shot("phone-order"); } else {
    await say("order me a pizza", /not ordered anything yet.*Which website/); await shot("pc-order"); await say("dominos", /I set it up in Websites/); await page.waitForSelector("#sites[open]"); assert.deepEqual(sent.filter(one => /^site/.test(one)), [], "nothing opens before start");
    await say("also check pizzahut.com", /dominos\.com, pizzahut\.com/); await say("what are you doing", /have not started/); await shot("pc-plan"); await say("start", /I'm on dominos\.com and pizzahut\.com/); assert.ok(sent.includes("site_open https://dominos.com/"));
    await say("how is it going", /still at it/); await say("stop", /I stopped/); assert.doesNotMatch(await page.locator("#sites .sites-legs").innerText(), /Working here|Next/, "a stopped task works nowhere"); await shot("pc-stopped");
  }
  assert.deepEqual(errors.filter(one => !/WebGL/.test(one)), [], `${size}: no errors`); await page.context().close();
}
const AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
try { for (const [size, options] of [["pc", { ...DESKTOP, userAgent: AGENT }], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); assert.ok(asked.length && asked.every(one => /what does it do/i.test(one) || /^This is the small web app/.test(one)), "her model was asked about the app alone"); } finally { await app.close(); }
console.log("shop-talk proof passed"); process.exit(0);
