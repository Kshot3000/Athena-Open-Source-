// The small pictures in the list of the Physics playground, drawn by the
// view's own scene. Run again after a thing is added or looks different:
//   NODE_PATH=$(npm root -g) ATHENA_SHARP=1 node release/physics_pictures.mjs [folder for the big ones]
// Writes ui/assets/physics/list.webp, in the order of SCENES. With a folder it
// also writes temple.png there, for the pictures on the Explore page.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "../tests/view-harness.mjs";

const SIDE = 96, [, , big] = process.argv, ui = new URL("../ui/", import.meta.url);
const app = await launch(mkdtempSync(join(tmpdir(), "physics-")), { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const { page, errors } = await app.open({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
const made = await page.evaluate(async ([side, big]) => {
  const canvas = document.createElement("canvas"); canvas.style.cssText = `position:fixed;left:0;top:0;width:${side * 3}px;height:${side * 3}px`; document.body.append(canvas);
  const { SCENES } = await import("./physics-source.mjs"), S = await import("./physics-sim.mjs"), Y = await import("./physics-toys.mjs"), { createPhysicsScene } = await import("./physics-scene.mjs"), scene = await createPhysicsScene(canvas, { phone: false });
  const pile = (pieces, more) => { const made = S.createPile(pieces, { gravity: 9.81, edge: 12, ...more }); scene.showPile(made, pieces); return made; }, run = (thing, seconds, each = () => {}) => { for (let i = 0; i < seconds * 60; i++) { thing.run(1 / 60); each(i); } };
  const set = {
    tower() { pile(S.towerPieces(12)); return [1.12]; }, temple() { pile(S.templePieces()); return [1.2]; }, dominoes() { const pieces = S.dominoPieces(120), p = pile(pieces, { slip: 0, grip: 1, settle: true }); p.push(0, Math.sin(pieces[0].turn) * 3, Math.cos(pieces[0].turn) * 3, 1); run(p, 2.6); return [1.25]; },
    orbits() { const o = Y.createOrbits({ dust: 5200 }); scene.showOrbits(o); run(o, 7, () => scene.syncOrbits(1 / 60)); return [1.9]; }, chaos() { const c = Y.createChaos({ gravity: 9.81 }); scene.showChaos(c); run(c, 7.4, () => scene.setChaos(c, true)); return [1.15]; },
    silk() { const s = Y.createSilk({ gravity: 9.81, air: 1.217 }); scene.showSilk(s); run(s, 4); scene.syncSilk(); return [1.35]; }, race() { const pull = [1.62, 9.81], air = [0, 1.217]; scene.showRace(["moon", "earth"]); const at = (i, thing, t) => Math.max(0, 1 - Y.fallenInAir(Y.FALLERS[thing], pull[i], air[i], t) / 10); scene.setRace(pull.map((_, i) => at(i, "ball", 1.1)), pull.map((_, i) => ({ h: at(i, "feather", 1.1), sway: 0.5 })), 1.1, (i, n, k) => k * 0.2 > 1.1 ? null : at(i, n ? "feather" : "ball", k * 0.2)); return [1.75]; },
    cradle() { const c = S.createCradle({ gravity: 9.81 }); scene.showCradle(5); c.lift(2, 0.75); scene.setCradle(c.angle, c.length); return [0.92]; }, wave() { scene.showWave(S.WAVE.count); const long = Array.from({ length: S.WAVE.count }, (_, i) => S.waveLength(i)); scene.setWave(long.map((_, i) => S.waveAngle(i, 3.1)), long); return [0.95]; },
  };
  const rest = time => new Promise(done => setTimeout(done, time)), sheet = Object.assign(document.createElement("canvas"), { width: SCENES.length * side, height: side }), pen = sheet.getContext("2d"); pen.imageSmoothingQuality = "high";
  /** Drawn a few times, because pictures of the world below arrive one after the other. */
  const draw = async (id, wide, tall, free, [zoom] = [1]) => { canvas.style.width = `${wide}px`; canvas.style.height = `${tall}px`; scene.look(id, true); scene.setWorld(["race", "orbits"].includes(id) ? "space" : "earth"); scene.scale(zoom); scene.setFree(free); await scene.ready(); await rest(600); return scene.still(); };
  const none = { top: 0, bottom: 0, left: 0, right: 0 };
  set.tower(); scene.setWorld("earth"); await rest(6000);
  for (const [n, { id }] of SCENES.entries()) { const zoom = set[id](); pen.drawImage(await draw(id, side * 3, side * 3, none, zoom), n * side, 0, side, side); }
  const out = { list: sheet.toDataURL("image/webp", 0.88) };
  if (big) { set.temple(); for (const [name, wide, tall, free, zoom] of [["card", 1280, 800, { ...none, top: 60, bottom: 60 }, 1.12], ["wide", 1600, 520, { ...none, left: 700, top: 26, bottom: 6 }, 1.1]]) { const image = await draw("temple", wide, tall, free, [zoom]), c = Object.assign(document.createElement("canvas"), { width: wide, height: tall }); c.getContext("2d").drawImage(image, 0, 0, wide, tall); out[name] = c.toDataURL("image/png"); } }
  return out;
}, [SIDE, Boolean(big)]);
await app.close(); if (errors.length) throw new Error(errors.join("\n"));
const bytes = data => Buffer.from(data.split(",")[1], "base64"); mkdirSync(new URL("assets/physics/", ui), { recursive: true }); writeFileSync(new URL("assets/physics/list.webp", ui), bytes(made.list));
if (big) { mkdirSync(big, { recursive: true }); for (const name of ["card", "wide"]) writeFileSync(join(big, `${name}.png`), bytes(made[name])); }
console.log(`${Math.round(bytes(made.list).length / 1024)} KB`);
