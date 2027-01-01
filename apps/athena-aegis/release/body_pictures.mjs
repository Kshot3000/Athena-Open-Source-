// The small pictures in the list of the Human body (BODY-FACES-1), drawn by the
// view's own scene from the body it shows. Run again after a stop is added:
//   NODE_PATH=$(npm root -g) ATHENA_SHARP=1 node release/body_pictures.mjs
// Writes ui/assets/body/list.webp and ui/body-pictures.mjs.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "../tests/view-harness.mjs";

const SIDE = 112, ACROSS = 6, ui = new URL("../ui/", import.meta.url);
const app = await launch(mkdtempSync(join(tmpdir(), "body-")), { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const { page, errors } = await app.open({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
const made = await page.evaluate(async ([side, across]) => {
  const canvas = document.createElement("canvas"); canvas.style.cssText = `position:fixed;left:0;top:0;width:${side * 3}px;height:${side * 3}px`; document.body.append(canvas);
  const { STOPS, partsOf, readBody } = await import("./body-source.mjs"), { JOURNEYS } = await import("./body-paths.mjs"), { createBodyScene } = await import("./body-scene.mjs");
  const book = await (await fetch("./vendor/body/body.json")).json(), zipped = new Response((await fetch("./vendor/body/body.bin")).body.pipeThrough(new DecompressionStream("gzip"))), body = readBody(book, new Uint8Array(await zipped.arrayBuffer()));
  const scene = await createBodyScene(canvas, body, { phone: false, onPick() {} }); scene.start({ motion: () => false, voice: () => 0 }); scene.stop();
  // A journey shows what it runs through; everything else shows the thing itself, muscles of the back from behind.
  const layer = (...names) => body.parts.filter(p => names.includes(p.layer)).map(p => p.id), stop = id => partsOf(body, STOPS.find(s => s.id === id)), ways = { food: [layer("digestion")], breath: [[...layer("airways"), ...stop("lungs")], stop("lungs")], blood: [layer("heart", "arteries"), stop("aorta")], sight: [[...stop("eyes"), ...stop("brain")]] };
  const behind = items => { const all = items.map(i => body.parts[i]).filter(p => p.layer === "muscles"); return all.length > items.length / 2 && all.reduce((sum, p) => sum + p.middle[2], 0) / all.length < -0.028 ? Math.PI + 0.35 : 0.35; };
  const ids = [...JOURNEYS, ...STOPS].map(({ id }) => id), down = Math.ceil(ids.length / across), sheet = Object.assign(document.createElement("canvas"), { width: across * side, height: down * side }), pen = sheet.getContext("2d"); pen.imageSmoothingQuality = "high";
  for (const [n, id] of ids.entries()) {
    const [items, focus = items] = ways[id] ?? [["hand-bones", "foot-bones", "biceps"].includes(id) ? stop(id).filter(i => body.parts[i].middle[0] > 0) : stop(id)]; /* one hand, seen near */ if (!items.length) throw new Error(id); scene.show({ items, focus, turn: behind(items) }); scene.mark([]); scene.settle(); pen.drawImage(canvas, n % across * side, Math.floor(n / across) * side, side, side);
    // Bright bones light up the night behind them: that is taken off again, so that all stand on the same dark.
    const cell = pen.getImageData(n % across * side, Math.floor(n / across) * side, side, side), px = cell.data, more = [0, 1, 2].map(k => Math.max(0, px[k] - [1, 6, 16][k])); for (let i = 0; i < px.length; i++) if (i % 4 < 3) px[i] = Math.max(0, px[i] - more[i % 4] * (1 - px[i] / 255)); pen.putImageData(cell, n % across * side, Math.floor(n / across) * side);
    await new Promise(requestAnimationFrame);
  }
  return { ids, down, picture: sheet.toDataURL("image/webp", 0.86) };
}, [SIDE, ACROSS]);
await app.close(); if (errors.length) throw new Error(errors.join("\n"));
mkdirSync(new URL("assets/body/", ui), { recursive: true }); writeFileSync(new URL("assets/body/list.webp", ui), Buffer.from(made.picture.split(",")[1], "base64"));
writeFileSync(new URL("body-pictures.mjs", ui), `/** Where each thing stands in assets/body/list.webp. Made by release/body_pictures.mjs. */\nexport const PICTURES = Object.freeze({ across: ${ACROSS}, down: ${made.down}, ids: Object.freeze(${JSON.stringify(made.ids).replaceAll('","', '", "')}) });\n`);
console.log(`${made.ids.length} pictures, ${Math.round(made.picture.length * 0.75 / 1024)} KB`);
