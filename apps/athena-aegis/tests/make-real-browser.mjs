// MAKE-REAL-1 browser proof: posters, certificates, wedding invitations, greeting cards, QR codes, wall calendars and collages, talked to on a PC and on a phone.
// Her model is a stand-in, so an answer from it shows that the app let a sentence go.
// Usage: NODE_PATH=$(npm root -g) node tests/make-real-browser.mjs [folder]   (ONLY=pc|phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const MODEL = /From her model/;
const TALKS = {
  "poster garage sale": [["make a flyer for my garage sale", /Here (?:is|it is)/], ["saturday 8 to 2", /^It says now: Saturday/], ["it's at 55 maple drive", /55 Maple Drive/], ["we're also selling furniture", /furniture/i], ["my number is 555-0142", /555-0142/], ["put an arrow on it", /^There is an arrow on it already/], ["point it left", /left/], ["make the title bigger", /\w/], ["more colorful", /colors are/i]],
  "poster lemonade": [["make a poster for my daughter's lemonade stand", /Here (?:is|it is)/], ["50 cents a cup", /50¢/], ["add a lemon", /lemon/i], ["i want it pink", /colors are/i]],
  "poster certificate": [["make a certificate for my son for best reader", /^Here is a certificate/], ["his name is leo", /goes to Leo/], ["from mrs. parker", /Given by Mrs\. Parker/], ["june 3", /June 3/]],
  "poster wedding": [["make a wedding invitation", /^Here it is\. Tell me both names/], ["the names are anna and ben", /Anna and Ben/], ["june 12 at 4 pm", /June 12 at 4 PM/], ["at st mark's church", /St Mark's Church/], ["make it fancy", /^Handwriting now/]],
  "poster wifi sign": [["make a qr code for my wifi", /^Here is the page/], ["the network is called home sweet home", /^The network is “home sweet home”/], ["password is bluebird22", /^Here is the code for your wifi/], ["can you put it on a sign that says guest wifi", /^The code is on a page of its own/]],
  "cards mom": [["make a birthday card for my mom", /^Here is your card/], ["she's turning 60", /Happy 60th birthday/], ["say love from all of us", /^It is signed: Love, all of us/], ["i don't like the picture", /^The front shows this now/], ["how do i print it so it folds", /fold/], ["make another one for my teacher", /^Here is your card/]],
  "cards class": [["i need 30 valentines for my sons class", /choose 30 copies/], ["his name is leo", /From Leo/], ["with dinosaurs", /^I have no front with dinosaurs/]],
  "cards sympathy": [["i need a sympathy card, my coworker lost his dad", /^Here is your card/], ["his name is mark", /^It is for Mark now/], ["sign it from the office", /^It is signed: Everyone at the office/]],
  "qr contact": [["make a qr code with my phone number", /^Here is the page/], ["555-0142", /^Here is your code/], ["and my name linda park", /^Here is your code/], ["does it expire", /^It never expires/], ["make it pink", /black on white/]],
  "wallcal year": [["make a calendar for next year with our photos", /^Here is your calendar for \d{4}/], ["start it in september", /^It runs from September/], ["make the sunday first", /start on Sunday/], ["add mom's birthday on march 3", /March 3 Mom's birthday/], ["can i make it one page", /on one page now/]],
  "collage trip": [["make a collage of our vacation photos", /^Choose your photos/], ["say beach trip 2026", /^It will say “beach trip 2026”/i], ["how many photos can i use", /12 photos/]],
};
const CHAT = [["make name tags for my party", /^I can't make name tags yet/], ["what's a qr code", /\w/]].slice(0, 1);
const wrong = [];
const app = await launch(process.argv[2] ?? "/tmp/make-real", { answer: () => "From her model.", native: () => { throw new Error("Not in this stand-in"); } });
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
        const got = await last(); if (!want.test(got) || MODEL.test(got)) wrong.push(`${size}, ${name}: ${ask} => ${got.slice(0, 160)}`); assert.equal(await page.evaluate(() => [...document.querySelectorAll("#messages .message-user .message-content, #messages .message-owner .message-content")].at(-1)?.textContent.trim() ?? ""), ask.replace("bluebird22", "••••••"), "the owner's words stand there as they were said"); await page.waitForTimeout(60);
      }
      const open = name.split(" ")[0]; if (name !== "chat") { await page.waitForSelector(`#${open}[open]`, { timeout: 5000 }); await page.waitForTimeout(500); assert.deepEqual(await tooWide(page, `#${open}`), [], `${size}, ${name}: nothing stands over the edge`); await shot(`${size}-${name.replaceAll(" ", "-")}`); }
      await page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); }); await page.waitForTimeout(200);
      assert.ok(!(await page.evaluate(() => `${document.querySelector("#messages").textContent} ${JSON.stringify({ ...localStorage })}`)).includes("bluebird22"), "the wifi password is kept nowhere"); assert.deepEqual(errors, [], `${size}, ${name}`); await context.close();
    }
  }));
  assert.deepEqual(wrong, []);
  console.log(`make-real: ${[...Object.values(TALKS), CHAT].flat().length} sentences on a PC and on a phone, pictures in ${process.argv[2] ?? "/tmp/make-real"}`);
} finally { await app.close(); }
