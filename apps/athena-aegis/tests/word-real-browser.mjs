// WORD-REAL-1 browser proof: words asked about in the chat and over the open Dictionary, on a PC and on a phone.
// Her model is a stand-in with one fixed answer: where it shows, the app let a sentence go.
// Usage: NODE_PATH=$(npm root -g) node tests/word-real-browser.mjs [folder]   (ONLY=pc|phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const TALKS = {
  page: [["open the dictionary", /Dictionary is open/], ["serene", /^serene, adjective: /], ["another word for it", /^Other words for serene/], ["the opposite", /unagitated|opposite/i], ["what about happy", /^happy, adjective/], ["go back", /^Back to serene\.$/], ["all meanings", /meanings/], ["hear it", /^Listen\.$/], ["save it", /My cards: serene/]],
  other: [["another word for boat", /^Other words for boat: ship, vessel/], ["what's another word for said", /stated, told, replied/], ["more", /^More words for said: claimed/], ["something shorter", /^Shorter words for said: told/], ["what about happy", /^Other words for happy: glad/], ["something fancier", /^Finer words for happy: overjoyed/], ["which one is best for a letter", /^From her model/], ["use it in a sentence", /a happy smile/]],
  right: [["is funner a word", /^Funner is said/], ["swam or swum", /swam stands by itself/], ["is it less or fewer", /^fewer is for what you can count/], ["i did good or i did well", /^good tells about/], ["is it gray or grey", /^Both are right/], ["how do you spell definitely", /^Definitely: D-E/], ["definately", /^Not quite\. You wrote “definately”/], ["spell it again", /^Definitely: D-E/], ["how many letters", /has 10 letters/], ["how do you spell massachusets", /^It is Massachusetts/], ["is there a double t", /^A double T: M-A-S-S/]],
  means: [["what does asap stand for", /as soon as possible/], ["what does once in a blue moon mean", /Very rarely/], ["what does the ball is in your court mean", /^The ball is in your court/], ["where does that saying come from", /Shall I look it up on the web\?$/], ["no thanks", /^All right\.$/], ["what does mitigate mean", /^mitigate, verb/], ["what's the noun", /^The noun is mitigation\.$/], ["is it a noun", /mitigation is a noun/], ["how do you pronounce siobhan", /^Siobhan is said shih-VAWN/], ["open it", /siobhan|From her model/i]],
  new: [["teach me a new word", /^Here is one: /], ["what does it mean", /, (?:noun|verb|adjective|adverb): ?/], ["another one", /^Here is one: /], ["save it", /The new card is in My cards/], ["what rhymes with time", /^Rhymes with time/], ["any two syllable ones", /^Two-syllable rhymes with time: sublime/], ["plural of mouse", /mice/], ["and goose", /geese/], ["good words that start with b", /^Good words about a person that start with B: balanced/], ["more", /From her model|More good words/]],
};
const wrong = [], folder = process.argv[2] ?? "/tmp/word-real";
const app = await launch(folder, { answer: () => "From her model.", native: () => { throw new Error("Not in this stand-in"); } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size).map(async ([size, options]) => {
    for (const [name, lines] of Object.entries(TALKS)) {
      const { page, errors, shot, context } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } });
      for (const [ask, want] of lines) {
        const many = await page.locator("#messages .message-athena").count();
        // The page lies over the chat: the words come in as they would by voice.
        await page.evaluate(ask => { const prompt = document.getElementById("prompt"); prompt.value = ask; prompt.dispatchEvent(new Event("input", { bubbles: true })); prompt.form.requestSubmit(); }, ask);
        const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.replace(/\s+/g, " ").trim() ?? "");
        await page.waitForFunction(many => document.querySelectorAll("#messages .message-athena .message-content").length > many, many, { timeout: 15000 }).catch(() => {});
        for (let n = 0; n < 40 && !want.test(await last()); n++) await page.waitForTimeout(100);
        const got = await last(); if (!want.test(got)) wrong.push(`${size}, ${name}: ${ask} => ${got.slice(0, 160)}`);
      }
      if (name === "page") { await page.waitForTimeout(500); await shot(`${size}-page-open`); if (await page.locator("#words[open]").count()) assert.deepEqual(await tooWide(page, "#words"), [], `${size}: nothing stands over the edge`); else wrong.push(`${size}: the Dictionary was closed`); }
      await page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); }); await page.waitForTimeout(200); await shot(`${size}-${name}-chat`);
      assert.deepEqual(errors, [], `${size}, ${name}`); await context.close();
    }
  }));
  assert.deepEqual(wrong, []);
  console.log(`word-real: ${Object.values(TALKS).flat().length} sentences on a PC and on a phone, pictures in ${folder}`);
} finally { await app.close(); }
