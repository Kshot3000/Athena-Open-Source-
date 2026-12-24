// NOTE-FIND-1 browser proof: finding and changing kept notes by asking, and in the Memory window, on a PC and on a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/note-find-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const ago = days => new Date(Date.now() - days * 86_400_000).toISOString();
const notes = [["The gate code is 1234.", 30], ["Wi-Fi password is on the fridge.", 9], ["Maya flies to Lisbon on the 14th.", 8], ["The car needs new tyres.", 3], ["The car is on level 3.", 2]].map(([text, days], n) => ({ id: `n${n}`, text, ts: ago(days) }));
let asked = 0;
const app = await launch(process.argv[2] ?? "/tmp/note-find", { answer: () => { asked++; return "From her model."; } });
const kept = page => page.evaluate(() => JSON.parse(localStorage.getItem("athena.memory.v1")).notes.map(note => note.text));
try {
  for (const [size, options] of [["pc", { viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }], ["phone", { ...PHONE, reducedMotion: "reduce" }]]) {
    const { page, errors, shot, say, lastReply, context } = await app.open(options, { storage: { "athena.memory.v1": JSON.stringify({ v: 1, notes }) } });
    const tell = async (words, reply) => { await say(words); await page.waitForFunction(source => new RegExp(source).test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? ""), reply.source, { timeout: 6000 }).catch(async () => assert.fail(`${words}: ${await lastReply()}`)); };
    asked = 0;
    await tell("search my notes for wifi", /Wi-Fi password is on the fridge.*You asked me to keep that/);
    await tell("what did I write down about the car", /2 notes about “car”/);
    await shot(`${size}-asked`);
    await tell("do I have a note about the dentist", /You have no note about “dentist”/);
    await tell("find my note about the gate code", /The gate code is 1234/);
    await tell("change it to 5544", /The note now says: “The gate code is 5544\.”/);
    await tell("add to my note about the tyres: the shop shuts at 5", /The car needs new tyres\. The shop shuts at 5/);
    await tell("change my note about Maya", /I put it in the Ask bar/);
    assert.equal(await page.inputValue("#prompt"), "Change my note about Maya to: Maya flies to Lisbon on the 14th");
    await tell("Change my note about Maya to: Maya flies to Lisbon on the 20th", /now says: “Maya flies to Lisbon on the 20th\.”/);
    await tell("delete the note about the wifi", /^Forgotten\. Wi-Fi password/);
    await tell("what was my last note", /Maya flies to Lisbon on the 20th/);
    await tell("forget that note", /^Forgotten\. Maya/);
    assert.deepEqual(await kept(page), ["The car is on level 3.", "The gate code is 5544.", "The car needs new tyres. The shop shuts at 5."]);
    assert.equal(asked, 0, "her model was not asked");
    // "Change it" with no note in front of her is ordinary talk.
    await tell("tell me a long story about rivers", /From her model/);
    await say("change it to a lake"); await page.waitForTimeout(600); assert.equal((await kept(page)).length, 3);

    // The Memory window: a note is put right where it stands.
    await page.evaluate(() => document.getElementById("nav-memory").click()); await page.waitForSelector("#memory-dialog[open]");
    await shot(`${size}-window`);
    await page.click('[aria-label="Change: The gate code is 5544."]');
    assert.equal(await page.inputValue("#memory-list textarea"), "The gate code is 5544");
    await shot(`${size}-change`);
    assert.deepEqual(await tooWide(page, "#memory-dialog, #memory-dialog *:not(textarea)"), []);
    await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#memory-dialog"), true, "Escape leaves the note, not the window"); assert.equal(await page.locator("#memory-list textarea").count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Change: The gate code is 5544.");
    await page.keyboard.press("Enter"); await page.fill("#memory-list textarea", "My password is hunter22"); await page.keyboard.press("Enter");
    assert.match(await page.textContent("#memory-list form p"), /will not keep that/); assert.equal(await page.inputValue("#memory-list textarea"), "My password is hunter22"); assert.ok((await kept(page)).includes("The gate code is 5544."));
    await shot(`${size}-refused`);
    await page.fill("#memory-list textarea", "The gate code is 9090"); await page.click("#memory-list [type=submit]");
    assert.deepEqual((await kept(page)).at(-1), "The gate code is 9090."); assert.equal((await kept(page)).length, 3);
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Change: The gate code is 9090.");
    assert.deepEqual(errors, [], size);
    await context.close(); console.log(`${size}: passed`);
  }
} finally { await app.close(); }
