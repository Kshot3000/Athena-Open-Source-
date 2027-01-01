// FIRST-PAGES-2, -3 and -4 browser proof: the twelve tools that opened on one field or a small panel open on a
// first page with a picture, on a PC and on a phone, and what is on it works.
// Usage: NODE_PATH=$(npm root -g) node tests/first-pages-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const RECIPE = "# Tomato soup\nServes: 4\n\n**Ingredients**\n- 2 lb tomatoes\n- 1 onion\n- 2 cups broth\n\n**Instructions**\n1. Chop the onion and cook it in a pot over medium heat for 5 minutes.\n2. Add the tomatoes and the broth and simmer for 20 minutes.\n3. Blend until smooth.";
const app = await launch(process.argv[2] ?? "/tmp/first-pages", { answer: () => RECIPE });
// The picture of each, and what must be in sight without scrolling on a PC.
const PAGES = [["nav-cook", "cook", ".cook-none .start-art", "#cook-dish"], ["nav-room", "room", ".room-ask .start-art", "[data-room=start]"], ["nav-map", "map", ".streets-get .start-art", "#map-where"],
  ["nav-lists", "lists", ".lists-art", "#lists-quick"], ["nav-track", "track", ".track-art", "#track-quick"], ["nav-home", "home", ".home-hello .start-art", ".home-link input"],
  ["nav-studio", "studio", ".start-kind img", "#studio-ask"], ["nav-lessons", "lessons", ".start-art", "#lessons-field"],
  ["nav-recorder", "recorder", ".start-art", "[data-rec=record]"], ["nav-flash", "flash", ".start-art", "[data-fl=topic]"], ["nav-scores", "scores", ".start-art", "[data-sc=start]"], ["nav-family", "family", ".start-art", "[data-fam=begin] button"]];
