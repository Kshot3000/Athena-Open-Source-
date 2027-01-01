// POSTER-1 browser proof: asked for in the chat with what was said on it, words
// written in the list, things dragged with mouse and finger, resized and turned
// by their handles, a photo put in, colors, shapes and drawings, undone, the
// words kept in another design, and the saved PDF and picture looked at.
// Usage: NODE_PATH=$(npm root -g) node tests/poster-browser.mjs [folder].
// ONLY=pc,phone,window,small,german does some.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/poster"), saved = [], app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", PHONE]];
const PHOTO = { name: "photo.webp", mimeType: "image/webp", buffer: readFileSync(new URL("../ui/assets/abilities/cards.webp", import.meta.url)) };
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: size === "german" ? { "athena.language.v1": "de" } : {} });
    const touch = !!options.isMobile, on = part => `#poster [data-ps=${part}]`, press = part => touch ? page.tap(on(part)) : page.click(on(part)), said = () => page.textContent(on("said")), rest = () => page.waitForTimeout(160);
    const things = () => page.evaluate(() => JSON.parse(document.querySelector("#poster [data-ps=sheet]").dataset.things)), thing = async role => (await things()).find(one => one.role === role || one.type === role), field = role => thing(role).then(({ id }) => `#poster textarea[data-of="${id}"]`);
    const spot = async (x, y) => { const box = await page.locator(on("sheet")).boundingBox(); return [box.x + x, box.y + y]; }, middle = async role => { const { x, y } = await thing(role); return spot(x, y); }, tap = ([x, y]) => touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
    const finger = touch && await context.newCDPSession(page), feel = (type, ...points) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    const drag = async (from, to, picture) => { const steps = 8, at = part => [from[0] + (to[0] - from[0]) * part / steps, from[1] + (to[1] - from[1]) * part / steps]; if (touch) await feel("touchStart", from); else { await page.mouse.move(...from); await page.mouse.down(); } for (let part = 1; part <= steps; part++) await (touch ? feel("touchMove", at(part)) : page.mouse.move(...at(part))); await rest(); if (picture) await shot(picture); await (touch ? feel("touchEnd") : page.mouse.up()); await rest(); };
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#poster :is(button,p,canvas,input,textarea)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1) || box.width && !node.closest(".ps-side,.ps-start") && box.bottom > innerHeight + 1; }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#poster button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || box.width < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => `${node.textContent || node.title} ${node.getBoundingClientRect().height} ${node.scrollWidth} ${node.clientWidth}`)), [], `${size}, ${when}: buttons large enough for their words`);
    };
    if (size === "german") {
      await openAbility(page, "nav-poster"); await page.waitForSelector("#poster[open]"); await rest(); await inside("start"); await shot("german-start"); await page.tap("#poster [data-design=party]"); await page.waitForTimeout(500); await tap(await middle("title")); await rest(); await inside("german"); await shot("german");
      assert.doesNotMatch(await page.evaluate(() => [...document.querySelectorAll("#poster :is(button,h2,h3,p,span,strong)")].map(node => node.textContent).join(" ")), /\b(?:the|your|photo|words|larger|when|another)\b/i); assert.deepEqual(errors, []); await context.close(); console.log("german passes"); continue;
    }
    // The designs first, when nothing is said about it.
    await say("make a poster"); await page.waitForSelector("#poster[open]"); await page.waitForTimeout(600); await inside("designs"); await shot(`${size}-designs`); assert.equal(await page.locator("#poster .ps-design canvas").count(), 9); await press("close");
    // What was said is on it.
    await say("make a garage sale flyer for Saturday 9 am to 3 pm at 12 Oak Street, furniture, toys and books"); await page.waitForSelector(on("work")); await page.waitForTimeout(500); await inside("sale"); await shot(`${size}-sale`);
    assert.equal(await page.inputValue(await field("title")), "Garage sale"); assert.equal(await page.inputValue(await field("when")), "Saturday 9 AM to 3 PM"); assert.equal(await page.inputValue(await field("where")), "12 Oak Street"); assert.equal(await page.inputValue(await field("details")), "Furniture, toys and books");
    // Moved by hand, the words among it go along and the others stay.
    let was = await things(); const from = await middle("where"); await drag(from, [from[0] + 40, from[1] - 30], `${size}-drag`); let now = await things(); const moved = role => { const a = was.find(one => one.role === role), b = now.find(one => one.role === role); return [b.x - a.x, b.y - a.y]; };
    assert.ok(Math.abs(moved("where")[0] - 40) < 12 && Math.abs(moved("where")[1] + 30) < 12, `moved ${moved("where")}`); assert.deepEqual(moved("when"), [0, 0]); await inside("chosen"); assert.ok(await page.locator(on("this")).isVisible());
    // Near the middle it clicks into the middle.
    const middleX = (await thing("title")).x, here = await middle("where"), [goal] = await spot(middleX + 3, 0); await drag(here, [goal, here[1]]); assert.equal((await thing("where")).x, middleX, "clicked into the middle");
    await press("undo"); await press("undo"); await rest(); assert.deepEqual((await things()).map(({ x, y }) => [x, y]), was.map(({ x, y }) => [x, y]), "undone");
    // The corner makes it larger, the handle above turns it.
    await tap(await middle("details")); await rest(); let { x, y, w, h } = await thing("details"); await drag(await spot(x + w / 2, y + h / 2), await spot(x + w / 2 - 50, y + h / 2)); let after = await thing("details"); assert.ok(after.w < w - 15 && Math.abs(after.w / after.h - w / h) < 1.2, `smaller ${w}x${h} to ${after.w}x${after.h}`);
    ({ x, y, w, h } = after); const arm = h / 2 + (touch ? 34 : 28); await drag(await spot(x, y - arm), await spot(x + 40, y - arm + 12), `${size}-turned`); after = await thing("details"); assert.ok(after.turn > 5 && after.turn < 90, `turned ${after.turn}`); await press("undo"); await press("undo"); await rest();
    // The buttons do the same.
    await tap(await middle("when")); await rest(); ({ w } = await thing("when")); await press("larger"); await rest(); assert.ok((await thing("when")).w > w); await press("turn"); await rest(); assert.equal((await thing("when")).turn, 15); await press("undo"); await press("undo"); await rest(); assert.equal((await thing("when")).w, w);
    await tap(await middle("when")); await rest(); await press("out"); await rest(); assert.equal(await thing("when"), undefined); assert.match(await said(), /Undo brings it back/); await press("undo"); await rest(); assert.ok(await thing("when"));
    if (!touch) { await page.focus(on("sheet")); await page.keyboard.press("PageDown"); await page.keyboard.press("PageDown"); await page.keyboard.press("PageDown"); assert.equal(await said(), "Garage sale"); was = await thing("title"); await page.keyboard.press("Shift+ArrowDown"); await rest(); assert.ok((await thing("title")).y > was.y); await page.keyboard.press("Control+z"); await rest(); assert.equal((await thing("title")).y, was.y); }
    // Lettering, color, a drawing, other colors.
    await tap(await middle("title")); await rest(); await page.click("#poster [data-font=classic]"); await page.click("#poster [data-color=ink]"); await page.click("#poster [data-art=balloons]"); await rest(); assert.equal((await things()).at(-1).type, "drawing"); await page.click("#poster [data-palette=sky]"); await rest(); await shot(`${size}-changed`); for (let at = 0; at < 4; at++) await press("undo");
    // Another design keeps the words; a photo goes into its place.
    await press("another"); await rest(); await inside("again"); await page.click("#poster [data-design=forsale]"); await rest(); assert.equal(await page.inputValue(await field("details")), "Furniture, toys and books"); assert.equal(await page.inputValue(await field("title")), "For sale"); await page.fill(await field("name"), "Red bicycle"); await page.fill(await field("price"), "$120"); await page.fill(await field("phone"), "555-0123"); await page.setInputFiles(on("file"), PHOTO); await page.waitForTimeout(500); await shot(`${size}-forsale`);
    await page.setInputFiles(on("file"), { name: "no.jpg", mimeType: "image/jpeg", buffer: Buffer.from("no picture") }); await page.waitForFunction(() => /is not a picture, whatever its name says/.test(document.querySelector("#poster [data-ps=said]").textContent));
    // Each shape holds it all.
    for (const shape of ["wide", "square", "story", "tall"]) { await page.click(`#poster [data-shape=${shape}]`); await rest(); await shot(`${size}-${shape}`); }
    // The saved files: one page of the paper in this country, and the picture.
    await press("save"); await page.waitForFunction(() => /^Saved/.test(document.querySelector("#poster [data-ps=said]").textContent)); const pdf = saved.at(-1); assert.equal(pdf.name, "For sale.pdf"); const bytes = Buffer.from(pdf.data, "base64"); writeFileSync(join(folder, `${size}.pdf`), bytes); assert.equal(bytes.subarray(0, 5).toString(), "%PDF-"); assert.match(bytes.toString("latin1"), /\/MediaBox/);
    await press("saveImage"); await page.waitForFunction(count => document.querySelector("#poster [data-ps=said]").textContent.includes("picture") && count, 1); const picture = saved.at(-1); assert.equal(picture.name, "For sale.jpg"); writeFileSync(join(folder, `${size}-saved.jpg`), Buffer.from(picture.data, "base64")); assert.deepEqual(await page.evaluate(async data => { const image = new Image(); image.src = `data:image/jpeg;base64,${data}`; await image.decode(); return [image.width, image.height]; }, picture.data), touch ? [1600, 2070] : [2160, 2795]);
    // What is empty is left out, and she says so.
    await press("close"); await say("make a lost dog poster for Rex"); await page.waitForTimeout(500); assert.equal(await page.inputValue(await field("name")), "Rex"); await press("save"); await page.waitForFunction(() => /left empty/.test(document.querySelector("#poster [data-ps=said]").textContent));
    // Words on a photo: the sheet takes the photo's shape.
    await press("close"); await say("put the words Best day ever on my photo"); await page.waitForTimeout(400); await page.setInputFiles(on("file"), PHOTO); await page.waitForTimeout(500); const sheet = await thing("photo"); assert.ok(sheet.w > sheet.h, "a wide photo makes a wide sheet"); await inside("caption"); await shot(`${size}-caption`);
    // It is there again when the page is opened again.
    await press("close"); await say("open the poster maker"); await rest(); assert.equal(await page.inputValue(await field("title")), "Best day ever");
    assert.deepEqual(errors, []); await context.close(); console.log(size, "passes");
  }
  console.log(`Posters: passes, pictures in ${folder}`);
} finally { await app.close(); }
