// MAKE-2 browser proof. Usage: node tests/picture-browser.mjs [output folder]
// The painter is a stand-in that returns drawn test pictures; pictures.rs runs the real one.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";
import { openAbility } from "./open-ability.mjs";

const saved = [], painted = [], removed = [], files = new Map();
let ready = true, wait = null, refuse = "", draw;
const pack = () => ({ id: "pictures-flux2-klein", kind: "pictures", title: "Painting pictures", model: null, starter: false, license: "Apache-2.0", state: ready ? "ready" : "missing", bytes_done: ready ? 5157779633 : 0, bytes_total: 5157779633, active: false });
const app = await launch(process.argv[2] ?? "picture-captures", {
  answer: prompt => /^Describe a picture/.test(prompt) ? /famous singer/.test(prompt) ? "NO" : "A white lighthouse stands on black rocks while tall waves break around it at night. Its beam cuts through the rain. Deep blues and warm gold, thick oil paint."
    : /^Plan a deck/.test(prompt) ? "Title: The Sea\nSubtitle: What it does\n1. Waves | points | how they form\n2. Tides | idea | the moon" : /slide 2/.test(prompt) ? "Idea: The moon lifts the sea.\nNotes: Pause." : "- Wind pushes the water\n- Waves carry energy\n- Shallow water breaks them\nNotes: Slowly.",
  native: async (command, args) => {
    if (command === "pack_list") return [pack()];
    if (command === "make_picture") { painted.push(args.request); if (wait) await wait; if (refuse) throw new Error(refuse); const id = `00000000-0000-4000-8000-${String(painted.length).padStart(12, "0")}`; files.set(id, await draw(args.request.shape, painted.length)); return { id, width: 672, height: 384, seconds: 41 }; }
    if (command === "read_picture") { const bytes = files.get(args.id); if (!bytes) throw new Error("gone"); return [...bytes]; }
    if (command === "remove_picture") { removed.push(args.id); files.delete(args.id); return null; }
    if (command === "stop_picture") return null;
    if (command === "save_made_file") { saved.push([args.name, Buffer.from(args.data, "base64")]); return args.name; }
    throw new Error("Not in this stand-in");
  },
});
const { page, context, errors, shot, say, lastReply } = await app.open(DESKTOP);
await page.click('#first-run [data-first="later"]'); // The set-up window has its own proof.
const brush = await context.newPage();
draw = async (shape, n) => { // A made-up seascape, so nothing here passes for the painter's work.
  await brush.setViewportSize(shape === "tall" ? { width: 384, height: 672 } : shape === "square" ? { width: 512, height: 512 } : { width: 672, height: 384 });
  await brush.setContent(`<body style="margin:0;height:100vh;background:linear-gradient(#${n % 2 ? "14274a" : "5b2a4a"},#0a5a78 60%,#04202e);display:grid;place-items:center;color:#fff;font:700 28px sans-serif">Test picture ${n}</body>`);
  return brush.screenshot();
};
const settled = words => page.waitForFunction(words => new RegExp(words).test(document.querySelector("[data-studio=status]").textContent), words).catch(async error => { throw new Error(`${words}: ${await page.textContent("[data-studio=status]")} ${errors.join()} ${error.message}`); });

