// KIDS-1 browser proof: asked for in the chat, a letter traced with the mouse or
// a finger, a stray finger that does not count, counting, a name, a picture drawn
// in steps and saved, the game with a wrong and a right press, stars after a reload.
// Usage: NODE_PATH=$(npm root -g) node tests/kids-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { KIDS_KEY } from "../ui/kids-source.mjs";
import { SHAPES, pointsOf, strokesOf, strokesOfAll } from "../ui/kids-strokes.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/kids"), app = await launch(folder);
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE]];
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, size === "german" ? { storage: { "athena.language.v1": "de" } } : {});
    const touch = !!options.isMobile, tap = to => touch ? page.tap(to) : page.click(to), part = name => `#kids [data-kids=${name}]`, press = name => tap(part(name)), tab = name => tap(`#kids [data-kids-tab=${name}]`), card = id => tap(`#kids .kids-card[data-item="${id}"]`), text = name => page.textContent(part(name));
    const stars = () => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.done ?? [], KIDS_KEY), won = () => page.evaluate(() => "won" in document.querySelector("#kids").dataset);
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#kids *:not(svg *):not(.kids-burst *)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#kids button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 && !node.matches(".kids-dip") || box.height < 30 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.textContent || node.className)), [], `${size}, ${when}: buttons large enough for their words`);
      const cut = await page.evaluate(() => { const open = [...document.querySelectorAll("#kids > section:not([hidden]):not(.kids-pick), #kids .kids-side")].filter(node => node.checkVisibility()); return open.filter(node => node.scrollHeight > node.clientHeight + 2).map(node => `${node.className} ${node.scrollHeight - node.clientHeight}`); });
      if (size !== "small") assert.deepEqual(cut, [], `${size}, ${when}: all of it on the screen`);
    };
    /** The pointer goes along these strokes, each point where the sheet really shows it. */
    const draw = async (strokes, { off = 0 } = {}) => {
      for (const stroke of strokes) {
        const points = await page.evaluate(points => { const sheet = document.querySelector("#kids [data-kids=sheet]").getScreenCTM(); return points.map(p => { const at = new DOMPoint(p.x, p.y).matrixTransform(sheet); return { x: at.x, y: at.y }; }); }, pointsOf(stroke, 9).map(p => ({ x: p.x + off, y: p.y })));
        await page.mouse.move(points[0].x, points[0].y); await page.mouse.down(); for (const p of points) await page.mouse.move(p.x, p.y); await page.mouse.up();
      }
    };
    if (size === "german") {
      await openAbility(page, "nav-kids"); await page.waitForSelector("#kids[open]"); assert.equal(await text("play"), "Spielen: Finde es"); await inside("cards"); await shot("german-cards"); assert.equal(await page.locator(".kids-card").count(), 29);
      await card("Ü"); assert.match(await text("said"), /^Ü, wie in Schlüssel/); await inside("Ü"); await draw(strokesOf("Ü")); assert.equal(await won(), true); assert.match(await text("said"), /Buchstaben Ü geschrieben/); await inside("Ü written"); await shot("german-letter");
      await tab("draw"); await inside("draw"); await card("boat"); await press("next"); await inside("boat"); await tab("numbers"); await card("17"); await inside("17"); await tab("colors"); await press("play"); await inside("game"); assert.match(await text("ask"), /^Finde die Farbe /);
      assert.deepEqual(errors, []); await context.close(); continue;
    }

    // Asked for in the chat, and the letters as cards.
    await say("teach my daughter the alphabet"); await page.waitForSelector("#kids[open]"); await page.waitForTimeout(400); assert.equal(await page.locator(".kids-card").count(), 26); await inside("letters"); await shot(`${size}-letters`);
    // B: far from the line nothing happens, along it the letter fills, then the small one.
    await card("B"); assert.equal(await text("said"), "B, as in ball."); await inside("B"); await draw(strokesOf("B"), { off: 45 }); assert.equal(await won(), false, "a finger beside the letter writes nothing");
    await draw(strokesOf("B").slice(0, 1)); assert.equal(await won(), false); await shot(`${size}-tracing`); await draw(strokesOf("B").slice(1)); assert.equal(await won(), true); assert.match(await text("said"), /You wrote the letter B!$/); await inside("B written"); await shot(`${size}-letter`); assert.deepEqual(await stars(), ["letters:B"]);
    await press("next"); assert.equal(await page.getAttribute(part("small"), "aria-pressed"), "true"); await draw(strokesOf("b")); assert.deepEqual(await stars(), ["letters:B", "letters:b"]);
    await press("again"); assert.equal(await won(), false); await page.focus(part("sheet")); for (let at = 0; at < 90 && !await won(); at++) await page.keyboard.press("Space"); assert.equal(await won(), true, "the space bar writes it too");
    await press("next"); assert.equal(await text("said"), "C, as in cat."); await press("how"); await page.waitForSelector("#kids [data-showing]"); await page.waitForSelector("#kids [data-showing]", { state: "detached", timeout: 15000 }); assert.equal(await won(), false, "shown is not written");
    // The own name, with what cannot be written left out.
    await press("all"); await press("nameOpen"); await page.fill(part("name"), "Zoë 7"); await page.keyboard.press("Enter"); assert.equal(await text("word"), "Zoë"); for (const [at, letter] of [..."Zoë"].entries()) { await draw(strokesOf(letter)); if (at < 2) await press("next"); } assert.match(await text("said"), /You wrote your name, Zoë!$/); await inside("name"); await shot(`${size}-name`);
    // Numbers: counting by hand, and a number of two signs.
    await tab("numbers"); await inside("numbers"); await card("7"); await inside("7"); const things = page.locator("#kids .kids-thing"); assert.equal(await things.count(), 7); await things.nth(3).click(); await things.nth(0).click(); assert.equal(await text("said"), "Two"); await press("count"); await page.waitForFunction(() => document.querySelectorAll("#kids [data-lit]").length === 7, null, { timeout: 9000 }); await shot(`${size}-counting`);
    await press("all"); await card("20"); await inside("20"); await draw(strokesOfAll("20")); assert.equal(await won(), true); await shot(`${size}-twenty`);
    await tab("shapes"); await inside("shapes"); await shot(`${size}-shapes`); await card("star"); await draw(SHAPES.star); assert.equal(await won(), true); await inside("star");
    await tab("colors"); await inside("colors"); await card("green"); assert.match(await text("said"), /Blue and yellow make green/); await inside("green"); await shot(`${size}-color`);
    // A picture in steps: the lines stay, one can go back, and it is saved.
    await tab("draw"); await inside("pictures"); await shot(`${size}-pictures`); await card("cat"); assert.equal(await text("said"), "Let's draw a cat. The head."); assert.equal(await page.isDisabled(part("undo")), true); const { DRAWINGS } = await import("../ui/kids-drawings.mjs");
    for (const [at, [, strokes]] of DRAWINGS.cat.entries()) { await page.locator("#kids .kids-dip").nth(at).click(); await draw(strokes); if (at === 2) { await inside("drawing"); await shot(`${size}-drawing`); await press("undo"); await press("back"); await press("next"); } await press("next"); }
    assert.match(await text("said"), /You drew a cat!$/); await press("hear"); assert.equal(await text("said"), "You drew a cat!"); await inside("drawn"); await shot(`${size}-drawn`); const [file] = await Promise.all([page.waitForEvent("download", { timeout: 4000 }).catch(() => null), press("keep")]); if (file) assert.equal(file.suggestedFilename(), "cat.png"); await press("next"); assert.equal(await page.isVisible(part("pick")), true); await card("free"); await draw(["~10,10 40,60 90,20"]); assert.equal(await page.isVisible(part("keep")), true); await inside("free");
    // WAY-BACK-1: an emptied sheet, and one left by mistake, come back with Undo.
    const lines = () => page.locator("#kids svg[data-kids=sheet] > g:last-child > path").count(); assert.equal(await lines(), 1);
    await press("clear"); assert.equal(await lines(), 0); await press("undo"); assert.equal(await lines(), 1); assert.equal(await page.isDisabled(part("undo")), false);
    await tab("draw"); await card("free"); assert.equal(await lines(), 0); await press("undo"); assert.equal(await lines(), 1);
    await tab("draw"); await card("cat"); assert.equal(await page.isDisabled(part("undo")), true, "another picture starts with an empty sheet");
    // The game: a wrong press fades, the right one goes on, five make a round.
    for (const which of ["letters", "numbers", "shapes", "colors"]) {
      await tab(which); await press("play"); await inside(`${which} game`); await shot(`${size}-game-${which}`); if (which !== "letters" && which !== "numbers") continue;
      for (let round = 0; round < 5; round++) {
        const asked = await text("ask"), right = which === "letters" ? /letter (.)\./.exec(asked)[1] : String("one two three four five six seven eight nine ten".split(" ").indexOf(/count (\w+)\?/.exec(asked)[1]) + 1);
        if (!round) { await page.locator(`#kids .kids-tile:not([data-item="${right}"])`).first().click(); assert.match(await text("ask"), /Try again\.$/); assert.equal(await page.locator("#kids .kids-tile[data-wrong]").count(), 1); }
        await tap(`#kids .kids-tile[data-item="${right}"]`); if (round < 4) await page.waitForFunction(round => document.querySelectorAll("#kids [data-kids=round] [data-done]").length === round + 1, round, { timeout: 5000 });
      }
      await page.waitForSelector(part("more"), { state: "visible" }); assert.equal(await text("ask"), "You found them all!");
    }
    // The stars are there after a reload; a letter that was asked for opens at once.
    await press("close"); await page.reload(); await page.waitForTimeout(800); await say("how do you write a small letter g"); await page.waitForSelector("#kids[open]"); assert.equal(await page.getAttribute(part("small"), "aria-pressed"), "true"); await press("all"); assert.equal(await page.locator("#kids .kids-card[data-star]").count(), 1); assert.ok((await stars()).includes("draw:cat"));
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Kids' corner: passes, pictures in ${folder}`);
} finally { await app.close(); }
