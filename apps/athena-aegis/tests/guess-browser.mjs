// GUESS-WORD-1 browser proof: asked for in the chat, played with the keys of
// the page and of the computer, won, lost, and there again after a reload.
// Usage: NODE_PATH=$(npm root -g) node tests/guess-browser.mjs [folder]
// ONLY=pc,phone,window,small does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { GUESS_KEY, dateOf, dayWord } from "../ui/guess-game.mjs";
import { ANSWERS } from "../ui/guess-words.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/guess"), app = await launch(folder), today = dayWord(dateOf(new Date()));
// Tries that share letters with the word, so the picture shows all three marks.
const near = ANSWERS[5].filter(word => word !== today).map(word => [word, [...word].filter(letter => today.includes(letter)).length]).sort((a, b) => b[1] - a[1]).map(([word]) => word);
const SMALL = { ...PHONE, viewport: { width: 360, height: 640 } }, WINDOW = { viewport: { width: 1396, height: 889 } };
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE], ["window", WINDOW], ["small", SMALL]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { permissions: ["clipboard-read", "clipboard-write"] });
    const touch = !!options.isMobile, press = part => page.click(`#guess [data-guess=${part}]`), text = part => page.textContent(`#guess [data-guess=${part}]`), rows = () => page.locator("#guess .guess-line").evaluateAll(all => all.map(row => row.textContent));
    const enter = async word => { const done = await page.locator("#guess [data-mark].guess-orb").count(); if (touch) for (const letter of [...word, "Enter"]) await page.tap(`#guess [data-key=${letter}]`); else { await page.keyboard.type(word); await page.keyboard.press("Enter"); } await page.waitForFunction(count => document.querySelectorAll("#guess .guess-orb[data-mark]").length > count, done); };
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#guess *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1) && !node.closest(".guess-told"); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      // On the smallest phones a long meaning may scroll; while playing everything is there.
      if (size !== "small" || !["found", "lost"].includes(when)) assert.ok(await page.evaluate(() => { const root = document.querySelector("#guess"); return root.scrollHeight <= root.clientHeight + 1; }), `${size}, ${when}: all of it on the screen`);
    };
    await say("play a word game"); await page.waitForSelector("#guess[open]"); assert.equal(await page.getAttribute("[data-guess-kind=day]", "aria-pressed"), "true"); await inside("empty"); await page.waitForTimeout(400); await shot(`${size}-empty`);

    // Too short, and not a word: said, and no try is lost.
    if (touch) { await page.tap("#guess [data-key=q]"); await page.tap("#guess [data-key=Enter]"); } else { await page.keyboard.type("q"); await page.keyboard.press("Enter"); }
    assert.match(await text("said"), /Not enough/); for (const letter of "zqxv") if (touch) await page.tap(`#guess [data-key=${letter}]`); else await page.keyboard.press(letter);
    if (touch) await page.tap("#guess [data-key=Enter]"); else await page.keyboard.press("Enter"); await page.waitForFunction(() => /not in my dictionary/.test(document.querySelector("#guess [data-guess=said]").textContent)); assert.equal((await rows())[0], "QZQXV");
    for (let at = 0; at < 5; at++) if (touch) await page.tap("#guess [data-key=Backspace]"); else await page.keyboard.press("Backspace"); assert.equal((await rows())[0], "");
    await enter(near[0]); assert.match(await text("told"), /in its place|elsewhere/); await enter(near[1]); await press("hint"); assert.match(await text("said"), /^Letter \d is [A-Z]\.$/); await inside("hint"); await shot(`${size}-playing`);

    // The page is closed and the app starts again: the same game is there.
    await press("close"); await page.waitForSelector("#guess", { state: "hidden" }); await page.reload(); await openAbility(page, "nav-guess"); await page.waitForSelector("#guess[open]"); assert.deepEqual((await rows()).slice(0, 2), [near[0], near[1]].map(word => word.toUpperCase())); assert.equal(await page.isDisabled("#guess [data-guess=hint]"), true);
    await enter(today); await page.waitForSelector("#guess [data-guess=end]:not([hidden])"); assert.match(await text("title"), /in 3 tries/); await page.waitForFunction(() => document.querySelector("#guess [data-guess=means]").textContent.length > 5); await inside("found"); await page.waitForTimeout(200); await shot(`${size}-found`);
    await press("copy"); await page.waitForFunction(() => /^Copied/.test(document.querySelector("#guess [data-guess=said]").textContent)); const shared = await page.evaluate(() => navigator.clipboard.readText()); assert.match(shared, /3\/6\n/); assert.ok(!shared.toLowerCase().includes(today));

    // Another word, of six letters, and not found.
    await press("another"); assert.equal(await page.getAttribute("[data-guess-kind='5']", "aria-pressed"), "true"); await page.click("[data-guess-kind='6']"); const hidden = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).games[6].word, GUESS_KEY); assert.equal(await page.locator("#guess .guess-line:first-child .guess-orb").count(), 6); await inside("six");
    for (const word of ANSWERS[6].filter(word => word !== hidden).slice(0, 6)) await enter(word);
    await page.waitForSelector("#guess [data-guess=end]:not([hidden])"); assert.equal(await text("title"), "The word was"); assert.equal(await text("word"), hidden.toUpperCase()); assert.match(await text("stats"), /1 of 2/); await page.waitForTimeout(200); await inside("lost"); await shot(`${size}-lost`);
    await press("look"); await page.waitForSelector("#words[open] #word-name"); assert.equal((await page.textContent("#word-name")).toLowerCase(), hidden); await page.click("#words [data-word=close]");
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Guess the word: passes, pictures in ${folder}`);
} finally { await app.close(); }
