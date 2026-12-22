// DRAW-1 browser proof of the whiteboard: the owner's pen, shapes and words,
// Athena's sketch and doodle, take back, erase, keep, save and look.
// Usage: NODE_PATH=$(npm root -g) node tests/draw-browser.mjs <outdir>
// ATHENA_LLM=http://127.0.0.1:8099 lets the real model plan the sketches.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, llm, tooWide } from "./view-harness.mjs";

const PLAN = "Subject: the water cycle\nTitle: The Water Cycle\nKind: cycle\n1. Ocean | the sun warms the water | ocean\n2. Vapor | rises and cools | cloud\n3. Rain | drops fall back down | rain\n4. River | flows to the sea | river";
const app = await launch(process.argv[2] ?? "/tmp/draw-browser", { answer: () => PLAN, native: command => { if (command === "save_made_file") return "whiteboard.png"; throw new Error("Not in this stand-in"); } });
for (const [name, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  const view = await app.open(options, { status: { vision: true } }), { page: p } = view, count = () => p.evaluate(() => JSON.parse(localStorage.getItem("athena.board.v1") ?? "[]").length), kinds = () => p.evaluate(() => JSON.parse(localStorage.getItem("athena.board.v1") ?? "[]").map(i => i.kind));
  await view.say("open the whiteboard"); await p.waitForSelector("#whiteboard[open]"); await p.waitForTimeout(400); await view.shot(`${name}-empty`);
  const mid = { x: options.viewport.width / 2, y: options.viewport.height * .4 }, drag = async (x0, y0, x1, y1) => { await p.mouse.move(x0, y0); await p.mouse.down(); for (let i = 1; i <= 12; i++) await p.mouse.move(x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12 + Math.sin(i) * 6); await p.mouse.up(); };
  await drag(mid.x - 140, mid.y - 60, mid.x + 60, mid.y - 80); assert.deepEqual(await kinds(), ["pen"]);
  await p.click("[data-tool=box]"); await drag(mid.x - 120, mid.y - 10, mid.x + 20, mid.y + 70); await p.keyboard.type("My idea"); await p.keyboard.press("Enter");
  await p.click("[data-tool=note]"); await p.mouse.click(mid.x + 40, mid.y - 20); await p.keyboard.type("Ask Sam about Friday"); await p.keyboard.press("Enter"); assert.deepEqual(await kinds(), ["pen", "box", "note"]);
  assert.match(await p.getAttribute("#whiteboard canvas", "aria-label"), /3 things on the board\. It says: My idea; Ask Sam about Friday/); await p.waitForTimeout(200); await view.shot(`${name}-own`);
  await p.click("[data-draw=undo]"); assert.equal(await count(), 2); await p.click("[data-draw=redo]"); assert.equal(await count(), 3);
  await p.click("[data-tool=erase]"); await p.mouse.move(mid.x - 60, mid.y - 90); await p.mouse.down(); await p.mouse.move(mid.x - 60, mid.y - 55, { steps: 6 }); await p.mouse.up(); assert.deepEqual(await kinds(), ["box", "note"]);
  await p.click("[data-tool=move]"); await p.mouse.move(mid.x - 60, mid.y + 40); await p.mouse.down(); await p.mouse.move(mid.x - 30, mid.y + 60, { steps: 4 }); await p.mouse.up(); await p.keyboard.press("Delete"); assert.deepEqual(await kinds(), ["note"]);
  await p.click("[data-draw=clear]"); assert.equal(await count(), 0);
  for (const [n, wish] of (llm ? ["the water cycle", "how a bill becomes law in the US", "my morning routine", "the parts of a plant", "how the internet works"] : ["the water cycle"]).entries()) {
    if (n) await p.click("[data-draw=clear]"); await p.fill("#draw-field", wish); await p.press("#draw-field", "Enter"); await p.waitForFunction(() => JSON.parse(localStorage.getItem("athena.board.v1") ?? "[]").length > 5); await p.waitForTimeout(3500); await view.shot(`${name}-drawing-${n}`);
    await p.waitForFunction(() => document.querySelector("[data-draw=go]").textContent === "Draw it", null, { timeout: 60_000 }); await p.waitForTimeout(300); await view.shot(`${name}-sketch-${n}`);
  }
  const before = await count(); await p.fill("#draw-field", "a cat"); await p.press("#draw-field", "Enter"); await p.waitForFunction(n => JSON.parse(localStorage.getItem("athena.board.v1")).length > n && document.querySelector("[data-draw=go]").textContent === "Draw it", before, { timeout: 60_000 }); await p.waitForTimeout(400); await view.shot(`${name}-cat`);
  await p.click("[data-draw=fit]"); await p.waitForTimeout(1200); await view.shot(`${name}-all`); assert.deepEqual(await tooWide(p, "#whiteboard, #whiteboard :not(.sr-only):not(.drawing-tools):not(.drawing-tools *)"), []);
  await p.click("[data-draw=save]"); await p.waitForFunction(() => /Saved/.test(document.querySelector("[data-draw=status]").textContent)); assert.ok(view.calls.some(c => c[0] === "save_made_file" && c[1].data.startsWith("iVBOR")));
  await p.click("[data-draw=look]"); await p.waitForFunction(() => !document.getElementById("whiteboard").open); assert.match(await p.inputValue("#prompt"), /What do you see on my whiteboard/); assert.ok(await p.locator(".photo-thumb").count()); const photo = await p.locator(".photo-thumb").first().getAttribute("src"); (await import("node:fs")).writeFileSync(`${process.argv[2] ?? "/tmp/draw-browser"}/${name}-look.jpg`, Buffer.from(photo.split(",")[1], "base64"));
  assert.deepEqual(view.errors, []); await view.context.close();
}
await app.close(); console.log("Whiteboard: pen, shapes, words, erase, move, undo, her sketches, save and look all work.");
process.exit(0);
