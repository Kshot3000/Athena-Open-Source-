// COLLAGE-1 browser proof: asked for in the chat, photos opened from files, one
// that is no photo told apart, a photo dragged inside its place and onto
// another, pressed and swapped, brought closer with the wheel and with two
// fingers, turned, taken out and brought back; layouts, shapes, words, and the
// saved picture looked at. Usage: NODE_PATH=$(npm root -g) node
// tests/collage-browser.mjs [folder]. ONLY=pc,phone,window,small,german does some.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/collage"), saved = [], app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", PHONE]];
// Her own pictures stand in for photos of many shapes.
const PHOTOS = ["athena-water", "olympus/olympus-night", "olympus/galaxy-still", "abilities/cards", "abilities/jigsaw", "abilities/kids"].map(name => ({ name: `${name.split("/").at(-1)}.webp`, mimeType: "image/webp", buffer: readFileSync(new URL(`../ui/assets/${name}.webp`, import.meta.url)) }));
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: size === "german" ? { "athena.language.v1": "de" } : {} });
    const touch = !!options.isMobile, on = part => `#collage [data-clg=${part}]`, press = part => touch ? page.tap(on(part)) : page.click(on(part)), said = () => page.textContent(on("said")), rest = () => page.waitForTimeout(120), ink = () => page.evaluate(() => document.querySelector("#collage [data-clg=board]").toDataURL("image/jpeg", .5));
    const add = async files => { await page.setInputFiles(on("files"), files); await page.waitForFunction(() => !document.querySelector("#collage").dataset.busy && document.querySelector("#collage [data-clg=said]").textContent !== "Opening your photos…"); await rest(); };
    const boxes = () => page.evaluate(() => JSON.parse(document.querySelector("#collage [data-clg=board]").dataset.boxes)), middle = async at => { const board = await page.locator(on("board")).boundingBox(), [x, y, w, h] = (await boxes())[at]; return [board.x + x + w / 2, board.y + y + h / 2]; };
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#collage :is(button,p,canvas,input)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && !node.closest(".clg-layouts") && (box.right > innerWidth + 1 || box.left < -1) || box.width && !node.closest(".clg-side,.clg-start") && box.bottom > innerHeight + 1; }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#collage button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => `${node.textContent} ${node.getBoundingClientRect().height} ${node.scrollWidth} ${node.clientWidth}`)), [], `${size}, ${when}: buttons large enough for their words`);
    };
    const finger = touch && await context.newCDPSession(page), feel = (type, ...points) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }), tap = ([x, y]) => touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
    const drag = async (from, to, picture) => {
      const steps = 8, spot = part => [from[0] + (to[0] - from[0]) * part / steps, from[1] + (to[1] - from[1]) * part / steps];
      if (touch) await feel("touchStart", from); else { await page.mouse.move(...from); await page.mouse.down(); } for (let part = 1; part <= steps; part++) await (touch ? feel("touchMove", spot(part)) : page.mouse.move(...spot(part)));
      if (picture) { await rest(); await shot(picture); } await (touch ? feel("touchEnd") : page.mouse.up()); await rest();
    };

    if (size === "german") await openAbility(page, "nav-collage"); else await say("make a collage of my photos"); await page.waitForSelector("#collage[open]"); await rest(); await inside("empty"); await shot(`${size}-empty`);
    if (size === "german") { await add(PHOTOS.slice(0, 5)); await tap(await middle(0)); await rest(); await page.fill(on("words"), "Sommer"); await inside("german"); await shot("german"); assert.doesNotMatch(await page.innerText("#collage"), /\b(?:the|your|photo|picture|closer|space|words)\b/i); assert.deepEqual(errors, []); await context.close(); console.log("german passes"); continue; }
    // One that is no photo is told apart, and the good one stays.
    await add([{ name: "no.jpg", mimeType: "image/jpeg", buffer: Buffer.from("no picture") }]); assert.match(await said(), /is not a picture, whatever its name says/); assert.ok(await page.isVisible(on("choose")));
    await add([PHOTOS[0]]); assert.match(await said(), /Add another photo/); await inside("one"); await add(PHOTOS.slice(1, 5)); assert.equal((await boxes()).length, 5); assert.match(await said(), /Drag a photo/); await inside("five"); await shot(`${size}-five`);
    // Dragged inside its place another part of it shows; the places stay.
    let was = await ink(), places = await boxes(); const [x, y] = await middle(0), [, , w, h] = places[0]; for (const part of [[w * .3, 0], [0, h * .3]]) await drag([x, y], [x + part[0], y + part[1]]); assert.notEqual(await ink(), was, "it moved"); assert.deepEqual(await boxes(), places); assert.ok(!await page.isDisabled(on("closer")), "and is the chosen one");
    // Closer and farther, turned.
    was = await ink(); if (touch) { await feel("touchStart", [x - 15, y]); await feel("touchStart", [x - 15, y], [x + 15, y]); for (const far of [20, 28, 36]) await feel("touchMove", [x - far, y], [x + far, y]); await feel("touchEnd"); } else { await page.mouse.move(x, y); await page.mouse.wheel(0, -240); } await rest(); assert.notEqual(await ink(), was, "closer"); was = await ink(); await press("closer"); await rest(); assert.notEqual(await ink(), was); await press("farther"); await press("turn"); await rest(); await shot(`${size}-chosen`); await inside("chosen");
    // Onto another one they change places, and Undo puts them back.
    await page.click("#collage [data-layout=rows-2-3]"); await rest(); was = await ink(); await drag(await middle(0), await middle(3), `${size}-drag`); assert.equal(await said(), "Swapped."); assert.notEqual(await ink(), was); await press("undo"); await rest();
    await tap(await middle(1)); await press("swap"); assert.match(await said(), /press the other/); await tap(await middle(4)); await rest(); assert.equal(await said(), "Swapped.");
    // Taken out and brought back.
    await tap(await middle(2)); await rest(); if (await page.isDisabled(on("out"))) { await tap(await middle(2)); await rest(); } await shot(`${size}-out`); await press("out"); await rest(); assert.equal((await boxes()).length, 4); await press("undo"); await rest(); assert.equal((await boxes()).length, 5);
    if (!touch) { // The keys.
      await page.focus(on("board")); await page.keyboard.press("ArrowRight"); assert.equal(await page.getAttribute(on("board"), "aria-label"), "Photo 1 of 5"); await page.keyboard.press("ArrowRight"); was = await ink(); await page.keyboard.press("+"); await page.keyboard.press("Shift+ArrowLeft"); await rest(); assert.notEqual(await ink(), was); await page.keyboard.press("Delete"); await rest(); assert.equal((await boxes()).length, 4); await page.keyboard.press("Control+z"); await rest(); assert.equal((await boxes()).length, 5);
    }
    // How it all looks.
    await page.click("#collage [data-shape=story]"); await page.click("#collage [data-back=soft]"); await page.fill(on("words"), "Summer at the lake"); await page.click(on("classic")); await page.locator(on("gap")).fill("4"); await page.locator(on("round")).fill("8"); await rest(); await inside("story"); await shot(`${size}-story`);
    await page.click("#collage [data-shape=print]"); await page.click("#collage [data-back=cream]"); await page.click(on("hand")); await page.click("#collage [data-layout=fit-rows]"); await rest(); await shot(`${size}-print`);
    // The saved picture is the one on the screen, large.
    await press("save"); await page.waitForFunction(() => /Saved as a picture/.test(document.querySelector("#collage [data-clg=said]").textContent)); const file = saved.at(-1); assert.equal(file.name, "Collage.jpg"); writeFileSync(join(folder, `${size}-saved.jpg`), Buffer.from(file.data, "base64")); assert.deepEqual(await page.evaluate(async data => { const image = new Image(); image.src = `data:image/jpeg;base64,${data}`; await image.decode(); return [image.width, image.height]; }, file.data), touch ? [2400, 1600] : [3200, 2133]);
    // Never more than twelve; it is there again when the page is opened again; begun anew, the last one can be brought back.
    await add([...PHOTOS, ...PHOTOS]); assert.equal((await boxes()).length, 12); assert.match(await said(), /holds 12 photos/); assert.ok(await page.isDisabled(on("add"))); await rest(); await inside("twelve"); await shot(`${size}-twelve`);
    await press("close"); await say("open the photo collage"); await page.waitForSelector("#collage[open]"); await rest(); assert.equal((await boxes()).length, 12); await press("fresh"); await page.waitForSelector(on("choose")); await inside("anew"); await press("back"); await rest(); assert.equal((await boxes()).length, 12);
    assert.deepEqual(errors, []); await context.close(); console.log(size, "passes");
  }
  console.log(`Collage: passes, pictures in ${folder}`);
} finally { await app.close(); }
