// TWO-SIDES-1 browser proof: pros and cons as two cards, dos and don'ts, warnings, and the same as points of one list.
// Usage: NODE_PATH=$(npm root -g) [ONLY=pc,phone,small,strong] node tests/two-sides-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const ASKS = [["what do you think of that plan of theirs", "It depends on how long you stay.\n\n**Pros of renting**\n- You can move with a month's notice\n- Repairs are the landlord's problem\n\n**Cons:**\n- The rent can go up every year\n- You build no value of your own\n\nLonger than five years, buying is often cheaper.", ["plus", "minus"], 1],
  ["how should my neighbor squat", "### Do\n- Warm up for five minutes\n- Keep your back straight\n\n### Don't\n- Lock your knees\n\n## Warning signs\n- Sharp pain in a joint", ["tick", "cross", "care"], 1],
  ["what do you think of electric scooters", "Here is the short version:\n\n- **Pros**\n  - Quiet\n  - Cheap to run\n- **Cons**\n  - Short range", ["plus", "minus"], 0]];
let next = ""; const app = await launch(process.argv[2] ?? "/tmp/two-sides", { answer: () => next }), only = process.env.ONLY?.split(",");
try {
  for (const [label, options] of [["pc", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.tour": "done" } });
    if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
    for (const [at, [words, answer, sides, pairs]] of ASKS.entries()) {
      next = answer; const last = answer.split("\n").at(-1).replace(/^[\s-]+/, ""); await say(words); await page.waitForFunction(last => [...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent.includes(last) && document.querySelector("#olympus").dataset.state !== "thinking", last); await page.waitForTimeout(400);
      const got = await page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), cards = [...node.querySelectorAll(".side-pair>.side-card")].map(card => card.getBoundingClientRect()); return { sides: [...node.querySelectorAll("ul[data-side]")].map(list => list.dataset.side), pairs: node.querySelectorAll(".side-pair").length, beside: cards.length === 2 && Math.abs(cards[0].top - cards[1].top) < 2, text: node.textContent }; });
      assert.deepEqual(got.sides, sides, `${label}: ${got.text}`); assert.equal(got.pairs, pairs); if (pairs) assert.equal(got.beside, label === "pc", `${label}: beside each other when there is room`);
      const order = answer.split("\n").filter(Boolean).map(line => line.replace(/[*#-]/g, "").trim()); let from = 0; for (const line of order) { const found = got.text.indexOf(line, from); assert.ok(found >= 0, `${label}: "${line}" in its order`); from = found; }
      await shot(`${label}-${at + 1}`);
    }
    assert.deepEqual(await tooWide(page, ".side-card,.side-card *,.message-content"), []); assert.deepEqual(errors, []); await context.close(); console.log(`${label}: passes`);
  }
} finally { await app.close(); }
