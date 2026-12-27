// PROMPTER-1 browser proof: words typed, an example, her last answer, then the
// words rolling at the pace that was set, stopped, moved, mirrored, and out again.
// Usage: NODE_PATH=$(npm root -g) node tests/prompter-browser.mjs [folder]
// ONLY=pc,phone,window,small,flat,tall,german does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { PROMPTER_KEY } from "../ui/prompter-logic.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/prompter"), SPEECH = "Here is your toast:\n\n**Dear Sam and Lee,**\n\nWe are so happy to be here with you tonight. *Thank you* for having us.\n\n- To love, to laughter, and to many more years!\n\nWould you like it shorter?";
const app = await launch(folder, { answer: () => SPEECH }), SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["flat", { ...PHONE, viewport: { width: 844, height: 390 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE]];
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: size === "german" ? { "athena.language.v1": "de" } : {} });
    const touch = !!options.isMobile, press = part => touch ? page.tap(`#prompter [data-prm=${part}]`) : page.click(`#prompter [data-prm=${part}]`), text = part => page.textContent(`#prompter [data-prm=${part}]`), at = () => page.evaluate(() => 0 - new DOMMatrix(getComputedStyle(document.querySelector("#prompter [data-prm=text]")).transform).f), page_ = () => page.getAttribute("#prompter", "data-page");
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#prompter :is(button,input,textarea,h2,h3,p,span)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && !node.closest(".prm-text") && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#prompter button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
    };
    const wide = () => page.evaluate(() => { const text = document.querySelector("#prompter .prm-text"); return text.scrollWidth <= text.clientWidth + 1; });
    await openAbility(page, "nav-prompter"); await page.waitForSelector("#prompter[open]"); assert.equal(await page.isDisabled("#prompter [data-prm=start]"), true); await inside("empty"); await shot(`${size}-empty`);
    await press("example"); await inside("example"); await shot(`${size}-words`); if (size === "german") { assert.match(await text("long"), /Wörter/); assert.match(await page.inputValue("#prompter textarea"), /^Guten Abend[^]*\[Glas heben\][^]*Zum Wohl!$/); assert.match(await page.getAttribute("#prompter textarea", "placeholder"), /^Füge/); } else assert.match(await text("long"), /^51 words, about 0:24 to say$/);
    await press("start"); assert.equal(await page_(), "roll"); await page.waitForTimeout(300); assert.equal(await text("count"), "3"); await inside("counting"); await shot(`${size}-count`);
    assert.ok(await page.evaluate(() => { const box = document.querySelector("#prompter").getBoundingClientRect(), hit = document.elementFromPoint(5, innerHeight / 2); return box.left === 0 && box.width === innerWidth && box.height === innerHeight && !!hit.closest("#prompter"); }), "the whole window");
    await page.waitForFunction(() => document.querySelector("#prompter").hasAttribute("data-rolling")); const from = await at(), then = Date.now(); await page.waitForTimeout(3000); await page.waitForFunction(() => document.querySelector("#prompter").hasAttribute("data-quiet"));
    // The pace: the whole text in as long as its words take.
    const gone = (await at() - from) / (await page.evaluate(() => document.querySelector("#prompter .prm-text").offsetHeight)), want = (Date.now() - then) / 1000 / (51 / 130 * 60); if (size !== "german") assert.ok(Math.abs(gone - want) < .025, `${size}: rolled ${gone.toFixed(3)}, wanted ${want.toFixed(3)}`);
    await shot(`${size}-rolling`); assert.ok(await wide());
    // A tap on the words stops them.
    const middle = [options.viewport.width / 2, options.viewport.height * .4]; if (touch) await page.touchscreen.tap(...middle); else await page.mouse.click(...middle); await page.waitForTimeout(100); const still = await at(); await page.waitForTimeout(300); assert.equal(await at(), still); await page.waitForTimeout(350); await inside("stopped"); await shot(`${size}-stopped`); if (size === "german") { assert.deepEqual(errors, []); await context.close(); continue; }
    await press("rollfaster"); assert.equal(await text("rollpace"), "140 words a minute"); await press("more"); await press("more"); await press("more"); assert.ok(await wide(), "large letters stay inside"); assert.equal(await page.isDisabled("#prompter [data-prm=more]"), true); await shot(`${size}-large`); await press("less"); await press("less"); await press("less");
    await press("mirror"); assert.match(await page.evaluate(() => document.querySelector("#prompter .prm-stage").style.transform), /scaleX\(-1\)/); await shot(`${size}-mirror`); await press("mirror");
    if (!touch) {
      await page.keyboard.press("Home"); assert.equal(await at(), 0); await page.keyboard.press("ArrowRight"); assert.ok(await at() > 10); await page.keyboard.press("ArrowLeft"); assert.equal(await at(), 0); await page.mouse.move(400, 300); await page.mouse.wheel(0, 120); assert.ok(Math.abs(await at() - 120) < 1);
      await page.focus("#prompter [data-prm=play]"); await page.keyboard.press("Space"); await page.waitForTimeout(200); assert.equal(await text("play"), "Pause"); await page.keyboard.press("Space"); await page.waitForTimeout(100); assert.equal(await text("play"), "Roll"); assert.equal(await page_(), "roll");
    }
    // To the end, by the slider, and what it took.
    await page.evaluate(() => { const far = document.querySelector("#prompter [data-prm=far]"); far.value = "985"; far.dispatchEvent(new Event("input", { bubbles: true })); }); await press("play"); await page.waitForFunction(() => /You talked for/.test(document.querySelector("#prompter [data-prm=told]").textContent)); assert.equal(await text("play"), "Once more"); await inside("done"); await shot(`${size}-done`);
    await page.keyboard.press("Escape"); assert.equal(await page_(), "write"); assert.ok(await page.isVisible("#prompter[open]")); await page.fill("#prompter textarea", "My own words.\nAnd more of them."); await press("close"); await page.waitForSelector("#prompter", { state: "hidden" });
    assert.equal(JSON.parse(await page.evaluate(key => localStorage.getItem(key), PROMPTER_KEY)).text, "My own words.\nAnd more of them.");
    // What she wrote goes on it, without the signs and her question; the words from before come back.
    await say("write a short toast for Sam and Lee"); await page.waitForFunction(() => /many more years/.test(document.querySelector("#messages")?.textContent ?? "")); await page.waitForTimeout(600); await say("put that on the teleprompter"); await page.waitForSelector("#prompter[open]");
    assert.equal(await page.inputValue("#prompter textarea"), "Dear Sam and Lee,\n\nWe are so happy to be here with you tonight. Thank you for having us.\n\nTo love, to laughter, and to many more years!"); assert.equal((await lastReply()).trim(), "It is on the teleprompter. Press Start when you are ready.");
    await inside("hers"); await press("back"); assert.equal(await page.inputValue("#prompter textarea"), "My own words.\nAnd more of them."); await page.setInputFiles("#prompter [data-prm=file]", { name: "talk.txt", mimeType: "text/plain", buffer: Buffer.from("From a file, at last.") }); await page.waitForFunction(() => document.querySelector("#prompter textarea").value === "From a file, at last."); assert.equal(await text("said"), "talk.txt");
    await press("clear"); assert.equal(await page.inputValue("#prompter textarea"), ""); await press("back"); assert.equal(await page.inputValue("#prompter textarea"), "From a file, at last."); await page.reload(); await page.waitForTimeout(1200); await openAbility(page, "nav-prompter"); assert.equal(await page.inputValue("#prompter textarea"), "From a file, at last."); assert.equal(await text("pace"), "140 words a minute");
    assert.deepEqual(errors, [], size); await context.close(); console.log(size, "good");
  }
} finally { await app.close(); }
