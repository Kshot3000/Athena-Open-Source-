// TWO-SIDES-1 browser proof: pros and cons as two cards, dos and don'ts, warnings, and the same as points of one list.
// Usage: NODE_PATH=$(npm root -g) [ONLY=pc,phone,small,strong] node tests/two-sides-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const ASKS = [["what do you think of that plan of theirs", "It depends on how long you stay.\n\n**Pros of renting**\n- You can move with a month's notice\n- Repairs are the landlord's problem\n\n**Cons:**\n- The rent can go up every year\n- You build no value of your own\n\nLonger than five years, buying is often cheaper.", ["plus", "minus"], 1],
  ["how should my neighbor squat", "### Do\n- Warm up for five minutes\n- Keep your back straight\n\n### Don't\n- Lock your knees\n\n## Warning signs\n- Sharp pain in a joint", ["tick", "cross", "care"], 1],
  ["what do you think of electric scooters", "Here is the short version:\n\n- **Pros**\n  - Quiet\n  - Cheap to run\n- **Cons**\n  - Short range", ["plus", "minus"], 0]];
const PAIRS = [["how do a virus and a bacterium differ", "Both can make you sick.\n\n**Bacteria**\nLiving cells. Antibiotics can kill them.\n\n**Viruses**\nTiny packets of genes that need your cells.\n\n**Key takeaway:** antibiotics help with strep throat, not with a cold.", ["Bacteria", "Viruses"], "short"],
  ["what are the two kinds of tea they drink there", "## Green tea\nLight and grassy.\n\n## Black tea\nStrong, with more caffeine.\n\n**Tip:** let green tea cool a little.", ["Green tea", "Black tea"], "tip"],
  ["how would a friend of yours greet people in spanish", "You would say:\n\n**\"Buenos días, ¿cómo estás?\"**\n\nAt work, use está.", [], "", 1],
  ["how would you help me with one half plus one third", "Let's add them.\n\n**Step 1:** Find a number both go into.\n**Step 2:** Write both with it.\n**Step 3:** Add the tops.\n\n**Answer:** 5/6", [], "short"],
  ["tell me about three kinds of cloud you like", "**Cumulus**\nHeaps of cotton.\n\n**Stratus**\nA gray sheet.\n\n**Cirrus**\nThin feathers, very high.", [], ""]];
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
    // PAIR-CARDS-1, KEY-LINE-1: two things beside each other, and what it comes down to.
    for (const [at, [words, answer, heads, key, said = 0]] of PAIRS.entries()) {
      next = answer; const last = answer.split("\n").at(-1).replace(/[*#]/g, "").slice(-12); await say(words); await page.waitForFunction(last => [...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent.includes(last) && document.querySelector("#olympus").dataset.state !== "thinking", last); await page.waitForTimeout(400);
      const got = await page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1); return { heads: [...node.querySelectorAll(".side-pair>.side-card>:first-child")].map(each => each.textContent.trim()), gaps: [...node.querySelectorAll(".side-pair>.side-card")].map(card => card.children[1].getBoundingClientRect().top - card.children[0].getBoundingClientRect().bottom), key: node.querySelector(".key-line")?.dataset.key ?? "", said: node.querySelectorAll(".key-said").length, text: node.textContent.replace(/\s+/g, " ").trim() }; });
      assert.equal(got.said, said); assert.deepEqual(got.heads, heads, `${label}: ${words}`); assert.ok(got.gaps.every(gap => gap < 16), `${label}: no empty line, ${got.gaps}`); assert.equal(got.key, key, `${label}: ${words}`);
      assert.equal(got.text.replace(/\s+/g, ""), answer.replace(/^- /gm, "").replace(/[*#]|\s+/g, ""), `${label}: every word in its order`); await shot(`${label}-pair-${at + 1}`);
    }
    assert.deepEqual(await tooWide(page, ".side-card,.side-card *,.message-content"), []); assert.deepEqual(errors, []); await context.close(); console.log(`${label}: passes`);
  }
} finally { await app.close(); }
