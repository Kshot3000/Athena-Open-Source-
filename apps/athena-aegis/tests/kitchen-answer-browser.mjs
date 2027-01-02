// KITCHEN-CARD-1 browser proof: what to do with the food, how long it keeps and how long it cooks stand large in the chat, in the same words as before.
// Usage: NODE_PATH=$(npm root -g) node tests/kitchen-answer-browser.mjs [output folder]   (ONLY=desktop,phone,small,strong; LOOK=1 takes the pictures without judging them)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/kitchen-answer"), only = process.env.ONLY?.split(","), judge = !process.env.LOOK;
// What is asked, how all she says begins, what is largest there, the signs, and the picture.
const ASKS = [
  ["how long is chicken good in the fridge", /^In the fridge, raw chicken keeps 1 to 2 days and cooked chicken 3 to 4 days\. That is from/, ["1 to 2 days", "3 to 4 days"], [], ["food/chicken", "dishes/roast"]],
  ["chicken was in the fridge 5 days raw, still ok?", /^Throw it away\. Raw chicken keeps 1 to 2 days in the fridge, and yours has been there 5 days\. Bad germs/, ["Throw it away"], ["no"], ["food/chicken"]],
  ["chicken in the fridge for 3 days still ok?", /^If it is raw, throw it away\. If it is cooked, it should still be fine today\. In the fridge, raw/, ["throw it away", "it should still be fine today"], ["no", "yes"], ["food/chicken", "dishes/roast"]],
  ["leftover pizza in the fridge for 2 days, still ok?", /^They should still be fine if they were in the fridge the whole time\. Leftovers keep/, ["They should still be fine"], ["yes"], ["dishes/pizza"]],
  ["left the ham out all night", /^Throw it away\. Food that spoils may stand out/, ["Throw it away"], ["no"], ["shelves/meat"]],
  ["can i freeze leftover soup", /^Yes\. It tastes best within 2 to 3 months, and frozen/, ["Yes"], ["yes"], ["dishes/soup"]],
  ["how long do eggs last in the fridge", /^Raw eggs in the shell keep 3 to 5 weeks in the fridge\./, ["3 to 5 weeks"], [], ["food/eggs"]],
  ["how long to cook a 12 pound turkey", /^A 12 pound turkey takes 3 to 3¾ hours at 325°F/, ["3 to 3¾ hours"], [], ["dishes/roast"]],
  ["we eat at 5, when do i put the 14 pound turkey in", /^To eat at 5:00 PM, put it in at 12:15 PM\. That counts/, ["12:15 PM"], [], []],
  ["breast milk sat out for 5 hours", /^Throw it away\. Freshly pumped breast milk keeps:/, ["Throw it away"], ["no"], ["food/milk"]],
  ["how long do i bake a potato", /^Bake it at 400°F \(204°C\) for about an hour/, ["400°F (204°C)"], [], ["food/potato"]],
  // Steps stay steps, and other answers of the app keep their own look.
  ["how do i reheat mashed potatoes", /^Mashed potatoes dry out/, [], [], []], ["what is 15% of 60", /9/, null, [], null],
];
const SIZES = [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE, { strong: true }]];
await Promise.all(SIZES.filter(([label]) => !only || only.includes(label)).map(async ([label, options, more = {}]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { storage: { "athena.sounds.v1": "off" } });
  if (more.strong) await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  for (const [at, [words, want, largest, signs, things]] of ASKS.entries()) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); if (judge && largest?.length) await page.waitForFunction(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).querySelector(".kitchen-card"), null, { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(200);
    if (judge) {
      const got = await page.evaluate(() => {
        const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), card = node.querySelector(":scope>.kitchen-card"), thing = each => /assets\/(.+)\.webp/.exec(each.style.getPropertyValue("--thing"))?.[1];
        const edge = card?.getBoundingClientRect(), parts = card ? [...card.querySelectorAll(":is(.figure-lead,.figure-most,.figure-rest,.kitchen-note)")].map(part => [part.textContent, part.getBoundingClientRect()]) : [];
        // The sign and the picture lie in the card, left of its words or above them.
        const wrong = parts.filter(([, box], n) => box.right > edge.right + 1 || box.left < edge.left - 1 || box.bottom > edge.bottom + 1 || parts.some(([, other], m) => m > n && Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1 && Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 4)).map(([text]) => text);
        const seal = card?.dataset.verdict ? getComputedStyle(card, "::after") : null; if (seal && parseFloat(seal.left) + parseFloat(seal.width) > parts[0][1].left - edge.left + 1) wrong.push("the sign lies on the words"); if (seal && parseFloat(seal.top) + parseFloat(seal.height) > edge.height) wrong.push("the sign hangs out of the card");
        return { text: node.textContent.trim(), largest: [...node.querySelectorAll(".kitchen-card .figure-most")].map(each => each.textContent), signs: card ? [card, ...card.querySelectorAll("[data-verdict]")].map(each => each.dataset.verdict).filter(Boolean) : [], things: card ? [card, ...card.querySelectorAll(".kitchen-cell")].map(thing).filter(Boolean) : [], clock: !!card?.querySelector(".exact-clock"), wrong };
      });
      assert.match(got.text, want, `${label}: ${words}`); if (largest) assert.deepEqual(got.largest, largest, `${label}: ${words}`); assert.deepEqual(got.signs, signs, `${label}: ${words}`); if (things) assert.deepEqual(got.things, things, `${label}: ${words}`); assert.equal(got.clock, /^we eat/.test(words), `${label}: ${words}`);
      assert.deepEqual(got.wrong, [], `${label}: ${words}`);
    }
    await shot(`${label}-${String(at + 1).padStart(2, "0")}`);
  }
  if (judge) assert.deepEqual(await tooWide(page, ".message-content,.kitchen-card,.kitchen-card>*:not(.money-mark)"), [], `${label}: nothing is wider than the page`);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("KITCHEN-CARD-1 proof passed");
