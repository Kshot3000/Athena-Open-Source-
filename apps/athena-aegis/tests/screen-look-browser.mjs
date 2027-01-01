// SCREEN-SEE-1 browser proof. Usage: node tests/screen-look-browser.mjs [output folder]
// The picture of the desktop is made up; screen_look.rs takes the real one.
import assert from "node:assert/strict";
import { DESKTOP, launch, PHONE } from "./view-harness.mjs";

const desk = (title, body) => `<body style="margin:0;height:100vh;background:linear-gradient(140deg,#254a72,#7fa6c4);font:22px/1.5 sans-serif"><div style="position:absolute;inset:90px 260px 120px;background:#fff;border-radius:10px;box-shadow:0 30px 80px #0007"><div style="padding:14px 24px;background:#e9edf2;border-radius:10px 10px 0 0">${title}</div><div style="padding:36px">${body}</div></div>`;
let picture = "", refuse = "", asked = [];
const app = await launch(process.argv[2] ?? "screen-captures", {
  answer: (prompt, request) => { asked.push(request.messages); return "It is a backup window. The backup stopped because the drive E: is full. It needs 12 GB more."; },
  native: (command, args) => {
    if (command !== "look_at_screen") throw new Error("Not in this stand-in");
    if (refuse) throw new Error(refuse);
    return { title: "Backup", shows: args.onlyWindow ? "window" : "screen", image: picture, covered: false };
  },
});
const { page, context, errors, calls, shot, say, lastReply } = await app.open(DESKTOP, { status: { vision: true } });
const scene = await context.newPage();
await scene.setViewportSize({ width: 1920, height: 1080 });
await scene.setContent(desk("Backup", "<h2>Backup stopped</h2><p>The drive E: is full. 12 GB more is needed.</p><p>Error 0x80070070</p>"));
const png = (await scene.screenshot()).toString("base64");
picture = await scene.evaluate(async png => { // PNG to a 24-bit bitmap, as Windows gives it.
  const image = await createImageBitmap(await (await fetch("data:image/png;base64," + png)).blob()), { width: w, height: h } = image;
  const pen = new OffscreenCanvas(w, h).getContext("2d"); pen.drawImage(image, 0, 0);
  const from = pen.getImageData(0, 0, w, h).data, row = w * 3 + 3 & ~3, file = new Uint8Array(54 + row * h), view = new DataView(file.buffer);
  file.set([66, 77]); [[2, file.length], [10, 54], [14, 40], [18, w], [22, h], [26, 1 | 24 << 16]].forEach(([at, value]) => view.setUint32(at, value, true));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, b = 54 + y * row + x * 3; file[b] = from[a + 2]; file[b + 1] = from[a + 1]; file[b + 2] = from[a]; }
  let text = ""; for (let i = 0; i < file.length; i += 32768) text += String.fromCharCode(...file.subarray(i, i + 32768)); return btoa(text);
}, png);
await scene.close();
const looks = () => calls.filter(call => call[0] === "look_at_screen").length;
const answered = n => page.waitForFunction(n => document.querySelectorAll("#messages .message").length === n && !document.querySelector("#send-button").hidden, n);

await say("What's on my screen?"); await answered(2);
assert.match(await lastReply(), /drive E: is full/); assert.equal(looks(), 1);
const sent = asked.at(-1).at(-1); assert.equal(sent.content, "What's on my screen?");
assert.equal(Buffer.from(sent.image, "base64").subarray(0, 2).toString("hex"), "ffd8", "a JPEG goes to the model");
assert.match(await page.textContent("#attached-document"), /Your screen/); await shot("asked");
// A follow-up is about the same picture; she does not look again.
await say("How much room does it need?"); await answered(4); assert.equal(looks(), 1);
await say("look at this window"); await answered(6); assert.equal(looks(), 2);
assert.match(await page.textContent("#attached-document"), /Window: Backup/); assert.equal(calls.findLast(call => call[0] === "look_at_screen")[1].onlyWindow, true);
// The button attaches the picture first, so the owner sees it before asking.
await page.click("#attached-document button"); await page.click("#oly-more > summary"); await page.click("#look-screen");
await page.waitForFunction(() => /Your screen/.test(document.querySelector("#attached-document").textContent)); assert.equal(asked.length, 3); await shot("before-asking");
// Refused by Windows: said plainly, the words stay, the model is not asked.
refuse = "Windows gave back an empty picture. The screen may be locked or protected.";
await say("What's on my screen?"); await page.waitForTimeout(400);
assert.equal(asked.length, 3); assert.equal(await page.inputValue("#prompt"), "What's on my screen?"); assert.match(await page.textContent("body"), /may be locked or protected/);
await context.close();

for (const [label, options, status, words] of [["no photo file", DESKTOP, {}, /brain I use can't see pictures/], ["phone", PHONE, { vision: true }, /on a Windows PC/]]) {
  const other = await app.open(options, { status }); refuse = "";
  assert.equal(await other.page.evaluate(() => document.querySelector("#look-screen").hidden), true, label);
  await other.say("What's on my screen?"); await other.page.waitForTimeout(400);
  assert.match(await other.page.textContent("body"), words, label); assert.equal(other.calls.some(call => call[0] === "look_at_screen"), false, label);
  errors.push(...other.errors); await other.context.close();
}
assert.deepEqual(errors, []); await app.close();
console.log(`Screen look: every check passed. Captures are in ${app.out}`);
