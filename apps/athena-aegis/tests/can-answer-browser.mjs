// CAN-CARD-1 browser proof: "what can you do" is cards with pictures on a PC, a phone, a small one, in German and with high contrast; the words stay, nothing is cut, and pressing a card asks its example.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,german,strong] node tests/can-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/can-answer"), only = process.env.ONLY?.split(",");
for (const [label, options, language] of [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["german", PHONE, "de"], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.tour": "done", ...(language && { "athena.language.v1": language }) } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  await say(language ? "was kannst du" : "what can you do"); await page.waitForSelector("#messages .can-row"); await page.waitForTimeout(400);
  const rows = await page.evaluate(() => [...document.querySelectorAll(".can-row")].map(row => { const box = row.getBoundingClientRect(), say = row.querySelector(".can-say").getBoundingClientRect(), sign = getComputedStyle(row, "::before"); return { text: row.textContent, tall: box.height, inside: say.bottom <= box.bottom && say.right <= box.right, middle: Math.abs(parseFloat(sign.top) - row.clientHeight / 2) < 2 }; }));
  assert.equal(rows.length, 7); for (const { text, tall, inside, middle } of rows) { assert.match(text, /^[^“„]+: [“„].+[”“]$/u); assert.ok(tall >= 44 && inside && middle, `${label}: ${text}`); }
  assert.deepEqual(await tooWide(page, ".can-list,.can-row,.can-row>*:not(.money-mark)"), [], `${label}: nothing is wider than the page`); await shot(label);
  await page.locator(".can-row").nth(2).scrollIntoViewIfNeeded(); const box = await page.locator(".can-row").nth(2).boundingBox(), at = { x: box.x + box.width - 12, y: box.y + 12 };
  await page.evaluate(([x, y]) => document.elementFromPoint(x, y).click(), [at.x, at.y]); await page.waitForFunction(() => document.querySelectorAll("#messages .message").length >= 4);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll("#messages .message-user .message-content")].at(-1).textContent.trim()), language ? "setz Milch auf die Einkaufsliste" : "add milk to my shopping list", `${label}: pressing says it`);
  assert.deepEqual(errors, []); await context.close();
}
await app.close(); console.log("CAN-CARD-1 proof passed");
