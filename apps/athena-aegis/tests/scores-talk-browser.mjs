// SCORE-TALK-1 browser proof: a whole game by saying it in the real chat, past
// everything that listens before the score keeper, and what the page shows then.
// Usage: NODE_PATH=$(npm root -g) node tests/scores-talk-browser.mjs [folder]
// ONLY=pc,phone does one of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/scores-talk"), app = await launch(folder);
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" });
    const press = part => options.isMobile ? page.tap(`#scores [data-sc=${part}]`) : page.click(`#scores [data-sc=${part}]`), closed = () => page.waitForSelector("#scores", { state: "hidden" });
    const reply = async (words, want) => { await say(words); await page.waitForFunction(want => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.trim() === want, want, { timeout: 5000 }).catch(async () => assert.equal((await lastReply()).trim(), want, words)); };
    await say("we're playing cards, keep score for Anna, Ben and me, first to 100"); await page.waitForSelector("#scores[open]"); assert.equal(await page.textContent("#scores [data-sc=said]"), "First to 100 wins."); await shot(`${size}-goal`); await press("close"); await closed();
    for (const [words, want] of [["Anna 12, Ben 5", "The score: Anna 12, Ben 5, Me 0."], ["undo that", "Taken back. The score: Anna 0, Ben 0, Me 0."], ["everyone gets 10", "The score: Anna 10, Ben 10, Me 10."], ["Ana gets 12", "Anna has 22 now and leads."], ["no, 15", "Changed. The score: Anna 25, Ben 10, Me 10."], ["that was for Ben", "Changed. The score: Ben 25, Anna 10, Me 10."], ["Carl is playing too", "The score: Ben 25, Anna 10, Me 10, Carl 0."], ["how far behind am I?", "You are 15 behind Ben."], ["Ben left", "Ben is out of the game. The score: Anna 10, Me 10, Carl 0."], ["undo that", "Taken back. The score: Ben 25, Anna 10, Me 10, Carl 0."], ["Carl 7", "Carl has 7 now. Ben leads with 25."], ["make it 9", "Changed. The score: Ben 25, Anna 10, Me 10, Carl 9."], ["take that back", "Taken back. The score of Carl: 0."], ["remove Carl", "Carl is out of the game. The score: Ben 25, Anna 10, Me 10."], ["set Anna's score to 90", "Anna has 90 now and leads."], ["how much does Anna need to win", "Anna needs 10 more to reach 100."], ["Zoe gets 5", "Zoe is not in this game yet. Say it like this: add Zoe to the game."], ["Anna gets 11", "Anna has 101 now and leads. Anna has reached 100. Say “game over” when you are done."]]) await reply(words, want);
    assert.equal(await page.evaluate(() => document.querySelector("#scores").open), false); await shot(`${size}-chat`);
    await say("Anna won"); await page.waitForSelector("#scores[open]"); assert.equal(await page.textContent("#scores [data-sc=winner]"), "Anna wins!"); await press("close"); await closed(); await say("new game"); await page.waitForSelector("#scores[open]"); assert.equal(await page.textContent("#scores [data-sc=said]"), "First to 100 wins."); await press("close"); await closed();
    // After something else was said, such words are not about the game any more.
    await say("flip a coin"); const before = await page.evaluate(() => localStorage.getItem("athena.scores.v1")); await say("undo that"); assert.equal(await page.evaluate(() => localStorage.getItem("athena.scores.v1")), before);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Score talk: passes, pictures in ${folder}`);
} finally { await app.close(); }
