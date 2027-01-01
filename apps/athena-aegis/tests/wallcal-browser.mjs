// WALL-CAL-1 browser proof: asked for in the chat, days written on it, photos
// put on the pages, and the saved PDF read back.
// Usage: NODE_PATH=$(npm root -g) node tests/wallcal-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german does some of them.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { WALLCAL_KEY } from "../ui/wallcal-logic.mjs";
import { PDFDocument } from "../ui/vendor/pdf-lib/pdf-lib.min.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/wallcal"), saved = [];
const app = await launch(folder, { native(command, args) { if (command === "save_made_file") { saved.push(args); return `C:\\Pictures\\${args.name}`; } throw new Error("Not in this stand-in"); } });
const only = process.env.ONLY?.split(","), SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", { ...PHONE, locale: "de-DE" }]];
const on = name => `#wallcal [data-wc=${name}]`;
async function run([size, options]) {
  const german = size === "german", { page, errors, shot, say, context } = await app.open(options, { storage: { ...(german && { "athena.language.v1": "de" }), "athena.calendar.v1": JSON.stringify({ v: 1, events: [{ id: "a", title: "School trip", allDay: true, start: "2027-01-12", end: "2027-01-14" }] }) }, init: () => {
    // The day this was written, so the months asked for stay the same.
    const Real = Date, shift = new Real(2026, 11, 26, 11).getTime() - Real.now(); globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } };
  } });
  const press = name => options.isMobile ? page.tap(on(name)) : page.click(on(name)), text = name => page.textContent(on(name)), rest = () => page.waitForTimeout(450), label = () => page.getAttribute(on("sheet"), "aria-label");
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#wallcal *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 90))), [], `${size}, ${when}: nothing past the edge`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#wallcal button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.outerHTML.slice(0, 90))), [], `${size}, ${when}: every button can be pressed and read`);
    assert.equal(await page.evaluate(() => { const box = document.querySelector("#wallcal [data-wc=save]").getBoundingClientRect(); return box.top > 0 && box.bottom <= innerHeight + 1; }), true, `${size}, ${when}: Save is on the screen`);
  };
  await say(german ? "Mach mir einen Kalender für 2027" : "make me a calendar for 2027"); await page.waitForSelector("#wallcal[open]"); await rest(); assert.match(await text("where"), german ? /Januar 2027/ : /January 2027/); assert.equal(await text("nr"), "1 / 12"); await inside("new"); await shot(`${size}-new`);
  assert.match(await label(), german ? /12: School trip/ : /1: New Year's Day.*12: School trip.*13: School trip.*18: Martin Luther King Jr\. Day/);
  if (german) {
    await page.fill(on("days"), "3. Januar Omas Geburtstag\nkein Tag"); await page.locator(on("days")).blur(); await rest(); assert.match(await label(), /3: Omas Geburtstag/); assert.equal(await page.isVisible(on("holidays")), false, "only the holidays of the United States are known"); assert.equal(await page.getAttribute(on("monday"), "aria-checked"), "true"); assert.doesNotMatch(await page.innerText("#wallcal"), /\b(?:the|month|page|photos|week|days|found)\b/i); await inside("written"); await shot("german-written");
    await press("save"); await page.waitForFunction(() => /^Gespeichert/.test(document.querySelector("#wallcal [data-wc=said]").textContent), null, { timeout: 60_000 }); assert.equal(saved.at(-1).name, "Kalender 2027.pdf"); const [first] = (await PDFDocument.load(Buffer.from(saved.at(-1).data, "base64"))).getPages(); assert.deepEqual([Math.round(first.getWidth()), Math.round(first.getHeight())], [595, 842], "A4 there"); await press("close");
    await say("Druck mir einen Kalender für März"); await rest(); assert.match(await text("where"), /März 2027/); assert.deepEqual(errors, []); await context.close(); return console.log("german: passes");
  }
  // Days written on it. A line without a day is only named once it is left.
  await page.fill(on("days"), "January 9 Mom's birthday\nJan 20-22 Ski weekend\nfeb"); assert.equal(await page.isVisible(on("odd")), false); await page.locator(on("days")).blur(); assert.match(await text("odd"), /I found no day in “feb”\. Write it like this: March 3 Mom's birthday/); await rest(); await inside("odd");
  await page.fill(on("days"), "January 9 Mom's birthday\nJan 20-22 Ski weekend"); await rest(); assert.match(await label(), /9: Mom's birthday.*20: Ski weekend.*21: Ski weekend.*22: Ski weekend/); assert.equal(await page.isVisible(on("odd")), false); await shot(`${size}-days`);
  await press("holidays"); await rest(); assert.doesNotMatch(await label(), /New Year/); await press("holidays"); await press("known"); await rest(); assert.doesNotMatch(await label(), /School trip/); await press("known");
  // A press on a square writes its date. January 31, 2027 is a Sunday, the first square of the last row.
  await page.locator(on("sheet")).scrollIntoViewIfNeeded(); await page.evaluate(() => { document.querySelector("#wallcal").scrollTop = 0; }); const box = await page.locator(on("sheet")).boundingBox(); await page.mouse.click(box.x + box.width * .1, box.y + box.height * .93); assert.match(await page.inputValue(on("days")), /Ski weekend\nJanuary 31 $/); await page.keyboard.type("Movie night"); await rest(); assert.match(await label(), /31: Movie night/);
  // Two photos go on this month and the next, one is dragged and taken off again.
  const photo = async (color, w, h) => ({ name: "p.png", mimeType: "image/png", buffer: Buffer.from((await page.evaluate(([color, w, h]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const p = c.getContext("2d"), fill = p.createLinearGradient(0, 0, 0, h); fill.addColorStop(0, "#fff"); fill.addColorStop(1, color); p.fillStyle = fill; p.fillRect(0, 0, w, h); return c.toDataURL("image/png"); }, [color, w, h])).split(",")[1], "base64") });
  const pixel = (x, y) => page.evaluate(([x, y]) => { const c = document.querySelector("#wallcal [data-wc=sheet]"); return [...c.getContext("2d").getImageData(c.width * x, c.height * y, 1, 1).data].slice(0, 3); }, [x, y]);
  await page.setInputFiles(on("files"), [await photo("#c02040", 900, 1600), await photo("#2040c0", 1600, 900)]); await page.waitForFunction(() => /one for each month/.test(document.querySelector("#wallcal [data-wc=said]").textContent)); await rest(); const before = await pixel(.5, .2); assert.ok(before[0] > before[2] + 20, `red: ${before}`); await inside("photo"); await shot(`${size}-photo`);
  await page.evaluate(() => { document.querySelector("#wallcal").scrollTop = 0; }); const now = await page.locator(on("sheet")).boundingBox(); await page.mouse.move(now.x + now.width / 2, now.y + now.height * .1); await page.mouse.down(); await page.mouse.move(now.x + now.width / 2, now.y + now.height * .4, { steps: 5 }); await page.mouse.up(); await rest(); const after = await pixel(.5, .2); assert.ok(after[2] > before[2] + 5, `another part of it: ${before} ${after}`);
  // WALL-3D-1: the page turns, and what lay over the sheet is gone afterwards. Going back looks the same.
  const leaves = () => page.evaluate(() => [document.documentElement.dataset.motion === "running" && !matchMedia("(prefers-reduced-motion:reduce)").matches, document.querySelectorAll("#wallcal .wc-leaf").length]), still = () => page.waitForFunction(() => !document.querySelector("#wallcal .wc-leaf"), null, { timeout: 4000 });
  await press("on"); const [moving, many] = await leaves(); assert.ok(moving || !many); await still(); await press("back"); await still(); assert.match(await text("where"), /January 2027/);
  assert.ok(await page.evaluate(() => { const stage = document.querySelector("#wallcal .wc-stage"), sheet = stage.querySelector("canvas"); return Math.abs(sheet.getBoundingClientRect().top - stage.getBoundingClientRect().top - parseFloat(stage.style.getPropertyValue("--sheet-top"))) < 5; }), "the binding sits on the edge of the sheet");
  await press("on"); await rest(); assert.match(await text("where"), /February 2027/); const blue = await pixel(.5, .4); assert.ok(blue[2] > blue[0] + 20, `blue: ${blue}`); await press("off"); await rest(); assert.equal(await page.isVisible(on("off")), false); await press("on"); await rest(); await shot(`${size}-march`);
  // The three looks, and Monday first.
  await press("monday"); await page.click("#wallcal [data-look=squares]"); await rest(); await inside("squares"); await shot(`${size}-squares`); await page.click("#wallcal [data-look=year]"); await rest(); assert.equal(await text("where"), "2027"); assert.equal(await page.isVisible(on("on")), false); await inside("year"); await shot(`${size}-year`);
  if (size === "pc" || size === "phone") {
    await page.click("#wallcal [data-look=picture]"); await press("save"); await page.waitForFunction(() => /^Saved/.test(document.querySelector("#wallcal [data-wc=said]").textContent), null, { timeout: 90_000 }); const file = saved.at(-1), bytes = Buffer.from(file.data, "base64"), pages = (await PDFDocument.load(bytes)).getPages(); assert.equal(file.name, "Calendar 2027.pdf"); assert.equal(pages.length, 12); assert.deepEqual([pages[0].getWidth(), pages[0].getHeight()], [612, 792]); writeFileSync(resolve(folder, `${size}.pdf`), bytes); console.log(`${size}: PDF of ${(bytes.length / 1e6).toFixed(1)} MB`);
    await press("image"); await page.waitForFunction(() => /as a picture/.test(document.querySelector("#wallcal [data-wc=said]").textContent)); assert.match(saved.at(-1).name, /^Calendar \w+ 2027\.jpg$/); writeFileSync(resolve(folder, `${size}-saved.jpg`), Buffer.from(saved.at(-1).data, "base64"));
  }
  // One month by asking, and what was written is there after a restart.
  await press("close"); await say("print a calendar for March 2028"); await page.waitForSelector("#wallcal[open]"); await rest(); assert.equal(await text("where"), "March 2028"); assert.equal(await text("nr"), ""); await inside("one"); await shot(`${size}-one`); await press("close"); await shot(`${size}-chat`);
  assert.match((await page.evaluate(key => JSON.parse(localStorage.getItem(key)).days, WALLCAL_KEY)), /Movie night/); await page.reload(); await page.waitForTimeout(900); await openAbility(page, "nav-wallcal"); await rest(); assert.match(await page.inputValue(on("days")), /^January 9 Mom's birthday\n/); assert.match(await text("where"), /January 2027/);
  assert.deepEqual(errors, []); await context.close(); console.log(`${size}: passes`);
}
try { const todo = SIZES.filter(([size]) => !only || only.includes(size)); await Promise.all([0, 1, 2].map(async () => { for (let next; next = todo.shift();) await run(next); })); console.log(`Wall calendar: passes, pictures in ${folder}`); } finally { await app.close(); }
