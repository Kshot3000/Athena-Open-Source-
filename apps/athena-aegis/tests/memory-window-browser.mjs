// MEMORY-WINDOW-1 browser proof: the Memory window with many notes and with none, on a PC and on a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/memory-window-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const TEXTS = ["My name is Sam", "My sister Anna is allergic to peanuts", "I park on level 3 at work", "The spare key is with our neighbor in number 12", "My dog is called Biscuit and he eats at 7 and at 18",
  "I prefer short answers", "Our wedding anniversary is June 14", "The wifi in the cabin is slow, use the phone instead", "I am learning Portuguese for the trip in March", "Dad's birthday is October 9"];
const notes = TEXTS.map((text, n) => ({ id: `n${n}`, text, ts: new Date(Date.now() - (TEXTS.length - 1 - n) ** 2 * 39_000_000).toISOString() }));
const app = await launch(process.argv[2] ?? "/tmp/memory-window");
const kept = page => page.evaluate(() => JSON.parse(localStorage.getItem("athena.memory.v1")).notes.map(note => note.text));
try {
  for (const [size, options] of [["pc", { viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }], ["phone", { ...PHONE, reducedMotion: "reduce" }]]) {
    const { page, errors, shot, context } = await app.open(options, { storage: { "athena.memory.v1": JSON.stringify({ v: 1, notes }) } });
    const open = async () => { await page.evaluate(() => document.getElementById("nav-memory").click()); await page.waitForSelector("#memory-dialog[open]"); };
    const rows = () => page.$$eval("#memory-list li span", all => all.map(each => each.textContent));
    await open();
    assert.deepEqual(await rows(), [...TEXTS].reverse().slice(0, 6), "the newest six");
    assert.equal(await page.textContent("#memory-list time"), "Today");
    assert.deepEqual(await page.evaluate(() => { const list = document.getElementById("memory-list"); return [list.scrollHeight <= list.clientHeight + 2, getComputedStyle(list).overflowY]; }), [true, "visible"], "no box that scrolls inside the window");
    assert.deepEqual(await tooWide(page, "#memory-dialog, #memory-dialog *"), []);
    await shot(`${size}-notes`);
    // All of them, and back.
    await page.click("#memory-more"); assert.equal((await rows()).length, 10); assert.equal(await page.textContent("#memory-more"), "Show fewer");
    await page.click("#memory-more"); assert.equal((await rows()).length, 6);
    // Finding looks among all, and lights the words.
    await page.fill("#memory-find", "peanut"); assert.deepEqual(await rows(), [TEXTS[1]]); assert.equal(await page.textContent("#memory-list mark"), "peanuts", "the whole word is lit");
    await page.fill("#memory-find", "march portuguese"); assert.deepEqual(await rows(), [TEXTS[8]]); assert.deepEqual(await page.$$eval("#memory-list mark", all => all.map(each => each.textContent)), ["Portuguese", "March"], "words in any order are all lit");
    await shot(`${size}-find`);
    await page.fill("#memory-find", "elephant"); assert.equal(await page.isVisible("#memory-none"), true); await page.fill("#memory-find", "");
    // One note goes, and the keyboard stays with the notes.
    await page.$$eval("#memory-list li", all => all.forEach(li => { li.stays = true; }));
    await page.click('[aria-label="Forget: I am learning Portuguese for the trip in March"]');
    assert.ok(await page.$$eval("#memory-list li[data-note]", all => all.filter(li => li.stays).length) >= 5, "the other rows are not drawn again (KEPT-ROWS-1)");
    assert.equal((await kept(page)).length, 9); assert.equal(await page.evaluate(() => document.activeElement.textContent), "Undo", "the keyboard stands on the way back");
    // Telling her something: the Ask bar holds the beginning. A message already begun is never replaced.
    await page.click("#memory-tell"); assert.equal(await page.inputValue("#prompt"), "Remember that "); assert.equal(await page.evaluate(() => document.activeElement.id), "prompt");
    await page.fill("#prompt", "Half a question"); await open(); await page.click("#memory-tell"); assert.equal(await page.inputValue("#prompt"), "Half a question");
    await page.fill("#prompt", "Remember that Anna moved to Oslo"); await page.press("#prompt", "Enter"); await page.waitForFunction(() => localStorage.getItem("athena.memory.v1").includes("Oslo"));
    await open(); assert.match((await rows())[0], /^Anna moved to Oslo\b/);
    // Everything at once is asked for twice; closing the window takes the question back.
    await page.click("#memory-forget-all"); assert.equal((await kept(page)).length, 10); assert.equal(await page.textContent("#memory-forget-all"), "Forget all for good?");
    await shot(`${size}-sure`);
    await page.click("#memory-close"); await open(); assert.equal(await page.textContent("#memory-forget-all"), "Forget all notes");
    await page.dblclick("#memory-forget-all"); assert.equal((await kept(page)).length, 10, "a double click is not a yes");
    await page.click("#memory-forget-all"); assert.equal((await kept(page)).length, 0); assert.equal(await page.evaluate(() => document.activeElement.textContent), "Your name");
    // Nothing kept: what to say, one press away.
    assert.equal(await page.isVisible("#memory-empty"), true); assert.equal(await page.isVisible("#memory-find"), false); assert.equal(await page.isVisible("#memory-more"), false);
    assert.deepEqual(await tooWide(page, "#memory-dialog, #memory-dialog *"), []);
    await page.evaluate(() => { document.activeElement.blur(); document.getElementById("memory-dialog").scrollTop = 0; }); await shot(`${size}-empty`);
    await page.fill("#prompt", "", { force: true }); await page.click("#memory-empty button"); assert.equal(await page.inputValue("#prompt"), "Remember that my name is ");
    assert.deepEqual(errors, [], size);
    await context.close(); console.log(`${size}: passed`);
  }
} finally { await app.close(); }
