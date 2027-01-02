// FIND-OWN-1: everyday words of somebody who reads another language, in Find and in Explore.
// node tests/find-own-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/find-own", { bars: true, answer: () => "Gern." });
const looks = [["de", { viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, [["wecker", "Erinnerungen"], ["mobel", "Raumplaner"]]], ["fr", { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" }, [["reveil", "Rappels"], ["carte", "Cartes"]]]];
await Promise.all(looks.map(async ([code, options, asks]) => {
  const { page, shot, errors } = await app.open(options, { storage: { "athena.language.v1": code } });
  await page.waitForTimeout(800);
  const phone = code === "fr", menu = async () => { if (phone) { await page.click("#mobile-menu"); await page.waitForTimeout(400); } };
  await menu(); await (phone ? page.click("#oly-find") : page.keyboard.press("Control+k")); await page.waitForSelector("#oly-search", { state: "visible" });
  for (const [words, name] of asks) {
    await page.fill("#oly-search", words);
    assert.equal(await page.textContent("#oly-matches .oly-row strong"), name, `${code}: ${words}`);
  }
  await shot(`${code}-find`);
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  await menu(); await page.click('[data-group="explore"]'); await page.waitForSelector("#oly-explore", { state: "visible" });
  await page.fill("#oly-explore", asks[0][0]);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".oly-abilities>*:not(.oly-away)")].filter(card => card.getClientRects().length).map(card => card.querySelector("strong,b").firstChild.textContent.trim())), [asks[0][1]], `${code}: Explore`);
  await shot(`${code}-explore`);
  // ASKS-ABROAD-1: a row with no page of its own is asked at once, and the app answers in the same language.
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  await menu(); await (phone ? page.click("#oly-find") : page.keyboard.press("Control+k")); await page.waitForSelector("#oly-search", { state: "visible" });
  await page.fill("#oly-search", phone ? "calculatrice" : "taschenrechner");
  assert.equal(await page.textContent("#oly-matches .oly-row strong"), phone ? "Calculatrice" : "Taschenrechner");
  await shot(`${code}-find-ask`);
  assert.match(await page.textContent("#oly-matches .oly-row"), phone ? /«\s.+\s»/ : /„.+“/, `${code}: quotation marks`);
  await page.click("#oly-matches .oly-row"); assert.match(await page.inputValue("#prompt"), /15 %/); await page.keyboard.press("Enter"); 
  await page.waitForTimeout(1500);
  await shot(`${code}-asked`);
  const last = await page.evaluate(() => document.querySelector("#messages,.messages").innerText);
  assert.match(last, /\b12\b/, `${code}: the answer`);
  assert.deepEqual(errors ?? [], []);
}));
await app.close();
console.log("find-own: ok");
