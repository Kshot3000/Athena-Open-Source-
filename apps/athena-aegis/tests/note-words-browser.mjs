// NOTE-WORDS-1 browser proof, in the real page with a stand-in model: a note asked for in everyday
// words is kept, read back and removed by the app itself, and her model is not asked.
// Usage: NODE_PATH=$(npm root -g) node tests/note-words-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/note-words", { answer: said => { asked.push(said); return "Good to know."; } });
for (const size of [DESKTOP, PHONE]) {
  const { page, errors, shot, say, lastReply } = await app.open(size);
  await page.waitForTimeout(400);
  const held = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.memory.v1") ?? "{}").notes?.map(n => n.text) ?? []);
  const told = async (said, reply) => { const before = asked.length; await say(said); await page.waitForTimeout(500); assert.match(await lastReply(), reply, said); assert.equal(asked.length, before, `${said}: her model is not asked`); };
  await told("take a note: the spare key is under the blue pot", /^I will remember that: “The spare key is under the blue pot”\.$/);
  assert.deepEqual(await held(), ["The spare key is under the blue pot."]);
  await told("forget that", /^Forgotten\. The spare key is under the blue pot\./);
  assert.deepEqual(await held(), []);
  await told("note to self buy stamps", /“Buy stamps”/);
  await told("jot down that the car is on level 3", /“The car is on level 3”/);
  await told("write this down: locker 14 at the gym", /“Locker 14 at the gym”/);
  await told("read me my notes", /^I hold 3 notes[\s\S]*Buy stamps\.[\s\S]*The car is on level 3\.[\s\S]*Locker 14 at the gym\./);
  await shot(size === DESKTOP ? "desktop-notes" : "phone-notes");
  await told("delete my last note", /^Forgotten\. Locker 14 at the gym\./);
  await told("delete the note about the car", /^Forgotten\. The car is on level 3\./);
  assert.deepEqual(await held(), ["Buy stamps."]);
  // What she is told in passing goes to her model; "remember that" then keeps the owner's own words.
  { const before = asked.length; await say("my filter size is 20x25"); await page.waitForTimeout(700); assert.equal(asked.length, before + 1); assert.equal(await lastReply(), "Good to know."); }
  await told("remember that", /^I will remember that: “My filter size is 20x25”\.$/);
  // Nothing to keep: the words stay in the box with a line under it, and nothing joins the chat.
  { const before = asked.length; await say("take a note"); await page.waitForTimeout(500);
    assert.match(await page.textContent("#composer-hint"), /Tell me what to keep/); assert.equal(await page.inputValue("#prompt"), "take a note"); assert.equal(asked.length, before); }
  await page.fill("#prompt", "");
  // "Forget it" at any other moment is ordinary talk.
  await told("what notes do you have", /^I hold 2 notes/);
  { const before = asked.length; await say("forget it"); await page.waitForTimeout(700); assert.equal(asked.length, before + 1, "this one goes to her model"); }
  assert.deepEqual(await held(), ["Buy stamps.", "My filter size is 20x25."]);
  await shot(size === DESKTOP ? "desktop-end" : "phone-end");
  assert.deepEqual(errors, []);
  await page.close();
}
await app.close(); console.log("Note words: every check passed.");
