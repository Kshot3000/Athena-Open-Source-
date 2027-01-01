// STUDIO-REAL-1 browser proof: slides, a document and sheets made and then talked about, on a PC and on a phone.
// Her model is a stand-in that writes the sample works, so this proves what the app does with the words, not how she writes.
// Usage: NODE_PATH=$(npm root -g) node tests/studio-real-browser.mjs [folder]
import assert from "node:assert/strict";
import { DOCUMENT, SHEET, SLIDES } from "./studio-fixture.mjs";
import { pieceText } from "../ui/studio-source.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const side = (name, { name: head, points }) => `${name}: ${head}\n${points.map(each => `- ${each}`).join("\n")}`;
const written = piece => piece.layout === "idea" ? `Idea: ${piece.line}\nNotes: ${piece.notes}` : piece.layout === "compare" ? `${side("Left", piece.left)}\n${side("Right", piece.right)}\nNotes: ${piece.notes}` : pieceText(piece);
const orders = [], saved = [];
function answer(prompt) {
  const text = String(prompt), order = /Change it this way: "(.*?)"/.exec(text); if (order) { orders.push(order[1]); return "- Written again first\n- Written again second\n- Written again third"; }
  for (const work of [SLIDES, DOCUMENT]) if (text.startsWith(`Plan a ${work.kind === "slides" ? "deck" : "document"}`)) return `Title: ${work.title}\nSubtitle: ${work.subtitle}\n${work.pieces.map((piece, i) => `${i + 1}. ${piece.heading} | ${work.kind === "slides" ? `${piece.layout} | ` : ""}what it covers`).join("\n")}`;
  if (/^(?:Design|Fill in) a spreadsheet/.test(text)) return `Title: ${SHEET.title}\n${pieceText(SHEET.pieces[0])}\nFormula: Cost = Quantity * Unit price`;
  const part = /^You are writing (slide|section) (\d+)/.exec(text); if (part) { const all = part[1] === "slide" ? SLIDES.pieces : DOCUMENT.pieces; return written(all[part[2] - 1] ?? all[0]); }
  return "From her model.";
}
const MODEL = /From her model/, CHANGED = /^I changed “.*Look it over in the Studio/;
const TALKS = {
  slides: [["make slides about how black holes form", /^I made “The Birth of Black Holes”/], ["what should i say on slide 2", /^Start with the idea that a black hole is a place/], ["could you put the third slide at the end", /^“How a star becomes one” is the last one now\.$/], ["undo", /^Taken back\.$/],
    ["turn slide 4 into steps", CHANGED], ["rename slide 2 to What they are", /^Slide 2 is called “What they are” now\.$/], ["take slide 5 out please", /^I took out the slide “Ways we notice them”\.$/], ["make it blue", /^The slides are in Aegean now\.$/], ["add another slide after slide 2 about gravity", /^“Gravity” is in “The Birth of Black Holes” now\.$/], ["how long will it take", /^The words to say on its 6 slides take/]],
  document: [["write a guide to electric bikes for commuters", /^I made “Electric Bikes for City Commuters”/], ["add my phone number 555-1234 at the bottom", /^I put that at the end\.$/], ["make it fit on one page", CHANGED], ["combine the two sections", /are one section now\.$/], ["what did you change", /^Say “undo”/], ["make a copy", /^There are two now\./]],
  sheet: [["make a spreadsheet for deck materials", /^I made “Deck Materials”/], ["boards are 12.50 each and screws are 9 and sealant is 28", /The total is 527\.$/], ["which costs the most", /^Boards, with 500 of 527\.$/], ["add 8 percent tax", /The total is 569\.16\./], ["split it between 3 people", /^569\.16 for 3 people is 189\.72 each\.$/], ["we bought the boards", /^Boards is marked under “Bought”\.$/],
    ["what do we still need to buy", /^Still open: Screws, box and Sealant\. Together 27\.$/], ["add a column for the store", /^I added the column “Store”\.$/], ["home depot for the boards", /^Boards, Store: Home depot\.$/], ["lowes for the rest", /^Store: Lowes, for 2 rows\.$/], ["what if boards were 12 each", /^Then the total is 549\.16 instead of 569\.16\. Nothing is changed\./]],
  blank: [["make a sign in sheet", /^“Sign-in sheet” is ready, with \d+ empty lines for Name, Phone, Email,? and Signature\./]],
};
const app = await launch(process.argv[2] ?? "/tmp/studio-real", { answer, native: (command, args) => { if (command === "save_made_file") { saved.push(args.name); return args.name; } throw new Error("Not in this stand-in"); } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size).map(async ([size, options]) => {
    for (const [name, lines] of Object.entries(TALKS)) {
      const { page, errors, shot, context } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } });
      const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.replace(/\s+/g, " ").trim() ?? "");
      for (const [ask, want] of lines) {
        const seen = await page.locator("#messages .message-athena").count();
        // The Studio lies over the chat: the words come in as they would by voice or from its own line.
        await page.evaluate(ask => { const prompt = document.getElementById("prompt"); prompt.value = ask; prompt.dispatchEvent(new Event("input", { bubbles: true })); prompt.form.requestSubmit(); }, ask);
        await page.waitForFunction(([seen, want]) => { const all = [...document.querySelectorAll("#messages .message-athena .message-content")]; return all.length > seen && new RegExp(want).test(all.at(-1).textContent.replace(/\s+/g, " ").trim()); }, [seen, want.source], { timeout: 12_000 }).catch(() => {});
        const got = await last(); assert.match(got, want, `${size}, ${name}: ${ask}`); assert.doesNotMatch(got, MODEL, `${size}: ${ask}`);
      }
      assert.ok(await page.locator("#studio[open]").count(), `${size}: the work stands on the page`); await page.waitForTimeout(300); assert.deepEqual(await tooWide(page, "#studio"), [], `${size}, ${name}: nothing stands over the edge`); await shot(`${size}-${name}`);
      if (size === "pc" && ["slides", "document"].includes(name)) { await page.evaluate(() => { const prompt = document.getElementById("prompt"); prompt.value = "save it"; prompt.form.requestSubmit(); }); for (let i = 0; i < 40 && !saved.some(file => file.endsWith(name === "slides" ? ".pptx" : ".docx")); i++) await page.waitForTimeout(100); assert.ok(saved.some(file => file.endsWith(name === "slides" ? ".pptx" : ".docx")), `${name} is saved as a file`); }
      if (size === "pc" && name === "blank") {
        await page.evaluate(() => { window.print = () => {}; const prompt = document.getElementById("prompt"); prompt.value = "print it"; prompt.form.requestSubmit(); }); await page.waitForFunction(() => document.querySelectorAll("#print-sheet td").length > 20, null, { timeout: 5000 });
        await page.emulateMedia({ media: "print" }); const line = await page.evaluate(() => document.querySelector("#print-sheet td:empty")?.getBoundingClientRect().height ?? 0); assert.ok(line > 30, `a line on paper has room for a hand: ${line}px`); await shot("pc-blank-paper"); await page.emulateMedia({ media: "screen" });
      }
      assert.deepEqual(errors, [], `${size}, ${name}`); await context.close();
    }
  }));
  for (const order of ["Use the new layout. Keep the same facts.", "Make it about 210 words long."]) assert.ok(orders.includes(order), order);
  console.log(`studio-real: ${Object.values(TALKS).flat().length} sentences on a PC and on a phone, pictures in ${process.argv[2] ?? "/tmp/studio-real"}`);
} finally { await app.close(); }
