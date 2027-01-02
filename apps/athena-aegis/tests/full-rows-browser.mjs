// FULL-ROWS-1 browser proof: every shelf of a tab and of Explore ends in a full row, and a wide card's words fit beside its picture.
// Usage: NODE_PATH=$(npm root -g) [ONLY=pc,big,german,phone,small] node tests/full-rows-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/full-rows", {}), only = process.env.ONLY?.split(",");
try {
  for (const [label, options, more] of [["pc", DESKTOP], ["big", { viewport: { width: 2560, height: 1300 } }], ["german", DESKTOP, { "athena.language.v1": "de" }], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }]].filter(([label]) => !only || only.includes(label))) {
    const { page, errors, shot, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.tour": "done", ...more } });
    const look = () => page.evaluate(() => [...document.querySelectorAll(".oly-page:not([hidden]) .oly-abilities")].filter(shelf => shelf.offsetWidth && getComputedStyle(shelf).display === "grid").map(shelf => {
      const columns = getComputedStyle(shelf).gridTemplateColumns.split(" ").length, cards = [...shelf.children].filter(card => card.offsetWidth), cells = cards.reduce((sum, card) => sum + (card.classList.contains("ability-wide") ? 2 : 1), 0), count = cards.length, holes = (columns - count % columns) % columns;
      const over = cards.filter(card => { const copy = card.querySelector(".ability-copy"), look = card.closest(".ability") ?? card.querySelector(".ability"); return copy.scrollWidth > copy.clientWidth + 1 || copy.offsetHeight > look.offsetHeight + 1; }).map(card => card.textContent);
      return { count, columns, full: cells % columns === 0 || columns === 1 || count < holes * (columns - 1), wide: cells - count, over };
    }));
    let wide = 0;
    for (const tab of ["files", "world", "create", "learn", "play", "day", "explore"]) {
      await page.evaluate(tab => document.querySelector(`.oly-tab[data-group=${tab}]`).click(), tab); await page.waitForTimeout(300);
      for (const shelf of await look()) { assert.ok(shelf.full, `${label}, ${tab}: ${JSON.stringify(shelf)}`); assert.deepEqual(shelf.over, [], `${label}, ${tab}`); wide += shelf.wide; }
      if (tab === "play") await shot(`${label}-play`);
    }
    for (const words of ["photo", "music", "paint"]) { await page.fill("#oly-explore", words); await page.waitForTimeout(250); for (const shelf of await look()) { assert.ok(shelf.full, `${label}, "${words}": ${JSON.stringify(shelf)}`); assert.deepEqual(shelf.over, [], `${label}, "${words}"`); wide += shelf.wide; } await shot(`${label}-${words}`); }
    assert.ok(wide > 0, label); assert.deepEqual(errors, []); await context.close(); console.log(`${label}: passes, ${wide} wide cards`);
  }
} finally { await app.close(); }
