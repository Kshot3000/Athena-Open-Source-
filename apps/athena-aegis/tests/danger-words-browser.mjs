// DANGER-WORDS-1 and MISHAPS-1 browser proof: an emergency typed with wrong
// letters gets its number and steps at once, and what is said after it goes to
// her model with the reason why it is serious, and without any tool.
// Usage: NODE_PATH=$(npm root -g) node tests/danger-words-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/danger-words", { answer: prompt => { asked.push(prompt); return "Call your vet now and say 30 pounds."; } });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
for (const [text, words, name] of [["my wife is haveing a siezure", /Call 911 now[^]*mouth toward the floor/, "seizure"], ["baby got into the dishwasher pods!!", /poison line[^]*1-800-222-1222/, "pods"], ["carbon monoxide thing is beeping n my head hurts", /outside into fresh air/, ""],
  ["snake bit me", /Don't cut it/, "snake"], ["kid stuck a bead up his nose", /parent's kiss/, ""], ["dog ate a whole bag of chocolat kisses", /Call your vet/, "dog"]]) {
  await say(text); assert.match(await lastReply(), words, text); if (name) await shot(name);
}
assert.equal(asked.length, 0, "none of this needs her model");
assert.match(await page.locator("body").innerText(), /chocolat kisses/, "what was typed stays as it was typed");
await say("he weighs 30 lbs"); assert.match(await lastReply(), /30 pounds/);
assert.equal(asked.length, 1); assert.match(JSON.stringify(asked[0]), /only a vet can say/, "she knows why it is serious");
assert.doesNotMatch(await page.locator("body").innerText(), /only a vet can say/, "the line for her is never on the screen");
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Danger words: every check passed.");
