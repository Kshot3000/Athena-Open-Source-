// The two pictures of the Windows installer, taken from the app itself: her orb
// over Olympus beside the first and last page, and a strip over the others.
//   NODE_PATH=$(npm root -g) node release/installer_pictures.mjs [folder for big ones to look at]
// Writes src-tauri/icons/installer-side.bmp (164 x 314) and installer-head.bmp
// (150 x 57), the sizes NSIS asks for. build_easy_installer.py names them.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { PHONE, launch } from "../tests/view-harness.mjs";

const [, , big] = process.argv, icons = new URL("../src-tauri/icons/", import.meta.url);
const app = await launch("/tmp/installer-pictures", {});
// 24 bits a dot, rows from the bottom up, each row a multiple of four bytes.
function bmp({ width, height, dots }) {
  const row = Math.ceil(width * 3 / 4) * 4, file = Buffer.alloc(54 + row * height);
  file.write("BM"); file.writeUInt32LE(file.length, 2); file.writeUInt32LE(54, 10); file.writeUInt32LE(40, 14); file.writeInt32LE(width, 18); file.writeInt32LE(height, 22);
  file.writeUInt16LE(1, 26); file.writeUInt16LE(24, 28); file.writeUInt32LE(row * height, 34); file.writeInt32LE(3780, 38); file.writeInt32LE(3780, 42);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) file[54 + (height - 1 - y) * row + x * 3 + c] = dots[(y * width + x) * 4 + 2 - c];
  return file;
}
const { page, context } = await app.open({ ...PHONE, viewport: { width: 410, height: 785 }, deviceScaleFactor: 2, reducedMotion: "reduce" }, { storage: { "athena.tour": "done", "athena.graphics.v1": "ultra", "athena.home.sky.v1": "clear" } });
const sheet = await context.newPage(); await page.bringToFront();
/** A picture of a part of the page, made as small as the installer wants it. */
async function keep(name, width, height, clip) {
  const shot = (await page.screenshot({ clip })).toString("base64"); if (big) writeFileSync(join(big, `installer-${name}.png`), Buffer.from(shot, "base64"));
  const dots = await sheet.evaluate(async ([shot, width, height]) => {
    let from = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob());
    // Halved again and again, so a thin line stays a line.
    while (from.width > width * 2) { const half = new OffscreenCanvas(from.width / 2, from.height / 2); half.getContext("2d").drawImage(from, 0, 0, half.width, half.height); from = half; }
    const small = new OffscreenCanvas(width, height), pen = small.getContext("2d"); pen.imageSmoothingQuality = "high"; pen.drawImage(from, 0, 0, width, height);
    return [...pen.getImageData(0, 0, width, height).data];
  }, [shot, width, height]);
  writeFileSync(new URL(`installer-${name}.bmp`, icons), bmp({ width, height, dots }));
}
await page.waitForTimeout(3000);
await page.addStyleTag({ content: `
  .sidebar,.oly-console,.oly-greet,.welcome,#athena-greeting,header{visibility:hidden!important}
  #word{position:fixed;z-index:99;inset:436px 0 auto;text-align:center;font:500 54px/1 Cinzel;letter-spacing:.04em;background:linear-gradient(#ffe9b0,#f1c265 55%,#d79f3c);background-clip:text;color:#0000;filter:drop-shadow(0 2px 6px #020a1e)}
  #head{position:fixed;z-index:100;inset:0 auto auto 0;width:300px;height:114px;background:linear-gradient(100deg,#163a80,#0b2152 46%,#071638)}
  #head i{position:absolute;left:0;top:0;width:112px;height:112px;background:center/118% no-repeat;mask:radial-gradient(closest-side,#000 80%,#0000 97%)}
  #head #word{position:absolute;inset:38px 0 auto 104px;font-size:41px}
  #head::after{content:"";position:absolute;inset:auto 0 0;height:3px;background:linear-gradient(90deg,#ffe9b0,#d79f3c)}` });
await page.evaluate(() => document.body.append(Object.assign(document.createElement("div"), { id: "word", textContent: "Athena" })));
await page.waitForTimeout(1500);
await keep("side", 164, 314, { x: 0, y: 0, width: 410, height: 785 });
const core = await page.$eval("#oly-core", node => { const { left, top, width } = node.getBoundingClientRect(); return { x: left, y: top, width, height: width }; });
const orb = (await page.screenshot({ clip: core })).toString("base64");
await page.evaluate(orb => { const head = document.createElement("div"), ball = document.createElement("i"); head.id = "head"; ball.style.backgroundImage = `url(data:image/png;base64,${orb})`; head.append(ball, document.getElementById("word")); document.body.append(head); }, orb);
await page.waitForTimeout(500);
await keep("head", 150, 57, { x: 0, y: 0, width: 300, height: 114 });
await app.close();
