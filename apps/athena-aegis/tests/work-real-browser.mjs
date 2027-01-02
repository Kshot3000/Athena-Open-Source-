// WORK-REAL-1 browser proof: invoices with part payments and a resume, talked about on a PC and on a phone.
// Her model is a stand-in, so an answer from it shows that the app let a sentence go.
// Usage: NODE_PATH=$(npm root -g) node tests/work-real-browser.mjs [folder]   (ONLY=pc|phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const MODEL = /From her model/;
const TALKS = {
  "invoice cleaning": [["i need to make a bill for a lady i clean for", /^Here is a new invoice/], ["her name is joan", /^It is made out to Joan/], ["i was there 4 hours", /What do you charge an hour\?/], ["25 an hour", /It comes to \$100\.00 now/], ["and 2 more hours on saturday", /Cleaning, per hour, 6 × \$25\.00\. It comes to \$150\.00 now/], ["i was there 2 days", /^That line counts hours/], ["add 12.50 for supplies", /\$162\.50/], ["she gave me 60 so far", /\$60\.00\. It is part of \$162\.50\. \$102\.50 is left/], ["what's left", /\$102\.50 is left/], ["my business is called baker cleaning", /Baker Cleaning/], ["my number is 555-0142", /555-0142/], ["what does it look like", /In all \$162\.50/]],
  "invoice paid": [["i did some yard work for my neighbor and need to send him a bill", /^Here is the invoice: yard work/], ["80 bucks", /\$80\.00/], ["his name is carl", /Carl/], ["make it due in 10 days", /^Due on/], ["he's paying half now", /Half of \$80\.00 is \$40\.00/], ["yes", /^The note stands at the bottom/], ["he paid", /marked as paid/]],
  "resume first": [["make me a resume, i've never had a job", /everybody starts there/], ["i babysit for my neighbors", /^On your resume now: Babysitter for neighbors/], ["since 2024", /2024 – present/], ["i cook dinner and help with homework", /Cook dinner|MODEL|Help with homework/], ["my name is mia lopez", /Mia Lopez/], ["i'm in 11th grade", /What is the school called\?/], ["westfield high", /Westfield High/], ["i speak spanish and a little french", /Spanish, French \(basic\)/], ["i'm good with kids", /\w/], ["should i put my age on it", /^Leave the age off/], ["my number is 555-0177", /555-0177/], ["add a summary", /Shall I put it at the top\?/], ["yes", /^That stands at the top/], ["what am i missing", /^(?:Nothing a resume needs is missing|Still missing)/]],
  "resume driver": [["help me make a resume", /^Here is your resume page/], ["i drove a truck for ups for 10 years", /^On your resume now: Truck driver at UPS, 10 years/], ["i loaded and unloaded packages", /Loaded and unloaded packages/], ["before that i worked at mcdonalds", /^On your resume now: McDonald's\. What was your job there\?/], ["line cook", /^On your resume now: Line cook at McDonald's/], ["i have a cdl", /\(CDL\)/], ["i know how to drive a forklift", /forklift/i], ["my name is luis ortega", /Luis Ortega/], ["i live in toledo ohio", /Toledo, Ohio/], ["my number is 555-0144", /555-0144/], ["make it look strong", /\w/]],
  "resume letter": [["make a resume", /^Here is your resume page/], ["i was a cashier at target from 2019 to 2023", /^On your resume now: Cashier at Target, 2019 – 2023/], ["i trained two new people", /Trained two new people/], ["write a cover letter for it", MODEL]],
};
const wrong = [], heard = [];
const app = await launch(process.argv[2] ?? "/tmp/work-real", { answer: asked => { heard.push(String(asked)); return "From her model."; }, native: () => { throw new Error("Not in this stand-in"); } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size).map(async ([size, options]) => {
    for (const [name, lines] of Object.entries(TALKS)) {
      const { page, errors, shot, context } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } });
      for (const [ask, want] of lines) {
        const many = await page.locator("#messages .message-athena").count();
        // The page lies over the chat: the words come in as they would by voice or from its own line.
        await page.evaluate(ask => { const prompt = document.getElementById("prompt"); prompt.value = ask; prompt.dispatchEvent(new Event("input", { bubbles: true })); prompt.form.requestSubmit(); }, ask);
        const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.replace(/\s+/g, " ").trim() ?? "");
        await page.waitForFunction(many => document.querySelectorAll("#messages .message-athena .message-content").length > many, many, { timeout: 15000 }).catch(() => {});
        for (let n = 0; n < 40 && !want.test(await last()); n++) await page.waitForTimeout(100);
        const got = await last(); if (!want.test(got) || MODEL.test(got) && want !== MODEL) wrong.push(`${size}, ${name}: ${ask} => ${got.slice(0, 160)}`); assert.equal(await page.evaluate(() => [...document.querySelectorAll("#messages .message-user .message-content, #messages .message-owner .message-content")].at(-1)?.textContent.trim() ?? ""), ask, "the owner's words stand there as they were said"); await page.waitForTimeout(60);
      }
      const open = name.split(" ")[0]; { await page.waitForSelector(`#${open}[open]`, { timeout: 5000 }); await page.waitForTimeout(500); assert.deepEqual(await tooWide(page, `#${open}`), [], `${size}, ${name}: nothing stands over the edge`); await shot(`${size}-${name.replaceAll(" ", "-")}`);
        // The finished sheet, as it is saved.
        const see = page.locator(`#${open} [data-${open === "invoice" ? "iv" : "rs"}-way=see]`); if (await see.isVisible()) await see.click(); await page.waitForTimeout(400); await shot(`${size}-${name.replaceAll(" ", "-")}-sheet`);
        const sheet = await page.evaluate(open => [...document.querySelectorAll(`#${open} svg text`)].map(one => one.textContent).join(" "), open); if (name === "invoice cleaning") assert.match(sheet, /-\$60\.00 Paid so far \$102\.50 Left to pay/); if (name === "resume driver") assert.match(sheet, /UPS/); }
      await page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); }); await page.waitForTimeout(200);
      assert.deepEqual(errors, [], `${size}, ${name}`); await context.close();
    }
  }));
  assert.deepEqual(wrong, []); assert.ok(heard.some(text => /cover letter from me[\s\S]*Cashier at Target[\s\S]*Trained two new people/.test(text)), "her model got what the resume says");
  console.log(`work-real: ${[...Object.values(TALKS)].flat().length} sentences on a PC and on a phone, pictures in ${process.argv[2] ?? "/tmp/work-real"}`);
} finally { await app.close(); }
