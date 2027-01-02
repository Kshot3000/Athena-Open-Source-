// GRAPH-TALK-1, BREATHE-TALK-1, BOARD-TALK-1 browser proof: graphs, guided breathing and the whiteboard, talked to
// as people do, one sentence after another. Her small model is asked for none of it.
// Usage: NODE_PATH=$(npm root -g) node tests/view-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
// Nothing is painted and nothing is heard here. Drawn in software, so this says nothing about speed.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/view-talk", { native: () => undefined, answer: prompt => { asked.push(String(prompt)); return "MODEL"; } });
async function talk(size, options) {
  const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, {});
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  /** Says it in the chat and waits for the answer under it. `open` is the page that must lie open then, "" for none. */
  const say = async (text, answer, open) => {
    await shut(); const before = await page.$$eval("#messages .message", all => all.length);
    await page.evaluate(text => { const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
    await page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length > n + 1 && new RegExp(source, "s").test(all.at(-1).innerText); }, [before, answer.source], { timeout: 20000 }).catch(async () => { throw new Error(`${size}: "${text}" was answered with: ${await page.$$eval("#messages .message", all => all.at(-1)?.innerText.slice(0, 300))}`); });
    if (open !== undefined) { if (open) await page.waitForSelector(`#${open}[open]`); else assert.equal(await page.$$eval("dialog[open]", all => all.length), 0, `${size}: "${text}" opens nothing`); }
  };
  const fresh = async () => { await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); };

  // ── Graphs ──
  await say("draw y = x squared", /Here is y = x²/, "graphs"); await say("make it steeper", /Now it is y = 2x²/, "graphs"); await say("move it up 3", /up by 3\. Now it is y = 2x² \+ 3/, "graphs"); await say("undo", /Here is y = 2x²\./);
  await say("where does it cross zero", /touches zero at x = 0/, ""); await say("add y = 2x + 1", /y = 2x² and y = 2x \+ 1/, "graphs"); await page.waitForTimeout(300); await shot(`${size}-graph`); await say("what is the slope", /The slope is 2\. For every step to the right, it goes up 2/, "");
  await say("take off the second one", /Here is y = 2x²/, "graphs"); await say("show it from -3 to 3", /x = −3 to x = 3/, "graphs"); await page.waitForTimeout(300); await shot(`${size}-graph-near`); await say("start over", /What shall I draw next/, "");
  await say("rent 1200 food 500 gas 150", /your numbers as a chart/, "graphs"); await fresh();
  await say("make a graph of my weight 180 178 177 175", /your numbers as a chart/, "graphs"); await say("add 174", /in the chart now/, "graphs"); await say("undo", /Taken back/); await say("label them mon tue wed thu", /names are on it/, "graphs"); await page.waitForTimeout(300); await shot(`${size}-weight`);
  await say("how much did i lose", /down by 5, from 180 to 175/, ""); await say("is it going down", /going down, by about 1\.6/, ""); await fresh();
  await say("make me a graph", /Of what\?/, ""); await say("5 apples 3 oranges and 7 bananas", /your numbers as a chart/, "graphs"); await fresh();

  // ── Breathing ──
  await say("lets breathe", /three minutes\. Follow the ring\. In for four, out for six/, "water"); await say("slower", /^.*Slower\..*In for five, out for seven/, "water"); await page.waitForTimeout(400); await shot(`${size}-breathe`);
  assert.match(await page.$eval("#water [data-water=note]", node => node.textContent), /^In for five, out for seven\. If you feel light-headed/); assert.equal(await page.$$eval("#water [data-water=patterns] [aria-pressed=true]", all => all.length), 0);
  await say("how long is this", /Three minutes\. Say/, ""); await say("do the 4 7 8 one", /hold for seven, out for eight/, "water"); assert.equal(await page.$eval("#water [data-water=patterns] [aria-pressed=true]", node => node.textContent), "Long");
  await say("make it 5 minutes", /five minutes/, "water"); await say("i cant hold it that long", /without the hold/, "water"); await say("i feel dizzy", /breathe the way you normally do\. Sit or lie down/, ""); await fresh();
  await say("help me breathe", /MODEL/, ""); assert.equal(asked.length, 1, "someone who can't breathe is for her"); asked.length = 0; await fresh();

  // ── The whiteboard ──
  await say("draw a red circle", /I drew a red circle on the whiteboard/, "whiteboard"); await say("write hello under it", /“hello” under the circle/, "whiteboard"); await say("draw a square next to the circle", /I drew a square/, "whiteboard"); await say("draw an arrow from the circle to the square", /An arrow goes from the circle to the square/, "whiteboard");
  await say("make the square blue", /The square is blue now/, "whiteboard"); await say("put a dog inside the square", /I drew a dog/, "whiteboard"); await say("draw a heart above the square", /I drew a heart/, "whiteboard"); await say("color it in", /The heart is filled/, "whiteboard");
  await say("what's on it", /On the board are a circle, “hello”, a square, an arrow, a dog and a heart/, "whiteboard"); await page.waitForTimeout(500); await shot(`${size}-board`);
  await say("delete the dog", /I took the dog off/, "whiteboard"); await say("undo", /Taken back/, "whiteboard"); await say("make the background white", /white paper now/, "whiteboard"); await page.waitForTimeout(500); await shot(`${size}-board-paper`); await fresh();
  // Without her paints a cat is drawn at once, and she says what a painted one needs.
  await say("draw me a cat", size === "pc" ? /I drew a cat on the whiteboard\. It is a quick drawing\. For a painted picture/ : /I drew a cat on the whiteboard/, "whiteboard"); await page.waitForTimeout(500); await shot(`${size}-cat`); await say("write my name", /Which name/); await say("tell me a joke about cheese", /./, "");
  assert.ok(asked.length <= 1, `${size}: none of it went to her model: ${asked.slice(0, 2).map(text => text.slice(0, 80))}`); asked.length = 0;
  assert.deepEqual(errors, [], `${size}: no errors`); await page.context().close();
}
try { if (process.env.ONLY !== "phone") await talk("pc", DESKTOP); if (process.env.ONLY !== "pc") await talk("phone", PHONE); } finally { await app.close(); }
console.log("view-talk proof passed"); process.exit(0);
