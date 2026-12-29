// Browser proof for VIEW-ROOM-1: in every picture view on a phone, large and small, in English and German, the card ends
// where the buttons begin. Chess in "Look back" has the most buttons.
// Usage: NODE_PATH=$(npm root -g) node tests/view-room-browser.mjs [outdir]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
import { roomBelow } from "./view-room.mjs";
import { openAbility } from "./open-ability.mjs";

const [, , folder = "/tmp/view-room-browser"] = process.argv, app = await launch(folder);
const SIZES = [["phone", { width: 390, height: 844 }, "en"], ["small", { width: 360, height: 640 }, "en"], ["german", { width: 390, height: 844 }, "de"]];
await Promise.all(SIZES.map(async ([name, viewport, language]) => {
  const { page, errors } = await app.open({ ...PHONE, viewport, reducedMotion: "reduce" }, { storage: { "athena.language.v1": language } });
  page.setDefaultTimeout(40_000);
  for (const [nav, id] of [["nav-solar", "solar"], ["nav-chess", "chess"], ["nav-graphs", "graphs"], ["nav-molecules", "molecules"], ["nav-body", "body-view"], ["nav-sky", "sky"]]) {
    await openAbility(page, nav); await page.waitForTimeout(1500);
    await page.screenshot({ path: `${folder}/${name}-${id}.png` }); await roomBelow(page, id, name === "small" ? 60 : 120);
    if (id === "chess") { await page.locator("#chess .chess-modes [data-mode=review]").click(); await page.waitForTimeout(500); await page.screenshot({ path: `${folder}/${name}-look-back.png` }); await roomBelow(page, id, name === "small" ? 60 : 120); }
    const browse = page.locator(`#${id} .pulse-foot :is([data-solar=browse],[data-graph=browse],[data-mol=browse],[data-body=browse])`);
    if (await browse.count()) { await browse.click(); await roomBelow(page, id, name === "small" ? 240 : 420); await page.screenshot({ path: `${folder}/${name}-${id}-list.png` }); await browse.click(); }
    assert.deepEqual(await tooWide(page, `#${id} :is(.pulse-tools,.solar-scales) button`), [], `${name} ${id}: words fit`);
    await page.locator(`#${id} [data-frame=back]`).click();
  }
  assert.deepEqual(errors, [], name);
}));
await app.close(); console.log("view-room-browser: passed");
