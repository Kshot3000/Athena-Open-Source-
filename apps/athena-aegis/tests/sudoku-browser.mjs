// SUDOKU-1 browser proof: asked for in the chat, played with fingers and with
// the keys of the computer, hints, a mistake, there again after a reload, solved.
// Usage: NODE_PATH=$(npm root -g) node tests/sudoku-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { SUDOKU_KEY } from "../ui/sudoku-game.mjs";
import { nextStep, solve } from "../ui/sudoku-logic.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/sudoku"), app = await launch(folder);
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE]];
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, size === "german" ? { storage: { "athena.language.v1": "de" } } : {});
    const touch = !!options.isMobile, tap = to => touch ? page.tap(to) : page.click(to), press = part => tap(`#sudoku [data-sudoku=${part}]`), said = () => page.textContent("#sudoku [data-sudoku=said]"), kept = () => page.evaluate(key => { const all = JSON.parse(localStorage.getItem(key)); return { ...all.games[all.level], solved: all.solved }; }, SUDOKU_KEY);
    const shown = at => page.getAttribute(`#sudoku-${at}`, "data-shown"), board = text => [...text].map(Number);
    const write = async (at, number) => { await tap(`#sudoku-${at}`); if (touch) await tap(`#sudoku [data-number="${number}"]`); else await page.keyboard.press(String(number)); };
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#sudoku *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => { const root = document.querySelector("#sudoku"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#sudoku button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
    };
    if (size === "german") await openAbility(page, "nav-sudoku"); else await say("play an easy sudoku"); await page.waitForSelector("#sudoku[open]"); await page.waitForTimeout(400); assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#sudoku [data-chosen]")).outlineStyle), "solid", "the chosen square is seen, on a phone too"); await inside("new"); await shot(`${size}-new`);
    const start = board((await kept()).start), full = solve(start), free = start.flatMap((number, at) => number ? [] : [at]);
    if (size === "german") {
      await press("hint"); assert.match(await said(), /^Schau auf /); await press("hint"); assert.match(await said(), / passt? .*die \d/); await tap("[data-sudoku-level=expert]"); let long = "";
      for (let round = 0; round < 30; round++) { await press("hint"); await press("hint"); const text = await said(); assert.doesNotMatch(text, /\b(?:row|column|box|the)\b/); if (text.length > long.length) { long = text; await inside("hint"); await shot("german-hint"); } }
      assert.deepEqual(errors, []); await context.close(); continue;
    }

    // A mistake: the square is marked where the rules are broken, and the hint takes it out.
    const at = free[0], wrong = board((await kept()).start).find((number, other) => number && Math.floor(other / 9) === Math.floor(at / 9)); await write(at, wrong); assert.equal(await shown(at), String(wrong)); assert.equal(await page.locator("#sudoku [data-clash]").count() > 1, true);
    await press("hint"); assert.match(await said(), /not right yet/); await inside("wrong"); await shot(`${size}-wrong`); await press("hint"); assert.match(await said(), /I took out/); assert.equal(await shown(at), "");
    // Notes, and taking back. A number that was given stays.
    await press("notes"); for (const number of [1, 5, 9]) await write(at, number); assert.equal(await shown(at), "1 5 9"); await press("notes"); await press("undo"); assert.equal(await shown(at), "1 5");
    const fixed = start.findIndex(Boolean); await write(fixed, start[fixed] % 9 + 1); assert.equal(await shown(fixed), String(start[fixed])); if (!touch) assert.match(await said(), /from the start/);
    await write(free[1], full[free[1]]); await press("hint"); assert.match(await said(), /^Look at /); await inside("hint"); await shot(`${size}-hint`); await press("hint"); assert.match(await said(), /only/); await inside("why");

    // A begun game is not thrown away by one press, and is there after a reload.
    const before = (await kept()).values, noted = await shown(at); await press("fresh"); assert.match(await said(), /will be lost/); assert.equal((await kept()).values, before);
    await press("close"); await page.waitForSelector("#sudoku", { state: "hidden" }); await page.reload(); await openAbility(page, "nav-sudoku"); await page.waitForSelector("#sudoku[open]"); assert.equal(await shown(at), noted); assert.equal((await kept()).values, before);
    if (!touch) { await tap("#sudoku-0"); await page.keyboard.press("ArrowLeft"); assert.equal(await page.getAttribute("#sudoku-8", "aria-selected"), "true"); await page.keyboard.press("ArrowDown"); assert.equal(await page.getAttribute("#sudoku-17", "aria-selected"), "true"); }

    // All but the last square, a wrong last one, then the right one.
    const left = board(before).flatMap((number, each) => number ? [] : [each]), last = left.pop(); for (const each of left) await write(each, full[each]);
    await write(last, full[last] % 9 + 1).catch(() => {}); await tap(`#sudoku-${last}`); if (await shown(last) !== String(full[last])) { if (!touch) await page.keyboard.press(String(full[last])); else await tap(`#sudoku [data-number="${full[last]}"]`); }
    await page.waitForSelector("#sudoku [data-sudoku=end]:not([hidden])"); assert.match(await page.textContent("#sudoku [data-sudoku=stats]"), /^You used 2 hints/); assert.equal(Object.values((await kept()).solved).reduce((sum, each) => sum + each), 1); await inside("solved"); await shot(`${size}-solved`);
    await press("another"); assert.notEqual((await kept()).start, start.join("")); assert.equal(await page.isVisible("#sudoku [data-sudoku=pad]"), true);

    // The last level: a hint with several steps in it still fits.
    await tap("[data-sudoku-level=expert]"); assert.equal(await page.getAttribute("[data-sudoku-level=expert]", "aria-pressed"), "true"); let shotOne = false;
    for (let round = 0; round < 40; round++) { const step = nextStep(board((await kept()).values)); if (!step) break; await press("hint"); await press("hint"); if (step.first.length && !shotOne || step.first.length > 1) { shotOne = true; await inside(`${step.first.length} steps`); await shot(`${size}-expert`); } }
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Sudoku: passes, pictures in ${folder}`);
} finally { await app.close(); }
