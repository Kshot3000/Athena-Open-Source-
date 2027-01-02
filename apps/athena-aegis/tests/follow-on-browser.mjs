// FOLLOW-ON-1 browser proof: whole conversations with the timers, reminders,
// notes, the calendar, plain figures, invoices, bills, flash cards and cooking, where every second sentence leans on the one before.
// The stand-in model writes the recipe and must never be asked anything else. A page she opened is closed before the next sentence.
// Usage: NODE_PATH=$(npm root -g) node tests/follow-on-browser.mjs [folder]
// ONLY=pc or phone does one of them, TALK=cook,bills only these conversations.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const TALKS = {
  sky: [["is Jupiter up", /Jupiter/], ["when does it set", /^Jupiter sets/], ["what about Mars", /Mars/]],
  body: [["show me the heart", /^Heart/], ["what does it do", /^Heart: /], ["and the lungs", /^Lungs/]],
  wallcal: [["make a wall calendar for 2027", /^Here is your calendar for 2027/], ["start on Monday", "The weeks start on Monday now."], ["only January", /^Here is January 2027/]],
  solitaire: [["let's play solitaire", /^Here is a game/], ["undo", "There is nothing to take back yet."], ["give me a hint", /./], ["new game", "Here is a new game."]],
  crossword: [["let's do a crossword", /^Here is a crossword/], ["make it easier", /^Here is a small crossword/], ["give me a hint", "There is a letter for you."], ["a new one", /./]],
  guess: [["let's play guess the word", /^I have a word/], ["I give up", /^The word is [A-Z]{5}\.$/], ["again", "Here is another word."], ["is it crane", /^CRANE: |^Yes! CRANE/]],
  jigsaw: [["let's do a jigsaw puzzle", /^Choose a picture/], ["more pieces", /^\d+ pieces\./]],
  songbook: [["show me the sheet music for twinkle twinkle", /^Here is Twinkle/], ["slower", "Slower."], ["a bit higher", "One step higher."], ["play it", "Here it is."], ["stop", /^Stopped\.$|^It isn't playing/]],
  draw: [["open the whiteboard", /^The whiteboard is open/], ["undo", "There is nothing to take back yet."], ["zoom in", "Larger."]],
  recorder: [["record my voice", /^I.m recording/, 3000], ["play it back", /./], ["save it", /./]],
  prompter: [["open the teleprompter", /^Here is the teleprompter/], ["slower", "Slower."], ["bigger text", "Put your words there first."]],
  tuner: [["tune my guitar", /^Play one string/], ["now the low E", /^Just play it/], ["it's a ukulele", /^Play one string/], ["stop", /^(?:I stopped listening|Stopped)\.$/]],
  words: [["what does ephemeral mean", /^ephemeral/], ["give me a synonym", /^Other words for ephemeral/], ["and gregarious", /^Other words for gregarious/], ["how do you pronounce it", /^gregarious is said/]],
  metronome: [["start a metronome at 90", /90 beats a minute/], ["faster", /100 beats a minute/], ["3 4 time", /100 beats a minute/], ["stop it", /^(?:Stopped|The metronome isn.t running)\.$/]],
  beats: [["make a beat", /^Here is your beat/], ["make it 120", /120 beats a minute/], ["add a clap", "The clap is in."], ["stop", "Stopped."]],
  sudoku: [["let's play sudoku", /^Here is a sudoku/], ["make it harder", /^Here is a medium sudoku/], ["give me a hint", /^Look at/], ["a new one", "Here is a new one."]],
  graph: [["graph y = x^2", /^Here is y = x²/], ["and y = 2x + 1", "Here are y = x² and y = 2x + 1."], ["where do they cross", /meet at \(−0\.41, 0\.17\) and \(2\.41, 5\.83\)/], ["zoom out", "It shows more now."], ["what is y when x is 3", /x² is 9\. .*2x \+ 1 is 7/]],
  solar: [["show me Saturn", /^This is Saturn/], ["how big is it", /^Saturn is 116,464 km across/], ["what about Jupiter", /^This is Jupiter/], ["how many moons does it have", "Jupiter has more than 100 moons."]],
  molecule: [["show me a water molecule", /^Water/], ["what is it made of", "One molecule of water has 3 atoms: 2 hydrogen and 1 oxygen."], ["and caffeine", /^Caffeine/]],
  book: [["read me Alice in Wonderland", /I'll read it to you/], ["next chapter", /^Here is “II: The Pool of Tears” of “Alice/], ["read it to me", /I'll read it to you/]],
  qr: [["make a QR code for my wifi, network Home password sunny123", /^Here is the code for your wifi/], ["change the password to rainy456!", /^Here is the code for your wifi/], ["make one for my website example.com", /^Here is your code/]],
  greeting: [["make a birthday card for my sister Emma", /^Here is your card/], ["change the message to have a wonderful day!", "Inside it says now: “Have a wonderful day!”"], ["make it blue", /Moon and stars/], ["make it funny", /^It says now: “Emma/], ["sign it from Kim", "It is signed: Kim."], ["print it", /^I'm making a page of it to print/]],
  poster: [["make a poster for our garage sale on Saturday at 9", /^Here it is/], ["add the address 12 Main Street", "It says now: 12 Main Street."], ["change saturday to sunday", "It says Sunday now."], ["make it green", /Leaf green/], ["add that we have toys and books", "It says now: Toys and books."], ["make the title bigger", "It is bigger now."]],
  wheel: [["spin a wheel with pizza, tacos, burgers", /^The wheel/], ["again", /^The wheel/], ["take out tacos", "It is off the wheel now."], ["add sushi", "It is on the wheel now."], ["take out soup", /is not on the wheel\.$/]],
  password: [["make me a strong password", /^Here is a strong password/], ["longer", /^Here is a longer one, with \d+ (?:words|letters|characters)/], ["without symbols", /^Here is one of 20 characters, letters and numbers only/], ["copy it", /^The page was closed, and it forgot that password/], ["another one", /^Here is another one/]],
  far: [["how far is it from Chicago to Milwaukee", /^Chicago to Milwaukee is about 85 miles/], ["and to Detroit", /^Chicago to Detroit is about 240 miles/], ["how long would that take by car", /4 to 5 hours/], ["what time would I get there if I leave at 3", /^If you leave Chicago at 3:00 PM, you would be in Detroit between/], ["and by plane", /in the air/]],
  score: [["keep score for Anna and Ben", /^I am keeping score/], ["Anna got 5", /^Anna has 5/], ["no, Anna had 4", /Anna 4, Ben 0/]],
  timers: [["set a timer for 12 minutes", /^Your timer is set: 12 minutes/], ["set another one for 20 minutes for the rice", /^Your rice timer is set: 20 minutes/], ["and 5 minutes for the sauce", /^Your sauce timer is set: 5 minutes/], ["how long on the rice", /^Your rice timer has 20 minutes left\./],
    ["add 2 minutes to the sauce", /^Your sauce timer now goes off/], ["cancel both", /^There are 3: /], ["cancel the first one", /^Cancelled: your timer, the one until \d/], ["cancel both", /^There is only|^Nothing|^Cancelled both/]],
  reminders: [["remind me to take the chicken out of the freezer", /^When should I/], ["on friday at 4pm", /at 4:00 pm: take the chicken/], ["also remind me to preheat the oven an hour later", /at 5:00 pm: preheat the oven\./], ["what day is that", /at 5:00 pm: preheat the oven\.$/], ["cancel both", /^Cancelled both:/], ["put them back", "Put back, both."]],
  notes: [["remember that the wifi password at the cabin is bluebird42", /^I will remember that/], ["what's the wifi password at the cabin", /^The (?:note says: “The )?wifi password at the cabin is bluebird42\./], ["actually it's bluebird43", /^Changed\. The note now says: “The wifi password at the cabin is bluebird43\.”/], ["forget the cabin password", /^Forgotten\. The wifi password/]],
  figures: [["how many days until March 14", /falls on Sunday, March 14/], ["what day of the week is that", /^Sunday, March 14/], ["what's 30% off 89.99", /62\.99/], ["plus 8% tax", /^\$68\.03 with 8% tax/], ["2 of them", /136\.06/], ["how do you spell necessary", /N-E-C/], ["what does it mean", /absolutely essential/], ["how do you say good morning in Spanish", /Buenos días/], ["and in French", /Bonjour/], ["and good night", /Bonne nuit/]],
  calendar: [["I have a dentist appointment next Tuesday at 2:30", /^I put it on your calendar: Dentist appointment/], ["what do I have next Tuesday", /^You have one thing/], ["add the address 12 Main Street", /2:30 pm to 3:30 pm, at 12 Main Street\.$/], ["am I free next Tuesday at 3", /^No\./], ["push it back an hour", /from 3:30 pm to 4:30 pm/], ["invite Tom too", /^Changed\..*Dentist appointment with Tom.*Telling Tom is still up to you\.$/], ["cancel it", /^It is off your calendar/]],
  invoice: [["make an invoice for Bob Smith for 3 hours of lawn care at 40 an hour", /\$120\.00/], ["add 25 for gas", /\$145\.00 now/], ["what's the total", /\$145\.00 in all/], ["send it to him", /^I can't send it from here/], ["mark it paid", /marked as paid/]],
  bills: [["add a bill: rent 1200 due on the 1st", /^Added to your bills: Rent/], ["and internet 60 on the 15th", /^Added to your bills: Internet, \$60\.00/], ["actually the internet is 65", /\$65\.00/], ["delete the internet bill", /^Removed from your bills: Internet/]],
  cards: [["open flash cards", /flash cards/], ["add a card: What is the capital of France? Paris", /= Paris$/], ["add another one: What is 7 times 8? 56", /= 56$/], ["how many cards do I have", /^There are 2 cards/], ["quiz me on them", /^2 cards (?:for now|are waiting)/]],
  cook: [["pancake recipe", /Pancakes/], ["double it", /4 cups flour/], ["how many eggs", /^4 eggs\.$/], ["start cooking", /^Let's cook/], ["next", /^Step 1 of 3: Whisk/], ["next", /^Step 2 of 3/], ["how long is that", /2 minutes/], ["go back a step", /^Step 1 of 3/], ["add the ingredients to my shopping list", /4 cups flour, 4 eggs and 3 cups milk/], ["save this recipe", /is in the Studio/]],
};
const RECIPE = "# Pancakes\n\nServes 4\n\n## Ingredients\n- 2 cups flour\n- 2 eggs\n- 1 1/2 cups milk\n\n## Instructions\n1. Whisk the flour, eggs and milk in a bowl.\n2. Pour the batter into a hot pan and cook for 2 minutes.\n3. Flip and cook for 1 minute more. Serve warm.";
const app = await launch(process.argv[2] ?? "/tmp/follow-on", { answer: asked => /full recipe/.test(JSON.stringify(asked)) ? RECIPE : "ASKED HER MODEL", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
try {
  // Three windows at a time: with all of them at once none was there within its fifteen seconds.
  const talks = [["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size)).flatMap(([size, options]) => Object.entries(TALKS).filter(([name]) => (size === "pc" || ["timers", "cook", "poster", "crossword", "songbook", "greeting", "qr", "graph", "sudoku", "book"].includes(name)) && (!process.env.TALK || process.env.TALK.split(",").includes(name))).map(([name, talk]) => async () => {
    const { context, errors, lastReply, shot, page } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" });
    for (const [words, want, wait] of talk) {
      await page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
      // A page may open over the chat at this very moment, and no key reaches the box behind it: the words come in as they do by voice.
      const count = await page.locator("#messages .message").count(); await page.evaluate(words => { const prompt = document.getElementById("prompt"); prompt.value = words; prompt.dispatchEvent(new Event("input", { bubbles: true })); prompt.form.requestSubmit(); }, words);
      await page.waitForFunction(count => document.querySelectorAll("#messages .message").length > count + 1 && !/^One moment/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent), count).catch(error => { throw new Error(`${size}, ${name}: ${words}: ${error.message}`); });
      const got = (await lastReply()).trim(); if (typeof want === "string") assert.equal(got, want, words); else assert.match(got, want, words); if (wait) await page.waitForTimeout(wait);
    }
    if (name === "qr") assert.equal(await page.evaluate(() => /sunny123|rainy456/.test(document.querySelector("#messages").textContent + JSON.stringify(localStorage))), false, "no wifi password in the chat or in storage");
    await shot(`${size}-${name}`); assert.deepEqual(errors, []); await context.close();
  }));
  await Promise.all([1, 2, 3].map(async () => { for (let next; (next = talks.shift());) await next(); }));
  console.log(`Follow-on: passes, pictures in ${app.out}`);
} finally { await app.close(); }
