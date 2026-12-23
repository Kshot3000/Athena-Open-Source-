// BODY-FACTS-1 and SAFE-HOME-1 browser proof: what is safe and what is not
// stands there at once, without her model and without the internet.
// Usage: NODE_PATH=$(npm root -g) node tests/safe-facts-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/safe-facts", { answer: prompt => { asked.push(prompt); return "I'm here."; } });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
for (const [text, words, name] of [["can i take nyquil and tylenol", /No, not together/, "two-medicines"], ["power is out can i use the grill inside", /never indoors/, "grill"], ["my blood pressure is 180 over 110", /is very high/, ""], ["whats a normal blood pressure", /under 120/, "pressure"], ["my blood sugar is 45", /Act now/, "sugar"],
  ["can my baby sleep with a blanket", /first birthday/, ""], ["my car is sliding what do i do", /Foot off the gas/, ""], ["is the ice on the lake thick enough", /people on foot/, "ice"], ["can i eat sushi while pregnant", /raw fish/, ""], ["is my chicken still good if its 3 days past the sell by", /count the days/, ""]]) {
  await say(text); assert.match(await lastReply(), words, text); if (name) await shot(name);
}
assert.equal(asked.length, 0, "none of this needs her model");
assert.ok(await page.locator("table").count() >= 2, "the charts are drawn as tables");
await page.setViewportSize({ width: 390, height: 844 }); await say("whats a normal blood pressure");
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "nothing hangs out on a narrow window"); await shot("narrow");
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Safe facts: every check passed.");
