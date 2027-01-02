// BRIEFING-TALK-1 browser proof, in the real page with a stand-in model: a briefing is set up, changed, paused and ended
// in plain words, "it" and "undo" work, and her model is never asked. PC and phone.
// Usage: NODE_PATH=$(npm root -g) [SHARP=1] node tests/briefing-talk-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/briefing-talk", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
// The page's own clock: a Monday, ten in the morning.
const init = () => {
  const Real = Date, shift = new Real(2026, 11, 28, 10, 0).getTime() - Real.now();
  globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(Real.now() + shift); } static now() { return Real.now() + shift; } };
};
const sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {};
async function run(label, options) {
  const got = await app.open({ ...options, ...sharp }, { init }), { page, errors, shot } = got;
  const next = async act => { const before = asked.length, seen = await page.locator("#messages .message-athena").count(); await act(); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, seen); assert.equal(asked.length, before, "she answers this without her model"); };
  const told = async (words, reply) => { await next(() => got.say(words)); assert.match(await got.lastReply(), reply, words); };
  const press = async (name, reply) => { await next(() => page.getByRole("button", { name, exact: true }).last().click()); assert.match(await got.lastReply(), reply, name); };
  const kept = async () => (await page.evaluate(() => JSON.parse(localStorage.getItem("athena.routines.v1") ?? "{}"))).routines ?? [], labels = async () => (await kept())[0].steps.map(step => step.label).join("|");

  await told("what's in my morning briefing", /^I give you no briefing by myself yet\./);
  await told("schedule a daily briefing for 7am", /^Every day at 7:00 am I will do this by myself: the weather, your calendar and the news\. The first time is tomorrow at 7:00 am\./);
  await told("move it to 7:30", /^All right, every day at 7:30 am:/);
  await told("add sports to my morning briefing", /^All right, every day at 7:30 am: the weather, your calendar, the news and the scores\./);
  await told("leave out the news", /: the weather, your calendar and the scores\./); await shot(`${label}-parts`);
  await told("undo", /^As it was: every day at 7:30 am, the weather, your calendar, the news and the scores\.$/); assert.equal(await labels(), "the weather|your calendar|the news|the scores");
  await got.say("replace the scores with a joke in my briefing and remind me tomorrow at 9 to call mom"); await page.waitForFunction(() => /the news and a joke\./.test([...document.querySelectorAll("#messages .message-athena")].at(-1).textContent)); assert.match(await page.evaluate(() => localStorage.getItem("athena.reminders.v1")), /call mom/); assert.equal(await labels(), "the weather|your calendar|the news|a joke");
  await told("no briefing on weekends", /^All right, every weekday at 7:30 am:/);
  await told("skip my briefing tomorrow", /^Not tomorrow: the weather, your calendar, the news and a joke\. The next time is on Wednesday at 7:30 am\.$/);
  await told("pause my briefing", /^Until when\?/); await press("For a week", /^Paused until Monday, January 4:/);
  await told("when is my briefing", /^Every weekday at 7:30 am: the weather, your calendar, the news and a joke\. Paused until Monday, January 4\. The next time is on Monday at 7:30 am\.$/); await shot(`${label}-paused`);
  // BRIEF-CARD-1: each of these is a card with a picture for every part, and none of its words leaves it.
  assert.ok(await page.locator(".brief-card").count() > 5); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".brief-card")].flatMap(card => { const edge = card.getBoundingClientRect(); return [...card.querySelectorAll(".brief-picture,.brief-step,.figure-most,.set-note")].map(node => [node, node.getBoundingClientRect()]).filter(([node, box]) => box.left < edge.left || box.right > edge.right + .5 || box.bottom > edge.bottom || node.scrollWidth > node.clientWidth + 1 || node.matches(".brief-step") && !getComputedStyle(node).getPropertyValue("--thing").includes("./assets/")).map(([node]) => node.textContent); })), []);
  await told("turn it back on", /^It comes again as before:/); assert.equal((await kept())[0].off, undefined);
  await told("make my briefing earlier", /^It comes every weekday at 7:30 am\. At what time do you want it\?$/); await told("7", /^All right, every weekday at 7:00 am:/);
  await got.say("move my briefing to 8 and leave out the joke"); await page.waitForFunction(() => /^All right, every weekday at 8:00 am: the weather, your calendar and the news\./.test([...document.querySelectorAll("#messages .message-athena .message-content")].at(-1).textContent.trim()));
  await told("move it to 7 and add a joke", /./); await page.waitForFunction(() => /at 7:00 am: the weather, your calendar, the news and a joke\./.test([...document.querySelectorAll("#messages .message-athena .message-content")].at(-1).textContent));
  assert.deepEqual(await tooWide(page, "#messages .message"), []);
  await told("stop my morning briefing", /^Cancelled\. I will no longer do this every weekday at 7:00 am:/); assert.equal((await kept()).length, 0);
  await press("Put it back", /^Put back/); assert.equal((await kept()).length, 1); await shot(`${label}-back`);
  // Theirs is the one she gives, not the one she would make up.
  await got.say("give me my morning briefing"); await page.waitForFunction(() => [...document.querySelectorAll("#messages .message-content")].some(node => /^Here is your routine: the weather, your calendar, the news and a joke\./.test(node.textContent.trim())));
  assert.deepEqual(errors, []); await page.close(); console.log(`${label}: set up, changed, undone, paused, back on, stopped, put back, given`);
}
await Promise.all([run("pc", { viewport: { width: 1396, height: 889 } }), run("phone", PHONE), run("small", { ...PHONE, viewport: { width: 320, height: 568 } })]);
await app.close();
