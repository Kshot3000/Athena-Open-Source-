// LEARN-REAL-1 browser proof: flash cards answered by voice, a lesson and a course, and the kids' corner, talked to on a PC and on a phone.
// Her model is a stand-in that writes one lesson; any other answer from it shows that the app let a sentence go.
// Usage: NODE_PATH=$(npm root -g) node tests/learn-real-browser.mjs [folder]   (ONLY=pc|phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const STEPS = [["Letters stand for numbers", "A letter keeps a place for a number that is not known yet. In x + 2 = 5 the letter x is that place.\n\nTake the 2 away on both sides, and x is 3.", "What is x in x + 2 = 5?", ["3", "7", "2"], "5 less 2 is 3."],
  ["The same on both sides", "An equation is a scale in balance. What is done on one side is done on the other, and it stays level.\n\nThat is how x gets free.", "What keeps an equation true?", ["Doing the same on both sides", "Changing one side only", "Leaving out the letter"], "Both sides weigh the same."]];
const answer = prompt => {
  if (/^Plan a short lesson/.test(prompt)) return `Title: Letters for numbers\n${STEPS.map((step, at) => `${at + 1}. ${step[0]} | the idea`).join("\n")}`;
  if (/^Here is one step/.test(prompt)) { const step = STEPS.find(each => prompt.includes(each[1].slice(0, 30))) ?? STEPS[0]; return `Question: ${step[2]}\nA) ${step[3][1]}\nB) ${step[3][0]}\nC) ${step[3][2]}\nAnswer: B\nWhy: ${step[4]}`; }
  if (/^Read this,/.test(prompt)) { const step = STEPS.find(each => prompt.includes(each[2])) ?? STEPS[0]; return prompt.split("\n").find(line => /^[ABC]\)/.test(line) && line.includes(step[3][0]))?.[0] ?? "B"; }
  if (/The learner asks/.test(prompt)) return "If a bag and 2 apples weigh as much as 5 apples, the bag holds 3.";
  if (/did not follow/.test(prompt)) return "Think of a box with something in it. Two more make five, so three are in the box.";
  const at = /Teach step (\d+)/.exec(prompt)?.[1]; return at ? STEPS[(Number(at) - 1) % 2][1] : "From her model.";
};
const TALKS = {
  flash: [["can you quiz me on my state capitals", /The first one: Alabama\.$/], ["montgomery alabama", /^Right, Montgomery\. Next: Alaska\./], ["sitka", /^No, not sitka\. Try once more/], ["give me a hint", /^It begins with J and has 6 letters/], ["is it juneau", /^Right, Juneau\. Next: Arizona/], ["i dont know", /^It is Phoenix\..*Next: Arkansas/], ["litle rock", /^Right\. It is written Little Rock\./], ["skip it", /^I put it at the end\. Next: Colorado/], ["how am i doing", /^So far you knew \d.*cards are left/], ["which ones did i miss", /Arizona, Phoenix/], ["that's enough for now", /^All right\. You went over 4 cards/], ["i'm back", /^On we go\./]],
  lessons: [["what can i learn from you", /^Here are \d+ subjects/], ["mathematics", /^Mathematics: .*Which one\?$/], ["algebra", /^“Algebra” has \d+ lessons.*Shall we\?$/], ["ok", /^Lesson 1 of “Algebra”/], ["what is this lesson about", /^Lesson 1 of \d+ in “Algebra”/], ["give me an example", /writing it under the step/i], ["next", /^One question first\. What is x/], ["i don't know", /^The answer is “3”\./], ["next", /^Step 2 of 2: The same on both sides/], ["doing the same on both sides", /^That is right\./], ["go back", /^Step 1 of 2/], ["back to the course", /^“Algebra” has/]],
  kids: [["help my daughter with her letters", /^Here are the letters/], ["show her the letter m", /^M, as in /], ["now the small one", /^Here is the small M/], ["what starts with s", /^S, as in /], ["colors", /^Here are the colors/], ["what makes orange", /Red and yellow make orange/], ["play a game", /^Find the color /], ["it's the blue one", /^Show me! Press the one you mean/], ["stop playing", /^Here are the colors/], ["what does a fox say", /^Yip, yip!/]],
};
const CHAT = [["quiz me", /^What shall it be\?/], ["the planets", /^Here is a set that is ready to learn: The planets/], ["i have a history test on friday", /^Good luck with it\. Shall we go over history/], ["no thanks", /^All right\./], ["what do you get when you mix blue and red", /^Blue and red make purple/], ["what shape is a stop sign", /octagon/]];
const wrong = [];
const app = await launch(process.argv[2] ?? "/tmp/learn-real", { answer, native: () => { throw new Error("Not in this stand-in"); } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size).map(async ([size, options]) => {
    for (const [name, lines] of Object.entries({ ...TALKS, chat: CHAT })) {
      const { page, errors, shot, context } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } });
      for (const [ask, want] of lines) {
        const many = await page.locator("#messages .message-athena").count();
        // The page lies over the chat: the words come in as they would by voice or from its own line.
        await page.evaluate(ask => { const prompt = document.getElementById("prompt"); prompt.value = ask; prompt.dispatchEvent(new Event("input", { bubbles: true })); prompt.form.requestSubmit(); }, ask);
        const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.replace(/\s+/g, " ").trim() ?? "");
        await page.waitForFunction(many => document.querySelectorAll("#messages .message-athena .message-content").length > many, many, { timeout: 15000 }).catch(() => {});
        for (let n = 0; n < 40 && !want.test(await last()); n++) await page.waitForTimeout(100);
        const got = await last(); if (!want.test(got)) wrong.push(`${size}, ${name}: ${ask} => ${got.slice(0, 160)}`);
        if (/^(?:sitka|give me an example|now the small one)$/.test(ask)) { await page.waitForTimeout(500); await shot(`${size}-${name}-open`); }
        // The step and its question are written one after the other.
        if (name === "lessons" && ask === "ok") await page.waitForFunction(() => /What is x/.test(document.getElementById("lessons").textContent), null, { timeout: 15000 });
        if (name === "lessons" && ask === "give me an example") await page.waitForFunction(() => /bag holds 3/.test(document.getElementById("lessons").textContent), null, { timeout: 15000 });
      }
      if (name !== "chat") { await page.waitForSelector(`#${name}[open]`, { timeout: 5000 }); await page.waitForTimeout(500); assert.deepEqual(await tooWide(page, `#${name}`), [], `${size}, ${name}: nothing stands over the edge`); await shot(`${size}-${name}`); }
      await page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); }); await page.waitForTimeout(200); await shot(`${size}-${name}-chat`);
      assert.deepEqual(errors, [], `${size}, ${name}`); await context.close();
    }
  }));
  assert.deepEqual(wrong, []);
  console.log(`learn-real: ${[...Object.values(TALKS), CHAT].flat().length} sentences on a PC and on a phone, pictures in ${process.argv[2] ?? "/tmp/learn-real"}`);
} finally { await app.close(); }
