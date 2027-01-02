// SKY-TALK-1, PLANET-TALK-1, BODY-TALK-1, LAW-TALK-1 browser proof: the Night sky, the solar system, the human body
// and the Law page, talked to as people do, one sentence after another. Her small model only puts the law into plain words.
// Usage: NODE_PATH=$(npm root -g) node tests/far-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
// The law sources are stand-ins from law-fixtures.mjs. Drawn in software, so this says nothing about speed.
import assert from "node:assert/strict";
import * as LAW from "./law-fixtures.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], sent = [], law = (kind, query) => { sent.push(`${kind} ${query}`); return LAW.answer(kind, query); };
const app = await launch(process.argv[2] ?? "/tmp/far-talk", { native: (command, args) => command === "law_feed" ? law(args.kind, args.query) : undefined, answer: prompt => { asked.push(String(prompt)); return "MODEL"; } });
async function talk(size, options) {
  const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, {});
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  /** Says it in the chat and waits for the answer under it. `open` is the page that must lie open then, "" for none. */
  const say = async (text, answer, open, stay = false) => {
    if (!stay) await shut(); const before = await page.$$eval("#messages .message", all => all.length);
    await page.evaluate(text => { const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
    await page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length > n + 1 && new RegExp(source, "s").test(all.at(-1).innerText); }, [before, answer.source], { timeout: 30000 }).catch(async () => { throw new Error(`${size}: "${text}" was answered: ${await page.$$eval("#messages .message", all => all.at(-1)?.innerText.slice(0, 300))}`); });
    if (open !== undefined) { if (open) await page.waitForSelector(`#${open}[open]`); else assert.equal(await page.$$eval("dialog[open]", all => all.length), 0, `${size}: "${text}" opens nothing`); }
  };
  const fresh = async () => { await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); };
  const see = async name => { await page.waitForTimeout(700); await shot(`${size}-${name}`); };

  // ── The Night sky ──
  await say("what can i see tonight", /The sky from Chicago/, "sky"); await say("do i need binoculars", /with your eyes/, ""); await say("im a leo where is it", /Leo is/, "sky"); await see("sky"); await fresh();
  await say("how long is it light today", /the Sun is up for .* in Chicago/, ""); await say("what about tomorrow", /^.*Tomorrow the Sun is up/, ""); await say("are the days getting longer", /they are getting (?:longer|shorter)/, ""); await see("light"); await fresh();
  await say("when is the next full moon", /The next full Moon is on/); await say("whats it called", /Moon/); await fresh(); await say("whats my constellation", /What day is it\?/, ""); await say("august 3", /Leo is/, "sky"); await fresh();

  // ── The solar system ──
  await say("show me mars", /This is Mars/, "solar"); await say("why is it red", /rusted/, ""); await say("go to the next one", /This is Jupiter/, "solar"); await see("planet"); await say("how long would it take to get there", /five to six years/, "");
  await say("zoom in on it", /This is Jupiter/, "solar"); await see("planet-near"); await say("speed it up", /./, "solar", true); await see("planet-fast"); await say("stop it", /./, "solar", true); await say("show them next to each other", /./, "solar"); await fresh();

  // ── The body ──
  await say("show me the human heart", /A muscle about the size of a fist/, "body-view"); await say("how big is it", /your fist/, ""); await say("which side is it on", /a little to the left/, ""); await say("turn it around", /I turned it/, "body-view"); await see("body-back"); await fresh();
  await say("where is my appendix", /low on your right side/, "body-view"); assert.equal(await page.$eval("#body-view", node => node.open), true); await see("body-appendix"); await fresh(); await say("show me the bones", /This is the skeleton/, "body-view"); await say("whats the longest one", /thigh bone/, ""); await say("whats the smallest", /stirrup/, "");
  await say("quiz me", /you tap it on the body/, "body-view"); await say("i dont know", /./, "body-view", true); await see("body-quiz"); await say("stop", /./, "body-view", true); await fresh();
  assert.deepEqual(asked, [], `${size}: none of it went to her model`);

  // ── The law ──
  await say("can my landlord keep my deposit", /She is not a lawyer/, "law"); const about = sent.length; await say("how long does he have to give it back", /from 14 to 60 days.*Tell me your state/, ""); await see("law-chat"); await say("what if he doesnt", /small claims court/, ""); assert.equal(sent.length, about, "what is told at once asks nobody");
  await say("i live in illinois", /She is not a lawyer/, "law"); await see("law-state"); assert.equal(await page.$eval("#law", node => /Illinois/.test(node.innerHTML)), true); assert.ok(!sent.some(one => /landlord keep my deposit$/.test(one)), "the question itself never goes out");
  await say("write him a letter", /opened the letter “Get a deposit back”/, "law"); await see("law-letter"); const before = sent.length; await say("how do i make chili", /MODEL/, ""); assert.equal(sent.length, before, "chili is no matter for the law"); await fresh(); asked.length = 0;
  await say("do i get unemployment", /laid off.*not a lawyer/, undefined); await say("how much is it", /half of what you earned/); await say("what if they say no", /Then appeal/); await see("law-unemployment"); asked.length = 0;
  assert.deepEqual(errors.filter(one => !/WebGL/.test(one)), [], `${size}: no errors`); await page.context().close();
}
try { if (process.env.ONLY !== "phone") await talk("pc", DESKTOP); if (process.env.ONLY !== "pc") await talk("phone", PHONE); } finally { await app.close(); }
console.log("far-talk proof passed"); process.exit(0);
