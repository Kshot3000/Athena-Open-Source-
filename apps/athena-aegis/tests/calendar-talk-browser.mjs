// CAL-TALK-1 browser proof, in the real page with a stand-in model: everyday questions about her owner's days are answered from
// the calendar, "busy" is never answered the wrong way round, and talk that only sounds alike still reaches her model.
// Usage: NODE_PATH=$(npm root -g) [SHARP=1] node tests/calendar-talk-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/calendar-talk", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "calendar_links") return [];
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
// The page's own clock: a Wednesday, half past eleven in the morning.
const init = () => {
  const Real = Date, began = Real.now(), base = new Real(2026, 11, 23, 11, 30).getTime();
  globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(base + Real.now() - began); } static now() { return base + Real.now() - began; } };
};
const sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {}, PC = { viewport: { width: 1396, height: 889 } };
/** One window with four things on her calendar, and how to talk in it. */
async function room(options, more) {
  const got = await app.open({ ...options, ...sharp }, { init, ...more }), { page } = got;
  const say = async (words, reply) => { const seen = await page.locator("#messages .message-athena").count(); await page.fill("#prompt", words); await page.click("#send-button:enabled"); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, seen); await page.waitForTimeout(120); assert.match(await got.lastReply(), reply, words); };
  const told = async (words, reply) => { const before = asked.length; await say(words, reply); assert.equal(asked.length, before, `${words}: without her model`); };
  const hers = async words => { const before = asked.length; await say(words, /Understood\./); assert.equal(asked.length, before + 1, words); };
  return { ...got, told, hers };
}
const FILL = [["add team meeting to my calendar today at 3pm", /Team meeting, today from 3 pm to 4 pm/], ["lunch with Mara tomorrow at noon", /Lunch with Mara, tomorrow/], ["dentist friday at 2pm", /Dentist, on Friday/], ["put dinner on my calendar for saturday at 7pm at Rosa's", /Dinner, on Saturday from 7 pm to 8 pm, at Rosa's/]];

{ // The window of a PC.
  const { page, errors, shot, told, hers } = await room(PC);
  // Nothing is on it yet: a sure question gets a plain answer, a loose one is hers.
  await hers("what's on friday"); await told("am I busy tonight?", /^No, you are free tonight\.$/); await told("what's on friday", /^Nothing is on your calendar on Friday\.$/); await told("and saturday?", /Nothing is on your calendar on Saturday\./); await hers("when is the dentist");
  for (const [words, reply] of FILL) await told(words, reply);
  await told("am I busy tonight?", /^No, you are free tonight\.$/); await told("am I busy today at 3", /^Yes\. Today at 3 pm you have Team meeting/);
  await told("when am I free this week", /You are free this week:[\s\S]*Today: until 3 pm and after 4 pm[\s\S]*Friday: until 2 pm and after 3 pm[\s\S]*Sunday: all day/); await shot("free");
  await told("when is the dentist", /^Dentist, on Friday from 2 pm to 3 pm\.$/); await told("how long until my meeting", /^3 hours and (?:30|29) minutes until Team meeting/); await told("where is my dinner on saturday", /^At Rosa's: Dinner, on Saturday/);
  await told("what's tomorrow look like", /You have one thing tomorrow:[\s\S]*12 pm to 1 pm: Lunch with Mara/); await told("did I put the haircut on my calendar", /^No, I can't find “haircut” on your calendar\.$/); await shot("asked");
  await told("what's on friday", /You have one thing on Friday/); await told("what's my first meeting tomorrow", /^Your first thing tomorrow is Lunch with Mara/); await told("what do I have after work", /^Nothing is on your calendar today after 5:30 pm\.$/);
  // A question about one thing does not end the talk about it: the calendar's own follow-ups still work.
  await told("add haircut to my calendar monday at 4", /Haircut, on Monday/); await told("cancel that", /[Tt]aken off|off your calendar|[Rr]emoved/);
  // These only sound like it.
  await told("how long is the flight to Denver", /which town you are in/);
  for (const words of ["make me a study schedule for this week", "what does a day in Rome look like"]) await hers(words);
  assert.deepEqual(errors, []); await page.close();
}
{ // Her brain is not running: the calendar answers all the same.
  const { page, errors, told } = await room(PC, { status: { state: "stopped" } });
  for (const [words, reply] of FILL.slice(1, 3)) await told(words, reply);
  await told("am I free after 3", /^Yes, you are free today after 3 pm\.$/); await told("when is the dentist", /^Dentist, on Friday/); await told("what's on friday", /You have one thing on Friday/);
  assert.deepEqual(errors, []); await page.close();
}
{ // On a phone the answer fits the width.
  const { page, errors, told, shot } = await room(PHONE);
  for (const [words, reply] of FILL) await told(words, reply);
  await told("when am I free this week", /Sunday: all day/); assert.deepEqual(await tooWide(page, "#messages .message, #messages li"), []); await shot("phone");
  assert.deepEqual(errors, []); await page.close();
}
await app.close(); console.log("Calendar talk: every check passed.");
