// SCAN-WORDS-1 browser proof: a photo of an invented letter and a receipt become a
// PDF whose words the real text reader laid over the writing, on a PC and a phone.
// The saved file is opened again: its words, and where they stand against the ink.
// Usage: NODE_PATH=$(npm root -g) node tests/scan-words-browser.mjs [folder]     ONLY=pc or phone runs one size
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/scan-words"), saved = [], app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
const LETTER = ["Maple Court Residents", "", "Dear Mr. Okafor,", "the water will be turned off on Tuesday,", "14 March 2028, from 9:00 to 12:30.", "Please fill a jug before then.", "", "Office: 555-0142, room 12"], RECEIPT = [["CORNER BAKERY"], ["Rye bread", "$4.75"], ["2 Croissants", "$6.20"], ["Total", "$10.95"]];
/** A paper on a table, a little askew, as a phone would take it. Everything on it is made up. */
const paper = (page, rows, turn) => page.evaluate(([rows, turn]) => {
  const canvas = document.createElement("canvas"); canvas.width = 1800; canvas.height = 2400; const pen = canvas.getContext("2d"); pen.fillStyle = "#4b3628"; pen.fillRect(0, 0, 1800, 2400); pen.translate(900, 1200); pen.rotate(turn); pen.fillStyle = "#f6f1e4"; pen.fillRect(-700, -990, 1400, 1980);
  const shade = pen.createLinearGradient(-700, -990, 700, 990); shade.addColorStop(0, "#0000"); shade.addColorStop(1, "#0004"); pen.fillStyle = shade; pen.fillRect(-700, -990, 1400, 1980); pen.fillStyle = "#23211d";
  rows.forEach((row, i) => { const [left, right] = [row].flat(); pen.font = `${i ? 52 : 74}px "Liberation Serif", Georgia, serif`; pen.fillText(left, -560, -760 + i * 130); if (right) { pen.textAlign = "right"; pen.fillText(right, 560, -760 + i * 130); pen.textAlign = "left"; } });
  return canvas.toDataURL("image/jpeg", .88).split(",")[1];
}, [rows, turn]);
const photo = (name, data) => ({ name: `${name}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(data, "base64") });
/** The words of a saved page, and how much of each word's ink lies inside the place the file gives it. */
const opened = (page, data, number) => page.evaluate(async ([data, number]) => {
  const pdfjs = await (await import("./document-text.mjs")).loadPdf(), { lettersOf } = await import("./pdf-hide.mjs"), file = await pdfjs.getDocument({ data: Uint8Array.from(atob(data), sign => sign.charCodeAt(0)), verbosity: 0, disableFontFace: true, wasmUrl: new URL("./vendor/pdfjs/wasm/", location.href).href }).promise, sheet = await file.getPage(number), view = sheet.getViewport({ scale: 2 }), canvas = document.createElement("canvas"); canvas.width = view.width; canvas.height = view.height; const pen = canvas.getContext("2d"); await sheet.render({ canvas, viewport: view }).promise;
  const dark = (x, y, w, h) => { const { data } = pen.getImageData(x, y, Math.max(1, w), Math.max(1, h)); let many = 0; for (let at = 0; at < data.length; at += 4) if (data[at] < 110) many++; return many; };
  const text = (await sheet.getTextContent()).items.map(item => item.str + (item.hasEOL ? "\n" : "")).join(""), letters = lettersOf(await sheet.getOperatorList(), pdfjs.OPS, name => sheet.commonObjs.get(name)), words = []; let word = [];
    for (const letter of letters.flatMap((one, at) => at && Math.abs(one.from[1] - letters[at - 1].to[1]) > one.size / 2 ? [{ text: " " }, one] : [one]).concat({ text: " " })) { if (letter.text.trim()) { word.push(letter); continue; } if (word.length) { const [x, y] = view.convertToViewportPoint(...word[0].from), [to, end] = view.convertToViewportPoint(...word.at(-1).to), high = word[0].size * 2, all = [x - high, Math.min(y, end) - high * 1.1, to - x + high * 2, high * 1.7]; words.push({ text: word.map(each => each.text).join(""), x, y, inside: dark(x - 2, Math.min(y, end) - high, to - x + 4, high * 1.35), beside: dark(x - high * .16, all[1], high * .1, all[3]) + dark(to + high * .06, all[1], high * .1, all[3]) }); } word = []; }
  pen.strokeStyle = "#c33"; pen.lineWidth = 1.5; for (const letter of letters) if (letter.text.trim()) { const [x, y] = view.convertToViewportPoint(...letter.from), [to] = view.convertToViewportPoint(...letter.to); pen.strokeRect(x, y - letter.size * 1.5, to - x, letter.size * 2); }
  return { pages: file.numPages, text, words, marked: canvas.toDataURL("image/png").split(",")[1] };
}, [data, number]);
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size)) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }), at = name => `#scan [data-scan=${name}]`, press = async name => { if (options.isMobile && ["more", "ask", "over"].includes(name) && !await page.isVisible(at(name))) await page.tap(at("dots")); await page.click(at(name)); };
    const said = (form, timeout = 90_000) => page.waitForFunction(form => new RegExp(form).test(document.querySelector("#scan [data-scan=said]").textContent), form, { timeout }), ready = () => page.waitForFunction(() => document.querySelector("#scan").dataset.state === "pages" && !document.querySelector("#scan").hasAttribute("aria-busy"));
    const letter = photo("letter", await paper(page, LETTER, -.05)), receipt = photo("receipt", await paper(page, RECEIPT, .04)); await openAbility(page, "nav-scan"); await page.waitForSelector("#scan[open]");

    // Saved at once: she reads the words first and says so, and then they are in the file.
    await page.setInputFiles(at("files"), [letter, receipt]); await ready(); const began = Date.now(); await press("save"); await said("^Reading page \\d of 2"); assert.equal(await page.textContent(at("save")), "Save without waiting"); assert.equal(await page.isEnabled(at("save")), true); await shot(`${size}-reading`);
    await said("^Saved as a PDF\\. Its words can be searched and copied\\.$"); console.log(`${size}: two pages read and saved in ${Date.now() - began} ms`); assert.equal(await page.textContent(at("save")), "Save as PDF"); await shot(`${size}-saved`);
    const { data, name } = saved.at(-1); writeFileSync(join(folder, `${size}.pdf`), Buffer.from(data, "base64"));
    const first = await opened(page, data, 1), second = await opened(page, data, 2); writeFileSync(join(folder, `${size}-marked.png`), Buffer.from(first.marked, "base64")); console.log(first.text.replace(/\n/g, " | "), "||", second.text.replace(/\n/g, " | "));
    assert.equal(first.pages, 2); for (const row of LETTER.filter(Boolean)) assert.ok(first.text.includes(row), `${row} in ${first.text}`); for (const row of RECEIPT.flat()) assert.ok(second.text.includes(row), `${row} in ${second.text}`);
    for (const { words } of [first, second]) for (const { text, inside, beside } of words) assert.ok(inside > 20 && beside < inside * .12, `${size}: ${text} lies over its ink, ${inside} inside and ${beside} beside`);

    // Again without waiting: what was read is kept. Another look needs no new reading, a turn does, and nobody has to wait for it.
    const before = saved.length; await press("save"); for (let wait = 0; saved.length === before && wait < 25; wait++) await page.waitForTimeout(100); assert.equal(saved.length, before + 1, "nothing is read twice");
    await page.click("#scan [data-scan-look=gray]"); await page.waitForTimeout(600); await press("save"); await page.waitForTimeout(150); assert.doesNotMatch(await page.textContent(at("said")), /Reading/); await said("^Saved as a PDF\\. Its words");
    await press("turn"); await page.waitForTimeout(600); await press("save"); await said("^Reading page 2 of 2"); await press("save"); await page.waitForTimeout(600); assert.match(await page.textContent(at("said")), /^Reading/, "a double click still waits"); await press("save"); await said("^Saved as a PDF\\.$", 5000); const hurried = await opened(page, saved.at(-1).data, 1); assert.equal(hurried.text, ""); assert.match((await opened(page, saved.at(-1).data, 2)).text, /CORNER BAKERY/);

    // Left alone for a moment she reads by herself, so saving later doesn't wait. The turned page is read lying on its side.
    await page.waitForTimeout(6000); await press("save"); await page.waitForTimeout(150); assert.doesNotMatch(await page.textContent(at("said")), /Reading/); await said("^Saved as a PDF\\. Its words"); const turned = await opened(page, saved.at(-1).data, 1); assert.match(turned.text, /Dear Mr\. Okafor/); await press("close");
    if (size === "phone") { assert.deepEqual(errors, []); await context.close(); continue; }

    // The other tools with such a file. Blacking out reads the picture as well, and counts nothing twice.
    await page.click('.oly-tab[data-group="chat"]'); await page.setInputFiles("#attach-file", { name, mimeType: "application/pdf", buffer: Buffer.from(data, "base64") }); await page.waitForFunction(() => !document.querySelector("#composer [aria-busy=true]"), null, { timeout: 90_000 }); await page.waitForTimeout(800);
    await say("Can you black out Okafor in this PDF?"); await page.waitForFunction(() => /^Found in/.test(document.querySelector("#pdf [data-pdf=found]").textContent), null, { timeout: 90_000 }); assert.equal(await page.textContent("#pdf [data-pdf=found]"), "Found in one place."); assert.match(await page.textContent("#pdf [data-pdf=rough]"), /^Words in a scan can be misread/); await shot("pc-blackout");
    const word = await page.evaluate(async data => { const { readPdfPages } = await import("./pdf-word.mjs"), { pages, scanned, pictured } = await readPdfPages(Uint8Array.from(atob(data), sign => sign.charCodeAt(0)), {}); return { scanned, pictured, pictures: pages.map(({ pictures }) => pictures.length), parts: pages.map(({ parts }) => parts.map(part => part.text)) }; }, data); console.log(JSON.stringify(word)); assert.deepEqual([word.scanned, word.pictured, word.pictures], [[1, 2], [], [0, 0]]); assert.ok(word.parts[0].includes("the water will be turned off on Tuesday,"), JSON.stringify(word.parts[0]));
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Scans with words: files and pictures in ${folder}`);
} finally { await app.close(); }
