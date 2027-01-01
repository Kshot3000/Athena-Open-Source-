// SCAN-PAPER-1 browser proof: photos of an invented letter and a receipt, lying
// askew under a lamp, and a (made-up) camera, on a PC and on a phone, with the
// real library: found, straightened, cleaned, put in order, saved as one PDF.
// Usage: NODE_PATH=$(npm root -g) node tests/scan-browser.mjs [folder]
// ONLY=pc,phone,small,side,german does some of them.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";
import { openForWriting } from "../ui/pdf-pages.mjs";

const { chromium } = createRequire(import.meta.url)("playwright"), WOOD = "repeating-linear-gradient(92deg,#5a3d28 0 38px,#61432d 38px 41px,#54381f 41px 90px,#5e412b 90px 96px)";
/** Sheets on a table, drawn as they would look to a camera, with the shadow of the hand that holds it. */
const lines = (count, seed = 1) => Array.from({ length: count }, (_, at) => `<i style="display:block;height:9px;margin:0 0 15px;width:${at % 5 === 4 ? 46 : 88 + (at * 7 + seed) % 12}%;background:repeating-linear-gradient(90deg,#26262e 0 ${19 + at % 3 * 7}px,transparent ${19 + at % 3 * 7}px ${27 + at % 3 * 7}px);opacity:.82"></i>`).join("");
const LETTER = `<div style="font:15px/1.5 Georgia,serif;color:#22222a"><b style="font:700 30px Georgia;color:#1c4f8f">Olive House</b><p style="margin:4px 0 34px;color:#555">12 Harbor Lane</p><p>Dear neighbor,</p><p style="font-size:17px">The garden party is on Saturday, June 12, at 4 o'clock. Please bring a chair and something you like to eat. If it rains we meet in the hall.</p>${lines(11)}<p style="margin-top:26px">With kind regards,</p><p style="font:italic 34px cursive;color:#1b2f8a;margin:4px 0">Marta</p></div>`;
const SLIP = `<div style="font:19px/1.55 monospace;color:#2b2b2b;text-align:center"><b style="font-size:26px">CORNER BAKERY</b><p style="text-align:left;white-space:pre">Rye bread      4.20\n2 Rolls        1.80\nApple cake     3.50\n-------------------\nTotal          9.50</p>${lines(7, 3)}<p>Thank you!</p></div>`;
const sheet = (inside, style, wide, high, color = "#f6f1e4") => `<div style="position:absolute;box-sizing:border-box;width:${wide}px;height:${high}px;padding:44px 48px;background:${color};box-shadow:0 14px 34px #0009;overflow:hidden;${style}">${inside}</div>`;
const SCENES = {
  letter: [sheet(LETTER, "left:520px;top:-40px;transform:rotateX(30deg) rotateY(-10deg) rotateZ(9deg)", 640, 905), WOOD],
  receipt: [sheet(SLIP, "left:640px;top:50px;transform:rotateX(18deg) rotateY(12deg) rotateZ(-13deg)", 330, 780, "#fbf9f2"), "#39444f"],
  nothing: ["", "linear-gradient(#8d99a5,#7c8894)"],
};
const browser = await chromium.launch(), tab = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 }), photos = {};
for (const [name, [inside, ground]] of Object.entries(SCENES)) { await tab.setContent(`<body style="margin:0;background:${ground};overflow:hidden"><div style="position:absolute;inset:0;perspective:1500px">${inside}</div><div style="position:absolute;inset:0;background:radial-gradient(circle at 24% 12%,rgb(255 226 160/.2),transparent 46%),linear-gradient(118deg,transparent 42%,rgb(0 0 0/.44) 78%)"></div></body>`); photos[name] = await tab.screenshot({ type: "jpeg", quality: 90 }); }
await browser.close();

