// DROP-1 browser proof: real files dragged over the real page, as the system
// hands them over. Usage: node tests/drop-browser.mjs [folder]
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "./view-harness.mjs";
import { openAbility } from "./open-ability.mjs";

const folder = mkdtempSync(join(tmpdir(), "drop-")), put = (name, data) => writeFileSync(join(folder, name), data);
mkdirSync(join(folder, "Trip"));
put("lease.txt", "The rent is 900 dollars a month. The deposit is two months of rent."); put("Trip/packing.md", "Pack the tent"); put("Trip/plan.txt", "Day one is Rome"); put("film.mp4", "0000ftypmp42");
put("dot.png", Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
const samples = 16000, song = Buffer.alloc(44 + samples * 2); song.write("RIFF"); song.writeUInt32LE(36 + samples * 2, 4); song.write("WAVEfmt ", 8); song.writeUInt32LE(16, 16); song.writeUInt16LE(1, 20); song.writeUInt16LE(1, 22);
song.writeUInt32LE(16000, 24); song.writeUInt32LE(32000, 28); song.writeUInt16LE(2, 32); song.writeUInt16LE(16, 34); song.write("data", 36); song.writeUInt32LE(samples * 2, 40); for (let i = 0; i < samples; i++) song.writeInt16LE(Math.sin(i / 9) * 9000, 44 + i * 2); put("song.wav", song);

const app = await launch(process.argv[2] ?? "/tmp/drop", { answer: async prompt => `About ${prompt}` });
try {
  const { page, errors, shot, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" });
  const tools = await context.newCDPSession(page);
  const send = (type, x, y, names) => tools.send("Input.dispatchDragEvent", { type, x, y, data: { items: [], files: names.map(name => join(folder, name)), dragOperationsMask: 1 } });
  /** Held over the window for a while: the system sends word again and again. */
  const over = async (x, y, ...names) => { await send("dragEnter", x, y, names); for (let i = 0; i < 6; i++) { await send("dragOver", x + i, y, names); await page.waitForTimeout(60); } };
  const shown = () => page.evaluate(() => { const layer = document.querySelector("#drop-here"); return layer.matches(":popover-open") && "on" in layer.dataset; });
  const words = () => page.textContent("#drop-here [data-drop=title]"), chip = () => page.textContent("#attached-document"), hint = () => page.textContent("#composer-hint");

  // Held over it, taken away again: nothing has happened.
  await over(420, 500, "lease.txt"); assert.equal(await shown(), true); assert.equal(await words(), "Drop it here"); await shot("over-home");
  const { light, orb } = await page.evaluate(() => { const at = name => { const { x, y, width } = document.querySelector(name).getBoundingClientRect(); return { x: x + width / 2, y, width }; }; return { light: at("#drop-here .tour-light"), orb: at("#oly-touch") }; });
  assert.ok(Math.abs(light.x - orb.x) < 2 && light.width >= orb.width, "the light is on the orb");
  await send("dragCancel", 420, 500, ["lease.txt"]); await page.waitForTimeout(900); assert.equal(await shown(), false); assert.equal(await page.isVisible("#attached-document"), false);

  // One document: read, and one press asks the first thing about it.
  await over(420, 500, "lease.txt"); await send("drop", 420, 500, ["lease.txt"]); await page.waitForSelector(".attached-ask");
  assert.equal(await shown(), false); assert.match(await chip(), /^lease\.txt.*Summarize this for me/); assert.match(await hint(), /Ask anything about lease\.txt/); await shot("document");
  assert.equal(await page.getAttribute("#olympus", "data-view"), "home", "the home screen stays until something is asked");
  await page.click(".attached-ask"); await page.waitForFunction(() => /About .*Summarize this for me/s.test(document.querySelector("#messages").textContent)); await page.waitForTimeout(400);
  assert.equal(await page.isVisible(".attached-ask"), false, "asked once"); assert.match(await chip(), /^lease\.txt/, "it stays part of the chat");

  // Something she cannot read changes nothing.
  await over(700, 300, "film.mp4"); await shot("over-chat"); await send("drop", 700, 300, ["film.mp4"]); await page.waitForTimeout(200);
  assert.match(await hint(), /This is something else/); assert.match(await chip(), /^lease\.txt/); assert.match(page.url(), /localhost/, "the window never leaves Athena");

  // A photo while she cannot see says how to change that.
  await over(700, 300, "dot.png"); assert.equal(await words(), "Drop your photo"); await send("drop", 700, 300, ["dot.png"]); await page.waitForFunction(() => /cannot see photos yet/.test(document.querySelector("#composer-hint").textContent));

  // A folder, or several files: the list under Find.
  await send("dragEnter", 700, 300, ["Trip"]); await send("dragOver", 700, 300, ["Trip"]); await send("drop", 700, 300, ["Trip"]); await page.waitForFunction(() => /packing\.md/.test(document.querySelector("#oly-matches").textContent));
  assert.match(await page.textContent("#oly-matches"), /plan\.txt/); await shot("folder"); await page.click("#oly-panel-close");

  // Songs start the player; on its own page the player takes them itself.
  await over(700, 300, "song.wav"); assert.equal(await words(), "Drop your music"); await send("drop", 700, 300, ["song.wav"]); await page.waitForFunction(() => /song/.test(document.querySelector("#music").textContent)); assert.equal(await page.isVisible("#music"), true);
  await over(700, 300, "song.wav"); assert.equal(await shown(), false, "one sign at a time"); await send("dragCancel", 700, 300, ["song.wav"]);
  // From another view, what she reads leads back to the chat.
  await openAbility(page, "nav-solar"); await over(700, 300, "lease.txt"); assert.equal(await shown(), true); await send("drop", 700, 300, ["lease.txt"]); await page.waitForFunction(() => /lease\.txt/.test(document.querySelector("#attached-document").textContent));
  assert.equal(await page.isVisible("#solar"), false);

  // A small window that asks something is not a place to drop a file.
  await page.evaluate(() => document.querySelector("#document-open").click()); await page.waitForSelector("#document-dialog[open]"); await over(100, 100, "lease.txt"); assert.equal(await shown(), false); await send("drop", 100, 100, ["lease.txt"]);
  await page.waitForTimeout(150); assert.match(page.url(), /localhost/); assert.deepEqual(errors, []); await context.close();

  // Pasted: spreadsheet cells stay words, although a picture of them comes along; a copied file is taken.
  const second = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" });
  const paste = (text, name) => second.page.evaluate(([text, name]) => {
    const data = new DataTransfer(); if (text) data.setData("text/plain", text); data.items.add(new File(["Rent is due on Monday"], name, { type: name.endsWith("png") ? "image/png" : "text/plain" }));
    return document.querySelector("#prompt").dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, [text, name]);
  assert.equal(await paste("A1\tB1", "cells.png"), true, "left to the box"); assert.equal(await second.page.isVisible("#attached-document"), false);
  assert.equal(await paste("", "rent.txt"), false); await second.page.waitForFunction(() => /rent\.txt/.test(document.querySelector("#attached-document").textContent)); assert.deepEqual(second.errors, []); await second.context.close();
  console.log("Drop proof passed");
} finally { await app.close(); }