let go; wait = new Promise(r => { go = r; });
await say("paint me a picture of a lighthouse in a storm"); await page.waitForSelector("#studio[open]"); await settled("Mixing her colors"); await page.waitForTimeout(1500); await shot("painting"); go(); wait = null;
await settled("^Done"); await page.waitForFunction(() => document.querySelector(".studio-canvas img")?.naturalWidth > 0); await page.waitForTimeout(150); await shot("picture");
assert.equal(painted[0].shape, "wide"); assert.match(painted[0].words, /white lighthouse/); assert.equal(painted[0].from, undefined);
// A change is painted from the picture itself, and both versions stay.
await page.fill("[aria-label='How to change this picture']", "make it sunset"); await page.click("button:text-is('Change it')"); await settled("^Done"); await page.waitForTimeout(150);
assert.equal(painted[1].from, "00000000-0000-4000-8000-000000000001"); assert.equal(painted[1].words, "make it sunset"); assert.match(await page.inputValue("[aria-label='What the painter was told']"), /white lighthouse.*make it sunset$/); assert.equal(await page.locator(".studio-strip button").count(), 2); await shot("versions");
// One that fails is taken out again and says why.
refuse = "This PC ran out of memory while painting."; await page.click("button:text-is('Paint a new one')"); await settled("ran out of memory"); refuse = ""; assert.equal(await page.locator(".studio-strip button").count(), 2);
await page.click("[data-studio=tools] .studio-gold"); await settled("^Saved"); assert.equal(saved.at(-1)[0], "Lighthouse in a storm.png"); assert.equal(saved.at(-1)[1].subarray(1, 4).toString(), "PNG");
assert.deepEqual(await tooWide(page, "#studio, #studio .pulse-info"), []);
await page.click("[data-studio=close]"); assert.match(await lastReply(), /^I painted “Lighthouse in a storm”/);
// Refused by the description step: nothing is painted and nothing is left behind.
const before = painted.length; await say("paint a picture of a famous singer"); await settled("does not make that kind"); assert.equal(painted.length, before); assert.equal(await page.locator("[data-studio=list] li").count(), 1);
await page.selectOption("#studio-kind", "picture"); await page.fill("#studio-ask", "a nude woman"); await page.press("#studio-ask", "Enter"); await settled("does not make that kind"); assert.equal(painted.length, before);
// A picture on a slide, and in the PowerPoint file.
await page.selectOption("#studio-kind", "slides"); await page.fill("#studio-ask", "the sea"); await page.press("#studio-ask", "Enter"); await settled("^Done");
await page.locator(".studio-strip button").nth(1).click(); await page.click("button:text-is('Add a picture')"); await settled("^Done"); await page.waitForFunction(() => document.querySelector(".studio-main .studio-frame img")?.naturalWidth > 0); await page.waitForTimeout(150); await shot("slide");
const spill = await page.evaluate(() => [...document.querySelectorAll(".studio-main .studio-text")].filter(n => n.firstChild.offsetHeight > n.clientHeight * 1.06).map(n => n.textContent)); assert.deepEqual(spill, []);
await page.click("[data-studio=tools] .studio-gold"); await settled("^Saved"); assert.ok(saved.at(-1)[1].includes("ppt/media/"), "the picture is in the file"); (await import("node:fs")).writeFileSync(`${app.out}/The Sea.pptx`, saved.at(-1)[1]);
// Deleting the work deletes its file.
await page.click("#studio button:text-is('Delete')"); await page.click("#studio button:text-is('Delete for good?')"); await page.waitForTimeout(100); assert.equal(removed.length, 1);
await page.reload(); await page.waitForTimeout(800); await openAbility(page, "nav-studio"); await page.click("[data-studio=list] button"); await page.waitForFunction(() => document.querySelector(".studio-canvas img")?.naturalWidth > 0);
assert.deepEqual(errors, []); await context.close();

// Without the download she says what is missing; a phone says where it works.
ready = false;
for (const [options, words] of [[DESKTOP, "needs her paints"], [PHONE, "Windows PC"]]) {
  const other = await app.open(options); const later = other.page.locator('#first-run [data-first="later"]'); if (await later.isVisible()) await later.click(); await other.say("draw a sleeping cat"); await other.page.waitForFunction(words => document.querySelector("[data-studio=status]").textContent.includes(words), words);
  assert.equal(painted.length, 4); if (options === PHONE) assert.deepEqual(await tooWide(other.page, "#studio, #studio .pulse-bar"), []); assert.deepEqual(other.errors, []); await other.context.close();
}
await app.close(); console.log(`Pictures: every check passed. Captures are in ${app.out}`);
