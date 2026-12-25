// PHOTO-FIX-1 browser proof: a photo is cropped, turned, brightened and made
// smaller on the Photos page, and the saved file holds what was on screen.
// Usage: NODE_PATH=$(npm root -g) [ONLY=pc,large,phone,side] node tests/photo-fix-browser.mjs [folder]
// The photo is drawn here and the native layer is a stand-in: this proves the
// page, not Windows, a real phone or its save window.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const saved = [], app = await launch(process.argv[2] ?? "/tmp/photo-fix", { native: (command, args) => { if (command === "save_made_file") { saved.push(args); return args.name; } throw new Error("Not in this stand-in"); } });
/** Four quarters in four colours, 3000 x 2000: red, green / blue, yellow, with a landscape's worth of detail. */
const photo = async page => ({ name: "Beach day.jpg", mimeType: "image/jpeg", buffer: Buffer.from(await page.evaluate(() => {
  const canvas = document.createElement("canvas"); canvas.width = 3000; canvas.height = 2000; const pen = canvas.getContext("2d");
  [["#c03028", 0, 0], ["#2f9a48", 1500, 0], ["#2b4fb8", 0, 1000], ["#d9b32c", 1500, 1000]].forEach(([color, x, y]) => { pen.fillStyle = color; pen.fillRect(x, y, 1500, 1000); });
  for (let i = 0; i < 5000; i++) { pen.fillStyle = `hsl(${i * 47 % 360} 60% 50% / .25)`; pen.fillRect(i * 7919 % 3000, i * 6101 % 2000, 14, 14); }
  return canvas.toDataURL("image/jpeg", .95).split(",")[1];
}), "base64") });
/** What a saved file holds: its size and the colour near the middle of each quarter. */
const look = (page, data, type) => page.evaluate(async ([data, type]) => {
  const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), letter => letter.charCodeAt(0))], { type }));
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 40; const pen = canvas.getContext("2d"); pen.drawImage(image, 0, 0, 40, 40);
  const name = (x, y) => { const d = pen.getImageData(x, y, 4, 4).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } if (Math.max(r, g, b) - Math.min(r, g, b) < 160) return "gray"; return b > r && b > g ? "blue" : r > 1.5 * g ? "red" : g > 1.4 * r ? "green" : "yellow"; };
  return { size: [image.width, image.height], at: [name(8, 8), name(28, 8), name(8, 28), name(28, 28)].join(" ") };
}, [data, type]);
const line = (page, start) => page.waitForFunction(start => document.getElementById("photo-fix-line").textContent.startsWith(start), start);
try {
  for (const [size, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["large", { viewport: { width: 2560, height: 1369 } }], ["phone", PHONE], ["side", { ...PHONE, viewport: { width: 844, height: 390 } }]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    saved.length = 0;
    const { page, errors, shot, context, say, lastReply } = await app.open({ ...options, reducedMotion: "reduce" }, { status: { vision: size === "pc" } }), file = await photo(page);
    const press = id => page.evaluate(id => document.querySelector(id).click(), id), pixels = () => page.textContent("#photo-fix-pixels");
    const save = async () => { const before = saved.length; await press("#photo-fix-save"); await line(page, "Saved:"); assert.equal(saved.length, before + 1); const { name, data } = saved.at(-1); return { name, bytes: Buffer.from(data, "base64").length, ...await look(page, data, name.endsWith("png") ? "image/png" : "image/jpeg") }; };
    // Asked for in words: Photos opens, and the photo is a square as soon as it is chosen.
    await say("Can you crop my photo to a square?"); await page.waitForSelector("#photo-dialog[open]"); assert.match(await lastReply(), /opens ready to change/); assert.match(await page.textContent("#photo-note"), /ready to change/);
    await page.setInputFiles("#photo-files", [file, { ...file, name: "Second.jpg" }]); await line(page, "Drag the corners"); assert.equal(await page.getAttribute("[data-shape='1:1']", "aria-pressed"), "true"); assert.equal(await pixels(), "2000 × 2000 px");
    assert.equal(await page.isVisible("#photo-strip"), false); assert.equal(await page.isVisible("#photo-next"), false);
    assert.deepEqual(await tooWide(page, "#photo-dialog, #photo-dialog *:not(.photos-crop *)"), []); await shot(`${size}-square`);
    const boxes = () => page.evaluate(() => { const of = id => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }; return { layer: of("photo-crop"), canvas: of("photo-preview"), box: of("photo-crop-box") }; });
    let now = await boxes(); for (const side of ["x", "y", "w", "h"]) assert.ok(Math.abs(now.layer[side] - now.canvas[side]) < 1.5, `the frame lies on the photo: ${side}`); assert.ok(Math.abs(now.box.w - now.box.h) < 2, "a square on screen");
    assert.ok(now.canvas.h > page.viewportSize().height * .4 || now.canvas.w > page.viewportSize().width * .9, `the photo keeps room: ${now.canvas.w} x ${now.canvas.h}`);
    const square = await save(); assert.deepEqual([square.name, square.size, square.at], ["Beach day edited.jpg", [2000, 2000], "red green blue yellow"]);
    // Free: the bottom right corner is pulled to the middle, which leaves the red quarter.
    await press("#photo-fix-again"); assert.equal(await pixels(), "3000 × 2000 px"); now = await boxes();
    await page.mouse.move(now.box.x + now.box.w - 3, now.box.y + now.box.h - 3); await page.mouse.down(); await page.mouse.move(now.box.x + now.box.w * .7, now.box.y + now.box.h * .7); await page.mouse.move(now.box.x + now.box.w * .5 - 3, now.box.y + now.box.h * .5 - 3, { steps: 3 }); await shot(`${size}-pulled`); await page.mouse.up();
    const red = await save(); assert.equal(red.at, "red red red red"); assert.ok(Math.abs(red.size[0] - 1500) < 25 && Math.abs(red.size[1] - 1000) < 25, String(red.size));
    // By keyboard the box moves to the right, onto the green quarter.
    await page.focus("#photo-crop-box"); for (let i = 0; i < 26; i++) await page.keyboard.press("ArrowRight"); assert.equal((await save()).at, "green green green green"); assert.equal(await page.getAttribute("#photo-name", "hidden"), null);
    // Turned to the right, then mirrored, then back at the start.
    await press("#photo-fix-again"); await press("#photo-fix-turn"); assert.equal(await pixels(), "2000 × 3000 px"); let got = await save(); assert.deepEqual([got.size, got.at], [[2000, 3000], "blue red yellow green"]); await page.waitForTimeout(80); await shot(`${size}-turned`);
    await press("#photo-fix-mirror"); assert.equal((await save()).at, "red blue green yellow");
    await press("#photo-fix-again"); await page.fill("#photo-lean", "6"); await page.fill("#photo-light", "30"); await page.waitForTimeout(80); await shot(`${size}-leaning`); got = await save(); assert.ok(got.size[0] < 3000); assert.equal(got.at, "red green blue yellow");
    await press("#photo-fix-again"); await press("#photo-gray"); await page.selectOption("#photo-fix-size", "long:800"); assert.equal(await pixels(), "800 × 533 px"); got = await save(); assert.deepEqual([got.size, got.at], [[800, 533], "gray gray gray gray"]);
    await page.selectOption("#photo-fix-size", "under:1000000"); assert.equal(await page.isDisabled("#photo-fix-type"), true); got = await save(); assert.ok(got.bytes <= 1e6, `${got.bytes} bytes`); assert.match(await page.textContent("#photo-fix-line"), /KB\. Your own photo/);
    await page.selectOption("#photo-fix-size", ""); await page.selectOption("#photo-fix-type", "png"); got = await save(); assert.equal(got.name, "Beach day edited.png");
    // Back at the photo nothing is changed, and coming again the changes are still there. Escape leaves the changing, not Photos.
    await press("#photo-fix-back"); assert.equal(await page.isVisible("#photo-fix"), false); assert.equal(await page.evaluate(() => document.getElementById("photo-preview").style.filter), ""); await shot(`${size}-back`);
    await press("#photo-change"); assert.equal(await page.getAttribute("#photo-gray", "aria-pressed"), "true"); await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#photo-dialog"), true); assert.equal(await page.isVisible("#photo-actions"), true);
    await press("#photo-close"); await page.waitForSelector("#photo-dialog", { state: "hidden" });
    // The size that was said stands in the list. More than the photo has is refused in words.
    await say("resize my picture to 700 pixels wide"); await page.setInputFiles("#photo-files", file); await line(page, "Done."); assert.equal(await pixels(), "700 × 467 px"); await press("#photo-close"); await page.waitForSelector("#photo-dialog", { state: "hidden" });
    await say("make my photo 9000 pixels wide"); await page.setInputFiles("#photo-files", file); await line(page, "The photo is smaller"); assert.equal(await pixels(), "3000 × 2000 px"); await press("#photo-close"); await page.waitForSelector("#photo-dialog", { state: "hidden" });
    await say("convert this heic to jpg"); assert.match(await lastReply(), /can't open HEIC/); assert.equal(await page.isVisible("#photo-dialog"), false);
    if (size === "pc") {
      // A photo in the chat: "rotate it" is about that one, with all of its pixels.
      await page.setInputFiles("#attach-photo-file", file); await page.waitForFunction(() => !document.getElementById("attached-document").hidden);
      await say("Rotate it to the left"); await line(page, "Done."); assert.match(await lastReply(), /^Here is your photo/); assert.equal(await pixels(), "2000 × 3000 px"); assert.equal((await save()).at, "green yellow red blue");
    }
    assert.deepEqual(errors, []); await context.close(); console.log(`${size}: ok`);
  }
} finally { await app.close(); }
