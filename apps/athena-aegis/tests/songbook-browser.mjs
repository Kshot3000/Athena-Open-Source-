// SHEET-MUSIC-1 browser proof: a song asked for in the chat, drawn, played with
// the right notes at the right time, moved to another key, slowed down, shown
// with all parts, letters and guitar strings, saved as a PDF, and a file of the
// owner's opened, on a PC, a laptop, two phones and in German.
// Usage: NODE_PATH=$(npm root -g) node tests/songbook-browser.mjs [folder]
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/songbook"), saved = [], only = process.env.ONLY?.split(",");
const app = await launch(folder, { args: ["--autoplay-policy=no-user-gesture-required"], native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
try {
  await Promise.all([["pc", DESKTOP], ["window", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", { ...PHONE, locale: "de-DE" }]].filter(([size]) => !only || only.includes(size)).map(async ([size, options]) => {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: size === "german" ? { "athena.language.v1": "de" } : {}, init: () => {
      // Every recording that starts, and when, by the sound's own clock.
      globalThis.heard = []; const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (at = 0) { globalThis.heard.push({ at, rate: this.playbackRate.value, asked: this.context.currentTime }); return start.call(this, at); };
    } });
    const wide = size === "pc" || size === "window", at = part => `#songbook [data-sb=${part}]`, text = part => page.textContent(at(part)), drawn = () => page.waitForSelector("#songbook .sb-notes svg .abcjs-note");
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#songbook :is(button,input,select,h3,p,svg)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && !node.closest(".sb-kinds,.sb-chips") && (box.right > innerWidth + 1 || box.left < -1 || box.bottom > innerHeight + 1 && !node.closest(".sb-list,.sb-scroll")); }).map(node => node.outerHTML.slice(0, 90))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#songbook button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.outerHTML.slice(0, 90))), [], `${size}, ${when}: buttons large enough`);
      assert.deepEqual(await page.evaluate(() => { const panel = document.querySelector("#songbook .sb-tools").getBoundingClientRect(); return [...document.querySelectorAll("#songbook .sb-tools :is(button,select)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && !node.closest(".sb-chips") && box.right > panel.right - 4; }).map(node => node.dataset.sb); }), [], `${size}, ${when}: the buttons stay in their panel`);
    };
    await say(size === "german" ? "/sheet" : "show me the sheet music for Amazing Grace"); await page.waitForSelector("#songbook[open]");
    if (size === "german") { await page.waitForTimeout(500); await inside("list"); await shot(`${size}-list`); assert.equal(await text("open"), "Datei öffnen"); await page.fill(at("search"), "stille nacht"); await page.click("#songbook .sb-list button"); await drawn(); await page.waitForTimeout(300); await inside("song"); await shot(`${size}-song`); assert.equal(await text("name"), "Silent Night"); assert.deepEqual(errors, []); return context.close(); }
    await drawn(); await page.waitForTimeout(500); assert.equal(await text("name"), "Amazing Grace"); assert.match(await text("by"), /John Newton/); assert.doesNotMatch(await text("by"), /Setting/); assert.equal(await text("key"), "G"); await inside("song"); await shot(`${size}-song`);
    assert.match(await page.textContent(at("notes")), /maz-/);
    if (!wide) { await page.click(at("back")); await page.waitForTimeout(150); await inside("list"); await shot(`${size}-list`); await page.click("#songbook .sb-list button:text-is('Amazing Grace')"); await drawn(); }

    // It plays: the first notes of the hymn, in time, and the note that sounds is lit.
    const spots = () => page.evaluate(() => globalThis.heard.splice(0));
    await spots(); await page.click(at("play")); await page.waitForFunction(() => globalThis.heard.length >= 12); assert.equal(await text("playWords"), "Stop"); await page.waitForSelector("#songbook .sb-now"); if (size !== "small") await shot(`${size}-playing`);
    const first = await spots(), times = [...new Set(first.map(one => Number(one.at.toFixed(3))))]; assert.ok(first.every(one => one.at >= one.asked - .001), "no note was handed over late");
    assert.ok(Math.abs(times[1] - times[0] - .6) < .02 && Math.abs(times[2] - times[1] - 1.2) < .02, `a quarter is .6 s at 100 beats, a half twice that (${times.slice(0, 4)})`);
    // Half as fast, from where it was.
    for (let i = 0; i < 5; i++) await page.click(at("slower")); assert.equal(await text("speed"), "50%"); await spots(); await page.waitForFunction(() => globalThis.heard.length >= 8); assert.equal(await text("playWords"), "Stop"); for (let i = 0; i < 5; i++) await page.click(at("faster"));
    await page.click(at("higher")); await page.click(at("higher")); assert.equal(await text("key"), "A"); assert.equal(await text("playWords"), "Stop", "another key does not stop her"); await page.click(at("play")); assert.equal(await text("playWords"), "Hear it"); assert.equal(await page.locator("#songbook .sb-now").count(), 0);

    // Everything on the page, and the letters say what the key does.
    await page.click(at("all")); await page.waitForTimeout(100); assert.ok(await page.locator("#songbook .abcjs-v3").count() > 20); await inside("all parts"); await shot(`${size}-all`);
    await page.click(at("names")); assert.equal(await page.getAttribute(at("all"), "aria-pressed"), "false"); assert.deepEqual((await page.locator("#songbook .sb-letter").allTextContents()).slice(0, 7), ["E", "A", "C♯", "A", "C♯", "B", "A"]); await inside("letters"); await shot(`${size}-names`); await page.click(at("names"));
    await page.click(at("guitar")); await page.waitForTimeout(100); assert.ok(await page.locator("#songbook .abcjs-tabNumber, #songbook [data-name=tabNumber]").count() > 20, "frets"); await inside("guitar"); await shot(`${size}-guitar`); await page.click(at("guitar"));
    await page.selectOption(at("verse"), "2"); assert.match(await page.textContent(at("notes")), /'Twas/); assert.doesNotMatch(await page.textContent(at("notes")), /maz-/); await page.selectOption(at("verse"), "none"); assert.doesNotMatch(await page.textContent(at("notes")), /'Twas|maz-/); await page.selectOption(at("verse"), "all"); assert.match(await page.textContent(at("notes")), /5\.\sYea/); await page.selectOption(at("verse"), "1");

    // A note that is pressed is where she begins.
    await spots(); await page.locator("#songbook .abcjs-note.abcjs-v0").nth(5).locator(".abcjs-notehead").first().click({ force: true }); await page.waitForSelector("#songbook .sb-now"); assert.equal(await page.evaluate(() => [...document.querySelectorAll("#songbook .abcjs-note.abcjs-v0")].findIndex(node => node.classList.contains("sb-now"))), 5); await page.click(at("play"));

    if (size === "pc" || size === "phone") {
      const count = saved.length; await page.click(at("save")); while (saved.length === count) await page.waitForTimeout(50); await page.waitForFunction(node => /Saved/.test(document.querySelector(node).textContent), at("said")); const { name: file, data } = saved.at(-1); assert.equal(file, "Amazing Grace.pdf"); writeFileSync(join(folder, `${size}-${file}`), Buffer.from(data, "base64")); assert.equal(await page.locator(".sb-paper").count(), 0);
      const pages = await page.evaluate(async bytes => { const { PDFDocument } = await (await import("./pdf-library.mjs")).pdfLibrary(), made = await PDFDocument.load(bytes); return made.getPages().map(one => [one.getWidth(), one.getHeight()]); }, data); assert.ok(pages.length <= 2);
      const low = await page.evaluate(async bytes => { const pdf = await import("./vendor/pdfjs/pdf.min.mjs"); pdf.GlobalWorkerOptions.workerSrc = "./vendor/pdfjs/pdf.worker.min.mjs"; const made = await pdf.getDocument({ data: Uint8Array.from(atob(bytes), c => c.charCodeAt(0)) }).promise, one = await made.getPage(1), port = one.getViewport({ scale: .5 }), canvas = document.createElement("canvas"); canvas.width = port.width; canvas.height = port.height; const c = canvas.getContext("2d", { willReadFrequently: true }); await one.render({ canvasContext: c, viewport: port }).promise; const { data, width, height } = c.getImageData(0, 0, canvas.width, canvas.height); for (let y = height - 1; y; y--) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4] < 150) return y / height; return 0; }, data); assert.ok(low > .4, `every line of the song is on the paper (${low})`); assert.deepEqual(pages[0], [612, 792]);
    }
    // The owner's own file, and one that is none.
    if (!wide) await page.click(at("back"));
    await page.setInputFiles(at("file"), { name: "no.abc", mimeType: "text/plain", buffer: Buffer.from("not music") }); await page.waitForTimeout(100);
    await page.setInputFiles(at("file"), { name: "two.abc", mimeType: "text/plain", buffer: Buffer.from("X:1\nT:My <b>Waltz</b>\nM:3/4\nL:1/4\nK:D\nD F A|d3|]\n\nX:2\nT:Second\nM:4/4\nL:1/4\nK:C\nC D E F|G4|]\n") }); await page.waitForFunction(node => document.querySelector(node).textContent === "My <b>Waltz</b>", at("name")); await drawn(); assert.equal(await text("key"), "D"); assert.equal(await page.isVisible(at("all")), false); assert.equal(await page.isVisible(at("verse")), false);
    await page.click(at("close")); await page.waitForTimeout(100); await openAbility(page, "nav-songbook"); await page.waitForSelector("#songbook[open]"); await page.waitForTimeout(300); await page.click("#songbook [data-kind=all]"); if (size !== "small") await shot(`${size}-first`); await page.fill(at("search"), "zzz"); assert.equal(await page.isVisible(at("none")), true); await page.fill(at("search"), ""); await page.click(at("close"));

    // From the chat: play it, a kind, and one that is not here.
    const chat = async words => { if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu"); await page.click('.oly-tab[data-group="chat"]'); await say(words); await page.waitForSelector("#songbook[open]"); };
    await chat("play joy to the world on the harp"); await page.waitForSelector("#songbook .sb-now"); assert.equal(await text("name"), "Joy to the World"); assert.equal(await page.inputValue(at("instrument")), "harp"); await page.click(at("close")); await spots(); await page.waitForTimeout(500); assert.deepEqual(await spots(), [], "closing the page ends the music");
    await chat("sheet music for Bohemian Rhapsody"); await page.click(at("close")); assert.match(await page.textContent("#messages"), /I don't have the sheet music for Bohemian Rhapsody/);
    assert.deepEqual(errors, []); await context.close();
  }));
  console.log(`Sheet music: every size passes, ${saved.length} files saved in ${folder}`);
} finally { await app.close(); }
