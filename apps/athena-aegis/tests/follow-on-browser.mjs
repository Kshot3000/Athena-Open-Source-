// FOLLOW-ON-1 browser proof: whole conversations with the timers, reminders,
// notes and the calendar, where every second sentence leans on the one before.
// The stand-in model must never be asked.
// Usage: NODE_PATH=$(npm root -g) node tests/follow-on-browser.mjs [folder]
// ONLY=pc,phone does one of them.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const TALKS = {
  timers: [["set a timer for 12 minutes", /^Your timer is set: 12 minutes/], ["set another one for 20 minutes for the rice", /^Your rice timer is set: 20 minutes/], ["and 5 minutes for the sauce", /^Your sauce timer is set: 5 minutes/], ["how long on the rice", /^Your rice timer has 20 minutes left\./],
    ["add 2 minutes to the sauce", /^Your sauce timer now goes off/], ["cancel both", /^There are 3: /], ["cancel the first one", "Cancelled: your timer."], ["cancel both", /^There is only|^Nothing|^Cancelled both/]],
  reminders: [["remind me to take the chicken out of the freezer", /^When should I/], ["on friday at 4pm", /at 4:00 pm: take the chicken/], ["also remind me to preheat the oven an hour later", /at 5:00 pm: preheat the oven\./], ["what day is that", /at 5:00 pm: preheat the oven\.$/], ["cancel both", /^Cancelled both:/], ["put them back", "Put back, both."]],
  notes: [["remember that the wifi password at the cabin is bluebird42", /^I will remember that/], ["what's the wifi password at the cabin", /^The wifi password at the cabin is bluebird42\. You told me that today/], ["actually it's bluebird43", /^Changed\. The note now says: “The wifi password at the cabin is bluebird43\.”/], ["forget the cabin password", /^Forgotten\. The wifi password/]],
  calendar: [["I have a dentist appointment next Tuesday at 2:30", /^I put it on your calendar: Dentist appointment/], ["what do I have next Tuesday", /^You have one thing/], ["add the address 12 Main Street", /2:30 pm to 3:30 pm, at 12 Main Street\.$/], ["am I free next Tuesday at 3", /^No\./], ["push it back an hour", /from 3:30 pm to 4:30 pm/], ["invite Tom too", /^Changed\..*Dentist appointment with Tom.*Telling Tom is still up to you\.$/], ["cancel it", /^It is off your calendar/]],
};
const app = await launch(process.argv[2] ?? "/tmp/follow-on", { answer: () => "ASKED HER MODEL" });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size)).flatMap(([size, options]) => Object.entries(TALKS).filter(([name]) => size === "pc" || name === "timers").map(async ([name, talk]) => {
    const { context, errors, say, lastReply, shot, page } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" });
    for (const [words, want] of talk) {
      const count = await page.locator("#messages .message").count(); await say(words);
      await page.waitForFunction(count => document.querySelectorAll("#messages .message").length > count + 1 && !/^One moment/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent), count);
      const got = (await lastReply()).trim(); if (typeof want === "string") assert.equal(got, want, words); else assert.match(got, want, words);
    }
    await shot(`${size}-${name}`); assert.deepEqual(errors, []); await context.close();
  })));
  console.log(`Follow-on: passes, pictures in ${app.out}`);
} finally { await app.close(); }
