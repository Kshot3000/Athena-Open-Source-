// LAW-CHAT-1, on a PC, a phone, a small one and in high contrast: a case, a case that is no longer law, an amendment, a question with its
// sources, cases she found and a contract, as they stand in the chat; and the Law page when a case, a law or the list of cases does not come.
// The law sources answer from law-fixtures.mjs and her model with set words: this proves the look, not the live sources.
// Usage: NODE_PATH=$(npm root -g) [LOOK=1 only takes pictures] [ONLY=desktop,phone,small,strong] node tests/law-chat-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";
import { leaveView } from "./open-ability.mjs";
import * as F from "./law-fixtures.mjs";

const look = Boolean(process.env.LOOK), only = process.env.ONLY?.split(","), HOST = "Athena could not resolve that host."; let fault = "";
const reply = prompt => /Explain this court case/.test(prompt) ? "What happened: Ernesto Miranda was questioned for two hours without being told his rights.\nThe question: Must police warn someone before they question them?\nThe decision: Yes. The Court reversed the judgment.\nWhy: Questioning in custody puts pressure on people to speak.\nWhat it means: Police must say that you may stay silent and have a lawyer."
  : "A debt collector may not keep calling once you tell them in writing to stop [1]. They may still write once to say what they do next [3]. The rest depends on your state.";
const app = await launch(process.argv[2] ?? "/tmp/law-chat", { answer: reply, native: (command, { kind, query }) => { if (command === "law_key_status") return false; if (command !== "law_feed") return undefined; if (fault) throw new Error(fault); return F.answer(kind, query); } });
const ASKS = [["roe v wade", ".court-case[data-state=gone]>.court-stands", 1, /^Roe v\. Wade \(410 U\.S\. 113, 1973\): Found a constitutional right to abortion\. No longer law\. Dobbs/], ["what does the fourth amendment say", ".court-law>.court-line", 1, /^Fourth Amendment: The right of the people/],
  ["can a debt collector call me at work", ".court-sources>.court-source", 5, /to stop \[1\]\. They may.*\[1\] 15 U\.S\.C\. § 1692c law\.cornell\.edu, .*not legal advice/s], ["explain miranda v arizona", ".court-step", 5, /^Miranda v\. Arizona \(384 U\.S\. 436, 1966\)/, "Explain this case"], ["find court cases about school searches", ".court-list>.court-row", 2, /^I found 2 cases about school searches:/]];
for (const [label, options] of [["desktop", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "allow" }) } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent);
  for (const [at, [words, find, many, form, press]] of ASKS.entries()) {
    await say(words); await page.waitForSelector("#law[open]"); if (press) await page.getByRole("button", { name: press }).click().catch(() => {});
    await page.waitForFunction(() => !/^I'm (?:looking|opening)/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent)); await leaveView(page, "law"); await page.waitForTimeout(350); await shot(`${label}-${at + 1}`); if (look) continue;
    const text = await last(), got = await page.evaluate(find => [...document.querySelectorAll("#messages .message .message-content")].at(-1).querySelectorAll(find).length, find); assert.equal(got, many, `${label}: ${words}: ${text}`); assert.match(text, form);
    // A number behind a sentence leads to the same page as its source does, and asks first like every link.
    if (/debt/.test(words)) { assert.equal(await page.locator("#messages .court-mark").count(), 2); await page.locator("#messages .court-mark").last().click(); await page.waitForSelector("dialog[open]"); assert.match(await page.evaluate(() => document.querySelector("dialog[open]").textContent), /law\.cornell\.edu\/uscode\/text\/15\/1692g/); await page.keyboard.press("Escape"); await page.waitForTimeout(250); }
  }
  // The Law page itself, while nothing comes.
  for (const [id, words, why] of [["lost-case", "miranda v arizona", HOST], ["lost-law", "15 usc 1692g", HOST], ["lost-list", "find court cases about school searches", HOST], ["busy-case", "miranda v arizona", "The Caselaw Access Project did not answer. Check the internet connection."]]) {
    fault = why; await say(words); await page.waitForSelector("#law[open]"); await page.waitForTimeout(700); await shot(`${label}-${id}`);
    if (!look) {
      const got = await page.evaluate(() => { const part = document.querySelector("#law .law-lost"); return { title: part?.querySelector("h3").textContent, words: part?.querySelector(".start-words").textContent, ideas: part?.querySelectorAll(".start-idea").length, buttons: [...part?.querySelectorAll(".law-row button") ?? []].map(one => one.textContent), name: document.querySelector("#law .law-name").textContent, waits: document.querySelectorAll("#law .law-wait").length, key: [...document.querySelectorAll("#law .law-key")].some(one => one.checkVisibility()) }; }), cut = why === HOST;
      assert.deepEqual([got.title, got.ideas, got.waits, got.key, got.buttons], [cut ? "No internet right now" : "It did not open", 3, 0, false, cut ? ["Try again"] : ["Try again", "Read it at the source"]], `${label}: ${id}`); assert.ok(got.name); assert.match(got.words, cut ? /Check the connection, then try again\.$/ : /at the source\.$/);
      // Once the connection is back the same button brings what was asked for; the ideas work without it.
      if (id === "lost-law") { await page.locator("#law .start-idea").nth(2).click(); await page.waitForSelector("#law .law-pick"); await page.click("#law [data-law=back]"); await page.waitForSelector("#law .law-lost"); }
      fault = ""; await page.locator("#law .law-lost").getByRole("button", { name: "Try again" }).click(); await page.waitForFunction(() => !document.querySelector("#law .law-lost") && document.querySelector("#law :is(.law-sheet,.law-year)"));
    }
    fault = ""; await leaveView(page, "law"); }
  assert.deepEqual(await tooWide(page, ".message-content,.court-case,.court-sources,.court-source,.court-row,.court-law"), [], `${label}: nothing is wider than the page`); assert.deepEqual(errors, []); await context.close();
}
await app.close(); console.log("LAW-CHAT-1 proof passed");
