// WORLD-REST-1 browser proof: behind another window World stops drawing, also with space stations on
// their way, and goes on at once with the focus, a flight or a turn of the wheel.
// Usage: NODE_PATH=$(npm root -g) node tests/world-rest-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const now = Date.now(), fields = { OBJECT_NAME: "ISS (ZARYA)", OBJECT_ID: "1998-067A", EPOCH: new Date(now).toISOString().slice(0, 23), MEAN_MOTION: 15.49, ECCENTRICITY: 0.0006, INCLINATION: 51.63, RA_OF_ASC_NODE: 120, ARG_OF_PERICENTER: 80, MEAN_ANOMALY: 20, EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: "U", NORAD_CAT_ID: 25544, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 1000, BSTAR: 0.0001, MEAN_MOTION_DOT: 0.0001, MEAN_MOTION_DDOT: 0 };
const stations = `${Object.keys(fields).join()}\n${Object.values(fields).join()}\n`;
const native = (command, { id } = {}) => { if (command === "world_feed" && id === "stations") return { text: stations, fetched_at: now, stale: false, note: "" }; throw new Error("Not in this stand-in"); };
const app = await launch(process.argv[2] ?? "/tmp/world-rest", { native, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const { page, errors } = await app.open(DESKTOP, { storage: { "athena.world.sources.v6": "allowed" } });
  await page.evaluate(() => { globalThis.drawn = 0; const all = WebGL2RenderingContext.prototype; for (const name of ["drawElements", "drawArrays"]) { const own = all[name]; all[name] = function (...args) { if (this.canvas.closest?.("#world")) drawn++; return own.apply(this, args); }; } });
  await page.evaluate(() => document.getElementById("nav-world").click());
  await page.waitForFunction(() => document.querySelector("#world[open]") && drawn > 200, null, { timeout: 30_000 });
  await page.waitForTimeout(3000);
  const focus = on => page.evaluate(on => { document.hasFocus = () => on; dispatchEvent(new Event(on ? "focus" : "blur")); }, on);
  const during = async ms => { const from = await page.evaluate(() => drawn); await page.waitForTimeout(ms); return await page.evaluate(() => drawn) - from; };
  const stops = async what => { let many; for (let i = 0; i < 14; i++) if ((many = await during(2000)) === 0) return; assert.fail(`${what}: still ${many} strokes in two seconds`); };
  assert.ok(await during(2000) > 20, "with the focus she draws");
  await focus(false); await stops("behind another window");
  await focus(true); assert.ok(await during(1500) > 20, "the focus brings her back");
  await focus(false); await stops("behind another window again");
  // Windows turns the wheel of the window under the pointer, whichever has the focus.
  const box = await page.locator("#world canvas").first().boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); const still = await page.evaluate(() => drawn); await page.mouse.wheel(0, -400);
  // Without a graphics card one picture can take a second and more.
  await page.waitForFunction(still => drawn > still + 5, still, { timeout: 6000 }).catch(() => assert.fail("the wheel over her brings her back")); await stops("after the wheel");
  // The engine must not have given up when it was woken.
  await page.waitForTimeout(1500); assert.equal(await page.isVisible("#world [data-w=no-globe]"), false, "the globe is still there");
  await page.evaluate(() => document.querySelector("#world").close()); await focus(true); await stops("closed");
  assert.deepEqual(errors, []); console.log("World rest proof passed.");
} finally { await app.close(); }
