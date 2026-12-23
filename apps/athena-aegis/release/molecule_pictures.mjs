// The small pictures in the list of the Molecules view, drawn by the view's own
// scene from the shapes it shows. Run again after shapes are added:
//   NODE_PATH=$(npm root -g) ATHENA_SHARP=1 node release/molecule_pictures.mjs
// Writes ui/assets/molecules/list.webp and ui/molecule-pictures.mjs.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "../tests/view-harness.mjs";

const SIDE = 88, ACROSS = 14, ui = new URL("../ui/", import.meta.url);
const app = await launch(mkdtempSync(join(tmpdir(), "molecules-")), { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const { page, errors } = await app.open({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
const made = await page.evaluate(async ([side, across]) => {
  const canvas = document.createElement("canvas"), labels = document.createElement("div"); canvas.style.cssText = `position:fixed;left:0;top:0;width:${side * 2}px;height:${side * 2}px`; document.body.append(canvas, labels);
  const source = await import("./molecule-source.mjs"), { createMoleculeScene } = await import("./molecule-scene.mjs"), scene = await createMoleculeScene(canvas, { labels, phone: false, onPick() {}, colourOf: source.colourOf }); scene.alone();
  const ids = source.LIBRARY.map(m => m.id), down = Math.ceil(ids.length / across), sheet = Object.assign(document.createElement("canvas"), { width: across * side, height: down * side }), pen = sheet.getContext("2d"); pen.imageSmoothingQuality = "high";
  scene.start({ motion: () => false, voice: () => 0 }); scene.stop();
  for (const [n, id] of ids.entries()) {
    let m = source.moleculeById(id); if (source.isProtein(m)) m = source.unfoldProtein(m, await (await fetch(`./vendor/molecules/proteins/${id}.bin`)).arrayBuffer());
    await scene.show(m, { arriving: false }); scene.settle(0, 0); pen.drawImage(canvas, n % across * side, Math.floor(n / across) * side, side, side); await new Promise(requestAnimationFrame);
  }
  return { ids, down, picture: sheet.toDataURL("image/webp", 0.86) };
}, [SIDE, ACROSS]);
await app.close(); if (errors.length) throw new Error(errors.join("\n"));
writeFileSync(new URL("assets/molecules/list.webp", ui), Buffer.from(made.picture.split(",")[1], "base64"));
writeFileSync(new URL("molecule-pictures.mjs", ui), `/** Where each shape stands in assets/molecules/list.webp. Made by release/molecule_pictures.mjs. */\nexport const PICTURES = Object.freeze({ across: ${ACROSS}, down: ${made.down}, ids: Object.freeze(${JSON.stringify(made.ids).replaceAll('","', '", "')}) });\n`);
console.log(`${made.ids.length} pictures, ${Math.round(made.picture.length * 0.75 / 1024)} KB`);
