// FAMILY-USE-3 browser proof: two days before Christmas. The turkey, the dog and
// the recipe for two without her model; a reminder from the date in her answer;
// and what goes along to the model when something broke or somebody is sad.
// Usage: NODE_PATH=$(npm root -g) node tests/family-use-3-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const RECIPE = "Here is a classic lasagna for 6.\n\n**Ingredients:**\n- 1½ lbs ground beef\n- 3 cups marinara sauce\n- 2 cups ricotta cheese\n- 12 lasagna noodles\n\n**Instructions:**\n1. Preheat the oven to 375°F.\n2. Bake it for 45 minutes.";
const next = new Date(); next.setDate(next.getDate() + 20); const day = next.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
const asked = [], app = await launch(process.argv[2] ?? "/tmp/family-use-3", { native: command => /^calendar_(?:links|events)$/.test(command) ? [] : null, answer: prompt => { asked.push(prompt); return /lasagna/i.test(prompt) ? RECIPE : /form/i.test(prompt) ? `The form must be returned by **${day}**. There is a deposit of $50.` : "1. Turn the valve behind the toilet clockwise."; } });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
const kept = name => page.evaluate(name => JSON.parse(Object.entries(localStorage).find(([key]) => key.includes(name))?.[1] ?? "null"), name);
const told = async words => { for (let tries = 80; tries--; await page.waitForTimeout(100)) if (words.test(await lastReply())) return; assert.match(await lastReply(), words); };

await say("we eat at 5 how long does a 14 pound turkey take and when do i put it in"); await told(/put it in at 12:15 PM[\s\S]*3¾ to 4¼ hours/); await shot("turkey");
await say("can dogs eat grapes"); await told(/^No\. Grapes and raisins/); await shot("grapes");
await say("their there or theyre going to the park"); await told(/It is they're/);
await say("the power is out what should i do with the food"); await told(/After 4 hours, throw out meat/); await shot("power");
assert.equal(asked.length, 0, "nothing so far needed her model");

await say("lasagna recipe for 6"); await told(/1½ lbs ground beef/);
await say("make that for 2 people"); await told(/a third of the amounts:[\s\S]*1\/2 lbs ground beef[\s\S]*1 cup marinara sauce[\s\S]*2\/3 cup ricotta/); await shot("for-two");
await say("what about for 12 people"); await told(/For 12 people instead of 6, that is twice the amounts:[\s\S]*3 lbs ground beef/); assert.equal(asked.length, 1, "the app multiplied it");

await say("what does the form say"); await told(/must be returned by/);
await say("remind me 2 days before its due"); await told(/at 9:00 am: the form must be returned by/); await shot("before-due");
const due = new Date((await kept("reminders")).reminders[0].due); next.setDate(next.getDate() - 2); assert.equal(due.toDateString(), next.toDateString()); assert.equal(due.getHours(), 9);

// Since CRISES-1 an overflowing toilet is answered at once, without her model. A running one still goes to her with the help line.
const sent = asked.length; await say("the toilet is overflowing"); await told(/Turn the small valve on the wall/); assert.equal(asked.length, sent, "no time is lost on her model");
await say("the toilet keeps running"); await told(/Turn the valve/); assert.match(asked.at(-1), /^the toilet keeps running\n\n\(Help at once[\s\S]*flapper/);
assert.doesNotMatch(await page.locator("#messages").textContent(), /Help at once/, "the line is for the model only");
// HARD-DAY-1: her prompt knows how she talks, so no line is added.
await say("i had a fight with my husband"); await page.waitForTimeout(600); assert.equal(asked.at(-1), "i had a fight with my husband"); assert.equal(await page.locator("dialog[open]").count(), 0, "nobody is asked to search the web");
await say("card for my grandpa, hes 80 and loves fishing"); await page.waitForTimeout(600); assert.match(asked.at(-1), /words inside a card/);
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Family use, third round: every check passed.");
