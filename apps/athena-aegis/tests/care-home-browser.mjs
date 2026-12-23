// CARE-HOME-1 and BILL-1 browser proof: danger at home and a shared bill are
// answered at once and without her model, in the language of the menus.
// Usage: NODE_PATH=$(npm root -g) node tests/care-home-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/care-home", { answer: prompt => { asked.push(prompt); return "I am here."; }, native: () => null });
{
  const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
  await say("theres a weird smell of gas in my kitchen"); assert.match(await lastReply(), /^\s*Go outside now and take everyone with you\..*call 911 or your gas company/s);
  await say("my dog ate chocolate"); assert.match(await lastReply(), /Call your vet.*\(888\) 426-4435/s); await shot("dog");
  await say("split 86.40 between 3 but i had the wine for 12 so i pay that extra"); assert.match(await lastReply(), /You pay \$36\.80 and the other 2 pay \$24\.80 each\./); await shot("bill");
  await say("my son is choking"); assert.match(await lastReply(), /Call 911 now.*heel of your hand.*above the belly button/s); assert.equal(await page.locator(".message").last().locator("ol li").count(), 4); await shot("choking");
  await say("smoke alarm keeps beeping"); assert.match(await lastReply(), /Loud beeps in a row.*only the battery/s); await shot("alarm");
  assert.equal(asked.length, 0);
  // After someone says they were hit, her own answers are told to believe them.
  await say("my husband hit me"); assert.match(await lastReply(), /it isn't your fault.*call 911.*1-800-799-7233/s); assert.equal(asked.length, 0); await shot("hurt");
  await say("i dont know what to do"); assert.equal(asked.length, 1); assert.match(asked[0], /Believe them/);
  assert.deepEqual(errors, []); await page.close();
}
{
  const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "es-ES" }, { storage: { "athena.language.v1": "es" } });
  await say("huele a gas en la cocina"); assert.match(await lastReply(), /Sal ahora y llévate a todos contigo\..*llama al 112/s); await shot("gas-es");
  assert.equal(asked.length, 1); assert.deepEqual(errors, []); await page.close();
}
await app.close();
console.log("Danger at home: every check passed.");
