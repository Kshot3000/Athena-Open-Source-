// COOK-END-1 browser proof: the last page of Cook with me. It wishes a good meal when every step and every timer is done,
// keeps the pot on the fire while one still runs, and answers what people ask afterwards, in sight, on every size.
// Usage: NODE_PATH=$(npm root -g) node tests/cook-end-browser.mjs [folder]
// ONLY=pc,low,phone,small,german picks a size, SHARP=1 takes the pictures twice as sharp. Her answer is a stand-in.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const SOUP = `## Tomato soup

Serves 2

**Ingredients**
- 1 onion
- 2 cans of tomatoes

**Instructions**
1. Chop the onion and fry it until soft.
2. Add the tomatoes and let it simmer for 20 minutes.`;
const PAIRS = "Grilled cheese on crusty bread, and a green salad with lemon.", asked = [];
const app = await launch(process.argv[2] ?? "/tmp/cook-end-proof", { answer(prompt, request) { asked.push(request.messages.at(-1).content); return /My question/.test(prompt) ? PAIRS : SOUP; } });
const init = () => { const real = Date.now.bind(Date); globalThis.skip = 0; Date.now = () => real() + globalThis.skip; };
const only = process.env.ONLY?.split(","), sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {};
const SIZES = [["pc", { viewport: { width: 1396, height: 889 }, ...sharp }], ["low", { viewport: { width: 1366, height: 620 } }], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", { ...PHONE }]].filter(([name]) => !only || only.includes(name));

for (const [name, options] of SIZES) {
  const german = name === "german", { context, page, errors, say, shot } = await app.open(options, { init, storage: { "athena.sounds.v1": "off", ...german && { "athena.language.v1": "de" } } }), ui = key => `#cook [data-cook="${key}"]`, asks = page.locator("#cook [data-cook=asks] button");
  const reads = (key, words) => page.waitForFunction(([at, text]) => document.querySelector(at).textContent === text, [ui(key), words]), picture = file => page.waitForFunction(([at, end]) => { const art = document.querySelector(at); return art.src.endsWith(end) && art.complete && art.naturalWidth > 0; }, [ui("art"), file]);
  /** Inside the scrolling middle, and not under its edge. */
  const inSight = key => page.$eval(ui(key), node => { const at = node.getBoundingClientRect(), room = document.querySelector("#cook .cook-stage").getBoundingClientRect(); return at.top >= room.top - 1 && at.bottom <= room.bottom + 1; });
  await say("recipe for tomato soup"); await page.locator(".message-action", { hasText: german ? /koch/i : "Cook with me" }).click(); await page.waitForSelector("#cook[data-page=ready]"); assert.ok(await page.locator(ui("asks")).isHidden());
  await page.click(ui("next")); await page.click(ui("next")); await page.waitForSelector("#cook .cook-start:visible"); assert.ok(await page.locator(ui("art")).isHidden(), "no picture beside a step"); await page.click("#cook .cook-start"); await page.click(ui("next")); await page.waitForSelector("#cook[data-page=end]");
  // The soup still simmers.
  await reads("step", german ? "Fast fertig" : "Nearly there"); await reads("after", german ? "Ein Timer läuft noch." : "A timer is still running."); await picture("start/cook.webp"); assert.equal(await page.locator("#cook [data-cook=asks] button:visible").count(), 1, "nobody has leftovers yet"); await page.waitForTimeout(500); await shot(`${name}-1-nearly`); assert.deepEqual(await tooWide(page, "#cook, #cook *"), []);
  // Its timer rings, and the page turns by itself.
  await page.evaluate(() => { globalThis.skip += 1_201_000; }); await reads("step", german ? "Guten Appetit." : "Enjoy your meal."); await reads("after", german ? "Alle Schritte sind erledigt." : "Every step is done."); await picture("start/served.webp");
  await page.locator("#cook .cook-acts button:last-child").click(); await page.waitForFunction(() => !document.querySelector("#cook .cook-timer")); await page.evaluate(at => { document.querySelector(at).textContent = ""; }, ui("said")); await page.waitForTimeout(400); await shot(`${name}-2-done`);
  assert.equal(await asks.count(), 3); assert.deepEqual(await tooWide(page, "#cook, #cook *"), []); assert.ok(await inSight("asks"), "all three can be pressed without scrolling");
  // What the app knows comes from the chart at once, the rest from her, with the recipe.
  const before = asked.length; await asks.nth(0).click(); await reads("said", german ? "Reste halten im Kühlschrank 3 bis 4 Tage. Das steht in der US-Tabelle zur Lebensmittelsicherheit, für einen Kühlschrank mit 4 °C oder kälter." : "Leftovers keep 3 to 4 days in the fridge. That is from the US food safety chart, for a fridge at 40°F (4°C) or colder."); await page.waitForTimeout(400); assert.ok(await inSight("said")); await shot(`${name}-3-keeps`);
  await asks.nth(1).click(); await page.waitForFunction(at => /74 ?°C/.test(document.querySelector(at).textContent), ui("said")); await page.waitForTimeout(400); assert.ok(await inSight("said"), "the long answer too"); await shot(`${name}-4-reheat`); assert.equal(asked.length, before, "neither was asked of her model");
  await asks.nth(2).click(); await reads("said", PAIRS); await page.waitForTimeout(400); assert.ok(await inSight("said")); assert.equal(asked.length, before + 1); assert.ok(asked.at(-1).includes(`My question: ${german ? "Was passt gut dazu?" : "What goes well with it?"}`)); assert.match(asked.at(-1), /cooking "Tomato soup"[\s\S]*I have done every step\./); await shot(`${name}-5-pairs`);
  // Back is a step again, without any of it, and Close is the end.
  await page.click(ui("back")); await page.waitForSelector("#cook[data-page=step]"); for (const key of ["art", "after", "asks"]) assert.ok(await page.locator(ui(key)).isHidden(), key);
  await page.click(ui("next")); await reads("step", german ? "Guten Appetit." : "Enjoy your meal."); await page.click(ui("next")); assert.equal(await page.locator("#cook[open]").count(), 0);
  assert.deepEqual(errors, []); await context.close(); console.log(`${name}: passed`);
}
await app.close();
