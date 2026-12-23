// DRAW-2: the picture on the whiteboard's card in Explore: her doodles on the
// real board, without a word in them, so it holds in every language.
//
//   NODE_PATH=$(npm root -g) node release/draw_picture.mjs <folder>
//
// writes draw.png, 1280 x 800. The app has it as ui/assets/abilities/draw.webp,
// 640 x 400, quality 84.
import { launch } from "../tests/view-harness.mjs";
import { doodleStrokes } from "../ui/draw-source.mjs";

const out = process.argv[2] ?? "/tmp/draw-picture", items = []; let seed = 5;
const doodle = (name, ink, x, y, w, size, g) => { for (const stroke of doodleStrokes(name, { x: x - w / 2, y: y - w * .4, w, h: w * .8 })) items.push({ kind: "pen", ink, size, g, seed: seed++, points: stroke.map(p => [p.x, p.y, .5]) }); };
const arrow = (a, b, bend) => items.push({ kind: "arrow", ink: "gold", line: 4.4, x: 0, y: 0, w: 1, h: 1, a, b, bend, seed: seed++ });
doodle("sun", "gold", -330, -150, 210, 6, "sun"); doodle("cloud", "light", 60, -210, 250, 6, "cloud"); doodle("rain", "leaf", 390, -20, 210, 5.5, "rain"); doodle("flower", "coral", 150, 210, 200, 5.5, "flower"); doodle("butterfly", "violet", -270, 190, 200, 5.5, "fly");
arrow("sun", "cloud", .16); arrow("cloud", "rain", .16); arrow("rain", "flower", .16); arrow("flower", "fly", .16); arrow("fly", "sun", .16);
const app = await launch(out), view = await app.open({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }, { storage: { "athena.board.v1": JSON.stringify(items) } }), { page } = view;
await page.addStyleTag({ content: "#whiteboard>:not(canvas){visibility:hidden!important}#whiteboard{inset:0!important;width:100vw!important;--view-gap:0px}" });
await page.evaluate(() => document.getElementById("nav-draw").click()); await page.waitForTimeout(900); await page.click("[data-draw=fit]", { force: true }).catch(() => {}); await page.evaluate(() => { const board = document.querySelector("#whiteboard [data-draw=canvas]"); board.blur(); board.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, clientX: 640, clientY: 400, cancelable: true })); });
await page.waitForTimeout(500); await view.shot("draw"); await app.close(); process.exit(0);
