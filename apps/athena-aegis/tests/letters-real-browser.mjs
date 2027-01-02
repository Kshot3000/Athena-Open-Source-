// node tests/letters-real-browser.mjs [folder for pictures]
// LETTER-REAL-1 and MAIL-REAL-1 in the page, on a PC and a phone: letters she wrote, texts to copy, and the owner's inbox.
import assert from "node:assert/strict";
import { join } from "node:path";
import { NOW, mailbox } from "./kept-letters.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const LETTER = "Subject: Heating in apartment 4\n\nDear Mr. Hall,\n\nthe heating in my apartment has not worked since Friday. Could you send somebody at 3 pm? The bedroom is the coldest room.\n\nBest regards,\n[Your Name]";
const asked = [], sent = [], answer = prompt => { asked.push(prompt); return /^Write an email/.test(prompt) ? "Subject: Dinner\n\nHi Sam,\n\nyes, seven is fine.\n\nKay" : LETTER; };
const TALKS = {
  letter: [["write a letter to my landlord that the heating is broken, he never answers", /Dear Mr\. Hall/], ["my name is Dana", /Dana$/], ["no make it 4:15", /at 4:15 pm\?/], ["take out the part about the bedroom", /4:15 pm\?\s+Best regards/], ["whats the subject", /“Heating in apartment 4”/], ["did you send it", /^No, it is still here/], ["okay thats perfect", /^Good\./]],
  copy: [["text my boss that i'm stuck in traffic and will be 20 minutes late", /Here is one to copy: “I'm stuck/], ["make that 30", /30 minutes late\.”/], ["tell my mom ill call her later", /“I'll call you later\.”/]],
  away: [["write an out of office message, im gone january 11 to 15", /back on Monday, January 18/]],
  inbox: [["any new emails", /Early dismissal/], ["whats the one from the school about", /12:45/], ["when is that", /12:30 PM on Thursday/], ["put it on my calendar", /on your calendar ?: Early dismissal/], ["whats my power bill this month", /\$143\.20/], ["remind me two days before", /January 16/]],
  people: [["read the one from mike", /borrow the truck/], ["whats his number", /555-0142/], ["what time is my doctors appointment", /9:40 AM/], ["how early should i be there", /15 minutes early/], ["has my package shipped", /January 6/], ["whats the tracking number", /1Z999AA10123456784/]],
};
const clock = `{const R=Date,off=${NOW.getTime()}-R.now();class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/letters-real", app = await launch(out, { answer, native: mailbox(sent) });
for (const [name, device] of Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name)) {
  const { page, errors, context } = await app.open({ ...device, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } });
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  for (const [talk, lines] of Object.entries(TALKS)) {
    await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); await page.waitForFunction(() => !document.querySelector("#messages .message"));
    const before = asked.length;
    for (const [ask, form] of lines) {
      await shut(); const count = await page.locator("#messages .message").count(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
      await page.waitForFunction(([count, source]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > count + 1 && new RegExp(source).test(all.at(-1).innerText.trim().replace(/\s+/g, " ")); }, [count, form.source], { timeout: 20000 })
        .catch(async () => assert.fail(`${name}: ${ask}\n${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.innerText)}`));
    }
    // Only the letter itself was written by her model. Every change, every text and every answer about the inbox came from the app.
    assert.equal(asked.length - before, talk === "letter" ? 1 : 0, `${name}: ${talk}`);
    if (talk === "copy") { await page.evaluate(() => { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async text => { window.taken = text; }, write: async items => { window.taken = await (await items[0].getType("text/plain")).text(); } } }); }); await page.locator("#messages .message-action", { hasText: "Copy" }).last().click(); await page.waitForFunction(() => window.taken); assert.equal(await page.evaluate(() => window.taken.trim()), "I'll call you later."); }
    await shut(); await page.waitForTimeout(500); await page.screenshot({ path: join(out, `${name}-${talk}.png`) });
  }
  assert.deepEqual(sent, [], "nothing was sent"); assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: letters and the inbox as they are in real life`);
}
await app.close();
