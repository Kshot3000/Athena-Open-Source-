// CODE-BLOCKS-1 browser proof: asked for in the chat, blocks dragged out with the
// mouse or a finger and with the keyboard alone, a wrong run, the hint, every kind
// of block, undo, a number changed, a drawing saved, and all there after a reload.
// Usage: NODE_PATH=$(npm root -g) node tests/coding-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german,child does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { CODING_KEY, PUZZLES } from "../ui/coding-run.mjs";

const saved = [], folder = resolve(process.argv[2] ?? "/tmp/coding"), app = await launch(folder, { native: (command, args) => { if (command === "save_made_file") { saved.push(args); return { name: args.name ?? "x.png", path: "x" }; } throw new Error("Not in this stand-in"); } });
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE]];
const stage = new Map();
async function one([size, options]) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, size === "german" ? { storage: { "athena.language.v1": "de" } } : {}), away = []; stage.set(size, shot);
  page.on("request", request => { if (/^https?:/.test(request.url()) && !request.url().startsWith("http://localhost/")) away.push(request.url()); });
  const touch = !!options.isMobile, tap = to => touch ? page.tap(to) : page.click(to), press = part => tap(`#coding [data-cd=${part}]`), text = part => page.textContent(`#coding [data-cd=${part}]`), kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), CODING_KEY);
  const ready = () => page.waitForSelector("#coding[open] .blocklyFlyout .blocklyDraggable"), finger = touch ? await context.newCDPSession(page) : null;
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#coding :is(button,p,canvas,section)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && !node.closest(".cd-pictures") && (box.right > innerWidth - 8 || box.left < 8 || box.bottom > innerHeight + 1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
    assert.equal(await page.evaluate(() => { const root = document.querySelector("#coding"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#coding button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough`);
  };
  /** Takes block `at` of the shelf and lets go just under the last block of the program. */
  const drag = async at => {
    const from = await page.locator("#coding .blocklyFlyout .blocklyBlockCanvas > .blocklyDraggable").nth(at).boundingBox(), under = await page.evaluate(() => { const box = Blockly.getMainWorkspace().getTopBlocks(true)[0].getSvgRoot().getBoundingClientRect(); return { x: box.left, y: box.bottom }; });
    const a = { x: from.x + 14, y: from.y + 14 }, b = { x: under.x + 16, y: under.y + 12 }, steps = 9, way = at => ({ x: a.x + (b.x - a.x) * at / steps, y: a.y + (b.y - a.y) * at / steps });
    if (finger) { await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a] }); for (let at = 1; at <= steps; at++) { await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [way(at)] }); await page.waitForTimeout(16); } await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); }
    else { await page.mouse.move(a.x, a.y); await page.mouse.down(); for (let at = 1; at <= steps; at++) await page.mouse.move(way(at).x, way(at).y); await page.mouse.up(); }
    // Chromium takes a tap right after a swipe for the end of the swipe.
    await page.waitForTimeout(touch ? 700 : 150);
  };
  if (size === "german") {
    await openAbility(page, "nav-coding"); await ready(); assert.equal(await text("number"), "Rätsel 1 von 15"); assert.match(await page.textContent("#coding .blocklyFlyout"), /Geh.einen.Schritt/u); await inside("start"); for (let at = 1; at < PUZZLES.length; at++) { await press("after"); await inside(PUZZLES[at].id); } await shot("german"); await tap("#coding [data-cd-tab=draw]"); await inside("draw"); await shot("german-draw"); assert.deepEqual(errors, []); return context.close();
  }

  // Asked for, a program that is too short, then the right one, all by dragging.
  await say("coding for kids"); await ready(); await inside("start"); await shot(`${size}-start`); await press("go"); assert.match(await text("said"), /^Drag a block/);
  await drag(0); assert.deepEqual((await kept()).built.steps, [{ do: "forward" }]); assert.equal(await text("left"), "3 more blocks fit"); await press("go"); await page.waitForFunction(() => /before the gate/.test(document.querySelector("#coding [data-cd=said]").textContent));
  await drag(0); assert.equal((await kept()).built.steps.length, 2); await press("undo"); await page.waitForTimeout(150); assert.equal((await kept()).built.steps.length, 1); await drag(0); await press("go"); await page.waitForSelector("#coding[data-won]"); assert.equal(await text("said"), "You did it with 2 blocks!"); assert.deepEqual((await kept()).done, ["steps"]); await inside("won"); await shot(`${size}-won`);

  // Every other puzzle: the hint, the way it shows, and the light at the gate.
  const some = size === "pc" ? PUZZLES.slice(1) : PUZZLES.slice(-1); if (size === "pc") await press("next"); else for (let at = 1; at < PUZZLES.length; at++) await press("after");
  for (const [at, puzzle] of some.entries()) {
    assert.equal(await text("said"), puzzle.task); await press("hint"); assert.equal(await text("said"), puzzle.hint); await press("hint"); await press("go"); if (puzzle.id === "maze") { await page.waitForTimeout(900); await shot(`${size}-maze`); }
    await page.waitForSelector("#coding[data-won]"); await page.waitForTimeout(60); await inside(puzzle.id); if (at < some.length - 1) await press("next");
  }
  if (size === "pc") { assert.equal((await kept()).done.length, PUZZLES.length); assert.match(await text("said"), /^You solved every puzzle!/); }

  // A list on a block opens in front of the page, and Escape closes the list, not the page.
  await tap("#coding [data-cd-tab=draw]"); await page.waitForTimeout(200); await tap("#coding .cd-pictures button:nth-child(1)"); await page.waitForTimeout(1500); assert.match(await text("said"), /^Done!/); await inside("draw");
  const field = await page.evaluateHandle(() => Blockly.getMainWorkspace().getTopBlocks()[0].getNextBlock().getField("times").getSvgRoot()); if (touch) await field.tap(); else await field.click(); const list = page.locator("#coding .blocklyDropDownDiv [role=option], #coding .blocklyDropDownDiv .blocklyMenuItem"); await list.first().waitFor(); await page.waitForTimeout(300); await shot(`${size}-list`);
  if (!touch) { await page.keyboard.press("Escape"); await page.waitForTimeout(250); assert.equal(await page.evaluate(() => document.querySelector("#coding").open), true, "Escape closes the list first"); await field.click(); await list.first().waitFor(); await page.waitForTimeout(300); }
  const six = list.filter({ hasText: /^6$/ }).first(); if (touch) await six.tap(); else await six.click(); await page.waitForTimeout(200); assert.equal((await kept()).drawing[0].times, 6);
  await tap("#coding .cd-pictures button:nth-child(3)"); await page.waitForFunction(() => /^Done!/.test(document.querySelector("#coding [data-cd=said]").textContent)); await shot(`${size}-flower`); saved.length = 0; await press("keep"); await page.waitForFunction(() => /^Saved/.test(document.querySelector("#coding [data-cd=said]").textContent));

  // With the keyboard alone.
  if (size === "pc") {
    await tap("#coding [data-cd-tab=puzzle]"); for (let at = 1; at < PUZZLES.length; at++) await press("before"); await press("clear"); await page.waitForTimeout(150); assert.deepEqual((await kept()).built.steps, []);
    await page.evaluate(() => Blockly.getFocusManager().focusNode(Blockly.getMainWorkspace().getTopBlocks()[0])); await page.keyboard.press("t"); await page.waitForTimeout(150); await page.keyboard.press("Enter"); await page.waitForTimeout(200); await page.keyboard.press("Enter"); await page.waitForTimeout(200); assert.deepEqual((await kept()).built.steps, [{ do: "forward" }], "a block from the shelf by keys");
  }
  await press("close"); await page.waitForSelector("#coding", { state: "hidden" }); await page.reload(); await openAbility(page, "nav-coding"); await ready(); if (size === "pc") assert.equal(await text("number"), "Puzzle 1 of 15"); else assert.equal(await text("number"), "Puzzle 15 of 15");
  assert.deepEqual(errors, []); assert.deepEqual(away, []); await context.close();
}
try {
  const wanted = SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size)), done = await Promise.allSettled(wanted.map(async each => { try { await one(each); } catch (error) { await stage.get(each[0])?.(`${each[0]}-failed`).catch(() => {}); throw error; } })); let bad = 0;
  done.forEach((each, at) => { if (each.status === "rejected") { bad++; console.error(wanted[at][0], each.reason); } }); if (bad) process.exitCode = 1; else console.log(`Coding blocks: passes, pictures in ${folder}`);
} finally { await app.close(); }