const app = await launch(process.argv[2] ?? "/tmp/scan"), SIZES = [["pc", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["side", { ...PHONE, viewport: { width: 844, height: 390 } }], ["german", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size));
try {
  for (const [size, options] of SIZES) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: size === "german" ? { "athena.language.v1": "de" } : {}, init: () => {
      navigator.mediaDevices.getUserMedia = async () => { const canvas = document.createElement("canvas"); canvas.width = 1600; canvas.height = 1000; const pen = canvas.getContext("2d"), step = () => { if (globalThis.cameraShows) pen.drawImage(globalThis.cameraShows, 0, 0, 1600, 1000); else { pen.fillStyle = "#89959f"; pen.fillRect(0, 0, 1600, 1000); } }; step(); setInterval(step, 60); globalThis.cameraStream = canvas.captureStream(20); return globalThis.cameraStream; };
    } });
    const outside = []; page.on("request", request => { if (new URL(request.url()).hostname !== "localhost" && !request.url().startsWith("data:")) outside.push(request.url()); });
    const at = name => `#scan [data-scan=${name}]`, touch = name => options.isMobile ? page.tap(at(name)) : page.click(at(name)), press = async name => { if (options.isMobile && ["more", "ask", "over"].includes(name) && !await page.isVisible(at(name))) await touch("dots"); await touch(name); }, state = want => page.waitForFunction(want => document.querySelector("#scan").dataset.state === want && !document.querySelector("#scan").hasAttribute("aria-busy"), want);
    const add = names => page.setInputFiles(at("files"), names.map(name => ({ name: `${name}.jpg`, mimeType: "image/jpeg", buffer: photos[name] }))), settle = () => page.waitForTimeout(700);
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#scan *")].filter(node => { const box = node.getBoundingClientRect(); return node.checkVisibility() && !node.closest("svg,.scan-strip,.start") && box.width && (box.right > innerWidth + 1 || box.left < -1 || box.bottom > innerHeight + 1); }).map(node => node.dataset.scan ?? node.className)), [], `${size}, ${when}: all of it on the screen`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#scan button")].filter(node => { const box = node.getBoundingClientRect(); return node.checkVisibility() && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.textContent || node.className)), [], `${size}, ${when}: buttons a finger can press`);
      assert.deepEqual(await tooWide(page, "#scan *"), [], when);
      assert.ok(await page.evaluate(() => [...document.querySelectorAll("#scan .scan-corner")].every(node => !node.checkVisibility() || getComputedStyle(node).backgroundColor === "rgba(0, 0, 0, 0)")), "the corner under a handle can be seen");
    };
    /** The page as it stands large: its size, how bright its paper is, and how much ink there is. */
    const large = () => page.evaluate(() => { const canvas = document.querySelector("#scan [data-scan=sheet]"), { width, height } = canvas, { data } = canvas.getContext("2d").getImageData(0, 0, width, height); let white = 0, ink = 0, rim = 0, rims = 0; for (let y = 0; y < height; y += 3) for (let x = 0; x < width; x += 3) { const i = (y * width + x) * 4, light = (data[i] + data[i + 1] + data[i + 2]) / 3; if (light > 240) white++; if (light < 90) ink++; if (Math.min(x, y, width - 1 - x, height - 1 - y) < width * .012) { rims++; if (light < 150) rim++; } } const all = Math.ceil(width / 3) * Math.ceil(height / 3); return { width, height, white: white / all, ink: ink / all, rim: rim / rims }; });

    if (size === "pc" || size === "phone") { await say("can you scan this letter for me?"); await page.waitForSelector("#scan[open]"); assert.match(await lastReply(), /Here is the scanner/); } else { await openAbility(page, "nav-scan"); await page.waitForSelector("#scan[open]"); }
    await page.waitForTimeout(400); await inside("start"); await shot(`${size}-start`); assert.equal(await page.evaluate(() => document.querySelector("#scan .scan-first .scan-gold").dataset.scan), options.isMobile ? "camera" : "choose");

    // One photo: straight, white and in the shape of A4, though it lay askew in a shadow.
    await add(["letter"]); await state("pages"); await settle(); await inside("one page"); await shot(`${size}-letter`);
    const letter = await large(); console.log(size, "letter", letter); assert.ok(Math.abs(letter.height / letter.width - 1.4142) < .01, "A4"); assert.ok(letter.white > .7 && letter.ink > .01 && letter.ink < .2, JSON.stringify(letter)); assert.ok(letter.rim < .03, "no table left at the rim"); assert.ok(letter.width > 1100, "sharp enough to print");
    if (size === "german") { assert.match(await page.textContent(at("save")), /PDF speichern/); await press("edges"); await state("edges"); await settle(); await inside("edges"); await shot("german-edges"); assert.deepEqual(errors, []); await context.close(); continue; }

    // The look, a turn, and back.
    await page.click("#scan [data-scan-look=photo]"); await settle(); const raw = await large(); assert.ok(raw.white < letter.white - .3, "as photographed keeps the shadow"); await page.click("#scan [data-scan-look=gray]"); await settle(); await shot(`${size}-gray`); assert.ok((await large()).white > .7); await page.click("#scan [data-scan-look=clean]"); await settle();
    await press("turn"); await settle(); const turned = await large(); assert.ok(turned.width > turned.height); for (let at = 0; at < 3; at++) await press("turn"); await page.waitForFunction(() => { const sheet = document.querySelector("#scan [data-scan=sheet]"); return sheet.height > sheet.width; }); await settle(); assert.ok((await large()).height > (await large()).width);

    // The edges by hand: with the pointer, with the keys, and a cancel that changes nothing.
    await press("edges"); await state("edges"); await settle(); await inside("edges"); await shot(`${size}-edges`);
    const corner = page.locator("#scan [data-scan-corner]").first(), spot = async () => { const box = await corner.boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; }, [x, y] = await spot(), finger = options.isMobile && await context.newCDPSession(page), feel = (type, ...points) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y]) => ({ x, y })) });
    if (finger) { await feel("touchStart", [x, y]); for (let at = 1; at <= 6; at++) await feel("touchMove", [x + at * 5, y + at * 4]); await page.waitForTimeout(100); assert.equal(await page.isVisible(at("loupe")), true, "the corner is shown larger"); await shot(`${size}-drag`); await feel("touchEnd"); }
    else { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 30, y + 24, { steps: 6 }); assert.equal(await page.isVisible(at("loupe")), true); await shot(`${size}-drag`); await page.mouse.up(); }
    const [nx, ny] = await spot(); assert.ok(Math.abs(nx - x - 30) < 2.5 && Math.abs(ny - y - 24) < 2.5, `the corner went along: ${nx - x}, ${ny - y}`); assert.equal(await page.isVisible(at("loupe")), false);
    await corner.focus(); await page.keyboard.press("Shift+ArrowLeft"); assert.ok((await spot())[0] < nx - 3); await page.keyboard.press("Escape"); await state("pages"); await settle(); assert.equal((await large()).width, letter.width, "a cancel changes nothing");
    await press("edges"); await state("edges"); await press("whole"); await press("set"); await state("pages"); await settle(); const whole = await large(); assert.ok(whole.width / whole.height > 1.5, "the whole photo"); await press("edges"); await state("edges"); await press("back");
    // The only page can be brought back too, though the start is shown then.
    await press("remove"); await state("none"); await inside("the only page taken out"); await shot(`${size}-out-last`); await press("undo"); await state("pages"); assert.equal(await page.isVisible(at("undo")), false); await settle(); await press("over"); await state("none"); assert.equal(await page.isVisible(at("undo")), false);

    // The camera: a line round the page once it is there, a press, and the next page.
    await press("camera"); await state("camera"); await page.waitForTimeout(600); assert.equal(await page.getAttribute(at("live"), "points"), ""); await inside("camera"); await shot(`${size}-camera-empty`);
    await page.evaluate(async bytes => { globalThis.cameraShows = await createImageBitmap(new Blob([new Uint8Array(bytes)])); }, [...photos.letter]);
    await page.waitForSelector("#scan .scan-view[data-seen=steady]"); await inside("camera with a page"); await shot(`${size}-camera`); await press("shoot"); await page.waitForFunction(() => document.querySelector("#scan [data-scan=taken]").textContent === "1"); await page.waitForTimeout(1000);
    await page.evaluate(async bytes => { globalThis.cameraShows = await createImageBitmap(new Blob([new Uint8Array(bytes)])); }, [...photos.receipt]); await page.waitForTimeout(900); await press("shoot"); await page.waitForFunction(() => document.querySelector("#scan [data-scan=taken]").textContent === "2");
    await press("finish"); await state("pages"); assert.deepEqual(await page.evaluate(() => cameraStream.getTracks().map(track => track.readyState)), ["ended"]); await settle(); await inside("two pages"); await shot(`${size}-two`);
    const slip = await large(); console.log(size, "receipt", slip); assert.ok(Math.abs(slip.height / slip.width - 780 / 330) < .12, "the receipt keeps its own shape"); assert.ok(slip.white > .7 && slip.rim < .04, JSON.stringify(slip));

    // The paper has the room: on a phone half of the screen upright, a good third of a small one, and nothing covers it.
    const room = await page.evaluate(() => { const { height, top, bottom } = document.querySelector("#scan .scan-pages .scan-stage").getBoundingClientRect(); return { part: height / innerHeight, over: [...document.querySelectorAll("#scan .scan-side button")].filter(node => node.checkVisibility() && node.getBoundingClientRect().top < bottom - 1 && node.getBoundingClientRect().bottom > top + 1).length }; }); console.log(size, "room", room);
    if (["phone", "small"].includes(size)) { assert.ok(room.part > (size === "phone" ? .5 : .35), JSON.stringify(room)); assert.equal(room.over, 0); }
    if (options.isMobile) {
      const list = () => page.isVisible(at("over")); assert.equal(await list(), false); await press("dots"); assert.equal(await list(), true); await inside("the small list"); await shot(`${size}-rest`); await page.keyboard.press("Escape"); assert.equal(await list(), false, "Esc puts it away and leaves the page"); await state("pages"); await press("dots"); await page.tap(at("sheet")); assert.equal(await list(), false);
      // A finger wipes from page to page.
      const wipe = async far => { const box = await page.locator(at("sheet")).boundingBox(), y = box.y + box.height / 2, x = box.x + box.width / 2 - far / 2, hand = await context.newCDPSession(page), feel = (type, ...points) => hand.send("Input.dispatchTouchEvent", { type, touchPoints: points }); await feel("touchStart", { x, y }); for (let step = 1; step <= 5; step++) await feel("touchMove", { x: x + far * step / 5, y: y + step }); await feel("touchEnd"); await settle(); };
      await wipe(70); assert.match(await page.textContent(at("count")), /Page 1 of 2/); await wipe(-70); assert.match(await page.textContent(at("count")), /Page 2 of 2/);
    } else { await page.locator("#scan .scan-small").last().focus(); await page.keyboard.press("ArrowLeft"); assert.match(await page.textContent(at("count")), /Page 1 of 2/); await page.keyboard.press("ArrowRight"); assert.match(await page.textContent(at("count")), /Page 2 of 2/); }

    // In order, one out and back, saved.
    await press("earlier"); await settle(); assert.ok(Math.abs((await large()).height / (await large()).width - 780 / 330) < .12); await press("remove"); await settle(); assert.match(await page.textContent(at("count")), /One page/); await inside("one taken out"); assert.equal(await page.evaluate(() => { const undo = document.querySelector("#scan [data-scan=undo]").getBoundingClientRect(), sheet = document.querySelector("#scan [data-scan=sheet]").getBoundingClientRect(), title = document.querySelector("#scan-title"), words = document.createRange(); words.selectNodeContents(title); const bar = words.getBoundingClientRect(), on = box => undo.left < box.right && undo.right > box.left && undo.top < box.bottom && undo.bottom > box.top; return on(sheet) || on(bar); }), false, "the way back covers nothing"); await shot(`${size}-out`); await press("undo"); await settle(); assert.match(await page.textContent(at("count")), /Page 1 of 2/);
    await page.evaluate(() => { globalThis.saved = []; const { invoke } = globalThis.__TAURI__.core; globalThis.__TAURI__.core.invoke = async (command, args) => { if (command === "save_made_file") { globalThis.saved.push(args); return args.name; } return invoke(command, args); }; });
    await press("save"); await page.waitForFunction(() => globalThis.saved.length === 1 && /Saved/.test(document.querySelector("#scan [data-scan=said]").textContent)); const [{ name, data }] = await page.evaluate(() => globalThis.saved), bytes = Buffer.from(data, "base64"); assert.match(name, /^Scan \d{4}-\d\d-\d\d\.pdf$/); console.log(size, name, bytes.length, "bytes");
    assert.ok(bytes.length < 2_500_000); const sizes = (await openForWriting(new Uint8Array(bytes))).getPages().map(sheet => Math.round(sheet.getWidth())); assert.equal(sizes.length, 2); assert.ok(sizes[0] < 400 && [595, 612].includes(sizes[1]), String(sizes));

    // A photo without a page asks for the corners. A file that is no picture says so.
    await add(["nothing"]); await page.waitForFunction(() => /not sure about the edges/.test(document.querySelector("#scan [data-scan=said]").textContent)); await settle(); await inside("unsure"); await press("remove"); await page.setInputFiles(at("files"), { name: "x.png", mimeType: "image/png", buffer: Buffer.from("no picture") }); await page.waitForFunction(() => /is not a picture, whatever its name says/.test(document.querySelector("#scan [data-scan=said]").textContent));
    // The pages wait while the scanner is closed. She reads the PDF in the chat, with the reader for scans.
    await press("close"); await page.waitForTimeout(400); await openAbility(page, "nav-scan"); await state("pages"); assert.match(await page.textContent(at("count")), /of 2/);
    if (size === "pc") { await press("ask"); await page.waitForFunction(() => /Ask anything about Scan .*\.pdf/.test(document.body.textContent), null, { timeout: 60_000 }); assert.equal(await page.evaluate(() => document.querySelector("#scan").open), false); await shot("pc-asked"); }
    else { await press("over"); assert.match(await page.textContent(at("said")), /once more/); await state("pages"); await inside("asked before all pages go"); await shot(`${size}-asked`); await press("over"); await state("none"); }
    assert.deepEqual(outside, []); assert.deepEqual(errors, []); await context.close(); console.log(size, "done");
  }
} finally { await app.close(); }
