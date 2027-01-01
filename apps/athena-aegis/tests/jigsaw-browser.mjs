// JIGSAW-1 browser proof: asked for in the chat, a photo opened from a file,
// pieces dragged with a mouse and with a finger, pressed and put down, moved
// with the keys, joined on the table, put back in the tray; there again after a
// reload, a hint, the end, and what becomes of a puzzle that was begun.
// Usage: NODE_PATH=$(npm root -g) node tests/jigsaw-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german does some of them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { JIGSAW_KEY, JIGSAW_PHOTO_KEY, createJigsaw } from "../ui/jigsaw-game.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/jigsaw"), app = await launch(folder);
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE]];
const PHOTO = { name: "beach.webp", mimeType: "image/webp", buffer: readFileSync(new URL("../ui/assets/athena-water.webp", import.meta.url)) };
// The same cut and the same tray in every run, however often chance was asked before it.
const chances = () => { let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; };
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { init: chances, storage: size === "german" ? { "athena.language.v1": "de" } : {} });
    const touch = !!options.isMobile, on = part => `#jigsaw [data-jig=${part}]`, press = part => touch ? page.tap(on(part)) : page.click(on(part)), said = () => page.textContent(on("said")), stored = key => page.evaluate(key => localStorage.getItem(key), key);
    const game = async () => { const [text, photo] = [await stored(JIGSAW_KEY), await stored(JIGSAW_PHOTO_KEY)]; return createJigsaw({ storage: { getItem: key => key === JIGSAW_KEY ? text : photo, setItem() {}, removeItem() {} } }); };
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#jigsaw :is(button,p,canvas)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1) || box.width && !node.closest(".jig-choose") && box.bottom > innerHeight + 1; }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.equal(await page.evaluate(() => { const root = document.querySelector("#jigsaw"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#jigsaw button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
    };
    const painted = () => page.waitForFunction(() => [...document.querySelectorAll("#jigsaw .jig-picture canvas")].every(node => node.width !== 300));
    /** Where the page draws things, worked out from its own measures and not from the page's code. */
    const table = async () => {
      const box = await page.locator(on("board")).boundingBox(), { cols, rows, tall, tray, pieces } = (await game()).game, seen = await page.evaluate(() => document.querySelector("#jigsaw [data-jig=board]").dataset.spots).then(JSON.parse);
      return { box, cols, rows, tall, tray, pieces, home: id => [box.x + seen.x + (id % cols + .5) * seen.F / cols, box.y + seen.y + (Math.floor(id / cols) + .5) * seen.F * tall / rows], cell: index => { const lane = index % seen.lanes, step = Math.floor(index / seen.lanes), across = 6 + (lane + .5) * seen.cell, along = 6 + (step + .5) * seen.cell; return seen.wide ? [box.x + seen.tray + across, box.y + along] : [box.x + along, box.y + seen.tray + across]; }, seen };
    };
    const finger = touch && await context.newCDPSession(page), feel = (type, ...points) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y]) => ({ x, y })) });
    const drag = async (from, to, picture) => {
      const steps = 8, spot = part => [from[0] + (to[0] - from[0]) * part / steps, from[1] + (to[1] - from[1]) * part / steps];
      if (touch) { await feel("touchStart", from); for (let part = 1; part <= steps; part++) await feel("touchMove", spot(part)); if (picture) { await page.waitForTimeout(60); await shot(picture); } return feel("touchEnd"); }
      await page.mouse.move(...from); await page.mouse.down(); for (let part = 1; part <= steps; part++) await page.mouse.move(...spot(part)); if (picture) { await page.waitForTimeout(60); await shot(picture); } await page.mouse.up();
    };
    const lift = touch ? 34 : 0, tap = ([x, y]) => touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);

    if (size === "german") await openAbility(page, "nav-jigsaw"); else await say("let's do a jigsaw puzzle"); await page.waitForSelector("#jigsaw[open]"); await painted(); await page.waitForTimeout(200); await inside("choosing"); await shot(`${size}-choose`);
    if (size === "german") { await page.tap("#jigsaw [data-picture=winter]"); await page.waitForSelector(on("board")); await press("hint"); assert.doesNotMatch(await said(), /\b(?:the|piece|edge|place)\b/i); await inside("hint"); await shot("german-hint"); await press("hint"); await press("fresh"); await page.waitForSelector(on("stop")); assert.doesNotMatch(await page.textContent("#jigsaw"), /\b(?:the|puzzle that|photo|your)\b/i); await inside("german choosing"); assert.deepEqual(errors, []); await context.close(); continue; }
    // A file that is no picture is told apart, and a photo is cut.
    await page.setInputFiles(on("file"), { name: "no.jpg", mimeType: "image/jpeg", buffer: Buffer.from("no picture") }); await page.waitForFunction(() => /This is not a picture/.test(document.querySelector("#jigsaw [data-jig=trouble]").textContent));
    await page.click("#jigsaw [data-jig-count='12']"); await page.evaluate(chances); await page.setInputFiles(on("file"), PHOTO); await page.waitForSelector(on("board")); await page.waitForTimeout(300); await inside("begun"); await shot(`${size}-photo`);
    let now = await table(); assert.equal(now.pieces.length, 12); assert.equal(now.tray.length, 12); assert.match(await stored(JIGSAW_PHOTO_KEY), /data:image\/jpeg/);
    // Dragged a little beside its home it clicks in.
    const first = now.tray[0], [hx, hy] = now.home(first); await drag(now.cell(0), [hx + 7, hy + lift - 6], `${size}-drag`); now = await table(); assert.equal(now.pieces[first].where, "home", "a piece near its home clicks in");
    // Dropped elsewhere it lies there; back over the tray it returns.
    const second = now.tray[0], wrong = now.home(now.pieces.find(({ id }) => id !== second && id !== first && Math.abs(id % now.cols - second % now.cols) > 1).id); await drag(now.cell(0), [wrong[0], wrong[1] + lift]); now = await table(); assert.equal(now.pieces[second].where, "table");
    await drag(wrong, now.cell(1)); now = await table(); assert.equal(now.pieces[second].where, "tray", "and goes back into the tray"); assert.equal(now.tray.length, 11);
    // Pressed, and put down with a second press.
    const third = now.tray[0]; await tap(now.cell(0)); assert.match(await said(), /press where it goes/); await tap(now.home(third)); now = await table(); assert.equal(now.pieces[third].where, "home", "pressed and put down");
    // Two that belong together join on the table, and move as one.
    const seen = index => { const [x, y] = now.cell(index); return x < now.box.x + now.box.width - 20 && y < now.box.y + now.box.height - 20; }, pair = now.tray.flatMap(id => [id + 1].filter(next => next % now.cols && now.tray.includes(next)).map(next => [id, next])).find(both => both.every(id => seen(now.tray.indexOf(id)))); assert.ok(pair);
    const wide = now.seen.F / now.cols, off = now.seen.F * now.tall / now.rows * .5, aside = id => { const [x, y] = now.home(id); return [x + (pair[0] % now.cols ? -wide * .5 : wide * .5), y + (pair[0] < now.cols * (now.rows - 1) ? off : -off)]; };
    for (const id of pair) { now = await table(); const [x, y] = aside(id); await drag(now.cell(now.tray.indexOf(id)), [x, y + lift]); } now = await table(); assert.equal(now.pieces[pair[0]].group, now.pieces[pair[1]].group, "two that fit join"); assert.equal(now.pieces[pair[0]].where, "table"); await shot(`${size}-joined`);
    await drag(aside(pair[0]), now.home(pair[0])); now = await table(); assert.deepEqual(pair.map(id => now.pieces[id].where), ["home", "home"], "and go home together");
    if (!touch) { // The keys: choose, pick up, move, put back, and a hint.
      await page.focus(on("board")); await page.keyboard.press("ArrowRight"); await page.keyboard.press("Enter"); assert.match(await said(), /arrows move it/); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("Escape"); assert.ok(await page.isVisible("#jigsaw")); now = await table(); assert.ok(now.pieces.every(({ where }) => where !== "table"));
    }
    // A begun puzzle and its photo are there after a reload, and asked for a new one she does not throw it away.
    await press("look"); await press("rims"); await page.waitForTimeout(80); await shot(`${size}-look`); const held = await stored(JIGSAW_KEY); await press("close"); await page.reload(); await openAbility(page, "nav-jigsaw"); await page.waitForSelector(on("board")); assert.equal(await stored(JIGSAW_KEY), held);
    await press("close"); await say("make a jigsaw puzzle of the sea"); await page.waitForSelector(on("start")); await inside("asked"); await shot(`${size}-asked`); assert.equal(await stored(JIGSAW_KEY), held); await press("on"); await page.waitForSelector(on("board")); assert.equal(await stored(JIGSAW_KEY), held);
    // Hints to the end; the photo is kept no longer than the puzzle.
    await press("hint"); assert.match(await said(), /gold place/); await page.waitForTimeout(80); await shot(`${size}-hint`); await press("hint"); for (let round = 0; round < 12 && !await page.isVisible(on("end")); round++) { await press("hint"); await press("hint"); }
    await page.waitForSelector(on("end")); assert.match(await page.textContent(on("stats")), /^All 12 pieces are home\. You used \d+ hints\.$/); await page.waitForTimeout(100); await inside("whole"); await shot(`${size}-whole`); assert.equal(await stored(JIGSAW_PHOTO_KEY), null); assert.equal(JSON.parse(await stored(JIGSAW_KEY)).won, 1);
    // The largest puzzle this window has room for.
    await press("another"); const most = size === "pc" || size === "window" ? 150 : size === "tall" ? 96 : 48; await page.click(`#jigsaw [data-jig-count='${most}']`); await (touch ? page.tap("#jigsaw [data-picture=winter]") : page.click("#jigsaw [data-picture=winter]")); await page.waitForSelector(on("board")); await page.waitForTimeout(300); assert.equal((await table()).tray.length, most); await inside("most");
    now = await table();
    // The tray is scrolled: by a finger along it, by the wheel.
    const before = await page.evaluate(() => JSON.parse(document.querySelector("#jigsaw [data-jig=board]").dataset.spots).roll); if (touch) await drag(now.cell(4), [now.cell(4)[0] - 120, now.cell(4)[1]]); else { await page.mouse.move(...now.cell(1)); await page.mouse.wheel(0, 160); } await page.waitForTimeout(80);
    assert.ok(await page.evaluate(() => JSON.parse(document.querySelector("#jigsaw [data-jig=board]").dataset.spots).roll) > before, "the tray scrolls"); assert.equal((await table()).tray.length, now.tray.length); await page.evaluate(() => { const rims = document.querySelector("#jigsaw [data-jig=rims]"); rims.click(); rims.click(); });
    for (let round = 0; round < Math.round(most * .4); round++) { await page.evaluate(() => { const hint = document.querySelector("#jigsaw [data-jig=hint]"); hint.click(); hint.click(); }); } now = await table(); for (const index of [0, 1, 2]) { const to = now.home(now.tray[4 + index * 3]); await drag(now.cell(0), [to[0], to[1] + lift]); now = await table(); } await shot(`${size}-most`);
    assert.deepEqual(errors, []); await context.close(); console.log(size, "passes");
  }
  console.log(`Jigsaw: passes, pictures in ${folder}`);
} finally { await app.close(); }
