// NO-SLIP-1 browser proof, in the real page: what one wrong press took away comes back with the next one,
// and words that were typed and not sent yet outlive "New chat" and the app itself.
// Usage: NODE_PATH=$(npm root -g) node tests/no-slip-browser.mjs [output folder]   (ONLY=phone or desktop)
import assert from "node:assert/strict";
import { join } from "node:path";
import { leasePdf } from "./pdf-files.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const out = process.argv[2] ?? "/tmp/no-slip", app = await launch(out, { answer: () => "her model" });
const slide = n => ({ heading: `Slide ${n}`, covers: "", state: "done", layout: "points", points: ["One thing", "Another"], notes: "" });
const storage = {
  "athena.sounds.v1": "off", "athena.keepConversations": "on",
  "athena.memory.v1": JSON.stringify({ v: 1, notes: ["The spare key is with the neighbor.", "Ben's teacher is Ms. Alvarez.", "The furnace filter is 16 by 25."].map((text, at) => ({ id: `note-${at}`, text, ts: `2026-12-0${at + 1}T10:00:00.000Z` })) }),
  "athena.studio.works.v1": JSON.stringify([{ id: "w1", kind: "slides", brief: "Rome", title: "Rome", subtitle: "", theme: "", at: 1, pieces: [1, 2, 3].map(slide) }]),
};
for (const [name, device] of Object.entries({ desktop: DESKTOP, phone: PHONE })) {
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  const { page, errors, context } = await app.open({ ...device, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage });
  const ask = async (words, id) => { await page.evaluate(() => { for (const view of document.querySelectorAll("dialog[open]")) view.close(); }); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForSelector(`#${id}[open]`); await page.waitForTimeout(400); };
  const words = id => page.locator(`#${id}`).innerText(), says = (id, form) => page.waitForFunction(([id, source]) => new RegExp(source, "i").test(document.getElementById(id).innerText), [id, form.source], { timeout: 5000 }).catch(async () => assert.fail(`${name} ${id}: no ${form} in ${(await words(id)).slice(0, 500)}`));
  const shot = part => page.screenshot({ path: join(out, `${name}-${part}.png`) }), press = (id, button) => page.locator(`#${id}`).getByRole("button", { name: button }).first().click();

  // Words not sent yet. "New chat" keeps them, a look at another chat keeps them, and so does closing her.
  const box = () => page.inputValue("#prompt"), fresh = () => page.evaluate(() => document.getElementById("new-chat").click()), draft = "Write to the school about";
  await page.fill("#prompt", "what is 5 plus 5"); await page.press("#prompt", "Enter"); await page.waitForTimeout(600); await fresh(); await page.fill("#prompt", draft); await fresh(); assert.equal(await box(), draft, `${name}: New chat keeps the words`);
  await page.evaluate(() => document.querySelector(".thread:not(.selected)").click()); assert.equal(await box(), ""); await fresh(); assert.equal(await box(), draft, `${name}: they wait in the new chat`);
  await page.waitForTimeout(700); await page.reload(); await page.waitForTimeout(1200); assert.equal(await box(), draft, `${name}: they are there after closing`); await shot("draft"); await page.fill("#prompt", ""); await fresh(); assert.equal(await box(), "");

  await ask("open my memory", "memory-dialog"); await press("memory-dialog", /^Forget: Ben/); await says("memory-dialog", /Forgotten/); assert.doesNotMatch(await words("memory-dialog"), /Alvarez/); await shot("note");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Undo"); await page.keyboard.press("Enter"); await says("memory-dialog", /Alvarez/);
  const notes = await page.evaluate(() => JSON.parse(localStorage.getItem("athena.memory.v1")).notes); assert.deepEqual(notes.map(note => note.text.slice(0, 3)), ["The", "Ben", "The"], "where it stood"); assert.notEqual(notes[1].id, "note-1", "a connected device has the old id down as forgotten");

  await ask("open studio", "studio"); if (await page.locator("#studio .pulse-story").count() && !await page.locator("#studio").getByText("Slide 1").count()) await page.evaluate(() => document.querySelector("#studio .pulse-story").click()); await page.waitForTimeout(300);
  await page.evaluate(() => { const at = [...document.querySelectorAll("#studio button")].filter(each => /Slide 2/.test(each.innerText + each.getAttribute("aria-label") + each.title)); at[0]?.click(); }); await page.waitForTimeout(300); await shot("studio"); const remove = page.locator("#studio").getByRole("button", { name: /^(?:Remove|Remove this one)$/ }); assert.ok(await remove.count(), `${name}: a slide can be removed`);
  const titles = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.studio.works.v1"))[0].pieces.map(each => each.heading).join()); await remove.first().click(); const less = await titles(); assert.notEqual(less, "Slide 1,Slide 2,Slide 3"); await says("studio", /Taken out/); await shot("slide"); await press("studio", "Undo"); assert.equal(await titles(), "Slide 1,Slide 2,Slide 3");

  await ask("open pdf pages", "pdf"); await page.setInputFiles("[data-pdf=files]", [{ name: "Lease.pdf", mimeType: "application/pdf", buffer: Buffer.from(await leasePdf()) }, { name: "Other.pdf", mimeType: "application/pdf", buffer: Buffer.from(await leasePdf()) }]);
  await page.waitForFunction(() => document.querySelectorAll("#pdf [data-pdf=list]>*").length === 6); const over = () => page.evaluate(() => document.querySelector("#pdf [data-pdf=over]").click()), many = () => page.locator("#pdf [data-pdf=list]>*").count();
  await over(); assert.equal(await many(), 6); await says("pdf", /Press Start over once more/); await shot("pdf"); await over(); assert.equal(await many(), 0);
  assert.deepEqual(errors, [], `${name}: no page errors`); console.log(`${name} ok`); await context.close();
}
await app.close();