try {
  for (const [size, options] of [["pc", { ...DESKTOP, reducedMotion: "reduce" }], ["phone", { ...PHONE, reducedMotion: "reduce" }]]) {
    const { page, errors, shot, context } = await app.open(options, {});
    const open = async (nav, id) => { await page.evaluate(nav => document.getElementById(nav).click(), nav); await page.waitForSelector(`#${id}[open]`); };
    const shut = async () => { await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(each => each.close())); await page.waitForTimeout(150); };
    for (const [nav, id, art, first] of PAGES) {
      await open(nav, id); await page.waitForFunction(art => { const img = document.querySelector(art); return img?.complete && img.naturalWidth > 0; }, `#${id} ${art}`, { timeout: 8000 });
      const seen = await page.evaluate(([id, art, first]) => {
        const box = which => document.querySelector(`#${id} ${which}`).getBoundingClientRect(), a = box(art), f = box(first), view = document.getElementById(id);
        return { art: [Math.round(a.width), Math.round(a.height)], artIn: a.top >= 0 && a.bottom <= innerHeight, firstIn: f.width > 0 && f.top >= 0 && f.bottom <= innerHeight,
          // A row of names that is pushed sideways on a phone may run on; nothing else may.
          past: [...view.querySelectorAll("*")].filter(node => { const r = node.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1 && !node.closest(".track-side,.lists-side"); }).map(node => node.className).join(" "), small: [...view.querySelectorAll("p,li,small,button,h3,strong")].filter(node => node.getClientRects().length && node.textContent.trim() && parseFloat(getComputedStyle(node).fontSize) < 12).length };
      }, [id, art, first]);
      assert.ok(seen.art[0] >= 120 && seen.art[1] >= 90, `${size} ${id}: the picture is ${seen.art.join(" x ")}`);
      assert.equal(seen.past, "", `${size} ${id}: nothing reaches past the edge`); assert.equal(seen.small, 0, `${size} ${id}: no letters under 12 px`);
      if (size === "pc") assert.ok(seen.artIn && seen.firstIn, `${size} ${id}: the picture and the first thing to use are in sight`);
      await shot(`${size}-${id}`); await shut();
    }
    // Flash cards: nothing lies on anything else, and with a set of one's own only the question and the names stay.
    await open("nav-flash", "flash");
    const rows = () => page.$$eval("#flash .fl-ask > div, #flash .fl-ready, #flash .fl-mine", all => all.map(node => node.getBoundingClientRect()).filter(box => box.height).map(({ top, bottom }) => [top, bottom]));
    for (const [at, [top]] of (await rows()).entries()) if (at) assert.ok(top >= (await rows())[at - 1][1], `${size} flash: the cards begin under the field`);
    await page.click("#flash [data-fl=tables]"); await page.click("#flash [data-fl=all]"); await page.waitForSelector("#flash .fl-set");
    assert.equal(await page.isVisible("#flash .start-art"), false); assert.equal(await page.isVisible("#flash .fl-idea small"), false); await shot(`${size}-flash-used`); await shut();
    // Score keeper: the temple is back behind the game.
    await open("nav-scores", "scores"); assert.ok(await page.$eval("#scores", node => node.hasAttribute("data-setting"))); await page.click("#scores [data-sc=start]"); assert.equal(await page.$eval("#scores", node => node.hasAttribute("data-setting")), false); await shut();
    // Lists: one press adds, the picture goes, the rest of the ideas stay until the list has a few.
    await open("nav-lists", "lists");
    assert.deepEqual(await page.$$eval("#lists .lists-idea", all => all.map(each => each.textContent)), ["Milk", "Eggs", "Bread", "Coffee", "Bananas", "Butter"]);
    assert.equal(await page.isVisible("#lists .lists-hint"), size === "pc", "the hint stands where the stars are, on a wide window");
    await page.click("#lists .lists-idea"); await page.waitForSelector("#lists .lists-items li");
    assert.equal(await page.isVisible("#lists .lists-art"), false); assert.equal(await page.isVisible("#lists .lists-hint"), false);
    assert.deepEqual(await page.$$eval("#lists .lists-idea", all => all.map(each => each.textContent)), ["Eggs", "Bread", "Coffee", "Bananas", "Butter"]);
    for (let n = 0; n < 3; n++) await page.click("#lists .lists-idea");
    assert.equal(await page.locator("#lists .lists-items li").count(), 4); assert.equal(await page.locator("#lists .lists-idea").count(), 0, "four things on it: the ideas are gone");
    await shot(`${size}-lists-used`); await shut();
    // Keep track: written down, the picture makes room for the entry.
    await open("nav-track", "track"); await page.fill("#track-quick", "12.50 lunch"); await page.keyboard.press("Enter"); await page.waitForSelector("#track .track-item");
    assert.equal(await page.isVisible("#track .track-art"), false); await shut();
    // Cook with me: a dish to press is written and opens as steps.
    await open("nav-cook", "cook"); await page.click("#cook .cook-none .start-idea"); await page.waitForFunction(() => !document.querySelector("#cook [data-cook=go]").hidden, null, { timeout: 20000 });
    assert.equal(await page.textContent("#cook-title"), "Tomato soup"); assert.equal(await page.isVisible("#cook .cook-none"), false); await shot(`${size}-cook-begun`); await shut();
    // Studio: a card says what it is to be and what about, and nothing is made before Make is pressed. Before anything is made there is no empty list beside the page.
    await open("nav-studio", "studio"); assert.equal(await page.isVisible("#studio .pulse-side"), false); await page.click('#studio .start-kind[data-kind="sheet"]');
    assert.equal(await page.inputValue("#studio-kind"), "sheet"); assert.equal(await page.inputValue("#studio-ask"), "a monthly household budget, planned and actual"); assert.equal(await page.getAttribute("#studio", "data-kind"), "none");
    await page.click("#studio [data-studio=make]"); await page.waitForFunction(() => document.getElementById("studio").dataset.kind === "sheet"); assert.ok(await page.locator("#studio .pulse-bar #studio-ask").count(), "with work open the field stands in the bar"); await shut();
    // Lessons: a subject begins at once, and the field goes to the bar.
    await open("nav-lessons", "lessons"); assert.equal(await page.isVisible("#lessons .pulse-side"), false); assert.equal(await page.locator("#lessons .lessons-subjects button").count(), 21);
    await page.fill("#lessons-field", "how the tides work"); await page.press("#lessons-field", "Enter"); await page.waitForFunction(() => document.getElementById("lessons").dataset.page === "lesson"); assert.ok(await page.locator("#lessons .pulse-bar #lessons-field").count(), "with a lesson open the field stands in the bar"); await shut();
    assert.deepEqual(errors, [], size);
    await context.close();
    console.log(`${size}: passed`);
  }
} finally { await app.close(); }
