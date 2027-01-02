// TABLE-THINGS-1 browser proof: what a table compares has its picture, and amounts of one kind a bar, on a PC, a phone, a small one and in high contrast.
// Usage: NODE_PATH=$(npm root -g) [ONLY=pc,phone,small,strong] node tests/table-things-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const DRINKS = "Here they are side by side.\n\n| Drink | Caffeine | Price | Best for |\n|---|---|---|---|\n| Coffee | 95 mg | $3.50 | Mornings |\n| Black tea | 47 mg | $2.00 | Afternoons |\n| Water | 0 mg | $1.20 | Any time |\n| Orange juice | 0 mg | $4.25 | Breakfast |";
const TOWERS = "| Tower | Opened | Height |\n|---|---|---|\n| Eiffel Tower | 1889 | 330 m |\n| Empire State Building | 1931 | 443 m |\n| Burj Khalifa | 2010 | 828 m |";
let next = DRINKS; const app = await launch(process.argv[2] ?? "/tmp/table-things", { answer: () => next }), only = process.env.ONLY?.split(",");
try {
  for (const [label, options] of [["pc", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.tour": "done" } });
    if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
    const ask = async (words, answer) => { next = answer; await say(words); await page.waitForFunction(last => [...document.querySelectorAll("#messages .md-table")].at(-1)?.textContent.includes(last) && !document.querySelector("#olympus[data-state=thinking]"), answer.split("|").at(-2).trim()); await page.waitForTimeout(400); return page.evaluate(() => { const table = [...document.querySelectorAll("#messages .md-table>table")].at(-1); return { pictures: [...table.querySelectorAll("td[data-thing]")].map(cell => getComputedStyle(cell, "::before").backgroundImage.match(/assets\/(.+)\.webp/)?.[1]), bars: [...table.querySelectorAll(".table-bar")].map(cell => [cell.textContent, +cell.style.getPropertyValue("--part")]), wide: [...table.querySelectorAll(".table-bar")].every(cell => parseFloat(getComputedStyle(cell, "::after").width) > 20) }; }); };
    const drinks = await ask("how do these drinks compare for waking up", DRINKS); await shot(`${label}-drinks`);
    assert.deepEqual(drinks.pictures, ["food/coffee", "food/tea", "food/water", "food/juice"], label); assert.equal(drinks.bars.length, 8); assert.ok(drinks.wide); assert.deepEqual(drinks.bars[0], ["95 mg", 1]); assert.deepEqual(drinks.bars.at(-1), ["$4.25", 1]);
    const towers = await ask("how do those towers compare to each other", TOWERS); await shot(`${label}-towers`); assert.deepEqual(towers.pictures, []); assert.deepEqual(towers.bars.map(([text]) => text), ["330 m", "443 m", "828 m"], "years get no bar");
    assert.deepEqual(await tooWide(page, "#messages td,.message-content>p"), []); assert.deepEqual(errors, []); await context.close(); console.log(`${label}: passes`);
  }
} finally { await app.close(); }
