// PHOTO-WORDS-1 browser proof: words and the day it was taken are written on a
// photo, moved and saved, each of many photos gets its own day, and a picture
// is cut round. The saved files are opened and looked into.
// Usage: NODE_PATH=$(npm root -g) [ONLY=pc,phone] node tests/photo-words-browser.mjs [folder]
// The photo is drawn here and the native layer is a stand-in: this proves the
// page, not Windows, a real phone or its save window.
import assert from "node:assert/strict";
import { withExif } from "./exif-block.mjs";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const saved = [], app = await launch(process.argv[2] ?? "/tmp/photo-words", { native: async (command, args) => { if (command === "made_folder") return "Holiday"; if (["made_folder_add", "save_made_file"].includes(command)) { saved.push(args); return args.name; } throw new Error("Not in this stand-in"); } });
/** An evening by the sea, 1500 x 1000, with nothing white in it. */
const sea = async page => Buffer.from(await page.evaluate(() => {
  const canvas = document.createElement("canvas"); canvas.width = 1500; canvas.height = 1000; const pen = canvas.getContext("2d"), sky = pen.createLinearGradient(0, 0, 0, 620); sky.addColorStop(0, "#27346b"); sky.addColorStop(.7, "#c4637a"); sky.addColorStop(1, "#d99a5b"); pen.fillStyle = sky; pen.fillRect(0, 0, 1500, 620);
  const water = pen.createLinearGradient(0, 620, 0, 1000); water.addColorStop(0, "#a0616f"); water.addColorStop(1, "#16264c"); pen.fillStyle = water; pen.fillRect(0, 620, 1500, 380); pen.fillStyle = "#d9a24a"; pen.beginPath(); pen.arc(1000, 560, 70, 0, 7); pen.fill();
  return canvas.toDataURL("image/jpeg", .95).split(",")[1];
}), "base64");
/** A saved file: its size, how clear a corner is, and the box of what is nearly white, in shares. */
const look = async (page, { name, data }) => ({ name, ...await page.evaluate(async ([data, type]) => {
  const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), one => one.charCodeAt(0))], { type })), canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height; const pen = canvas.getContext("2d"); pen.drawImage(image, 0, 0);
  const all = pen.getImageData(0, 0, canvas.width, canvas.height).data; let left = 1, right = 0, top = 1, bottom = 0, many = 0;
  for (let at = 0; at < all.length; at += 4) if (all[at + 3] > 200 && Math.min(all[at], all[at + 1], all[at + 2]) > 235) { const x = at / 4 % canvas.width / canvas.width, y = Math.floor(at / 4 / canvas.width) / canvas.height; left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); many++; }
  return { size: [canvas.width, canvas.height], corner: [...all.subarray(0, 4)], white: many && { left, right, top, bottom } };
}, [data, name.endsWith("png") ? "image/png" : "image/jpeg"]) });
try {
  for (const [size, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    saved.length = 0; const { page, errors, shot, context, say, lastReply } = await app.open({ ...options, locale: "en-US", timezoneId: "America/Chicago", reducedMotion: "reduce" }), plain = await sea(page);
    const press = id => page.evaluate(id => document.querySelector(id).click(), id), line = start => page.waitForFunction(start => document.getElementById("photo-fix-line").textContent.startsWith(start), start);
    const save = async () => { const before = saved.length; await press("#photo-fix-save"); await line("Saved:"); assert.equal(saved.length, before + 1); return look(page, saved.at(-1)); };
    const file = (name, when) => ({ name, mimeType: "image/jpeg", buffer: when ? withExif(plain, when) : plain }), choose = (...files) => page.setInputFiles("#photo-files", files);
    const shut = async () => { await press("#photo-close"); await page.waitForSelector("#photo-dialog", { state: "hidden" }); }, lies = want => async box => { for (const [side, [least, most]] of Object.entries(want)) assert.ok(box[side] >= least && box[side] <= most, `${side}: ${JSON.stringify(box)}`); };
    /** Her answer comes a moment after the page is there. */
    const replied = async want => { const right = got => want.test ? want.test(got) : got === want; let got; for (let tries = 0; tries < 60 && !right(got = await lastReply()); tries++) await page.waitForTimeout(50); assert.ok(right(got), `${got} is not ${want}`); };
    // The day comes out of the photo itself, into the lower right corner.
    await say("Can you put the date on my photo?"); await page.waitForSelector("#photo-dialog[open]"); await replied(/where the photo says it/); await choose(file("IMG_0412.jpg", "2025:07:14 15:30:12")); await line("Taken Jul"); assert.match(await page.textContent("#photo-fix-line"), /^Taken Jul\s14,\s2025\. Drag/);
    assert.equal(await page.getAttribute("#photo-words-date", "aria-pressed"), "true"); await page.waitForTimeout(150); await shot(`${size}-date`); assert.deepEqual(await tooWide(page, "#photo-dialog, #photo-dialog *:not(.photos-crop *)"), []);
    let got = await save(); assert.deepEqual([got.name, got.size], ["IMG_0412 edited.jpg", [1500, 1000]]); await lies({ left: [.6, .9], right: [.93, .99], top: [.88, .96], bottom: [.9, .99] })(got.white);
    // Going on by talking, with the page closed.
    await shut(); await say("move it to the top left"); await page.waitForSelector("#photo-dialog[open]"); await replied("Moved."); got = await save(); await lies({ left: [.01, .06], top: [.01, .08], bottom: [.03, .12] })(got.white);
    await shut(); await say("take the date off"); await page.waitForSelector("#photo-dialog[open]"); await replied("The date is off."); assert.equal((await save()).white, 0); await shut();
    await say("make the words bigger"); await page.waitForSelector("#photo-dialog[open]"); await replied(/^There are no words on it yet/); await shut();
    // Words from the sentence, then dragged, by keyboard, in another color and size, taken back.
    await say("write Happy Birthday Mom on my photo"); await page.waitForSelector("#photo-fix:not([hidden])"); assert.equal(await page.inputValue("#photo-words-text"), "Happy Birthday Mom"); await page.waitForTimeout(150); await shot(`${size}-words`);
    got = await save(); await lies({ left: [.1, .4], right: [.6, .9], top: [.75, .95] })(got.white); const low = got.white.top;
    const at = await page.evaluate(() => { const r = document.getElementById("photo-crop-box").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    await page.mouse.move(at.x + at.w * .5, at.y + at.h * .91); await page.mouse.down(); await page.mouse.move(at.x + at.w * .5, at.y + at.h * .6); await page.mouse.move(at.x + at.w * .5, at.y + at.h * .51, { steps: 3 }); await page.mouse.up(); got = await save(); assert.ok(Math.abs(low - got.white.top - .4) < .03, `dragged up: ${low} to ${got.white.top}`);
    assert.equal(await page.evaluate(() => document.activeElement.id), "photo-words"); const before = got.white; await page.keyboard.press("ArrowUp"); await page.keyboard.press("ArrowUp"); await page.keyboard.press("Shift+ArrowUp"); got = await save(); assert.ok(got.white.top < before.top - .03 && got.white.right - got.white.left > before.right - before.left, JSON.stringify(got.white));
    await press('[data-ink="gold"]'); await page.fill("#photo-words-size", "20"); await page.fill("#photo-words-text", "Happy Birthday Mom, from all of us at the lake"); assert.equal((await save()).white, 0, "gold letters"); await page.fill("#photo-words-text", "Happy Birthday Mom, from all of us at the lake 🎂"); await page.waitForTimeout(100); await shot(`${size}-gold`);
    // A crop takes the words along; gray is for the photo and not for them.
    await press('[data-shape="1:1"]'); await press("#photo-gray"); await page.waitForTimeout(100); await shot(`${size}-square`); assert.deepEqual((await save()).size, [1000, 1000]);
    await press("#photo-fix-again"); assert.equal(await page.inputValue("#photo-words-text"), ""); assert.equal(await page.isVisible("#photo-words-how"), false); assert.equal((await save()).white, 0);
    // A photo that does not know its day gets today's, and it is said. A name can know it.
    await choose(file("beach.jpg")); await page.waitForSelector("#photo-actions", { state: "visible" }); await press("#photo-change"); await press("#photo-words-date"); await line("This photo does not say when it was taken, so this is today's date."); assert.equal(await page.inputValue("#photo-words-text"), await page.evaluate(() => new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date())));
    await choose(file("IMG-20241225-WA0007.jpg")); await page.waitForSelector("#photo-actions", { state: "visible" }); await press("#photo-change"); await press("#photo-words-date"); await line("Its name says Dec"); await shut();
    // Many: each its own, and none for the one that has none.
    const from = saved.length; await say("put the date on my photos"); await choose(file("a.jpg", "2025:07:14 15:30:12"), file("b.jpg", "2019:01:02 08:00:00"), file("c.jpg")); await line("Taken Jul"); await page.waitForTimeout(100); await shot(`${size}-many`); await press("#photo-fix-all"); await line("All 3 photos saved in Holiday"); assert.match(await page.textContent("#photo-fix-line"), /One photo does not say when it was taken, so it has no date on it\.$/);
    const three = []; for (const each of saved.slice(from)) three.push(await look(page, each)); assert.equal(three.length, 3); assert.ok(three[0].white && three[1].white); assert.equal(three[2].white, 0); assert.notEqual(saved[from].data, saved[from + 1].data); await shut();
    // Round: clear corners as a PNG, white ones as a JPEG, and words stay inside the circle.
    await press("#new-chat"); await say("make my profile picture round"); await page.waitForSelector("#photo-dialog[open]"); await choose(file("me.jpg")); await line("Move the circle"); assert.equal(await page.inputValue("#photo-fix-type"), "png"); await page.waitForTimeout(100); await shot(`${size}-round`); got = await save(); assert.deepEqual([got.name, got.size, got.corner[3], got.white], ["me edited.png", [1000, 1000], 0, 0]);
    await page.fill("#photo-words-text", "Captain Kim"); await page.waitForTimeout(100); await shot(`${size}-round-words`); got = await save(); for (const x of [got.white.left, got.white.right]) for (const y of [got.white.top, got.white.bottom]) assert.ok(Math.hypot(x - .5, y - .5) < .5, JSON.stringify(got.white));
    await page.fill("#photo-words-text", ""); await page.selectOption("#photo-fix-type", "jpg"); got = await save(); assert.ok(Math.min(...got.corner) > 250, "white corners"); await press('[data-shape="free"]'); assert.equal(await page.inputValue("#photo-fix-type"), "jpg");
    assert.deepEqual(errors, []); await context.close(); console.log(`${size}: ok`);
  }
} finally { await app.close(); }
