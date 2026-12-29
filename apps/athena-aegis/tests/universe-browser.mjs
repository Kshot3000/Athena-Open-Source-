// Browser proof for Universe: out from the planets and back, places by name and by chat, the journey, on a PC and a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/universe-browser.mjs [outdir] [pc|phone]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";
import { roomBelow } from "./view-room.mjs";
import { openAbility } from "./open-ability.mjs";

const [, , folder = "/tmp/universe-browser", only] = process.argv, app = await launch(folder, {}), problems = [];
async function proof(name, size) {
  const { page } = await app.open({ ...size, reducedMotion: "reduce" }); page.on("pageerror", error => problems.push(`${name}: ${error.message}`));
  const is = scale => page.waitForFunction(want => document.querySelector("#solar").dataset.scale === want, scale, { timeout: 20000 }), title = text => page.waitForFunction(want => document.querySelector("#solar [data-solar=detail]").textContent.includes(want), text, { timeout: 20000 });
  const far = () => page.locator("#solar [data-solar=far]").textContent(), go = async what => { await page.fill("#solar-find", what); await page.keyboard.press("Enter"); };
  await openAbility(page, "nav-solar"); await page.waitForTimeout(2500); await is("planets");
  for (const scale of ["stars", "galaxy", "galaxies", "universe"]) { await page.locator(`#solar .solar-scales [data-scale=${scale}]`).click(); await is(scale); await page.waitForTimeout(700); await page.screenshot({ path: `${folder}/${name}-${scale}.png` }); assert.deepEqual(await tooWide(page, "#solar button, #solar [data-solar=far]"), [], `${name} ${scale}: words fit`); if (name === "phone") await roomBelow(page, "solar"); }
  assert.match(await far(), /93 billion light years across/);
  await go("black hole"); await title("Sagittarius A*"); await page.waitForTimeout(900); await page.screenshot({ path: `${folder}/${name}-hole.png` });
  await go("Saturn"); await is("planets"); await title("Saturn"); await go("Narnia"); assert.equal(await page.evaluate(() => document.querySelector("#solar").dataset.scale), "planets", "an unknown name changes nothing");
  if (name === "phone") {
    assert.ok(await page.locator("#solar [data-solar=status]").isVisible(), "phone: she says that she does not have it"); await page.screenshot({ path: `${folder}/phone-list.png` });
    assert.ok(await page.evaluate(() => { const box = document.querySelector("#solar .pulse-side").getBoundingClientRect(); return [...document.querySelectorAll("#solar .solar-row")].filter(row => { const at = row.getBoundingClientRect(); return at.height && at.top >= box.top && at.bottom <= box.bottom; }).length; }) >= 5, "phone: the list shows many worlds at once");
    await page.click("#solar [data-solar=browse]"); await roomBelow(page, "solar");
  }
  if (name === "pc") { // The wheel alone leads from the planets into the stars.
    await page.locator("#solar .solar-scales [data-scale=planets]").click(); await page.waitForTimeout(600); const box = await page.locator("#solar [data-solar=canvas]").boundingBox(); await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5);
    for (let i = 0; i < 60 && await page.evaluate(() => document.querySelector("#solar").dataset.scale === "planets"); i++) { await page.mouse.wheel(0, 500); await page.waitForTimeout(60); }
    await is("stars");
  }
  await page.locator("#solar [data-solar=journey]").click(); await page.waitForTimeout(1500); assert.ok((await page.locator("#solar [data-solar=caption]").textContent()).trim().length > 20, `${name}: she tells about the first stop`);
  assert.match(await page.locator("#solar [data-solar=tour]").textContent(), /stop/i); await page.locator("#solar [data-solar=tour]").click(); await page.locator("#solar [data-solar=close]").click(); await page.waitForTimeout(500); assert.equal(await page.locator("#solar").isVisible(), false);
}
await Promise.all([["pc", { ...DESKTOP, viewport: { width: 1280, height: 800 } }], ["phone", PHONE]].filter(([name]) => !only || only === name).map(([name, size]) => proof(name, size)));
assert.deepEqual(problems, []); console.log("universe-browser: passed"); process.exit(0);
