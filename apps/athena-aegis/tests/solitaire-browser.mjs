// SOLITAIRE-1 browser proof: asked for in the chat, played by pressing, by
// dragging and with the keys, a hint, a way back when stuck, there again after
// a reload, and a whole game won with hints.
// Usage: NODE_PATH=$(npm root -g) node tests/solitaire-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { SOLITAIRE_KEY, createSolitaire } from "../ui/solitaire-game.mjs";
import { PACK, allowed, findWay, topOf } from "../ui/solitaire-logic.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/solitaire"), app = await launch(folder);
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE]];
// One deal for all, begun but for nothing: the same cards in every picture.
const GAME = JSON.stringify({ v: 1, turn: 1, games: { 1: { deal: 2, twist: 1, moves: "." } }, won: {} });
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { [SOLITAIRE_KEY]: GAME, ...(size === "german" && { "athena.language.v1": "de" }) } });
    const touch = !!options.isMobile, press = part => touch ? page.tap(`#solitaire [data-sol=${part}]`) : page.click(`#solitaire [data-sol=${part}]`), said = () => page.textContent("#solitaire [data-sol=said]"), stored = () => page.evaluate(key => localStorage.getItem(key), SOLITAIRE_KEY);
    /** The same game as on the page, read from what the page kept. */
    const game = async () => { const text = await stored(); return createSolitaire({ storage: { getItem: () => text, setItem() {} } }); };
    const card = number => `#solitaire [data-card="${number}"]`, middle = async (to, part = .12) => { const box = await page.locator(to).boundingBox(); return [box.x + box.width / 2, box.y + box.height * part]; };
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#solitaire :is(.sol-card,.sol-pack,.sol-slot,button,p)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1 || box.bottom > innerHeight + 1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.equal(await page.evaluate(() => { const root = document.querySelector("#solitaire"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#solitaire button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
      assert.deepEqual(await page.evaluate(() => { const side = document.querySelector("#solitaire .sol-side").getBoundingClientRect(); return [...document.querySelectorAll("#solitaire .sol-card[data-live]")].filter(node => { const box = node.getBoundingClientRect(); return box.bottom > side.top + 1 && box.right > side.left + 1; }).length; }), 0, `${size}, ${when}: no card under the keys`);
    };
    if (size === "german") await openAbility(page, "nav-solitaire"); else await say("let's play solitaire"); await page.waitForSelector("#solitaire[open]"); await page.waitForTimeout(400); await inside("new"); await shot(`${size}-new`);
    if (size === "german") {
      assert.match(await page.getAttribute(card(topOf((await game()).table.piles[0])), "aria-label"), /^(Pik|Herz|Kreuz|Karo) ?-?\S+$/); for (let round = 0; round < 25; round++) { await press("hint"); await page.waitForSelector("#solitaire [data-lit]"); assert.doesNotMatch(await said(), /\b(?:the|card|pack|it|is)\b/i); await inside("hint"); await press("hint"); }
      await shot("german-hint"); assert.deepEqual(errors, []); await context.close(); continue;
    }
    // The pack turns by a press, and is taken back.
    const before = (await game()).table.at; touch ? await page.tap("#solitaire .sol-pack") : await page.click("#solitaire .sol-pack"); assert.equal((await game()).table.at, before + 1); await press("undo"); assert.equal((await game()).table.at, before);
    // A hint lights a move up, and the second press plays it.
    await press("hint"); await page.waitForSelector("#solitaire [data-lit]"); await inside("hint"); await shot(`${size}-hint`); const told = (await game()).moves; await press("hint"); assert.equal((await game()).moves, told + 1);
    // Every way to move a card: dragged to a place that takes it, dragged to one that does not, and pressed.
    const finger = touch && await context.newCDPSession(page), feel = (type, ...points) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y]) => ({ x, y })) });
    const drag = async (from, to) => { if (touch) { await feel("touchStart", from); for (let part = 1; part <= 6; part++) await feel("touchMove", [from[0] + (to[0] - from[0]) * part / 6, from[1] + (to[1] - from[1]) * part / 6]); await shot(`${size}-drag`); await feel("touchEnd"); return page.waitForTimeout(350); /* the browser takes no press while it thinks of a flick */ } await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await page.mouse.move(...to, { steps: 4 }); if (!done.includes("drag")) await shot(`${size}-drag`); await page.mouse.up(); }, done = [];
    for (let round = 0; round < 80 && !done.includes("drag"); round++) {
      const now = await game(), next = findWay(now.table, 1)[0];
      if (next === "turn" || next.to >= 7 || topOf(now.table.piles[next.to]) < 0) { await press("hint"); await page.waitForFunction(() => document.querySelector("#solitaire [data-lit]")); await press("hint"); continue; }
      const lead = next.from === PACK ? now.table.deck[now.table.at - 1] : now.table.piles[next.from].up.at(-next.count), wrong = now.table.piles.findIndex((_, to) => to !== next.from && !allowed(now.table, { ...next, to }));
      const kept = await stored(); await drag(await middle(card(lead)), await middle(`#solitaire .sol-slot[data-place="${wrong}"]`, .6)); done.length = 0; assert.equal(await stored(), kept, "a wrong place takes nothing");
      await drag(await middle(card(lead)), await middle(card(topOf(now.table.piles[next.to])), .5)); done.push("drag"); const after = await game(); assert.equal(after.moves, now.moves + 1); assert.ok(after.table.piles[next.to].up.includes(lead)); await inside("dragged");
    }
    assert.deepEqual(done, ["drag"]);
    if (!touch) { // The keys: over the open cards and back to the pack, Enter plays, Ctrl and Z takes back.
      await page.focus("#solitaire .sol-pack"); const { moves } = await game(); await page.keyboard.press("Enter"); assert.equal((await game()).moves, moves + 1); await page.keyboard.press("Control+z"); assert.equal((await game()).moves, moves);
      await page.keyboard.press("ArrowDown"); assert.ok(await page.evaluate(() => document.activeElement.matches(".sol-card[data-live]"))); const one = await page.evaluate(() => document.activeElement.dataset.card); await page.keyboard.press("ArrowRight"); assert.notEqual(await page.evaluate(() => document.activeElement.dataset.card), one); await page.keyboard.press("ArrowUp"); await page.keyboard.press("h"); await page.waitForSelector("#solitaire [data-lit]");
    }
    // A begun game is not thrown away by one press, and is there after a reload.
    const held = await stored(); await press("fresh"); assert.match(await said(), /will be lost/); assert.equal(JSON.parse(await stored()).games[1].moves, JSON.parse(held).games[1].moves);
    await press("close"); await page.waitForSelector("#solitaire", { state: "hidden" }); await page.reload(); await openAbility(page, "nav-solitaire"); await page.waitForSelector("#solitaire[open]"); assert.equal(JSON.parse(await stored()).games[1].moves, JSON.parse(held).games[1].moves);
    // Hints to the end, or until the rest plays itself.
    for (let round = 0; round < 500; round++) { if (await page.isVisible("#solitaire [data-sol=finish]")) { await inside("finish"); await shot(`${size}-finish`); await press("finish"); break; } if (await page.isVisible("#solitaire [data-sol=end]")) break; await press("hint"); await page.waitForSelector("#solitaire [data-lit]"); if (round === 40) { await inside("later"); await shot(`${size}-later`); } await press("hint"); }
    await page.waitForSelector("#solitaire [data-sol=end]:not([hidden])"); assert.match(await page.textContent("#solitaire [data-sol=stats]"), /^It took \d+ moves\. You used \d+ hints\.$/); await inside("won"); await shot(`${size}-won`); assert.equal(JSON.parse(await stored()).won[1], 1);
    await press("another"); assert.equal((await game()).moves, 0); assert.equal(await page.isVisible("#solitaire [data-sol=hint]"), true); await page.click("#solitaire [data-sol-turn='3']"); touch ? await page.tap("#solitaire .sol-pack") : await page.click("#solitaire .sol-pack"); assert.equal((await game()).table.at, 3); await inside("three"); await shot(`${size}-three`);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Solitaire: passes, pictures in ${folder}`);
} finally { await app.close(); }
