// RESUME-TALK-1, ROOM-TALK-1 and LIST-NEXT-1 browser proof: a resume, a room and
// a list told in the chat, then seen on their pages. The stand-in model must never be asked.
// Usage: NODE_PATH=$(npm root -g) node tests/resume-talk-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const TALKS = {
  resume: [["help me make a resume", /^Here is your resume page/], ["my name is Dana Cole", /Dana Cole/], ["my email is dana@example.com and my phone number is 555 010 0199", /0199\.$/], ["add my job at Target from 2019 to 2023", /What was your job there\?$/], ["cashier", /Cashier at Target, 2019 – 2023/], ["I stocked shelves, trained new people and ran the register", /Ran the register/],
    ["add skills: Excel, customer service", /Excel, Customer service\.$/], ["and forklift driving", /Forklift driving\.$/], ["take out Excel", /^Excel is off/], ["undo that", /^Taken back/], ["what's missing", /^Still missing: your school\.$/], ["I graduated from Lincoln High School in 2015", /Lincoln High School, 2015\.$/], ["make it classic", /classic/]],
  list: [["start a packing list for our trip to Florida", /^Your Packing for Florida list is ready/], ["sunscreen, towels", /sunscreen and towels/], ["and flip flops", /^I put flip flops/], ["how many things is that", /^3 things are on/], ["copy it to my shopping list", /on your shopping list\.$/], ["what's on the packing list", /3 things/], ["rename it to beach trip", /called Beach trip now/]],
  room: [["plan my living room, 12 by 14 feet", /^Here is the room to scale/], ["will a queen bed fit", /^Yes\. A usual queen bed/], ["add a couch", /^There is a sofa in it already\./], ["add another sofa", /That makes 2 sofas\.$/], ["and an armchair", /^An armchair is in your living room now/], ["take out the couch", /^One sofa is out/], ["make the room 14 by 15", /14 ft by 15 ft now/], ["what's in it", /^In your living room, 14 ft by 15 ft: /], ["undo that", /^Taken back/]],
};
const saved = [], app = await launch(process.argv[2] ?? "/tmp/resume-talk", { answer: () => "ASKED HER MODEL", native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args.name); return args.name; } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].flatMap(([size, options]) => Object.entries(TALKS).map(async ([name, talk]) => {
    const { context, errors, say, lastReply, shot, page } = await app.open({ ...options, locale: "en-US", timezoneId: "America/Chicago", reducedMotion: "reduce" });
    for (const [words, want] of talk) {
      await page.waitForTimeout(500); // a list opens by itself a moment after its answer
      await page.evaluate(() => { for (const one of document.querySelectorAll("dialog[open]")) one.close(); });
      const count = await page.locator("#messages .message").count(); await say(words); await page.waitForFunction(count => document.querySelectorAll("#messages .message").length > count + 1, count);
      assert.match((await lastReply()).trim(), want, words);
    }
    if (name === "resume") {
      if (size === "phone") await page.evaluate(() => document.querySelector("[data-rs-way=see]").click());
      const paper = page.locator("#resume [data-rs=paper]"); for (const words of ["Dana Cole", "Cashier", "Lincoln High School"]) await paper.getByText(words).first().waitFor();
      await shot(`${size}-resume`); await page.evaluate(() => document.querySelector("#resume").close()); await say("save it as a PDF"); await page.locator("#resume [data-rs=said]").getByText(/^Saved/).waitFor(); assert.equal(saved.pop(), "Dana Cole, Resume.pdf");
    } else await shot(`${size}-room`);
    assert.deepEqual(errors, []); await context.close();
  })));
  console.log(`Resume and room told in the chat: passes, pictures in ${app.out}`);
} finally { await app.close(); }
