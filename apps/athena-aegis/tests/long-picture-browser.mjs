// ASK-PAPER-1 browser proof: a screenshot of a whole chat, far longer than it is wide.
// Usage: NODE_PATH=$(npm root -g) node tests/long-picture-browser.mjs [folder]     ONLY=pc or phone
// The real models read its writing. The native layer is a stand-in: this proves
// what reaches her model, not how well the model answers.
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const SAY = ["Are you coming on Saturday?", "Yes, we arrive at 4:30 PM", "Bring the blue folder please", "The plumber wants $240 for it", "Ok, I will pay him on Friday"];
const asked = [], app = await launch(process.argv[2] ?? "/tmp/long-picture", { answer: content => { asked.push(content); return "They arrive at 4:30 PM."; } });
const draw = (page, lines) => page.evaluate(([say, lines]) => {
  const canvas = document.createElement("canvas"); canvas.width = 1080; canvas.height = 120 + lines * 130; const pen = canvas.getContext("2d");
  pen.fillStyle = "#ece5dd"; pen.fillRect(0, 0, canvas.width, canvas.height); pen.font = '38px "Liberation Sans", Arial, sans-serif';
  for (let i = 0; i < lines; i++) { const text = `${i + 1}. ${say[i % say.length]}`, wide = pen.measureText(text).width, x = i % 2 ? 1000 - wide : 40, y = 60 + i * 130; pen.fillStyle = i % 2 ? "#dcf8c6" : "#fff"; pen.fillRect(x - 20, y - 18, wide + 40, 80); pen.fillStyle = "#111"; pen.fillText(text, x, y + 36); }
  return canvas.toDataURL("image/png").split(",")[1];
}, [SAY, lines]);
try {
  for (const [size, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size)) {
    asked.length = 0;
    const { page, errors, shot, context, say, lastReply } = await app.open({ ...options, reducedMotion: "reduce" }, { status: { vision: true } });
    const LINES = 40, file = { name: "Family chat.png", mimeType: "image/png", buffer: Buffer.from(await draw(page, LINES), "base64") };
    // In the chat: asked at once, the question waits until the writing is read.
    await page.setInputFiles("#attach-photo-file", file); await page.waitForFunction(() => /very long/.test(document.body.textContent), null, { timeout: 15_000 }); await shot(`${size}-reading`);
    const began = Date.now(); await page.fill("#prompt", "When do they arrive?"); await page.press("#prompt", "Enter");
    await page.waitForFunction(() => /They arrive at 4:30/.test(document.body.textContent), null, { timeout: 70_000 }); console.log(`${size}: read and asked in ${Date.now() - began} ms`);
    const sent = JSON.stringify(asked.at(-1)); for (let i = 0; i < LINES; i++) assert.ok(sent.includes(`${i + 1}. ${SAY[i % SAY.length]}`), `line ${i + 1}`); await shot(`${size}-answer`);
    // An ordinary photo is not read first.
    await page.setInputFiles("#attach-photo-file", { ...file, name: "Short.png", buffer: Buffer.from(await draw(page, 12), "base64") }); await page.waitForFunction(() => /Short/.test(document.getElementById("attached-document").textContent));
    await say("What is this?"); assert.doesNotMatch(JSON.stringify(asked.at(-1)), /writing in this picture/); assert.match(await lastReply(), /4:30/);
    assert.deepEqual(errors, []); await context.close(); console.log(`${size}: ok`);
  }
} finally { await app.close(); }
