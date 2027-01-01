// HIDE-FACES-1 browser proof: the real model finds the faces, they are hidden, and the saved file holds nothing of them.
// Usage: NODE_PATH=$(npm root -g) [ONLY=pc,phone,side] node tests/face-hide-browser.mjs [folder]
// PHOTO=<file> only opens a photo of your own, takes the pictures and says how
// many faces were found; without it a drawn family at a lake is used. The
// native layer is a stand-in: this proves the page and the model in this
// browser, not Windows or a real phone.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const saved = [], app = await launch(process.argv[2] ?? "/tmp/face-hide", { native: (command, args) => { if (command === "save_made_file") { saved.push(args); return args.name; } throw new Error("Not in this stand-in"); } });
const own = process.env.PHOTO;
/** Where the drawn faces are: middle and half width, in pixels of 3000 x 2000. */
const FACES = [[860, 760, 190], [1430, 690, 200], [1990, 1010, 150], [2560, 640, 62]], PLATE = [300, 1560, 420, 130];
const family = page => page.evaluate(([faces, plate]) => {
  const canvas = document.createElement("canvas"); canvas.width = 3000; canvas.height = 2000; const pen = canvas.getContext("2d");
  const fill = (color, draw) => { pen.fillStyle = color; pen.beginPath(); draw(); pen.fill(); }, fade = (x0, y0, x1, y1, stops) => { const all = pen.createLinearGradient(x0, y0, x1, y1); stops.forEach(([at, color]) => all.addColorStop(at, color)); return all; };
  fill(fade(0, 0, 0, 1000, [[0, "#6fa8dc"], [1, "#e6eff3"]]), () => pen.rect(0, 0, 3000, 1000)); fill("#7d95a8", () => { pen.moveTo(0, 900); pen.lineTo(500, 560); pen.lineTo(1000, 860); pen.lineTo(1700, 480); pen.lineTo(2400, 850); pen.lineTo(3000, 600); pen.lineTo(3000, 1000); pen.lineTo(0, 1000); });
  fill(fade(0, 960, 0, 1300, [[0, "#5b8fae"], [1, "#8fb8c9"]]), () => pen.rect(0, 950, 3000, 350)); fill(fade(0, 1250, 0, 2000, [[0, "#86a55a"], [1, "#4c6e33"]]), () => pen.rect(0, 1250, 3000, 750));
  const looks = [["#e5b48f", "#4a2f1d", "#35608f"], ["#f0c7a6", "#a8662c", "#b8434a"], ["#e9bb97", "#5b3a22", "#e0b13c"], ["#c98f66", "#231a14", "#e8e8e8"]];
  faces.forEach(([x, y, r], i) => {
    const [skin, hair, shirt] = looks[i], long = i === 1;
    fill(shirt, () => pen.roundRect(x - r * 1.75, y + r * 1.62, r * 3.5, r * 6, r * .8)); fill(hair, () => pen.ellipse(x, y - r * .25, r * (long ? 1.28 : 1.1), r * (long ? 1.6 : 1.25), 0, 0, 7)); if (long) fill(hair, () => pen.roundRect(x - r * 1.28, y - r * .2, r * 2.56, r * 2, r * .5));
    fill("#0002", () => pen.rect(x - r * .42, y + r * .9, r * .84, r)); fill(skin, () => pen.rect(x - r * .4, y + r * .9, r * .8, r * .95));
    const round = pen.createRadialGradient(x - r * .25, y - r * .2, r * .2, x, y, r * 1.35); round.addColorStop(0, "#fff4"); round.addColorStop(.5, "#fff0"); round.addColorStop(1, "#5a200a66");
    for (const side of [-1, 1]) fill(skin, () => pen.ellipse(x + side * r * .97, y + r * .05, r * .14, r * .26, 0, 0, 7));
    for (const color of [skin, round]) fill(color, () => pen.ellipse(x, y + r * .05, r * .95, r * 1.24, 0, 0, 7)); fill(hair, () => { pen.ellipse(x, y - r * .72, r * .98, r * .58, 0, Math.PI, 0); pen.quadraticCurveTo(x, y - r * 1.0, x - r * .98, y - r * .72); });
    for (const side of [-1, 1]) {
      const ex = x + side * r * .38, ey = y - r * .1; fill("#5a200a33", () => pen.ellipse(ex, ey - r * .03, r * .27, r * .2, 0, 0, 7)); fill("#fff", () => pen.ellipse(ex, ey, r * .19, r * .105, 0, 0, 7)); fill("#3b2a1a", () => pen.arc(ex, ey, r * .1, 0, 7)); fill("#000", () => pen.arc(ex, ey, r * .05, 0, 7)); fill("#fff", () => pen.arc(ex - r * .03, ey - r * .04, r * .025, 0, 7));
      pen.strokeStyle = hair; pen.lineCap = "round"; pen.lineWidth = r * .08; pen.beginPath(); pen.arc(ex, ey + r * .14, r * .38, Math.PI * 1.3, Math.PI * 1.7); pen.stroke(); fill("#d8604033", () => pen.ellipse(x + side * r * .5, y + r * .35, r * .22, r * .16, 0, 0, 7));
    }
    fill("#5a200a40", () => pen.ellipse(x + r * .06, y + r * .22, r * .14, r * .2, 0, 0, 7)); fill("#fff3", () => pen.ellipse(x - r * .02, y + r * .1, r * .05, r * .22, 0, 0, 7)); fill("#5a200a88", () => { pen.ellipse(x - r * .08, y + r * .38, r * .04, r * .025, 0, 0, 7); pen.ellipse(x + r * .08, y + r * .38, r * .04, r * .025, 0, 0, 7); });
    fill("#8c2f2a", () => { pen.moveTo(x - r * .36, y + r * .58); pen.quadraticCurveTo(x, y + r * .68, x + r * .36, y + r * .58); pen.quadraticCurveTo(x, y + r * 1.02, x - r * .36, y + r * .58); }); fill("#fff", () => { pen.moveTo(x - r * .29, y + r * .62); pen.quadraticCurveTo(x, y + r * .69, x + r * .29, y + r * .62); pen.quadraticCurveTo(x, y + r * .8, x - r * .29, y + r * .62); });
  });
  const [px, py, pw, ph] = plate; fill("#2c3440", () => pen.roundRect(-200, 1330, 1050, 520, 90)); fill("#f7f7f2", () => pen.roundRect(px, py, pw, ph, 16)); pen.fillStyle = "#1a2a5a"; pen.font = "bold 104px sans-serif"; pen.textAlign = "center"; pen.fillText("LAKE 42", px + pw / 2, py + 102);
  return canvas.toDataURL("image/jpeg", .93).split(",")[1];
}, [FACES, PLATE]);
const line = (page, start) => page.waitForFunction(start => new RegExp(start).test(document.getElementById("photo-hide-line").textContent), start, { timeout: 60_000 });
/** How much of its fine detail a part of a picture still has, 1 for all of it: the difference between neighbours, against the photo's. */
const detail = (page, data, first, [x, y, w, h]) => page.evaluate(async ([data, first, box]) => {
  const sum = async data => { const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), letter => letter.charCodeAt(0))])), canvas = document.createElement("canvas"); canvas.width = canvas.height = 96; const pen = canvas.getContext("2d"); pen.drawImage(image, ...box, 0, 0, 96, 96); const all = pen.getImageData(0, 0, 96, 96).data; let sum = 0; for (let i = 4; i < all.length; i += 4) if (i / 4 % 96) sum += Math.min(40, Math.abs(all[i] - all[i - 4])) ** 2; return { sum, size: [image.width, image.height] }; };
  const now = await sum(data), before = await sum(first); return { left: now.sum / before.sum, size: now.size };
}, [data, first, [x, y, w, h]]);
/** Whether the forehead of a face is the smiley's yellow. */
const gold = (page, data, [x, y, r]) => page.evaluate(async ([data, x, y]) => { const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), letter => letter.charCodeAt(0))])), canvas = document.createElement("canvas"); canvas.width = canvas.height = 1; const pen = canvas.getContext("2d"); pen.drawImage(image, x, y, 1, 1, 0, 0, 1, 1); const [r, g, b] = pen.getImageData(0, 0, 1, 1).data; return r > 230 && g > 180 && b < 170; }, [data, x, y - r * .7]);
const eyes = ([x, y, r]) => [x - r * .65, y - r * .45, r * 1.3, r * 1.4];
try {
  for (const [size, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE], ["side", { ...PHONE, viewport: { width: 844, height: 390 } }]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    saved.length = 0;
    const { page, errors, shot, context, say, lastReply } = await app.open({ ...options, reducedMotion: "reduce" }, { status: { vision: size === "pc" } });
    const first = own ? readFileSync(own).toString("base64") : await family(page), file = { name: own ? basename(own) : "Lake day.jpg", mimeType: own?.endsWith(".png") ? "image/png" : "image/jpeg", buffer: Buffer.from(first, "base64") };
    const press = id => page.evaluate(id => document.querySelector(id).click(), id), save = async () => { const before = saved.length; await press("#photo-hide-save"); await line(page, "^Saved as a new picture"); assert.equal(saved.length, before + 1); return saved.at(-1); };
    // Asked for in words: Photos opens, and the faces are hidden as soon as a photo is chosen.
    await say("Can you blur the faces in my photo?"); await page.waitForSelector("#photo-dialog[open]"); assert.match(await lastReply(), /I hide the faces I find/); assert.match(await page.textContent("#photo-note"), /^Choose a photo\. She hides/); await shot(`${size}-asked`);
    const began = Date.now(); await page.setInputFiles("#photo-files", [file, { ...file, name: "Second.jpg" }]);
    // A tap while she still looks is kept, and nothing can be saved before she is done.
    if (!own) { await line(page, "^Looking"); const early = await page.evaluate(() => { const canvas = document.getElementById("photo-preview"), r = canvas.getBoundingClientRect(), at = { bubbles: true, pointerId: 1, clientX: r.x + r.width * .8, clientY: r.y + r.height * .9 }; canvas.setPointerCapture = () => {}; canvas.dispatchEvent(new PointerEvent("pointerdown", at)); canvas.dispatchEvent(new PointerEvent("pointerup", at)); delete canvas.setPointerCapture; return [document.getElementById("photo-hide-line").textContent, document.getElementById("photo-hide-save").hidden]; }); assert.deepEqual(early, ["Looking for faces…", true]); await line(page, "^5 places"); const r = await page.locator("#photo-preview").boundingBox(); await page.mouse.click(r.x + r.width * .8, r.y + r.height * .9); await line(page, "^4 faces"); } await line(page, "hidden\\. Tap|finds no face|can't look"); console.log(`${size}: ${Date.now() - began} ms, ${await page.textContent("#photo-hide-line")}`);
    assert.equal(await page.isVisible("#photo-strip"), false); assert.equal(await page.isVisible("#photo-next"), false); assert.equal(await page.isVisible("#photo-foot"), false); assert.deepEqual(await tooWide(page, "#photo-dialog, #photo-dialog *"), []); await shot(`${size}-blur`);
    for (const how of ["squares", "smiley"]) { await press(`[data-how=${how}]`); assert.equal(await page.getAttribute(`[data-how=${how}]`, "aria-pressed"), "true"); await shot(`${size}-${how}`); }
    if (own) { await context.close(); continue; }
    assert.match(await page.textContent("#photo-hide-line"), /^4 faces are hidden/, "all four, the small one at the back too");
    for (const how of ["blur", "squares", "smiley"]) {
      await press(`[data-how=${how}]`); const { name, data } = await save(); assert.equal(name, "Lake day hidden.jpg");
      for (const face of FACES) { const { left, size } = await detail(page, data, first, eyes(face)); assert.deepEqual(size, [3000, 2000], "every pixel of the photo"); if (how !== "smiley") assert.ok(left < .45, `${how}: ${left.toFixed(2)} of a face is left`); else assert.ok(await gold(page, data, face), "a smiley in gold"); }
      const { left } = await detail(page, data, first, PLATE); assert.ok(left > .8, `the rest is as it was: ${left.toFixed(2)}`);
    }
    // A tap shows one face again; a box drawn over the plate hides that too.
    await press("[data-how=blur]"); const box = await page.locator("#photo-preview").boundingBox(), at = (x, y) => [box.x + box.width * x / 3000, box.y + box.height * y / 2000];
    await page.mouse.click(...at(FACES[1][0], FACES[1][1])); await line(page, "^3 faces"); assert.ok(box.height > page.viewportSize().height * .28, `the photo keeps room: ${box.width} x ${box.height}`);
    const [px, py, pw, ph] = PLATE; await page.mouse.move(...at(px - 40, py - 40)); await page.mouse.down(); await page.mouse.move(...at(px + 200, py + 60)); await page.mouse.move(...at(px + pw + 40, py + ph + 40)); await page.waitForTimeout(60); await shot(`${size}-drawing`); await page.mouse.up(); await line(page, "^4 places"); await shot(`${size}-shown`);
    const { data } = await save(); assert.ok((await detail(page, data, first, eyes(FACES[1]))).left > .8, "the one that was tapped is there again, without a line round it"); assert.ok((await detail(page, data, first, PLATE)).left < .3); assert.ok((await detail(page, data, first, eyes(FACES[0]))).left < .45);
    // The box is gone with a tap, everything is shown and hidden with one press.
    await page.mouse.click(...at(px + pw / 2, py + ph / 2)); await line(page, "^3 faces"); await press("#photo-hide-all"); await line(page, "^Nothing is hidden"); assert.equal(await page.isVisible("#photo-hide-save"), false); assert.equal(await page.textContent("#photo-hide-all"), "Hide all"); await shot(`${size}-none`); await press("#photo-hide-all"); await line(page, "^4 faces");
    // By keyboard: the arrows move the mark, Enter hides a spot there. Escape goes back to the photo and not out of Photos.
    await page.focus("#photo-stage"); await page.keyboard.press("ArrowDown"); assert.equal(await page.isVisible("#photo-mark"), true); for (let i = 0; i < 11; i++) await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter"); await line(page, "^5 places");
    await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#photo-dialog"), true); assert.equal(await page.isVisible("#photo-hide"), false); assert.equal(await page.isVisible("#photo-actions"), true); assert.deepEqual(await tooWide(page, "#photo-dialog, #photo-dialog *"), []); await shot(`${size}-back`);
    // Turned first, then hidden, from the button: the turned photo is what is saved.
    await press("#photo-rotate"); await press("#photo-rotate"); await press("#photo-rotate"); await press("#photo-rotate"); await press("#photo-faces"); await line(page, "^4 faces"); await press("#photo-hide-back"); await press("#photo-rotate"); await press("#photo-faces"); await line(page, "hidden\\. Tap|finds no face");
    await page.mouse.click(...await page.evaluate(() => { const r = document.getElementById("photo-preview").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })); if (await page.isVisible("#photo-hide-save")) { const turned = await save(); assert.deepEqual((await detail(page, turned.data, first, [0, 0, 10, 10])).size, [2000, 3000]); }
    await press("#photo-close"); await page.waitForSelector("#photo-dialog", { state: "hidden" });
    // A plate is not looked for: the owner draws the box.
    await say("blur the license plate in this photo"); for (let wait = 0; wait < 30 && !/draw a box/i.test(await lastReply()); wait++) await page.waitForTimeout(100); assert.match(await lastReply(), /draw a box/i); await page.setInputFiles("#photo-files", file); await line(page, "^Draw a box"); assert.equal(await page.isVisible("#photo-hide-all"), false); await press("#photo-close"); await page.waitForSelector("#photo-dialog", { state: "hidden" });
    if (size === "pc") {
      // A photo in the chat: the short words are about that one, with all of its pixels.
      await page.setInputFiles("#attach-photo-file", file); await page.waitForFunction(() => !document.getElementById("attached-document").hidden); await say("put a smiley on their faces"); await line(page, "^4 faces"); assert.equal(await page.getAttribute("[data-how=smiley]", "aria-pressed"), "true"); assert.match(await lastReply(), /^Here is your photo|^I hide the faces/);
      assert.deepEqual((await detail(page, (await save()).data, first, [0, 0, 10, 10])).size, [3000, 2000]);
    }
    assert.deepEqual(errors, []); await context.close(); console.log(`${size}: ok`);
  }
} finally { await app.close(); }
