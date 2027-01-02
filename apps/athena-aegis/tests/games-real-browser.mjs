// GAMES-REAL-1 browser proof: chess, sudoku, solitaire, crossword, word game, jigsaw, wheel, scores, coins and dice, talked to on a PC and on a phone.
// Her model is a stand-in, so an answer from it shows that the app let a sentence go.
// Usage: NODE_PATH=$(npm root -g) node tests/games-real-browser.mjs [folder]   (ONLY=pc|phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const MODEL = /From her model/;
const TALKS = {
  chess: [["can we play chess but easy", /^I play gently now.*The board is set/], ["you go first", /You have the black pieces/], ["how does the knight move", /^The knight moves in an L/], ["what should i do here", /^Try your /], ["who is winning", /^It is even|^You are|^I am/], ["why did you move that", /^I moved my /], ["take that back", /^I took it back/], ["flip the board", /^I turned the board around/], ["chess puzzle", /puzzle from a real game/], ["i dont get it", /\w/], ["show me the answer", /^Watch the board/]],
  sudoku: [["sudoku please", /^Here is a sudoku/], ["what's in row 5 column 5", /row 5, column 5|there already/], ["notes on", /^Notes are on/], ["turn that off", /^Notes are off/], ["check it", /haven't written|right so far|not right/], ["fill in the rest", /^I filled in the rest/], ["another one", /^Here is a new one/]],
  solitaire: [["play solitaire", /game of solitaire/], ["how many cards are left in the pack", /^24 cards/], ["draw a card", /^That is the \w+ of/], ["give me a hint", /^(?:Put|Bring) the .* Say “do it”|pack/], ["do it", /^Done\./], ["change it to three cards", /^Now you draw three/]],
  crossword: [["crossword please", /^Here is a crossword/], ["read me a clue", /^\d+ (?:across|down), \d+ letters: /], ["a big one", /^Here is a large crossword/], ["solve it", /^That is the whole solution/]],
  guess: [["lets play wordle", /word in mind/], ["crane", /^CRANE: |^Yes! CRANE/], ["what letters are left", /^Not tried yet/], ["what do the colors mean", /^Gold:/], ["just tell me the word", /^The word is /]],
  jigsaw: [["do a jigsaw puzzle", /^Choose a picture/], ["balloons", /^Balloons, in \d+ pieces/], ["make it 24", /24 pieces/], ["how many pieces are left", /still to place/], ["put one in for me", /^I put one in its place/]],
  wheel: [["spin the wheel", /^Here is the wheel/], ["add pizza, tacos and sushi", /on the wheel now/], ["spin it", /^The wheel stopped at /], ["take out the one that won", /^It is off the wheel/], ["is it fair", /same chance/]],
  scores: [["keep score for me", /Who is playing/], ["its me and sarah", /^I am keeping score/], ["i got 10 points", /^You have 10 now/], ["sarah won that round with 15", /^Sarah has 15/], ["take 5 off mine", /^You have 5 now/], ["tom got 7", /Shall I add Tom with 7/], ["yes", /Tom 7/], ["who's winning", /^Sarah leads/]],
};
const CHAT = [["heads or tails", /^(?:Heads|Tails)\.$/], ["best of three", /^That is|That is \d/], ["who won", /^(?:Heads|Tails), \d to \d/], ["roll two dice", /in all/], ["what's the total", /^\d+\.$/], ["pick a name from this list Anna, Ben, Cara and Dan", /from 4 choices/], ["not that one", /from 3 choices/], ["make two teams", /^Team 1: /], ["we're playing uno with mom and dad", /Shall I keep the score\?$/], ["no thanks", /^All right\.$/], ["im bored lets play something", /Just say which one/]];
const wrong = [];
const app = await launch(process.argv[2] ?? "/tmp/games-real", { answer: () => "From her model.", native: () => { throw new Error("Not in this stand-in"); } });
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
        const got = await last(); if (!want.test(got) || MODEL.test(got)) wrong.push(`${size}, ${name}: ${ask} => ${got.slice(0, 160)}`); assert.equal(await page.evaluate(() => [...document.querySelectorAll("#messages .message-user .message-content, #messages .message-owner .message-content")].at(-1)?.textContent.trim() ?? ""), ask, "the owner's words stand there as they were said"); await page.waitForTimeout(name === "chess" ? 700 : 60);
      }
      if (name !== "chat") { await page.waitForSelector(`#${name}[open]`, { timeout: 5000 }); await page.waitForTimeout(500); assert.deepEqual(await tooWide(page, `#${name}`), [], `${size}, ${name}: nothing stands over the edge`); await shot(`${size}-${name}`); }
      await page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); }); await page.waitForTimeout(200); await shot(`${size}-${name}-chat`);
      assert.deepEqual(errors, [], `${size}, ${name}`); await context.close();
    }
  }));
  assert.deepEqual(wrong, []);
  console.log(`games-real: ${[...Object.values(TALKS), CHAT].flat().length} sentences on a PC and on a phone, pictures in ${process.argv[2] ?? "/tmp/games-real"}`);
} finally { await app.close(); }
