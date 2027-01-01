// PHOTO-COLOR-1 browser proof: a dark, a pale and a blue photo are improved by
// their own numbers, the sliders and the next sentences change light and
// colors, what is seen is what is saved, and each of many photos is measured.
// Usage: NODE_PATH=$(npm root -g) [ONLY=pc,phone] node tests/photo-color-browser.mjs [folder]
// The photos are drawn here and the native layer is a stand-in: this proves
// the page, not Windows, a real phone or its save window.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const saved = [], app = await launch(process.argv[2] ?? "/tmp/photo-color", { native: async (command, args) => { if (command === "made_folder") return "Holiday"; if (["made_folder_add", "save_made_file"].includes(command)) { saved.push(args); return args.name; } throw new Error("Not in this stand-in"); } });
/** Hills, a lake and a gray road, 1500 x 1000; `as` is what went wrong with the light. */
const scene = async (page, as) => Buffer.from(await page.evaluate(as => {
  const canvas = document.createElement("canvas"); canvas.width = 1500; canvas.height = 1000; const pen = canvas.getContext("2d"), fade = (y, h, a, b) => { const g = pen.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, a); g.addColorStop(1, b); pen.fillStyle = g; pen.fillRect(0, y, 1500, h); };
  fade(0, 450, "#4f8fd6", "#e6f1fb"); fade(450, 250, "#4f8a3c", "#2f5a26"); fade(700, 300, "#8b8b8a", "#1a1a1a"); pen.fillStyle = "#c6402f"; pen.fillRect(900, 420, 220, 200); pen.fillStyle = "#fdfdfb"; pen.fillRect(300, 120, 260, 90); pen.fillStyle = "#050505"; pen.fillRect(980, 500, 60, 120);
  const all = pen.getImageData(0, 0, 1500, 1000), { data } = all, way = { dark: v => v * .34, pale: v => 95 + v * .42, blue: (v, at) => v * [.84, .96, 1][at], good: v => v }[as];
  for (let at = 0; at < data.length; at += 4) for (const part of [0, 1, 2]) data[at + part] = way(data[at + part], part); pen.putImageData(all, 0, 0);
  return canvas.toDataURL("image/jpeg", .95).split(",")[1];
}, as), "base64");
/** Of a picture: how light it is, its darkest and brightest, how colorful, how blue its road is, and the points the page is compared with. */
const seen = (page, data, type = "image/jpeg") => page.evaluate(async ([data, type]) => {
  const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), one => one.charCodeAt(0))], { type })), canvas = document.createElement("canvas"); canvas.width = 300; canvas.height = 200; const pen = canvas.getContext("2d"); pen.drawImage(image, 0, 0, 300, 200);
  const all = pen.getImageData(0, 0, 300, 200).data, lights = []; let color = 0; for (let at = 0; at < all.length; at += 4) { lights.push(all[at] * .2126 + all[at + 1] * .7152 + all[at + 2] * .0722); color += Math.max(all[at], all[at + 1], all[at + 2]) - Math.min(all[at], all[at + 1], all[at + 2]); }
  lights.sort((a, b) => a - b); const point = (x, y) => [...pen.getImageData(Math.round(x * 300), Math.round(y * 200), 1, 1).data.subarray(0, 3)], road = point(.1, .8);
  return { size: [image.width, image.height], middle: lights[30000], low: lights[600], high: lights[59400], color: color / 60000, tint: (road[2] - road[0]) / road[1], points: [[.1, .1], [.5, .55], [.1, .8], [.72, .45]].map(at => point(...at)) };
}, [data, type]);
const near = (got, want, most, words) => got.forEach((list, at) => list.forEach((each, part) => assert.ok(Math.abs(each - want[at][part]) <= most, `${words}: ${JSON.stringify(got)} is not ${JSON.stringify(want)}`)));
try {
  for (const [size, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    saved.length = 0; const { page, errors, shot, context, say, lastReply } = await app.open({ ...options, locale: "en-US", timezoneId: "America/Chicago", reducedMotion: "reduce" }), raw = {}, was = {}; for (const as of ["dark", "pale", "blue", "good"]) { raw[as] = await scene(page, as); was[as] = await seen(page, raw[as].toString("base64")); }
    const press = id => page.evaluate(id => document.querySelector(id).click(), id), line = start => page.waitForFunction(start => document.getElementById("photo-fix-line").textContent.startsWith(start), start, { timeout: 8000 }), value = key => page.$eval(`#photo-${key}`, each => Number(each.value));
    const save = async () => { const before = saved.length; await press("#photo-fix-save"); await line("Saved:"); assert.equal(saved.length, before + 1); return seen(page, saved.at(-1).data); };
    const choose = (...names) => page.setInputFiles("#photo-files", names.map(as => ({ name: `${as}.jpg`, mimeType: "image/jpeg", buffer: raw[as] }))), shut = async () => { await press("#photo-close"); await page.waitForSelector("#photo-dialog", { state: "hidden" }); };
    /** The photo as it stands on the screen, at the same points. */
    const onScreen = async () => { const box = await page.evaluate(() => { const r = document.getElementById("photo-crop").getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }); await page.evaluate(() => { document.getElementById("photo-crop").style.visibility = "hidden"; }); const png = await page.screenshot({ clip: box }); await page.evaluate(() => { document.getElementById("photo-crop").style.visibility = ""; }); return (await seen(page, png.toString("base64"), "image/png")).points; };

    /** The next sentence, said with the page closed: it comes back with that done. */
    const answers = () => page.$$eval("#messages .message .message-content", all => all.length), told = async (words, want) => { const before = await answers(); await say(words); for (let tries = 0; tries < 60 && await answers() < before + 2; tries++) await page.waitForTimeout(50); assert.equal(await lastReply(), want); assert.equal(await page.isVisible("#photo-fix"), true); };

    // A dark photo comes up, and its sky is not burnt out.
    await say("My photo came out too dark and dull, can you fix it?"); await page.waitForSelector("#photo-dialog[open]"); assert.match(await lastReply(), /I set its light and colors from what is in it/); await choose("dark"); await line("I made it brighter");
    assert.equal(await page.getAttribute("#photo-better", "aria-pressed"), "true"); await page.waitForTimeout(150); await shot(`${size}-dark-improved`); assert.deepEqual(await tooWide(page, "#photo-dialog, #photo-dialog *:not(.photos-crop *)"), []);
    let got = await save(); assert.deepEqual(got.size, [1500, 1000]); assert.ok(got.middle > was.dark.middle * 2 && got.middle < 190, JSON.stringify([was.dark, got])); near(await onScreen(), got.points, 9, "what is seen is what is saved");
    // Pressed again it is as it was.
    await press("#photo-better"); assert.equal(await value("light"), 0); got = await save(); near(got.points, was.dark.points, 4, "as it was");
    // Going on by talking, with the page closed.
    await shut(); await told("make the colors pop", "Its colors are stronger now."); assert.equal(await value("color"), 35); got = await save(); assert.ok(got.color > was.dark.color * 1.2);
    await shut(); await told("a bit less", "A bit less now."); assert.equal(await value("color"), 18); await shut();
    await told("more contrast", "It has more contrast now."); await shut(); await told("make it look old", "It looks like an old photo now."); got = await save(); assert.ok(got.points.every(([r, g, b]) => r >= g && g >= b), JSON.stringify(got.points)); await page.waitForTimeout(100); await shot(`${size}-old`); near(await onScreen(), got.points, 9, "the old look");
    await shut(); await told("back to normal colors", "It has its own light and colors again."); got = await save(); near(got.points, was.dark.points, 4, "its own colors"); await shut();
    for (let more = 0; more < 3; more++) { await told("warmer", "Its colors are warmer now."); await shut(); } await told("warmer", "That is as far as it goes."); assert.equal(await value("warm"), 60); await shut();
    await told("undo that", "Taken back."); assert.equal(await value("warm"), 40); await press("#photo-gray"); assert.equal(await page.isDisabled("#photo-warm"), true); await shut(); await say("warmer"); for (let tries = 0; tries < 60 && !/black and white, so/.test(await lastReply()); tries++) await page.waitForTimeout(50); assert.match(await lastReply(), /^It is black and white, so it has no colors/); await press("#photo-change"); got = await save(); assert.ok(got.points.every(list => Math.max(...list) - Math.min(...list) < 6)); await press("#photo-old"); assert.equal(await page.getAttribute("#photo-gray", "aria-pressed"), "false"); await press("#photo-fix-again"); assert.equal(await page.getAttribute("#photo-old", "aria-pressed"), "false");
    // By hand, with a finger or a key.
    await page.focus("#photo-contrast"); await page.keyboard.press("ArrowRight"); assert.equal(await value("contrast"), 1); await shut();

    // A new chat and many photos: each is measured, and what was good stays nearly as it was.
    await press("#new-chat"); await say("improve my photos"); await page.waitForSelector("#photo-dialog[open]"); await choose("pale", "blue", "good", "dark"); await line("Done with this one. Save all looks at each"); await page.waitForTimeout(150); await shot(`${size}-many`);
    const before = saved.length; await press("#photo-fix-all"); await line("All 4 photos saved"); const [pale, blue, good, dark] = await Promise.all(saved.slice(before).map(({ data }) => seen(page, data)));
    assert.ok(pale.low < was.pale.low - 40 && pale.high > was.pale.high + 20 && pale.color > was.pale.color * 1.6, JSON.stringify([was.pale, pale])); assert.ok(was.blue.tint > .12 && blue.tint < was.blue.tint * .7 && blue.tint > -.02, JSON.stringify([was.blue.tint, blue.tint])); near(good.points, was.good.points, 30, "a good photo"); assert.ok(dark.middle > was.dark.middle * 2);
    await shut(); await say("sharpen my photo"); assert.match(await lastReply(), /^I can't sharpen a photo.*improve its light and colors/);
    assert.deepEqual(errors, []); await context.close(); console.log(`${size}: ok`);
  }
} finally { await app.close(); }
