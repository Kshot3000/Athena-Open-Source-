// A line under the Ask bar that leaves after a moment leaves in every language.
// The page shows such a line in the owner's language, so the app must know it by
// what it wrote and not by what stands on the screen: in German the line
// "Schnelle Antworten aus. …" used to stay until something else was said.
// Usage: NODE_PATH=$(npm root -g) node tests/brief-line-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/brief-line");
try {
  // ONLY=chat leaves the first part out.
  if (process.env.ONLY !== "chat") for (const [language, on, off] of [["en", "Quick replies on.", "Quick replies off. Every message gets her full brain."], ["de", "Schnelle Antworten an.", "Schnelle Antworten aus. Jede Nachricht bekommt ihr ganzes Gehirn."]]) {
    const { context, page, errors } = await app.open(DESKTOP, { storage: { "athena.language.v1": language } });
    const hint = () => page.evaluate(() => document.querySelector("#composer-hint").textContent);
    const turn = () => page.evaluate(() => { const box = document.querySelector("#quick-replies"); box.checked = !box.checked; box.dispatchEvent(new Event("change", { bubbles: true })); return box.checked; });
    const now = await turn(); await page.waitForTimeout(300);
    assert.equal(await hint(), now ? on : off, `${language}: the line is shown in the owner's language`);
    // A second line within the eight seconds is not taken away by the first one's clock.
    await page.waitForTimeout(5000); await turn(); await page.waitForTimeout(300);
    assert.equal(await hint(), now ? off : on);
    await page.waitForTimeout(3600);
    assert.equal(await hint(), now ? off : on, `${language}: the newer line stays for its own eight seconds`);
    await page.waitForTimeout(4600);
    assert.equal(await hint(), "", `${language}: the line has left after its moment`);
    assert.deepEqual(errors, []);
    await context.close();
  }
  // HINT-OLD-1: what was said under an older question leaves with the next answer, and a line about one moment by itself.
  const { page, errors } = await app.open(DESKTOP, {});
  const hint = () => page.evaluate(() => document.querySelector("#composer-hint").textContent);
  const ask = async words => { const had = await page.locator("#messages .message").count(); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length >= n + 2, had); await page.waitForTimeout(500); };
  await ask("remind me to call Sam tomorrow at 8"); assert.match(await hint(), /could not schedule/, "said by this very question, so it stays");
  await ask("what is 12 times 12"); assert.equal(await hint(), "", "the answer to the next question took it away");
  await page.setInputFiles("#attach-file", { name: "trip.txt", mimeType: "text/plain", buffer: Buffer.from("Pack the tent.") }); await page.waitForFunction(() => /Ask anything about trip/.test(document.querySelector("#composer-hint").textContent));
  await page.waitForTimeout(9000); assert.match(await hint(), /Ask anything about trip/, "what still holds stays");
  await page.click("#attached-document .oly-round"); await page.waitForTimeout(300); assert.match(await hint(), /no longer part of this chat/);
  await page.waitForTimeout(9000); assert.equal(await hint(), "", "a line about one moment leaves by itself");
  assert.deepEqual(errors, []);
  console.log("Brief line proof passed: in English and in German the line leaves after its eight seconds, and not before; an older line leaves with the next answer.");
} finally { await app.close(); }
