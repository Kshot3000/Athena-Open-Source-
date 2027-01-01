// READ-CODE-1 browser proof: a photo from the chat, a chosen file, the screen of
// a PC and a (made-up) camera, on a PC and on a phone, with the real library.
// Usage: NODE_PATH=$(npm root -g) node tests/code-read-browser.mjs [folder]
import assert from "node:assert/strict";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const PASSWORD = "tea-and-olives-9"; let screenLook = "";
const app = await launch(process.argv[2] ?? "/tmp/code-read", { native: command => { if (command === "look_at_screen" && screenLook) return { image: screenLook, shows: "screen", covered: false }; throw new Error("Not in this stand-in"); } });
/** A photo of codes lying about, drawn in the page with the app's own maker: turned, on a coloured ground. */
const photo = (page, texts, type = "image/jpeg") => page.evaluate(async ([texts, type]) => {
  const { qrCode, qrPath } = await import("./qr-code.mjs"), canvas = document.createElement("canvas"); canvas.width = 1500; canvas.height = 1000; const pen = canvas.getContext("2d");
  const ground = pen.createLinearGradient(0, 0, 1500, 1000); ground.addColorStop(0, "#8a6b4d"); ground.addColorStop(1, "#4d3a29"); pen.fillStyle = ground; pen.fillRect(0, 0, 1500, 1000);
  texts.forEach((text, index) => { const code = qrCode(text), side = code.size + 8, size = 420 / side; pen.save(); pen.translate(texts.length > 1 ? 420 + index * 660 : 750, 500); pen.rotate(index ? -.2 : .16); pen.scale(size, size); pen.translate(-side / 2, -side / 2); pen.fillStyle = "#f7f3ea"; pen.fillRect(-2, -2, side + 4, side + 4); pen.fillStyle = "#1c1a18"; pen.fill(new Path2D(qrPath(code, 4))); pen.restore(); });
  if (type === "image/bmp") { // What Windows hands over: 24 bits, bottom row first.
    const { data } = pen.getImageData(0, 0, 1500, 1000), row = 4500, out = new Uint8Array(54 + row * 1000), at = new DataView(out.buffer); out.set([66, 77]); at.setUint32(2, out.length, true); at.setUint32(10, 54, true); at.setUint32(14, 40, true); at.setInt32(18, 1500, true); at.setInt32(22, 1000, true); at.setUint16(26, 1, true); at.setUint16(28, 24, true);
    for (let y = 0; y < 1000; y++) for (let x = 0; x < 1500; x++) { const from = (y * 1500 + x) * 4, to = 54 + (999 - y) * row + x * 3; out[to] = data[from + 2]; out[to + 1] = data[from + 1]; out[to + 2] = data[from]; }
    let text = ""; for (let i = 0; i < out.length; i += 32768) text += String.fromCharCode(...out.subarray(i, i + 32768)); return btoa(text);
  }
  return canvas.toDataURL(type).split(",")[1];
}, [texts, type]);
const LINK = "https://olive-house.example/menu?table=4", WIFI = `WIFI:T:WPA;S:Olive House;P:${PASSWORD};;`;
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, { init: () => {
      // A camera that shows a table first, and the code after a moment.
      navigator.mediaDevices.getUserMedia = async () => { const canvas = document.createElement("canvas"); canvas.width = 1280; canvas.height = 720; const pen = canvas.getContext("2d"), born = performance.now(), { qrCode, qrPath } = await import("./qr-code.mjs"), code = qrCode("tel:+15550100"), drawn = new Path2D(qrPath(code, 4));
        const step = () => { pen.setTransform(1, 0, 0, 1, 0, 0); pen.fillStyle = "#6b5a45"; pen.fillRect(0, 0, 1280, 720); if (performance.now() - born > (globalThis.codeAfter ?? 1500)) { pen.setTransform(10, 0, 0, 10, 460, 190); pen.fillStyle = "#fff"; pen.fillRect(0, 0, code.size + 8, code.size + 8); pen.fillStyle = "#111"; pen.fill(drawn); } }; step(); setInterval(step, 60);
        globalThis.cameraStream = canvas.captureStream(20); return globalThis.cameraStream; };
    }, status: { vision: true } });
    const outside = []; page.on("request", request => { if (new URL(request.url()).hostname !== "localhost" && !request.url().startsWith("data:")) outside.push(request.url()); });
    const cards = () => page.evaluate(() => [...document.querySelectorAll("#qr .code-card")].map(card => card.innerText.replace(/\s+/g, " ").trim()));
    const inside = async () => { assert.equal(await page.evaluate(() => [...document.querySelectorAll("#qr *")].filter(node => node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).length), 0, `${size}: nothing past the edge`); assert.deepEqual(await tooWide(page, "#qr .code-read *"), []); };
    const choose = async texts => { await page.setInputFiles("#qr [data-qr=file]", { name: "table.jpg", mimeType: "image/jpeg", buffer: Buffer.from(await photo(page, texts), "base64") }); await page.waitForSelector("#qr .code-card"); await page.waitForTimeout(200); };

    // From the card in Explore: making comes first, as before, and reading is one press away.
    await openAbility(page, "nav-qr"); await page.waitForSelector("#qr[open]"); assert.equal(await page.isVisible("#qr [data-qr=form]"), true); assert.equal(await page.isVisible("#qr [data-qr=reader]"), false); await shot(`${size}-make`);
    await page.click("#qr [data-qr-way=read]"); assert.equal(await page.isVisible("#qr [data-qr=form]"), false); assert.equal(await page.isVisible("#qr [data-qr=screen]"), size === "pc"); await inside(); await page.waitForTimeout(200); await shot(`${size}-read`);

    await choose([LINK]); let [card] = await cards(); assert.match(card, /^Web address olive-house\.example Whole address https:\/\/olive-house\.example\/menu\?table=4 (?:Open the page… )?Copy$/); assert.equal(await page.locator("#qr .code-acts button").count(), size === "pc" ? 2 : 1, "a phone copies the address, for it can't open pages yet"); await inside(); await shot(`${size}-link`);
    // The page opens only after the question that every link gets.
    if (size === "pc") { await page.click("#qr .code-acts .qr-gold"); await page.waitForSelector("#open-page[open]"); assert.equal(await page.textContent("#open-page [data-page=address]"), LINK); await page.waitForTimeout(150); await shot(`${size}-ask`); await page.click("#open-page [data-page=cancel]"); }
    await choose([WIFI, "https://bank.example@evil.example/login"]); const both = (await cards()).join(" | "); assert.match(both, /Wifi network Olive House Password tea-and-olives-9 Copy password/); assert.match(both, /evil\.example.*only there to mislead/); assert.equal(await page.locator("#qr .code-acts .qr-gold", { hasText: "Open" }).count(), 0); await inside(); await shot(`${size}-two`);

    // A picture without a code, and a file that is no picture.
    await page.setInputFiles("#qr [data-qr=file]", { name: "wall.jpg", mimeType: "image/jpeg", buffer: Buffer.from(await photo(page, []), "base64") }); await page.waitForFunction(() => /no code in this picture/.test(document.querySelector("#qr [data-qr=read-said]").textContent)); assert.deepEqual(await cards(), []);
    await page.setInputFiles("#qr [data-qr=file]", { name: "x.png", mimeType: "image/png", buffer: Buffer.from("no picture") }); await page.waitForFunction(() => /is not a picture, whatever its name says/.test(document.querySelector("#qr [data-qr=read-said]").textContent));

    // The camera starts only on a press, stops by itself with the code, and stops with the page.
    await page.click("#qr [data-qr=camera]"); await page.waitForSelector("#qr [data-qr=video]:not([hidden])"); await page.waitForTimeout(400); await inside(); await shot(`${size}-camera`);
    await page.waitForSelector("#qr .code-card"); assert.match((await cards())[0], /^Phone number \+15550100 Copy$/); assert.deepEqual(await page.evaluate(() => cameraStream.getTracks().map(track => track.readyState)), ["ended"]);
    await page.evaluate(() => { globalThis.codeAfter = 1e9; }); await page.click("#qr [data-qr=camera]"); await page.waitForSelector("#qr [data-qr=video]:not([hidden])"); await page.click("#qr [data-qr=close]"); await page.waitForTimeout(100); assert.deepEqual(await page.evaluate(() => cameraStream.getTracks().map(track => track.readyState)), ["ended"]); assert.equal(await page.evaluate(() => document.querySelector("#qr [data-qr=holds]").childElementCount), 0, "nothing is left behind");

    // In the chat, about the photo that is in it: she says the kind, and the chat holds nothing of it.
    if (await page.isVisible(".oly-tab[data-group=chat]")) await page.click(".oly-tab[data-group=chat]");
    await page.setInputFiles("#attach-photo-file", { name: "door.jpg", mimeType: "image/jpeg", buffer: Buffer.from(await photo(page, [WIFI]), "base64") }); await page.waitForTimeout(900);
    const attached = await page.evaluate(() => !!document.querySelector("#composer img, .attached img, [class*=attach] img"));
    await say("what does this QR code say?"); await page.waitForSelector("#qr[open]"); assert.match(await lastReply(), attached ? /joining a wifi network/ : /Here is the reader/, `photo in the chat: ${attached}`);
    if (attached) { assert.match((await cards())[0], /Olive House/); assert.doesNotMatch(await page.textContent("#messages"), new RegExp(PASSWORD)); } console.log(size, "photo in the chat:", attached);
    await page.click("#qr [data-qr=close]");
    if (size === "pc") {
      screenLook = await photo(page, [LINK], "image/bmp"); await say("read the QR code on my screen"); await page.waitForSelector("#qr .code-card"); assert.match((await cards())[0], /olive-house/); assert.match(await lastReply(), /opens a web page/); await page.click("#qr [data-qr=close]");
      screenLook = ""; await say("read the QR code on my screen"); await page.waitForSelector("#qr[open]"); assert.match(await lastReply(), /Not in this stand-in/, "what went wrong is said"); await page.click("#qr [data-qr=close]");
    }
    await say("make a QR code for my wifi"); await page.waitForSelector("#qr[open]"); assert.equal(await page.isVisible("#qr [data-qr=form]"), true); assert.equal(await page.isVisible("#qr [data-qr=reader]"), false);
    assert.deepEqual(errors, []); assert.deepEqual(outside, [], "nothing leaves the device"); await context.close(); console.log(`${size}: ok`);
  }
} finally { await app.close(); }
