// NOTE-SAY-1 browser proof, in the real page with a stand-in model: her answer is kept as a note, a long
// one waits in the Ask bar, and all the notes go only after "yes".
// Usage: NODE_PATH=$(npm root -g) node tests/note-say-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
const asked = [], LONG = "Mix flour, water, salt and yeast. " + "Knead the dough for ten minutes and let it rest. ".repeat(6);
const app = await launch(process.argv[2] ?? "/tmp/note-say", { answer: said => { asked.push(said); return /bread/.test(said) ? LONG : "Mount Rainier is 14,410 feet high."; } });
for (const size of [DESKTOP, PHONE]) {
  const { page, errors, shot, say, lastReply } = await app.open(size), name = size === DESKTOP ? "desktop" : "phone";
  await page.waitForTimeout(400);
  const held = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.memory.v1") ?? "{}").notes?.map(n => n.text) ?? []);
  const told = async (said, reply) => { const before = asked.length; await say(said); await page.waitForTimeout(500); assert.match(await lastReply(), reply, said); assert.equal(asked.length, before, `${said}: her model is not asked`); };
  const hers = async said => { const before = asked.length; await say(said); await page.waitForTimeout(900); assert.equal(asked.length, before + 1, said); };
  await told("can you remember that I parked on level 3?", /“I parked on level 3”/);
  await told("add a note: the car needs oil", /“The car needs oil”/);
  await hers("how high is Mount Rainier in the end");
  await told("save that as a note", /“How high is Mount Rainier in the end\? Mount Rainier is 14,410 feet high”/);
  await shot(`${name}-kept`);
  await hers("how do I knead bread by hand");
  await told("save your answer as a note", /too long for one note/);
  assert.match(await page.inputValue("#prompt"), /^Take a note: Mix flour/); await shot(`${name}-draft`);
  await page.fill("#prompt", "");
  await told("what's in my notes", /^I hold 3 notes/);
  await told("delete all my notes", /^You have 3 notes/); assert.equal((await held()).length, 3);
  await told("yes", /All 3 notes are deleted/); assert.deepEqual(await held(), []);
  await shot(`${name}-deleted`);
  assert.deepEqual(errors, []); await page.close();
}
await app.close(); console.log("ok");
