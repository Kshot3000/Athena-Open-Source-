// DONE-CARD-1 and TABLE-CARD-1, on a PC, a phone and a small one: what is done has its pictures and a tick, and a table of four columns fits a phone.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong] node tests/done-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const TABLE = "Here they are.\n\n| Heater | Price | Power per hour | Noise |\n|---|---|---|---|\n| Heat pump | $900 | 0.6 kWh | 22 dB |\n| Oil radiator | $80 | 1.5 kWh | 0 dB |\n| Fan heater | $30 | 2.0 kWh | 48 dB |";
const app = await launch(process.argv[2] ?? "/tmp/done-answer", { answer: () => TABLE }), only = process.env.ONLY?.split(",");
await Promise.all([["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label)).map(async ([label, options]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off" } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  const ask = async words => { const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForTimeout(600); };
  for (const [words, line, many, ticked] of [["add milk and eggs to my shopping list", "I put milk and eggs on your shopping list.", 2, true], ["take milk off my shopping list", "I took milk off your shopping list.", 1, false], ["remember that my car is a blue Honda", "I will remember that: “My car is a blue Honda”.", 1, true], ["add my brother Sam to my family tree", /^Sam is in your family tree now, as your brother\./, 1, true]]) {
    await ask(words); const got = await page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), row = node.querySelector(".done-card .done-things"); return { text: node.textContent.trim(), many: row?.children.length, ticked: row?.dataset.done === "true" }; });
    if (line instanceof RegExp) assert.match(got.text, line); else assert.equal(got.text, line); assert.equal(got.many, many, `${label}: ${words}`); assert.equal(got.ticked, ticked, `${label}: ${words}: a tick only for what was added`);
  }
  await shot(`${label}-done`); await ask("compare three heaters for a small bedroom in a table");
  const table = await page.evaluate(() => { const box = document.querySelector("#messages .md-table"); return { over: box.scrollWidth - box.clientWidth, rim: getComputedStyle(box).borderTopColor }; });
  if (label !== "small") assert.ok(table.over <= 1, `${label}: the whole table is in sight, ${table.over} over`); await shot(`${label}-table`);
  assert.deepEqual(await tooWide(page, ".message-content,.done-card,.done-words"), [], `${label}: nothing is wider than the page`); assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("DONE-CARD-1 proof passed");
