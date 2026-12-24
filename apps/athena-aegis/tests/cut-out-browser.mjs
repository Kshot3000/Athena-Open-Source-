// CUT-OUT-1 browser proof: a tap on a photo cuts the thing under it out, with the real model.
// Usage: NODE_PATH=$(npm root -g) node tests/cut-out-browser.mjs [folder]
// PHOTO=<file> TAP=0.5,0.4 uses a photo of your own; without it a red ball on
// a meadow is drawn here. The native layer is a stand-in: this proves the page
// and the model in this browser, not Windows or a real phone.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const saved = [], app = await launch(process.argv[2] ?? "/tmp/cut-out", { native: (command, args) => { if (command === "save_made_file") { saved.push(args); return args.name; } throw new Error("Not in this stand-in"); } });
const own = process.env.PHOTO, spot = (process.env.TAP ?? ".5,.45").split(",").map(Number);
const ball = page => page.evaluate(() => {
  const canvas = document.createElement("canvas"); canvas.width = 1800; canvas.height = 1200; const pen = canvas.getContext("2d");
  const sky = pen.createLinearGradient(0, 0, 0, 1200); sky.addColorStop(0, "#7fb6e8"); sky.addColorStop(.6, "#d9ecf7"); sky.addColorStop(.61, "#6f9a4a"); sky.addColorStop(1, "#3f6a2c"); pen.fillStyle = sky; pen.fillRect(0, 0, 1800, 1200);
  const red = pen.createRadialGradient(820, 440, 30, 900, 560, 330); red.addColorStop(0, "#ff9a85"); red.addColorStop(.5, "#d22c20"); red.addColorStop(1, "#7a0f0c"); pen.fillStyle = red; pen.beginPath(); pen.arc(900, 560, 300, 0, 7); pen.fill();
  return canvas.toDataURL("image/jpeg", .9).split(",")[1];
});
const line = (page, start) => page.waitForFunction(start => document.getElementById("photo-cut-line").textContent.startsWith(start), start, { timeout: 60_000 });
/** The clearness and colour of the picture on the page at a share of its sides. */
const at = (page, x, y) => page.evaluate(([x, y]) => { const canvas = document.getElementById("photo-preview"); return [...canvas.getContext("2d").getImageData(Math.floor(canvas.width * x), Math.floor(canvas.height * y), 1, 1).data]; }, [x, y]);
const png = data => { const all = Buffer.from(data, "base64"); assert.equal(all.toString("latin1", 1, 4), "PNG"); return [all.readUInt32BE(16), all.readUInt32BE(20)]; };
try {
  for (const [size, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]]) {
    saved.length = 0;
    const { page, errors, shot, context, say, lastReply } = await app.open({ ...options, reducedMotion: "reduce" }, { status: { vision: size === "pc" } });
    const file = own ? { name: basename(own), mimeType: own.endsWith(".png") ? "image/png" : "image/jpeg", buffer: readFileSync(own) } : { name: "Ball: on a meadow.jpg".replace(":", ""), mimeType: "image/jpeg", buffer: Buffer.from(await ball(page), "base64") };
    // Asked for in words: Photos opens, and the photo is ready to be tapped as soon as it is chosen.
    await say("Can you remove the background from my photo?"); await page.waitForSelector("#photo-dialog[open]");
    assert.match(await lastReply(), /tap what you want to keep/); assert.match(await page.textContent("#photo-note"), /^Choose a photo\. Then tap/); await shot(`${size}-asked`);
    await page.setInputFiles("#photo-files", [file, file]); await line(page, "Tap what you want to keep");
    assert.equal(await page.isVisible("#photo-cut-save"), false, "nothing to save yet"); assert.equal(await page.isVisible("#photo-strip"), false); assert.equal(await page.isVisible("#photo-next"), false);
    assert.deepEqual(await tooWide(page, "#photo-dialog, #photo-dialog *"), []); await shot(`${size}-tap`);
    const tap = async ([x, y]) => { const box = await page.locator("#photo-preview").boundingBox(); await page.mouse.click(box.x + box.width * x, box.y + box.height * y); };
    const began = Date.now(); await tap(spot); await line(page, "Choose what is behind it"); console.log(`${size}: first tap ${Date.now() - began} ms`);
    if (!own) { assert.equal((await at(page, .5, .47))[3], 255, "the ball stays whole"); assert.equal((await at(page, .05, .1))[3], 0, "the sky is gone"); assert.equal((await at(page, .5, .97))[3], 0, "the meadow is gone"); }
    assert.deepEqual(await tooWide(page, "#photo-dialog, #photo-dialog *"), []); await shot(`${size}-none`);
    await page.click("#photo-cut-save"); await line(page, "Saved as a picture."); const [w, h] = png(saved[0].data), whole = await page.evaluate(() => { const { width, height } = document.getElementById("photo-preview"); return [width, height]; });
    assert.match(saved[0].name, / cut out\.png$/); if (!own) assert.ok(w > 580 && w < 680 && h > 580 && h < 680, `the picture ends where the ball does: ${w} x ${h}`);
    for (const behind of ["white", "blur", "gray"]) { await page.click(`[data-behind=${behind}]`); assert.equal(await page.getAttribute(`[data-behind=${behind}]`, "aria-pressed"), "true"); assert.equal((await at(page, .05, .1))[3], 255); await shot(`${size}-${behind}`); }
    const [r, g, b] = await at(page, .05, .1); assert.ok(Math.abs(r - g) < 3 && Math.abs(g - b) < 3, "gray behind");
    await page.click("#photo-cut-save"); await line(page, "Saved as a picture."); assert.deepEqual(png(saved[1].data), whole, "with something behind it the picture is as large as the photo");
    await page.click("#photo-cut-more"); await line(page, "Tap what else"); await shot(`${size}-more`); await tap([.08, .9]); await page.waitForFunction(() => document.getElementById("photo-mark").hidden && !document.getElementById("photo-cut-line").textContent.startsWith("Tap what else"));
    await page.click("#photo-cut-undo"); if (await page.isVisible("#photo-cut-undo")) await page.click("#photo-cut-undo");
    await line(page, "Tap what you want to keep"); assert.equal(await page.isVisible("#photo-cut-save"), false);
    // By keyboard: the arrows move the mark, Enter taps. Escape goes back to the photo and not out of Photos.
    await page.keyboard.press("ArrowUp"); assert.equal(await page.isVisible("#photo-mark"), true); await page.keyboard.press("Enter"); await line(page, "Choose what is behind it");
    await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#photo-dialog"), true); assert.equal(await page.isVisible("#photo-cut"), false); assert.equal(await page.isVisible("#photo-actions"), true); assert.equal((await at(page, .05, .1))[3], 255, "the photo is as it was");
    // Turned first, then cut: the turned photo is what is cut.
    if (!own) { await page.click("#photo-rotate"); await page.click("#photo-cut-out"); await tap([.53, .5]); await line(page, "Choose what is behind it"); assert.equal((await at(page, .53, .5))[3], 255); assert.equal((await at(page, .95, .05))[3], 0); }
    await page.click("#photo-close"); await page.waitForSelector("#photo-dialog", { state: "hidden" });
    await page.click("#nav-photos", { force: true }).catch(() => page.evaluate(() => document.getElementById("nav-photos").click()));
    assert.equal(await page.isVisible("#photo-cut"), false); assert.match(await page.textContent("#photo-note"), /^Your photos stay/);
    if (size === "pc" && !own) {
      // A photo in the chat: the short words are about that one, and it opens ready to tap.
      await page.click("#photo-close"); await page.setInputFiles("#attach-photo-file", file); await page.waitForFunction(() => !document.getElementById("attached-document").hidden);
      await say("Blur the background"); await line(page, "Tap what you want to keep"); await tap([.5, .45]); await line(page, "Choose what is behind it");
      assert.equal(await page.getAttribute("[data-behind=blur]", "aria-pressed"), "true"); assert.match(await lastReply(), /^Here is your photo/); assert.equal((await at(page, .05, .1))[3], 255);
    }
    assert.deepEqual(errors, []); await context.close(); console.log(`${size}: ok`);
  }
} finally { await app.close(); }
