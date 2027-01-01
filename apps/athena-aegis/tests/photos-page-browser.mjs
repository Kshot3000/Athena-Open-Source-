// PHOTO-VIEW-1 browser proof: Photos opens on a first page, one photo has the
// page and the others wait in a strip, on a PC and on a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/photos-page-browser.mjs [folder]
// The photos are drawn here. The native layer is a stand-in: this proves the
// page, not Windows, a real phone or what her model sees in a photo.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/photos-page");
/** Made-up photos: a wide one, a tall one, a small one, and more to fill the strip. */
async function draw(page) {
  const made = await page.evaluate(async () => {
    const all = [];
    for (let at = 0; at < 14; at++) {
      const [w, h] = at === 1 ? [1500, 2400] : at === 2 ? [240, 160] : [2400, 1600], canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
      const pen = canvas.getContext("2d"), sky = pen.createLinearGradient(0, 0, 0, h), hue = 200 + at * 24;
      sky.addColorStop(0, `hsl(${hue} 60% 30%)`); sky.addColorStop(.62, `hsl(${hue + 150} 80% 72%)`); sky.addColorStop(.63, `hsl(${hue + 10} 50% 24%)`); sky.addColorStop(1, `hsl(${hue + 10} 50% 10%)`);
      pen.fillStyle = sky; pen.fillRect(0, 0, w, h); pen.fillStyle = "#fff3cf"; pen.beginPath(); pen.arc(w * .3, h * .5, h * .07, 0, 7); pen.fill();
      for (let hill = 0; hill < 3; hill++) { pen.fillStyle = `hsl(${hue + 20} 35% ${26 - hill * 8}%)`; pen.beginPath(); pen.moveTo(0, h); for (let x = 0; x <= w; x += w / 60) pen.lineTo(x, h * (.62 + hill * .1) - Math.sin(x / w * 9 + hill * 2 + at) * h * .06); pen.lineTo(w, h); pen.fill(); }
      all.push(canvas.toDataURL("image/jpeg", .85).split(",")[1]);
    }
    return all;
  });
  const names = ["Lake at dusk.jpg", "Tall pines.jpg", "Tiny.jpg"];
  return made.map((data, at) => ({ name: names[at] ?? `Hike ${at}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(data, "base64") }));
}
const shown = page => page.waitForFunction(() => { const photo = document.getElementById("photo-preview"); return !photo.hidden && !("old" in photo.dataset); });
const state = page => page.evaluate(() => {
  const box = id => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; }, photo = document.getElementById("photo-preview");
  return { photo: { ...box("photo-preview"), inside: [photo.clientWidth, photo.clientHeight], frame: photo.clientLeft, pixels: [photo.width, photo.height] }, stage: box("photo-stage"), lamp: parseFloat(getComputedStyle(photo).top), name: document.getElementById("photo-name").textContent, at: document.getElementById("photo-position").textContent, size: document.getElementById("photo-size").textContent,
    here: [...document.querySelectorAll("#photo-strip button")].findIndex(each => each.hasAttribute("aria-current")), colors: document.querySelectorAll("#photo-palette i").length };
});
try {
  for (const [size, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["large", { viewport: { width: 2560, height: 1369 } }], ["phone", PHONE]]) {
    const { page, errors, shot, context } = await app.open({ ...options, reducedMotion: "reduce" }, { status: { vision: size !== "phone" } }), photos = await draw(page);
    const click = id => page.evaluate(id => document.getElementById(id).click(), id);
    await click("nav-photos"); await page.waitForSelector("#photo-dialog[open]");
    await page.waitForFunction(() => document.querySelector("#photo-dialog .start-art").naturalWidth > 0);
    assert.equal(await page.evaluate(() => document.activeElement.id), "photo-choose", "Enter chooses photos at once");
    assert.equal(await page.isVisible("#photo-drop"), size !== "phone", "drops are offered only where they arrive");
    assert.equal(await page.isVisible("#photo-step-ask"), size !== "phone", "nothing is promised that her brain cannot do");
    assert.equal(await page.isVisible("#photo-files"), false, "the grey field of the system is gone");
    assert.deepEqual(await tooWide(page, "#photo-dialog, #photo-dialog *"), []);
    await shot(`${size}-first`);
    const [picker] = await Promise.all([page.waitForEvent("filechooser"), page.click("#photo-choose")]);
    await picker.setFiles(photos); await shown(page);
    let now = await state(page);
    assert.deepEqual([now.name, now.at, now.size, now.here], ["Lake at dusk.jpg", "1 of 14", "2400 × 1600 px", 0]); assert.ok(now.colors > 1);
    const fills = ({ photo, stage, lamp }) => Math.max(photo.w / stage.w, (photo.h + lamp) / stage.h);
    assert.ok(fills(now) > .98 && fills(now) < 1.01, `${size}: the photo fills its place (${fills(now)})`);
    assert.ok(Math.abs(now.photo.inside[0] / now.photo.inside[1] - 1.5) < .02, "and keeps its shape"); assert.ok(now.lamp > 15, "room for the lamp over it"); assert.ok(now.photo.frame >= 11, `it hangs in a frame (${now.photo.frame})`);
    if (size !== "phone") assert.ok(now.photo.h > page.viewportSize().height * .6, `${now.photo.h} high`);
    await page.waitForFunction(() => document.querySelectorAll("#photo-strip canvas").length > 5);
    assert.deepEqual(await tooWide(page, "#photo-dialog, #photo-dialog :not(.photos-strip,#photo-name)"), []);
    assert.equal(await page.isVisible("#photo-ask"), size !== "phone"); assert.equal(await page.isVisible("#photo-why"), size === "phone");
    if (size === "phone") assert.equal(await page.textContent("#photo-why"), "On a phone she cannot see photos yet.", "nothing to get in Settings on a phone");
    await page.waitForTimeout(400); await shot(`${size}-photo`);
    // The keys, the arrows and the strip lead to the same photos.
    await page.keyboard.press("ArrowRight"); await page.waitForFunction(() => document.getElementById("photo-size").textContent.startsWith("1500")); await shown(page);
    now = await state(page); assert.deepEqual([now.name, now.here], ["Tall pines.jpg", 1]); assert.ok(now.photo.bottom <= now.stage.bottom + 1 && now.photo.y >= now.stage.y - 1); await shot(`${size}-tall`);
    await page.click("#photo-next"); await page.waitForFunction(() => document.getElementById("photo-size").textContent.startsWith("240 ")); await shown(page);
    now = await state(page); assert.equal(now.photo.inside[0], 240, "a small photo is not blown up");
    // Turned stays turned when one comes back to it, and its small picture is turned too.
    await page.click("#photo-prev"); await page.waitForFunction(() => document.getElementById("photo-size").textContent.startsWith("1500")); await shown(page);
    await page.click("#photo-rotate"); assert.deepEqual((await state(page)).photo.pixels, [2400, 1500]);
    await page.click("#photo-strip button:nth-child(1)"); await page.waitForFunction(() => document.getElementById("photo-size").textContent.startsWith("2400")); await shown(page);
    await page.click("#photo-strip button:nth-child(2)"); await page.waitForFunction(() => document.getElementById("photo-size").textContent.startsWith("1500")); await shown(page);
    assert.deepEqual((await state(page)).photo.pixels, [2400, 1500]);
    if (size === "phone") {
      await page.evaluate(() => { const stage = document.getElementById("photo-stage"), touch = (type, x) => { const at = new Touch({ identifier: 1, target: stage, clientX: x, clientY: 300 }); stage.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === "touchend" ? [] : [at], changedTouches: [at] })); }; touch("touchstart", 300); touch("touchend", 120); });
      await page.waitForFunction(() => document.getElementById("photo-name").textContent === "Tiny.jpg");
    }
    // One that is no photo says so, in its place, and the way on stays open.
    await page.setInputFiles("#photo-files", [{ name: "broken.jpg", mimeType: "image/jpeg", buffer: Buffer.from("no photo") }, photos[0]]);
    await page.waitForFunction(() => document.getElementById("photo-status").textContent.startsWith("This is not a picture")); assert.equal(await page.isVisible("#photo-actions"), false); assert.equal(await page.isVisible("#photo-preview"), false); await shot(`${size}-broken`);
    await page.click("#photo-next"); await shown(page); assert.equal(await page.isVisible("#photo-status"), false);
    if (size === "pc") {
      // Dropped while the page is open: looked at here, not taken to the chat.
      await page.evaluate(async data => { const bytes = Uint8Array.from(atob(data), each => each.charCodeAt(0)), transfer = new DataTransfer(); transfer.items.add(new File([bytes], "Dropped.jpg", { type: "image/jpeg" })); for (const type of ["dragenter", "dragover", "drop"]) document.body.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer })); }, photos[3].buffer.toString("base64"));
      await page.waitForFunction(() => document.getElementById("photo-name").textContent === "Dropped.jpg"); await shown(page);
      assert.equal(await page.isVisible("#photo-dialog"), true); assert.equal(await page.isVisible("#photo-strip"), false); assert.equal(await page.isVisible("#photo-next"), false); assert.equal(await page.isVisible("#attached-document"), false);
    }
    // Leaving puts every photo away.
    await page.click("#photo-close"); await page.waitForFunction(() => document.getElementById("photo-dialog").dataset.any === "false");
    assert.equal(await page.evaluate(() => document.getElementById("photo-preview").width), 1); await click("nav-photos"); assert.equal(await page.isVisible("#photo-choose"), true);
    // Size and colors go to the message, which is what a brain without sight can use.
    await page.setInputFiles("#photo-files", photos[0]); await shown(page); await page.click("#photo-add"); assert.match(await page.inputValue("#prompt"), /Photo dimensions 2400 × 1600 px\nDominant colors #/); assert.equal(await page.isVisible("#photo-dialog"), false);
    assert.deepEqual(errors, [], size); await context.close(); console.log(`${size}: passed`);
  }
  // Files on "Ask": every photo waits for its own yes, also the small pictures.
  const { page, errors, shot } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { status: { vision: true } }), photos = await draw(page);
  await page.evaluate(() => { const ask = document.querySelector('[name="tool-perm-file-read"][value="ask"]'); ask.checked = true; ask.dispatchEvent(new Event("change", { bubbles: true })); document.getElementById("nav-photos").click(); });
  await page.setInputFiles("#photo-files", photos.slice(0, 3)); await page.waitForSelector("#photo-approve", { state: "visible" });
  assert.equal(await page.textContent("#photo-status"), "Allow one local preview of Lake at dusk.jpg?"); await page.waitForTimeout(500); assert.equal(await page.locator("#photo-strip canvas").count(), 0, "no small picture before the yes"); await shot("ask");
  await page.click("#photo-approve"); await shown(page); assert.equal(await page.locator("#photo-strip canvas").count(), 1);
  await page.keyboard.press("ArrowRight"); await page.waitForSelector("#photo-approve", { state: "visible" }); assert.equal(await page.isVisible("#photo-preview"), false, "the yes was for one photo");
  assert.deepEqual(errors, []); console.log("on Ask: passed");
} finally { await app.close(); }
