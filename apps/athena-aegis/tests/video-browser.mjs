// VIDEO-1 browser proof. Usage: node tests/video-browser.mjs [output folder]
// The film maker is a stand-in that returns a drawn test clip; pictures.rs runs the real one.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const saved = [], made = [], removed = [], files = new Map();
let ready = true, wait = null, draw, clip, model = "";
const pack = (id, kind, title, there) => ({ id, kind, title, model: null, starter: false, license: "Apache-2.0", state: there ? "ready" : "missing", bytes_done: there ? 5e9 : 0, bytes_total: 5e9, active: false });
const app = await launch(process.argv[2] ?? "video-captures", {
  answer: prompt => { model = prompt; return /famous singer/.test(prompt) ? "NO" : /^Describe a silent video/.test(prompt) ? "Tall waves roll in and break around a white lighthouse at night while its beam turns slowly. The camera stays still. Deep blues, warm gold light, soft rain." : "A white lighthouse stands on black rocks at night. Its beam cuts through the rain. Thick oil paint."; },
  native: async (command, args) => {
    if (command === "pack_list") return [pack("pictures-flux2-klein", "pictures", "Painting pictures", true), pack("videos-fastwan22", "videos", "Making videos", ready)];
    if (command === "make_picture" || command === "make_video") {
      made.push([command, args.request]); if (wait) await wait;
      const id = `00000000-0000-4000-8000-${String(made.length).padStart(12, "0")}`; files.set(id, command === "make_video" ? clip : await draw()); return { id, width: 832, height: 480, seconds: 95 };
    }
    if (command === "read_picture") { const bytes = files.get(args.id); if (!bytes) throw new Error("gone"); assert.equal(!!args.video, bytes === clip); return [...bytes]; }
    if (command === "remove_picture") { removed.push(args.id); files.delete(args.id); return null; }
    if (command === "stop_picture") return null;
    if (command === "save_made_file") { saved.push([args.name, Buffer.from(args.data, "base64")]); return args.name; }
    throw new Error("Not in this stand-in");
  },
});
const { page, context, errors, shot, say, lastReply } = await app.open(DESKTOP);
await page.keyboard.press("Escape");
const brush = await context.newPage();
draw = async () => { await brush.setViewportSize({ width: 672, height: 384 }); await brush.setContent(`<body style="margin:0;height:100vh;background:linear-gradient(#14274a,#0a5a78 60%,#04202e);display:grid;place-items:center;color:#fff;font:700 28px sans-serif">Test picture</body>`); return brush.screenshot(); };
// A second of a moving bar, so nothing here passes for the film maker's work.
clip = Buffer.from(await brush.evaluate(async () => {
  const c = document.createElement("canvas"); c.width = 416; c.height = 240; const g = c.getContext("2d"), parts = [], film = new MediaRecorder(c.captureStream(24), { mimeType: "video/webm;codecs=vp8" });
  film.ondataavailable = e => parts.push(e.data); const ended = new Promise(r => { film.onstop = r; }); film.start();
  for (let i = 0; i < 24; i++) { g.fillStyle = "#123c66"; g.fillRect(0, 0, 416, 240); g.fillStyle = "#ffd27a"; g.fillRect(i * 16, 110, 40, 20); g.font = "20px sans-serif"; g.fillText("Test clip", 20, 40); await new Promise(r => setTimeout(r, 42)); }
  film.stop(); await ended; return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
}));
const settled = words => page.waitForFunction(words => new RegExp(words).test(document.querySelector("[data-studio=status]").textContent), words).catch(async error => { throw new Error(`${words}: ${await page.textContent("[data-studio=status]")} ${errors.join()} ${error.message}`); });
const plays = () => page.waitForFunction(() => document.querySelector(".studio-canvas video")?.videoWidth > 0);

