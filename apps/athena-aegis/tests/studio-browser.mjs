// MAKE-1 browser proof. Usage: node tests/studio-browser.mjs [output folder]
// Drives the real page: asks in chat, watches the pieces arrive, edits, saves.
import { openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { DESKTOP, PHONE, launch, llm, tooWide } from "./view-harness.mjs";
import { DOCUMENT, SHEET, SLIDES } from "./studio-fixture.mjs";
import { pieceText } from "../ui/studio-source.mjs";

const layoutWords = { points: p => pieceText(p), steps: p => pieceText(p), table: p => pieceText(p), idea: p => `Idea: ${p.line}\nNotes: ${p.notes}`,
  compare: p => `Left: ${p.left.name}\n${p.left.points.map(x => `- ${x}`).join("\n")}\nRight: ${p.right.name}\n${p.right.points.map(x => `- ${x}`).join("\n")}\nNotes: ${p.notes}` };
let hold = null; const asked = [];
// WHOLE-1: the article that stands behind "a report on volcanoes".
const VOLCANO = `A volcano is a vent in the crust that lets lava, ash and gases escape. ${"Most volcanoes lie where the plates of the Earth pull apart or push together. ".repeat(8)}\n\n\n== Lava flows ==\nThick lava stops after about 300 metres.\n`;
const wikipedia = url => JSON.stringify({ query: { pages: [{ title: "Volcano", index: 1, extract: url.includes("generator") ? VOLCANO.slice(0, 640) : VOLCANO }] } });
async function answer(prompt) {
  asked.push(prompt);
  if (hold) await hold;
  await new Promise(done => setTimeout(done, 60));
  if (/^Plan a deck/.test(prompt)) return `Title: ${SLIDES.title}\nSubtitle: ${SLIDES.subtitle}\n${SLIDES.pieces.map((p, i) => `${i + 1}. ${p.heading} | ${p.layout} | what it covers`).join("\n")}`;
  if (/^Plan a document/.test(prompt)) return `Title: ${DOCUMENT.title}\nSubtitle: ${DOCUMENT.subtitle}\n${DOCUMENT.pieces.map((p, i) => `${i + 1}. ${p.heading} | what it covers`).join("\n")}`;
  if (/^(?:Design|Fill in) a spreadsheet/.test(prompt)) return `Title: ${SHEET.title}\n${pieceText(SHEET.pieces[0])}\nFormula: Cost = Quantity * Unit price`;
  const at = Number(/^You are writing (?:slide|section) (\d+)/.exec(prompt)?.[1]) - 1;
  if (/Change it this way/.test(prompt)) return "- A shorter first point\n- A shorter second point\n- And a third";
  if (/^You are writing slide/.test(prompt)) return layoutWords[SLIDES.pieces[at].layout](SLIDES.pieces[at]);
  return pieceText(DOCUMENT.pieces[at]);
}
const saved = [];
const app = await launch(process.argv[2] ?? "studio-captures", { answer, native: (command, args) => {
  if (/web_fetch/.test(command)) { if (!/volcanoes|Volcano/.test(args.url)) throw new Error("no internet"); return { text: wikipedia(args.url), summary: "", target: "en.wikipedia.org" }; }
  if (command !== "save_made_file") throw new Error("Not in this stand-in");
  const bytes = Buffer.from(args.data, "base64"); saved.push([args.name, bytes]); writeFileSync(join(app.out, args.name), bytes); return args.name;
} });
const done = page => page.waitForFunction(() => /^Done|could not/.test(document.querySelector("[data-studio=status]").textContent));

for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  const { page, errors, shot, say, lastReply, context } = await app.open(options);
  await openAbility(page, "nav-studio"); await page.waitForSelector("#studio[open]"); await shot(`${label}-welcome`);
  await page.click("[data-studio=close]");
  let release; hold = llm ? null : new Promise(go => { release = go; });
  await say("Make slides about how black holes form, for a high school class"); await page.waitForSelector("#studio[open]");
  if (!llm) { release(); hold = null; await page.waitForFunction(() => /^Writing slide 2/.test(document.querySelector("[data-studio=status]").textContent)); await shot(`${label}-writing`); }
  await done(page); if (label === "desktop" || !llm) await shot(`${label}-title`);
  const count = await page.locator(".studio-strip button").count();
  for (let i = 1; i < count; i++) { await page.locator(".studio-strip button").nth(i).click(); await page.waitForTimeout(80); await shot(`${label}-slide-${i + 1}`);
    const spill = await page.evaluate(() => [...document.querySelectorAll(".studio-main .studio-text")].filter(n => n.firstChild.offsetHeight > n.clientHeight * 1.06).map(n => n.textContent)); assert.deepEqual(spill, [], `${label} slide ${i + 1} words fit`); }
  assert.deepEqual(await tooWide(page, "#studio, #studio .pulse-info, #studio .pulse-bar"), []);
  if (!llm) {
    // Edit words on the slide, then have the slide rewritten.
    await page.locator(".studio-strip button").nth(1).click();
    const heading = page.locator(".studio-main [contenteditable]").first(); await heading.fill("A place, not a thing"); await heading.press("Enter");
    assert.match(await page.locator(".studio-strip button").nth(1).textContent(), /A place, not a thing/);
    await page.fill("[data-studio=side] textarea", "shorter"); await page.click("[data-studio=side] .studio-gold");
    await page.waitForFunction(() => /^Rewritten/.test(document.querySelector("[data-studio=status]").textContent));
    assert.match(await page.locator(".studio-main").textContent(), /A shorter first point/);
    await page.click("[data-studio=tools] button:text-is('Present')"); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(100); await shot(`${label}-present`);
    await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#studio .pulse-bar"), true);
    await page.click(".studio-themes button:text-is('Marble')"); await shot(`${label}-marble`);
  }
  await page.click("[data-studio=tools] .studio-gold"); await page.waitForFunction(() => /^Saved/.test(document.querySelector("[data-studio=status]").textContent));
  assert.equal(saved.at(-1)[1].subarray(0, 2).toString(), "PK");
  await page.click("[data-studio=close]"); assert.match(await lastReply(), /^I made “/);
  if (label === "phone" && llm) { await context.close(); continue; }
  for (const [name, words] of [["document", "write a guide to electric bikes for city commuters"], ["sheet", "make a spreadsheet to track materials for building a deck"]]) {
    await say(words); await page.waitForSelector("#studio[open]"); await done(page); await shot(`${label}-${name}`);
    assert.deepEqual(await tooWide(page, "#studio, .studio-paper"), [], `${label} ${name} width`);
    if (name === "sheet" && !llm) {
      // Prices nobody named are left for the owner, who types them in.
      assert.match(await page.textContent("[data-studio=status]"), /I left the prices for you/);
      for (const [row, column, value] of [[0, 2, "12.50"], [1, 2, "9"], [2, 2, "28"], [2, 1, "2"]]) { const cell = page.locator(".studio-sheet tbody tr").nth(row).locator("td").nth(column); assert.equal((await cell.textContent()).trim(), ""); await cell.fill(value); await cell.press("Enter"); }
      assert.match(await page.locator(".studio-sheet tfoot").textContent(), /583/);
    }
    await page.click("[data-studio=tools] .studio-gold"); await page.waitForFunction(() => /^Saved/.test(document.querySelector("[data-studio=status]").textContent));
    await page.click("[data-studio=close]");
  }
  if (!llm) { // WHOLE-1: a text about a subject is written from its Wikipedia article, and says so.
    asked.length = 0; await say("make a document about volcanoes"); await page.waitForSelector("#studio[open]"); await done(page);
    assert.match(asked[0], /^Plan a document[\s\S]*A volcano is a vent[\s\S]*goes on about: Lava flows\./); assert.ok(asked.length > 1 && asked.slice(1).every(p => p.includes("A volcano is a vent")));
    assert.match(await page.textContent(".studio-paper .studio-from"), /^Source: Wikipedia, “Volcano”, en\.wikipedia\.org\/wiki\/Volcano$/); assert.match(await page.textContent("#studio"), /Written by Athena from Wikipedia: Volcano\./);
    await page.locator(".studio-paper .studio-from").scrollIntoViewIfNeeded(); await shot(`${label}-source`); assert.deepEqual(await tooWide(page, "#studio, #studio .studio-paper"), []);
    const drop = page.locator("[data-studio=tools] button:text-is('Delete')"); await drop.click(); await page.click("[data-studio=tools] button:text-is('Delete for good?')"); await page.click("[data-studio=close]");
  }
  // Kept on this device: a new window still has all three.
  await page.reload(); await page.waitForTimeout(800); await openAbility(page, "nav-studio");
  assert.equal(await page.locator("[data-studio=list] li").count(), 3);
  if (!llm) { // Stopping leaves what was written and offers to go on.
    let go; hold = new Promise(r => { go = r; });
    await page.fill("#studio-ask", "tides"); await page.press("#studio-ask", "Enter"); await page.waitForSelector("[data-studio=stop]:not([hidden])"); await page.click("[data-studio=stop]"); go(); hold = null;
    assert.match(await page.textContent("[data-studio=status]"), /^Stopped/); assert.equal(await page.locator("[data-studio=list] li").count(), 3);
  }
  assert.deepEqual(errors, []); await context.close();
}
await app.close();
console.log(`Studio: every check passed. ${saved.length} files and the captures are in ${app.out}`);
