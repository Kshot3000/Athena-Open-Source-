// PLAY-REAL-1 browser proof: the instruments, tuner, metronome, beats, practice page, recorder and sheet music, talked to on a PC and on a phone.
// Her model is a stand-in, so an answer from it shows that the app let a sentence go.
// Usage: NODE_PATH=$(npm root -g) node tests/play-real-browser.mjs [folder]   (ONLY=pc|phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const MODEL = /From her model/;
const TALKS = {
  instruments: [["play something on the harp", /^This is Canon/], ["slower", /^Slower\.$/], ["teach me that one", /^Let's learn /], ["what about the piano", /piano|Let's learn|Here is/i], ["how do i play an f chord on guitar", /1, 3, 3, 2, 1, 1/], ["is there an easier one", /x, x, 3, 2, 1/], ["and on the ukulele", /2, 0, 1, 0/]],
  metronome: [["keep time for me at 88", /88/], ["a bit faster", /\d+ beats a minute/], ["make it 3/4", /^3 beats to the bar now/], ["for 10 minutes", /Shall I\?$/], ["no thanks", /^All right\.$/], ["what does allegro mean", /fast and lively/]],
  tuner: [["my guitar sounds off", /^Play one string at a time/], ["play the a string", /That is an A, as the A string/], ["what are the strings on a violin", /G D A E/], ["drop d", /drop D/i]],
  beats: [["give me a hip hop beat", /Hip-hop, 90 beats/], ["add more bass", /^More bass/], ["it's too fast", /beats a minute now/], ["i don't like it", /another go at it/], ["undo", /^Taken back/]],
  practice: [["i want to practice along with a song", /practice page/], ["make the song higher for my voice", /^Open your song here/]],
  recorder: [["what have i recorded", /no recordings yet/], ["record my voice", /^I'm recording/]],
  songbook: [["sheet music for danny boy", /Danny Boy/], ["that's too hard", /Mary Had a Little Lamb/], ["next one", /\.$/], ["sing it", /^I can't sing/]],
};
const wrong = [];
const PAGE = { instruments: "instruments", metronome: "metronome", tuner: "tuner", beats: "beats", practice: "practice", recorder: "recorder", songbook: "songbook" };
const app = await launch(process.argv[2] ?? "/tmp/play-real", { answer: () => "From her model.", native: () => { throw new Error("Not in this stand-in"); }, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size).map(async ([size, options]) => {
    for (const [name, lines] of Object.entries(TALKS)) {
      const { page, errors, shot, context } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } });
      const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.replace(/\s+/g, " ").trim() ?? "");
      const seen = new Set();
      for (const [ask, want] of lines) {
        const many = await page.locator("#messages .message-athena").count();
        // The page lies over the chat: the words come in as they would by voice or from its own line.
        await page.evaluate(ask => { const prompt = document.getElementById("prompt"); prompt.value = ask; prompt.dispatchEvent(new Event("input", { bubbles: true })); prompt.form.requestSubmit(); }, ask);
        await page.waitForFunction(([many, want]) => { const all = [...document.querySelectorAll("#messages .message-athena .message-content")]; return all.length > many && new RegExp(want.source, want.flags).test(all.at(-1).textContent.replace(/\s+/g, " ").trim()); }, [many, { source: want.source, flags: want.flags }], { timeout: 12000 }).catch(() => {});
        const got = await last(); if (!want.test(got) || MODEL.test(got)) wrong.push(`${size}, ${name}: ${ask} => ${got.slice(0, 160)}`);
        if (await page.locator(`#${PAGE[name]}[open]`).count() && !seen.has(name)) { seen.add(name); await page.waitForTimeout(400); assert.deepEqual(await tooWide(page, `#${PAGE[name]}`), [], `${size}, ${name}: nothing stands over the edge`); await shot(`${size}-${name}`); }
      }
      if (!seen.has(name)) { await page.waitForSelector(`#${PAGE[name]}[open]`, { timeout: 5000 }); await page.waitForTimeout(500); assert.deepEqual(await tooWide(page, `#${PAGE[name]}`), [], `${size}, ${name}: nothing stands over the edge`); await shot(`${size}-${name}`); }
      await page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); }); await page.waitForTimeout(200); await shot(`${size}-${name}-chat`);
      assert.deepEqual(errors, [], `${size}, ${name}`); await context.close();
    }
  }));
  assert.deepEqual(wrong, []);
  console.log(`play-real: ${Object.values(TALKS).flat().length} sentences on a PC and on a phone, pictures in ${process.argv[2] ?? "/tmp/play-real"}`);
} finally { await app.close(); }