// By asking.
let go; wait = new Promise(r => { go = r; });
await say("make a video of waves breaking on a lighthouse"); await page.waitForSelector("#studio[open]"); await settled("Setting up the scene"); await page.waitForTimeout(400); await shot("filming"); go(); wait = null;
await settled("^Done"); await plays(); await page.waitForTimeout(300); await shot("video");
assert.equal(made[0][0], "make_video"); assert.deepEqual([made[0][1].shape, made[0][1].from], ["wide", undefined]); assert.match(made[0][1].words, /Tall waves/);
assert.deepEqual(await tooWide(page, "#studio, #studio .pulse-info"), []);
await page.click("[data-studio=tools] .studio-gold"); await settled("^Saved"); assert.equal(saved.at(-1)[0], "Waves breaking on a lighthouse.webm"); assert.deepEqual(saved.at(-1)[1], clip);
await page.click("button:text-is('Make a new one')"); await settled("^Done"); assert.equal(await page.locator(".studio-strip video").count(), 2); await plays(); await page.waitForTimeout(200); await shot("two");
await page.click("[data-studio=close]"); assert.match(await lastReply(), /^I made the video “Waves breaking on a lighthouse”/);

// From a picture she painted: by its button, and by saying so.
await say("paint me a lighthouse in a storm"); await settled("^Done"); await page.waitForTimeout(1200); await shot("picture");
const picture = made.at(-1); assert.equal(picture[0], "make_picture"); const from = `00000000-0000-4000-8000-${String(made.length).padStart(12, "0")}`;
await page.fill("[aria-label='What should move']", "the light turns"); await page.click("button:text-is('Make it move')"); await settled("^Done"); await plays();
assert.deepEqual([made.at(-1)[0], made.at(-1)[1].from], ["make_video", from]); assert.match(model, /begins with this picture.*white lighthouse.*the light turns/s); assert.equal(await page.locator("#studio .pulse-info select[aria-label=Shape]").count(), 0);
await page.locator("[data-studio=browse]").click().catch(() => {}); await page.locator("[data-studio=list] button").nth(1).click(); await page.click("[data-studio=close]");
await say("make it move"); await settled("^Done"); assert.deepEqual([made.at(-1)[0], made.at(-1)[1].from], ["make_video", from]); await page.click("[data-studio=close]"); assert.match(await lastReply(), /^I made the video/);
// The picture's file stays for the videos that begin with it, and goes with the last of them.
const drop = async at => { await page.locator("[data-studio=list] button").nth(at).click(); await page.click("#studio button:text-is('Delete')"); await page.click("#studio button:text-is('Delete for good?')"); await page.waitForTimeout(100); };
await page.evaluate(() => document.getElementById("nav-studio").click()); await page.locator("[data-studio=browse]").click().catch(() => {});
await drop(2); assert.equal(removed.includes(from), false); await drop(0); assert.equal(removed.includes(from), false); await drop(0); assert.equal(removed.includes(from), true);
// Refused: nothing is made and nothing is left behind.
const before = made.length; await page.click("[data-studio=close]"); await say("make a video of a famous singer"); await settled("does not make that kind"); assert.equal(made.length, before);
await page.selectOption("#studio-kind", "video"); await page.fill("#studio-ask", "a nude woman"); await page.press("#studio-ask", "Enter"); await settled("does not make that kind"); assert.equal(made.length, before);
await page.reload(); await page.waitForTimeout(800); await page.evaluate(() => document.getElementById("nav-studio").click()); await page.waitForTimeout(400); await shot("start");
await page.locator("[data-studio=browse]").click().catch(() => {}); await page.locator("[data-studio=list] button").first().click(); await plays();
assert.deepEqual(errors, []); await context.close();

// Without the download she says what is missing; a phone says where it works.
ready = false;
for (const [options, words, name] of [[DESKTOP, "needs her camera", "missing"], [PHONE, "Windows PC", "phone"]]) {
  const other = await app.open(options); await other.page.keyboard.press("Escape"); await other.say("make a video of a sleeping cat"); await other.page.waitForFunction(words => document.querySelector("[data-studio=status]").textContent.includes(words), words);
  await other.page.waitForTimeout(1200); await other.shot(name); assert.equal(made.length, before); if (options === PHONE) assert.deepEqual(await tooWide(other.page, "#studio, #studio .pulse-bar"), []); assert.deepEqual(other.errors, []); await other.context.close();
}
await app.close(); console.log(`Videos: every check passed. Captures are in ${app.out}`);
