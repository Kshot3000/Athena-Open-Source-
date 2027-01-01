// BY-HAND-1 browser proof, in the real page: what people type, paste and undo in the fields of her tools.
// Usage: NODE_PATH=$(npm root -g) node tests/by-hand-browser.mjs [output folder]   (ONLY=phone or desktop)
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const out = process.argv[2] ?? "/tmp/by-hand", app = await launch(out, { answer: () => "her model" });
for (const [name, device] of Object.entries({ desktop: DESKTOP, phone: PHONE })) {
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  const { page, errors, context } = await app.open({ ...device, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off" } });
  const ask = async (words, id) => { await page.evaluate(() => { for (const view of document.querySelectorAll("dialog[open]")) view.close(); }); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForSelector(`#${id}[open]`); await page.waitForTimeout(400); };
  const says = (id, form) => page.waitForFunction(([id, source]) => new RegExp(source, "i").test(document.getElementById(id).innerText), [id, form.source], { timeout: 5000 }).catch(async () => assert.fail(`${name} ${id}: no ${form} in ${(await page.locator(`#${id}`).innerText()).slice(0, 400)}`));
  const paste = (field, words) => page.locator(field).evaluate((node, words) => { node.focus(); const data = new DataTransfer(); data.setData("text/plain", words); node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true })); }, words);

  await ask("open my lists", "lists"); await paste("[data-lists=quick]", "Shopping:\n- flour\n- [ ] salt and pepper\n3. rice"); await says("lists", /Added 3 things/); await page.screenshot({ path: join(out, `${name}-pasted.png`) });
  await page.keyboard.press("Control+z"); await says("lists", /Nothing to buy/);

  await ask("open my reminders", "reminders"); const what = page.locator("[data-remind=what]");
  await what.fill("dentist 1/15 at 2:30"); await what.press("Enter"); await says("reminders", /January 15 at 2:30 pm: dentist/);
  await what.fill("take meds 8pm daily"); await what.press("Enter"); await says("reminders", /Every day at 8:00 pm I will remind you: take meds/);
  await what.fill("meds at 8am and 8pm"); await what.press("Enter"); await says("reminders", /I can't read when that is/); assert.equal(await what.inputValue(), "meds at 8am and 8pm"); await page.screenshot({ path: join(out, `${name}-unread.png`) });

  await ask("open my spending", "track"); const quick = page.locator("[data-track=quick]");
  await quick.fill("2 coffees 9.50"); await quick.press("Enter"); await says("track", /\$9\.50 for 2 coffees/); await quick.fill("180 lbs"); await quick.press("Enter"); await says("track", /Written down under Weight/);

  await ask("open the score keeper", "scores"); const first = page.getByLabel("Name of player 1"); await first.fill("Anna, Ben and Cara"); await first.press("Enter"); await page.click("[data-sc=start]"); await says("scores", /Anna[\s\S]*Ben[\s\S]*Cara/);

  await ask("make an invoice", "invoice"); await page.locator("#invoice").getByLabel("How many").first().fill("2 1/2"); await page.locator("#invoice").getByLabel("Price each").first().fill("40/hr"); await says("invoice", /In all \$100\.00/);
  assert.deepEqual(errors, [], `${name}: no page errors`); console.log(`${name} ok`); await context.close();
}
await app.close();
