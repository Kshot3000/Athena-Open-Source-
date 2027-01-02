// FAMILY-TALK-1 browser proof: a family told in the chat in plain sentences,
// then seen on its page. The stand-in model must never be asked for them, and
// ordinary talk afterwards must reach it.
// Usage: NODE_PATH=$(npm root -g) node tests/family-talk-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const TALK = [["open my family tree", null], ["my mom is Linda Cole", /what is your own name\?$/], ["Dana Cole", /^You are in your family tree as Dana Cole/], ["she was born March 2, 1951", /^Linda Cole was born on March 2, 1951\./],
  ["I have two brothers, Tim and Mark", /each as your brother\.$/], ["Tim's wife is Ann", /^Ann/], ["take Mark out", /^Mark Cole is out/], ["undo that", /^Taken back/], ["how old is my mom", /^Linda Cole is \d+, born on March 2, 1951/], ["my mom is very sick", /ASKED HER MODEL/]];
const app = await launch(process.argv[2] ?? "/tmp/family-talk", { answer: () => "ASKED HER MODEL" });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { context, errors, say, lastReply, shot, page } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }), close = () => page.evaluate(() => document.querySelector("#family").close());
    for (const [words, want] of TALK) {
      const count = await page.locator("#messages .message").count(); await say(words);
      await page.waitForFunction(count => document.querySelectorAll("#messages .message").length > count + 1 && !/^One moment/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent), count);
      if (want) assert.match((await lastReply()).trim(), want, words); else { if (/^open/.test(words)) await page.locator("#family[open]").waitFor(); await close(); }
      assert.equal(await page.locator("#family[open]").count(), 0, `${words}: the page stays closed`);
    }
    await shot(`${size}-talk`); await say("open my family tree"); await page.locator("#family[open]").waitFor();
    for (const name of ["Dana", "Linda", "Tim", "Mark", "Ann"]) await page.locator("#family svg").getByText(name).first().waitFor();
    await shot(`${size}-tree`); assert.deepEqual(errors, []); await context.close();
  }));
  console.log(`Family told in the chat: passes, pictures in ${app.out}`);
} finally { await app.close(); }
