// The small pictures in the list of the Graphs view and of the places to fly to,
// drawn by the view's own drawings. Run again after a thing is added, moves in
// the list or looks different:
//   NODE_PATH=$(npm root -g) ATHENA_SHARP=1 node release/graph_pictures.mjs [folder for the big ones]
// Writes ui/assets/graphs/list.webp in the order of THINGS and places.webp in
// the order of PLACES. With a folder it also writes card.png and wide.png there,
// for the pictures on the Explore page.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "../tests/view-harness.mjs";

const [, , big] = process.argv, ui = new URL("../ui/", import.meta.url);
const app = await launch(mkdtempSync(join(tmpdir(), "graphs-")), { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const { page, errors } = await app.open({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
const made = await page.evaluate(async big => {
  const SIDE = 96, THREE_TIMES = SIDE * 3, stage = (w, h) => { const c = document.createElement("canvas"); c.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px`; document.body.append(c); return c; }, rest = ms => new Promise(done => setTimeout(done, ms));
  const { THINGS } = await import("./graph-things.mjs"), { PLACES, JULIAS } = await import("./graph-deep.mjs"), S = await import("./graph-source.mjs"), L = await import("./graph-life.mjs"), N = await import("./graph-numbers.mjs"), P = await import("./graph-space.mjs"), { createPlane } = await import("./graph-scene.mjs"), { createSpace } = await import("./graph-space-scene.mjs"), { createDeep } = await import("./graph-deep-scene.mjs");
  const flat = stage(THREE_TIMES, THREE_TIMES), solid = stage(THREE_TIMES, THREE_TIMES), under = stage(THREE_TIMES, THREE_TIMES), tags = document.createElement("div"), plane = createPlane(flat, { onView() {}, phone: false }), space = await createSpace(solid, { labels: tags, phone: false }), deep = await createDeep(under, { phone: false }); deep.start();
  const settled = async () => { const from = performance.now(); await rest(120); while (!(deep.ready >= 4 || deep.settled) && performance.now() - from < 30000) await rest(50); return deep.still(); };
  const sheet = Object.assign(document.createElement("canvas"), { width: SIDE * THINGS.length, height: SIDE }), pen = sheet.getContext("2d"); pen.imageSmoothingQuality = "high";
  const night = (pen, x, w, h) => { const light = pen.createRadialGradient(x + w / 2, h * 0.45, 0, x + w / 2, h * 0.45, w * 0.75); light.addColorStop(0, "#0d2450"); light.addColorStop(1, "#050c1c"); pen.fillStyle = light; pen.fillRect(x, 0, w, h); };
  for (const [n, thing] of THINGS.entries()) {
    let image; night(pen, n * SIDE, SIDE, SIDE);
    if (thing.kind === "mandelbrot" || thing.kind === "julia") { deep.whole({ point: thing.kind === "julia" ? JULIAS[1] : null }); image = await settled(); }
    else if (thing.kind === "shape") { space.showShape(P.shapeById(thing.id), { arriving: false }); image = space.still({ bare: true, time: 5.4 }); }
    else if (thing.kind === "flow") { space.showFlow(P.flowById(thing.id), { arriving: false }); image = space.still({ bare: true, time: 2 }); }
    else if (thing.kind === "life") { const story = L.lifeById(thing.id), k = L.lifeStart(story), f = story.frame(k), w = f.x1 - f.x0, h = f.y1 - f.y0; plane.show(story.curves.map(([label, f]) => ({ kind: "curve", f, label })), k, { x0: f.x0 - w * 0.06, x1: f.x1 + w * 0.06, y0: f.y0 - h * (story.even ? 1.1 : 0.1), y1: f.y1 + h * (story.even ? 1.1 : 0.1) }, { arriving: false, wear: { names: story.axes, between: story.id === "savings" } }); image = plane.still({ bare: true }); }
    else if (thing.kind === "numbers") { const data = N.readNumbers("5\n8\n6\n11\n14"); plane.showChart({ ...data, look: "bars" }, { x0: -0.8, x1: 4.8, y0: -1, y1: 15.5 }, { arriving: false }); image = plane.still({ bare: true }); }
    else { const all = S.readFormulas(thing.formula), k = { ...S.startValues(all), ...(all[0].sliders.includes("t") ? { t: 1.1 } : {}) }, view = S.frameFor(all, k); if (all[0].kind === "surface") { space.show(all[0], k, view, { arriving: false }); image = space.still({ bare: true }); } else { plane.show(all, k, view, { arriving: false }); image = plane.still({ bare: true }); } }
    pen.drawImage(image, n * SIDE, 0, SIDE, SIDE);
  }
  under.style.width = "480px"; under.style.height = "300px"; await rest(400); deep.whole();
  const places = Object.assign(document.createElement("canvas"), { width: 240 * PLACES.length, height: 150 }), on = places.getContext("2d"); on.imageSmoothingQuality = "high";
  for (const [n, place] of PLACES.entries()) { deep.at({ ...place, wide: place.id === "endless" ? 1e-5 : place.wide * (place.id === "spirals" ? 7 : place.id === "elephants" ? 14 : place.id === "wheel" ? 11 : 8) }); on.drawImage(await settled(), n * 240, 0, 240, 150); }
  const out = { list: sheet.toDataURL("image/webp", 0.86), places: places.toDataURL("image/webp", 0.84) };
  if (big) for (const [name, w, h, wide, shift] of [["card", 1280, 800, 1.8e-10, 0], ["wide", 1600, 520, 2.4e-10, -0.2]]) { under.style.width = `${w}px`; under.style.height = `${h}px`; await rest(500); deep.whole(); deep.at({ ...PLACES[0], wide }); if (shift) deep.move(shift, 0); await rest(300); const image = await settled(), c = Object.assign(document.createElement("canvas"), { width: w, height: h }); c.getContext("2d").drawImage(image, 0, 0, w, h); out[name] = c.toDataURL("image/png"); }
  return out;
}, Boolean(big));
await app.close(); if (errors.length) throw new Error(errors.join("\n"));
const bytes = data => Buffer.from(data.split(",")[1], "base64"); mkdirSync(new URL("assets/graphs/", ui), { recursive: true }); for (const name of ["list", "places"]) writeFileSync(new URL(`assets/graphs/${name}.webp`, ui), bytes(made[name]));
if (big) { mkdirSync(big, { recursive: true }); for (const name of ["card", "wide"]) writeFileSync(join(big, `${name}.png`), bytes(made[name])); }
console.log(["list", "places"].map(name => `${name} ${Math.round(bytes(made[name]).length / 1024)} KB`).join(", "));
