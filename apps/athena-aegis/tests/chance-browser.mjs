// CHANCE-1 browser proof: a draw is made by the app, never by the model.
// Usage: NODE_PATH=$(npm root -g) node tests/chance-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/chance", { answer: words => `You asked: ${words}` });
await Promise.all([["desktop", DESKTOP], ["phone", PHONE]].map(async ([label, options]) => {
  const { page, errors, calls, shot, say, lastReply } = await app.open(options);
  const settle = () => page.waitForTimeout(900), asked = () => calls.filter(([command]) => /^qwen_chat/.test(command)).length;
  await shot(`${label}-home`);
  const ask = async (words, want) => { await say(words); await settle(); assert.match(await lastReply(), want, words); };
  await ask("roll two dice", /^You rolled [1-6] and [1-6]\. That is \d+ in all\.$/);
  await ask("roll again", /^You rolled [1-6] and [1-6]\. That is \d+ in all\.$/);
  await ask("split Sam, Ann, Joe and Bo into two teams", /^Team 1: \w+ and \w+\. Team 2: \w+ and \w+\.$/);
  await ask("who goes first, me or Ann?", /^(?:You|Ann)\. Picked at random from 2 choices\.$/);
  assert.match(await page.textContent("#messages"), /Picked by chance · on this device/);
  await ask("what day of the week was July 4 1976", /^Sunday, July 4, 1976\.$/);
  await ask("how many hours between 9am and 5:30pm", /^8 hours and 30 minutes\.$/);
  await shot(`${label}-answers`);
  assert.equal(asked(), 0, "the model was never asked");
  // Advice still goes to her.
  await ask("should I have pizza or tacos", /^You asked: should I have pizza or tacos$/);
  assert.ok(asked() > 0);
  assert.deepEqual(errors, []); console.log(`${label}: drawn by the app, advice left to her`);
}));
await app.close(); console.log("Chance: every check passed.");
