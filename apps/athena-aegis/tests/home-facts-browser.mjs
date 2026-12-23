// HOME-FACTS-1, FAMILY-HELP-1 and CARE-HOME-2 browser proof: the app answers for
// bleach, stains, a workout and a packing list, gives the number first to
// someone who is hurt or followed, and sends its facts along with a family worry.
// Usage: NODE_PATH=$(npm root -g) node tests/home-facts-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/home-facts", { answer: prompt => { asked.push(prompt); return "That is hard. Start with one calm talk today."; } });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
await say("can i mix bleach and vinegar"); assert.match(await lastReply(), /No, never\.[^]*chlorine gas[^]*1-800-222-1222/);
await say("how do i get red wine out of a white shirt"); assert.match(await lastReply(), /Blot it, don't rub/); await shot("stain");
await say("how long do cookies stay fresh"); assert.match(await lastReply(), /2 to 3 weeks/);
await say("whats a good workout with no equipment 20 min"); assert.match(await lastReply(), /Warm up[^]*Stretch/); assert.equal(await page.locator(".message").last().locator("table tbody tr").count(), 7); await shot("workout");
await say("what should i pack for a weekend in the mountains with snow"); assert.match(await lastReply(), /For a weekend, 3 days[^]*waterproof boots/); await shot("packing");
assert.equal(asked.length, 0);
await say("my dad is 72 and wont stop driving what do i do"); assert.match(asked.at(-1), /ride along once and note what you see/); assert.equal(await page.getByText("ride along once").count(), 0); await shot("family");
const before = asked.length;
// CRISES-1: the newest table, the first line before anything else.
for (const [text, words, name] of [["my brakes arent working!!", /Driving right now\?[^]*Foot off the gas/, "brakes"], ["my teenager is drunk", /slow breathing[^]*No coffee, no cold shower/, "drunk"], ["my kids school is on lockdown", /Don't drive there/, "lockdown"], ["my baby wont stop crying and im losing it", /Put your child down somewhere safe[^]*988/, "worn"]]) {
  await say(text); assert.match(await lastReply(), words); await shot(name);
}
// After the answer to a worn-out parent, the next words come from the app as well.
await say("ok hes in the crib"); assert.match(await lastReply(), /^Good\. That was the right thing to do[^]*every 5 to 10 minutes/); await shot("rest");
// KITCHEN-HELP-1, HOLIDAY-TROUBLE-1, FAMILY-EVENING-1, FAMILY-PEACE-1: the holidays, hurried.
for (const [text, words, name] of [["gravys all lumpy", /fine sieve/, "gravy"], ["oven broke on christmas eve", /never a whole bird/, "oven"], ["my kids wont stop fighting", /No judge/, "peace"], ["christmas trivia for the kids", /Christmas quiz, for the children/, "quiz"], ["answers", /^1\. |Say "more Christmas trivia"/, "answers"]]) {
  await say(text); assert.match(await lastReply(), words); await shot(name);
}
assert.equal(await page.locator(".message").last().locator("ol li").count(), 10);
// CHRISTMAS-MORNING-1: new things, dinners with one shopping list, a card, the days until New Year.
for (const [text, words, name] of [["set up ipad for my 6 year old", /Screen Time/, "ipad"], ["plan a week of dinners", /Shopping list for 4 people/, "dinners"], ["for 6 people", /Shopping list for 6 people/, "dinners-six"], ["put all of that on my shopping list", /shopping list/i, "shopping"], ["write a card for my moms 70th", /happy 70th birthday/, "card"], ["make it funny", /70/, "card-funny"], ["whats a good side w ham", /With a ham/, "side"], ["im lonely this christmas", /I'm here/, "alone"], ["half the lights in my house are out", /main breaker/, "lights"]]) {
  await say(text); assert.match(await lastReply(), words, text); await shot(name);
}
// WITHOUT-EGGS-1: the app answers, and what it heard about the child is still offered for her memory.
await say("my son Max is allergic to eggs, what can I bake for his party?"); assert.match(await lastReply(), /A chocolate cake with no egg in it at all[^]*Read every label/);
assert.equal(await page.locator(".memory-proposal[data-state=open] .memory-proposal-note").last().textContent(), "My son Max is allergic to eggs."); await shot("eggs");
await say("my husband is choking"); assert.equal(await page.locator(".message").nth(-2).locator(".memory-proposal").count(), 0, "nothing is offered under an emergency");
for (const [text, words, name] of [["someone is following me", /Call 911 now[^]*Don't go home/, "followed"], ["my husband hits me what do i do", /it isn't your fault[^]*1-800-799-7233/, "hurt"], ["my daughter says her uncle touched her what do i do", /I believe you, it is not your fault[^]*1-800-422-4453/, "child"]]) {
  await say(text); assert.match(await lastReply(), words); await shot(name);
}
assert.equal(asked.length, before, "the first words come from the app");
await say("she is with me now, what next"); assert.match(asked.at(-1), /Believe the child\. Never doubt it/);
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("At home and in the family: every check passed.");
