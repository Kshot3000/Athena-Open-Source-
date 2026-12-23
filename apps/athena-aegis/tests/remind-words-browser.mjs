// REMIND-WORDS-1 and EVERYDAY-TIMES-1 browser proof, in the real page with a stand-in model: the other
// everyday ways to ask for a reminder set one, her model is not asked, and talk that only sounds alike still goes to her.
// Usage: NODE_PATH=$(npm root -g) node tests/remind-words-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";
const asked = [], sent = [];
const app = await launch(process.argv[2] ?? "/tmp/remind-words", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") { sent.push(args.notices); return { scheduled: args.notices.length, permission: "granted", whenClosed: true }; }
  throw new Error("Not in this stand-in");
} });
// The page's own clock: a Wednesday, half past eleven in the morning.
const { page, errors, shot, say, lastReply } = await app.open(DESKTOP, { init: () => {
  const Real = Date, began = Real.now(), base = new Real(2026, 11, 23, 11, 30).getTime();
  globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(base + Real.now() - began); } static now() { return base + Real.now() - began; } };
} });
await page.waitForTimeout(400);
const told = async (said, reply) => { const before = asked.length; await say(said); await page.waitForTimeout(500); assert.match(await lastReply(), reply, said); assert.equal(asked.length, before, `${said}: her model is not asked`); };
const hers = async said => { const before = asked.length; await say(said); await page.waitForTimeout(600); assert.equal(asked.length, before + 1, `${said}: this one goes to her model`); assert.equal(await lastReply(), "Understood.", said); };
// Asked for by its name, and with other words for "remind me".
await told("reminder: dentist friday 2pm", /^I will remind you Friday 25 December at 2:00 pm: dentist\./);
assert.equal(sent.at(-1).at(-1).text, "dentist");
await told("set a reminder for 5pm: pick up kids", /today at 5:00 pm: pick up kids\./);
await told("ping me at 4 about the call", /today at 4:00 pm: the call\./);
await told("tell me in 20 minutes to check the oven", /today at 11:50 am: check the oven\./);
await told("I have to call the bank at 3, don't let me forget", /today at 3:00 pm: call the bank\./); await shot("asked");
// Moments of the day, and roughly said.
await told("remind me after lunch to call mom", /today at 1:00 pm: call mom\./);
await told("remind me before bed to lock the door", /today at 9:00 pm: lock the door\./);
await told("remind me this weekend to mow the lawn", /Saturday 26 December at 9:00 am: mow the lawn\./);
await told("remind me to stretch at around 5ish", /today at 5:00 pm: stretch\./);
await told("alarm 7am", /tomorrow at 7:00 am: your alarm\./);
// She has only the clock, and says so under the Ask bar; the words stay in the box to be changed.
{ const before = asked.length; await say("remind me when I get home to feed the cat"); await page.waitForTimeout(500);
  assert.match(await page.textContent("#composer-hint"), /^I cannot tell when that happens: I only go by the clock\. Tell me when/); assert.equal(await page.inputValue("#prompt"), "remind me when I get home to feed the cat"); assert.equal(asked.length, before); await shot("when");
  await page.fill("#prompt", ""); }
// What she holds now, in her own list, in the order they come due.
await told("what are my reminders", /I hold 10 reminders[\s\S]*11:50 am: check the oven[\s\S]*1:00 pm: call mom[\s\S]*3:00 pm: call the bank[\s\S]*4:00 pm: the call[\s\S]*5:00 pm: pick up kids[\s\S]*9:00 pm: lock the door[\s\S]*tomorrow at 7:00 am: your alarm[\s\S]*Friday 25 December at 2:00 pm: dentist[\s\S]*Saturday 26 December at 9:00 am: mow the lawn/);
await shot("list");
// A reminder that comes back, with a moment for its time.
await told("remind me every day after lunch to stretch", /^Every day at 1:00 pm I will remind you: stretch\./);
// Beside something else: the reminder first, the rest to her.
{ const before = asked.length; await say("what's the weather like on Mars and remind me after work to buy milk"); await page.waitForTimeout(1200);
  assert.match(await page.textContent("#messages"), /today at 5:30 pm: buy milk\./); assert.equal(asked.length, before + 1); assert.match(asked.at(-1), /weather like on Mars/); assert.doesNotMatch(asked.at(-1), /buy milk/); }
// Talk that only sounds alike is hers to answer.
await hers("tell me about the meeting at 5");
await hers("remind me who wrote Hamlet");
await hers("reminder emails are annoying");
await hers("what should I eat after lunch");
assert.deepEqual(errors, []);
await app.close(); console.log("Remind words: every check passed.");
