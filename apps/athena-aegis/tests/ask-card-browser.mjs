// ASK-CARD-1 browser proof: her own card asks, in the middle of the window; the careful answer has the
// keyboard; Escape and a press beside it mean no; only the other button means yes.
// Usage: NODE_PATH=$(npm root -g) node tests/ask-card-browser.mjs [output folder]
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
const folder = process.argv[2] ?? "/tmp/ask-card", app = await launch(folder, { answer: () => "Yes." });
await Promise.all([["pc", DESKTOP, "en"], ["phone", PHONE, "de"]].map(async ([label, options, language]) => {
  const { page, errors } = await app.open({ reducedMotion: "reduce", ...options }, { storage: { "athena.tour": "done", "athena.language.v1": language } }); await page.waitForTimeout(1500);
  const ask = () => page.evaluate(async () => { const { askCard } = await import("./ask-card.mjs"); globalThis.told = null; void askCard("Update Athena to 0.2.0 now?", { more: "She closes, updates and opens again. Her brain, voice and hearing stay on this PC. Chats you have not chosen to keep are lost.", yes: "Update now", no: "Not now", thing: "./assets/signs/updates.webp", lit: true }).then(said => { globalThis.told = said; }); });
  const card = page.locator("dialog.ask-card"), told = async () => { await card.waitFor({ state: "detached" }); return page.evaluate(() => globalThis.told); };
  await ask(); await card.waitFor(); await page.waitForTimeout(500); await page.screenshot({ path: join(folder, `${label}.png`) });
  const seen = await card.evaluate(node => { const box = node.getBoundingClientRect(); return { left: box.left, right: innerWidth - box.right, top: box.top, foot: innerHeight - box.bottom, wide: node.scrollWidth - node.clientWidth, focus: node.querySelector("button") === document.activeElement, words: node.textContent, picture: node.querySelector("img").naturalWidth }; });
  assert.ok(Math.abs(seen.left - seen.right) < 2 && Math.abs(seen.top - seen.foot) < 2, label); assert.ok(seen.left >= 0 && seen.wide <= 0); assert.ok(seen.focus, "no has the keyboard"); assert.ok(seen.picture > 0);
  assert.match(seen.words, language === "de" ? /Athena jetzt auf 0\.2\.0 aktualisieren\?.*gehen verloren\..*Jetzt aktualisieren/ : /Update Athena to 0\.2\.0 now\?/);
  await page.keyboard.press("Escape"); assert.equal(await told(), false); await ask(); await card.waitFor(); await page.mouse.click(4, 4); assert.equal(await told(), false);
  await ask(); await card.waitFor(); await page.keyboard.press("Enter"); assert.equal(await told(), false, "Enter is the careful answer"); await ask(); await card.locator("button").last().click(); assert.equal(await told(), true);
  assert.deepEqual(errors, [], label); console.log(`${label}: ok`);
}));
process.exit(0);
