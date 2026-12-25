// SKILLS-LOOK-1 browser proof: the Skills window marks the skill that is on, a second press turns it off, a skill opens
// to be read before it is a form, and a removed one can be put back; on a PC, on a phone, in German and after 0.1.3.
// Usage: NODE_PATH=$(npm root -g) node tests/skills-look-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const MINE = [{ id: "custom-1", name: "Standup notes", instructions: "Extract blockers. Name who owns each one and by when." }, { id: "custom-2", name: "Averyveryverylongnamethatsomebodygavewithoutasinglespaceinit", instructions: "Answer in short steps." }];
async function look(app, name, options, code) {
  const { page, errors, shot, context } = await app.open({ ...options, deviceScaleFactor: 2, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.custom-skills.v1": JSON.stringify(MINE), ...(code && { "athena.language.v1": code }) } });
  const say = (en, de) => code ? de : en, chip = page.locator("#attached-skill");
  const open = async () => { await page.evaluate(() => document.getElementById("nav-skills").click()); await page.waitForSelector("#skill-dialog[open]"); await page.waitForTimeout(250); };
  const fits = async what => assert.deepEqual(await tooWide(page, "#skill-dialog, #skill-dialog *:not(.sr-only)"), [], `${name} ${what}`);
  const on = () => page.$$eval("#skill-dialog [aria-pressed=true] strong", all => all.map(each => each.textContent)), own = () => page.$$eval("#skill-own strong", all => all.map(each => each.textContent));
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.custom-skills.v1")).map(({ id }) => id));

  await open(); assert.deepEqual(await on(), []); await fits("list"); await shot(`${name}-list`);
  assert.deepEqual(await page.$$eval("#skill-choose>section", all => all.map(({ id }) => id)), ["skill-mine", "skill-ready"]);
  const row = page.locator("#skill-list li").nth(1), title = say("Decision helper", "Entscheidungshilfe");
  await row.locator(".skill-use").click(); await chip.waitFor(); assert.equal(await chip.locator("strong").textContent(), title);
  assert.ok(await chip.locator("strong").evaluate(node => node.scrollWidth <= node.clientWidth), "the name beside the Ask bar is whole"); await shot(`${name}-chip`);
  await open(); assert.deepEqual(await on(), [title]); await fits("on"); await shot(`${name}-on`);

  // Reading it: nothing to type in, and it can be turned off from there too.
  await row.locator(".skill-look").click(); assert.match(await page.textContent("#skill-told"), /^Summarize the decision/); assert.equal(await page.textContent("#skill-reader-use"), say("Turn it off", "Ausschalten"));
  assert.ok(await page.isHidden("#skill-editor") && await page.isHidden("#skill-remove")); await fits("reader"); await shot(`${name}-reader`);
  await page.click("#skill-reader-use"); await chip.waitFor({ state: "hidden" });
  await open(); await row.locator(".skill-use").click(); await open(); await row.locator(".skill-use").click(); await chip.waitFor({ state: "hidden" });

  // Changing a ready-made one makes one's own, which then opens to be read.
  await open(); await row.locator(".skill-look").click(); await page.click("#skill-change"); assert.equal(await page.evaluate(() => document.activeElement.id), "skill-instructions"); await fits("form"); await shot(`${name}-form`);
  await page.fill("#skill-name", "My decisions"); await page.click("#skill-save"); assert.equal(await page.textContent("#skill-reader-name"), "My decisions"); assert.equal((await saved()).length, 3);

  // Removed, and put back in its place.
  await page.click("#skill-reader-back"); await page.locator("#skill-own .skill-look").first().click(); await page.click("#skill-remove");
  assert.equal((await own()).length, 2); assert.equal((await saved()).includes("custom-1"), false); assert.equal(await page.evaluate(() => document.activeElement.id), "skill-undo"); await shot(`${name}-removed`);
  await page.click("#skill-undo"); assert.equal((await own())[0], "Standup notes"); assert.equal((await saved())[0], "custom-1"); assert.ok(await page.isHidden("#skill-undo"));
  // From a file: the form fills in, and nothing is kept until it is saved.
  await page.click("#skill-new"); await page.getByLabel(say("Or take it from a Markdown file", "Oder aus einer Markdown-Datei nehmen")).setInputFiles({ name: "brief.md", mimeType: "text/markdown", buffer: Buffer.from("# Short brief\nWrite a brief.") });
  await page.waitForFunction(() => document.querySelector("#skill-name").value === "Short brief"); assert.equal((await saved()).length, 3); await page.click("#skill-back");
  await page.locator("#skill-own .skill-use").first().click(); await chip.waitFor(); await open(); assert.deepEqual(await on(), ["Standup notes"]);
  assert.deepEqual(errors, []); await context.close(); console.log(`${name}: passed`);
}
const app = await launch(process.argv[2] ?? "/tmp/skills-look", { native: () => { throw new Error("Not in this stand-in"); } });
try {
  const pc = { viewport: { width: 1396, height: 889 } }, phone = { ...PHONE, viewport: { width: 390, height: 844 } };
  await look(app, "pc", pc); await look(app, "phone", phone); await look(app, "german-phone", phone, "de"); await look(app, "small", { viewport: { width: 850, height: 610 } });
} finally { await app.close(); }
