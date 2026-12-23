// HANDS-1 browser proof: hands turn, zoom, open and close the real views.
// Usage: node tests/hands-browser.mjs [output folder] [tracker|desktop|phone]
// The three parts stand alone, so they can run side by side.
// Needs Playwright. First the real tracker is loaded under the app's own
// security policy with a test camera. Then drawn hands stand in for the
// tracker's answers, so the gestures are exact and repeatable.
// HAND_VIDEO=<file.mjpeg> plays that film as the camera and only takes pictures.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { REACH } from "../ui/hand-source.mjs";
import { handAt } from "./hand-poses.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "hand-captures"), film = process.env.HAND_VIDEO;
mkdirSync(out, { recursive: true });
const policy = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8")).app.security.csp;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };

const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", ...(film ? [`--use-file-for-fake-video-capture=${resolve(film)}`] : [])] });
async function open(options, { drawn }) {
  const context = await browser.newContext({ permissions: ["camera"], ...options }), away = [], errors = [];
  await context.route("**/*", async route => {
    const url = new URL(route.request().url()), path = decodeURIComponent(url.pathname);
    if (url.hostname !== "localhost") { away.push(url.href); return route.abort(); }
    // The app sends its policy with its page, as here.
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] ?? "application/octet-stream", headers: path === "/" ? { "Content-Security-Policy": policy } : {} }); }
    catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(); page.setDefaultTimeout(15000);
  page.on("pageerror", error => errors.push(String(error)));
  await page.addInitScript(drawn => {
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.cameras = [];
    navigator.mediaDevices.getUserMedia = async want => { const stream = await ask(want); cameras.push({ want, stream }); return stream; };
    window.showing = [];
    if (!drawn) return;
    const Real = window.Worker;
    window.Worker = class { constructor(url, options) { if (!String(url).includes("hand-worker")) return new Real(url, options); }
      postMessage(data) { if (data.start) { setTimeout(() => this.onmessage({ data: { ready: true } })); return; } data.frame.close(); setTimeout(() => this.onmessage?.({ data: { at: data.at, hands: window.showing } }), 4); }
      terminate() { this.onmessage = null; } };
  }, drawn);
  await page.goto("http://localhost/"); await page.waitForSelector("#olympus[data-view=home]"); await page.waitForTimeout(1800);
  const start = async () => {
    await page.evaluate(() => document.querySelector("#nav-hands").click()); await page.waitForSelector("#hands-confirm[open]");
    assert.equal(await page.evaluate(() => cameras.length), 0, "no camera before the press");
  };
  const shot = (name, wait = 0) => page.waitForTimeout(wait).then(() => page.screenshot({ path: join(out, `${name}.png`) }));
  return { page, context, away, errors, start, shot };
}

const only = film ? "tracker" : process.argv[3], part = name => !only || only === name;
async function tracker() {
  const live = await open({ viewport: { width: 1440, height: 900 } }, { drawn: false });
  await live.start(); await live.shot("guide", 400); await live.page.click("[data-hands=start]");
  await live.page.waitForSelector("#hands[data-doing=none], #hands[data-doing=aim], #hands[data-doing=ready]", { state: "attached", timeout: 40000 });
  if (film) for (let i = 0; i < Number(process.env.HAND_SHOTS ?? 8); i++) await live.shot(`film-${i}`, 700);
  assert.deepEqual(live.away, [], "nothing leaves the device"); assert.deepEqual(live.errors, []);
  await live.page.click("[data-hands=stop]");
  assert.equal(await live.page.evaluate(() => cameras.every(({ stream }) => stream.getTracks().every(track => track.readyState === "ended"))), true, "the camera is off");
  await live.context.close();
}

async function drawn(label, options) {
  const { page, context, away, errors, start, shot } = await open(options, { drawn: true });
  await start(); await page.click("[data-hands=start]"); await page.waitForSelector("#hands[data-doing=none]", { state: "attached" });
  const { width, height } = page.viewportSize();
  const show = async (hands, wait = 420) => { await page.evaluate(hands => { showing = hands; }, hands.map(([pose, x, y]) => handAt(pose, x / width, y / height, REACH))); await page.waitForTimeout(wait); };
  const glide = async (pose, from, to, steps = 10) => { for (let i = 0; i <= steps; i++) await show([[pose, from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps]], 45); };
  const orbs = () => page.$$eval("#oly-nodes .oly-minor", all => all.filter(orb => orb.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map(orb => { const box = orb.getBoundingClientRect(); return { name: orb.querySelector(".oly-name").textContent, x: box.left + box.width / 2, y: box.top + box.height / 2 }; }));
  // Software drawing can be slow, so wait for the hand to be read, not for a guessed time.
  const until = doing => page.waitForSelector(`#hands[data-doing=${doing}]`, { state: "attached" });
  const reach = Math.min(170, width * .3);

  // A pinch on a star opens it (a phone has none, so there the card does); inside, the drawing turns and Close closes.
  const openView = async (name, view) => {
    const star = (await orbs()).find(orb => orb.name === name);
    if (star) {
      await show([["open", star.x, star.y]], 700); await until("ready");
      await show([["pinch", star.x, star.y]], 0); await until("hold"); await show([["open", star.x, star.y]], 0);
    } else await page.evaluate(id => document.getElementById(id).click(), `nav-${view.slice(1)}`);
    await page.waitForSelector(`${view}[open]`);
    assert.equal(await page.evaluate(() => { const badge = document.querySelector("#hands [data-hands=stop]"), box = badge.getBoundingClientRect(); return badge.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)); }), true, "the camera badge and its Stop stay on top");
  };
  const closeView = async view => {
    const button = await page.locator(`${view} :is(.pulse-close,[data-w=close])`).first().boundingBox(), spot = [button.x + button.width / 2, button.y + button.height / 2];
    await show([["open", ...spot]], 600); await until("ready"); await show([["pinch", ...spot]], 0); await until("hold"); await show([["open", ...spot]], 0);
    await page.waitForFunction(view => !document.querySelector(view).open, view); await show([]);
  };
  // What is drawn, as a small picture, so a turn can be told from standing still.
  const sight = async view => { const area = await page.locator(`${view} canvas`).first().boundingBox(); return (await page.screenshot({ clip: { x: area.x + area.width * .3, y: area.y + area.height * .3, width: area.width * .4, height: area.height * .4 } })); };
  for (const [name, view, wait] of (process.env.HAND_VIEWS ? JSON.parse(process.env.HAND_VIEWS) : [["Molecules", "#molecules", 2500], ["World", "#world", 6000], ["Chess", "#chess", 2500]])) {
    await openView(name, view); await page.waitForTimeout(wait);
    const centre = [width / 2, height * .45]; await show([["open", ...centre]]);
    const still = await sight(view); await show([["pinch", ...centre]]); await until("hold"); await glide("pinch", centre, [centre[0] + reach, centre[1] + 30]); await until("turn");
    await shot(`${label}-${view.slice(1)}`); await show([]); await page.waitForTimeout(300); assert.ok(!still.equals(await sight(view)), `${name} turns`);
    const small = await sight(view), pair = far => [["pinch", centre[0] - far, centre[1]], ["pinch", centre[0] + far, centre[1]]];
    await show(pair(50)); await until("zoom"); await show(pair(reach * .8), 600); await until("zoom"); await show([]); await page.waitForTimeout(300); assert.ok(!small.equals(await sight(view)), `${name} zooms`);
    await closeView(view);
  }

  // A question that needs the owner is out of reach.
  await page.evaluate(() => document.querySelector("#mic-confirm").showModal()); const yes = await page.locator("#mic-start").boundingBox();
  await page.evaluate(() => { window.pressed = 0; document.querySelector("#mic-start").addEventListener("click", event => { pressed++; event.stopImmediatePropagation(); }, true); });
  await show([["open", yes.x + 20, yes.y + 20]]); await show([["pinch", yes.x + 20, yes.y + 20]], 260); await show([["open", yes.x + 20, yes.y + 20]]);
  assert.equal(await page.evaluate(() => pressed), 0, "a hand cannot answer a question"); await page.evaluate(() => document.querySelector("#mic-confirm").close());

  await page.evaluate(() => document.querySelector("#nav-hands").click());
  assert.equal(await page.evaluate(() => cameras.length === 1 && cameras[0].want.audio === false && cameras[0].stream.getTracks()[0].readyState === "ended"), true);
  assert.equal(await page.locator("#hands").isVisible(), false);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scrolling");
  assert.deepEqual(away, []); assert.deepEqual(errors, []);
  await context.close();
}
try {
  if (part("tracker")) await tracker();
  if (part("desktop")) await drawn("desktop", { viewport: { width: 1440, height: 900 } });
  if (part("phone")) await drawn("phone", { viewport: { width: 390, height: 844 }, hasTouch: true });
  console.log("hands proof passed");
} catch (error) {
  for (const page of browser.contexts().flatMap(context => context.pages())) await page.screenshot({ path: join(out, "failed.png") }).catch(() => {});
  throw error;
} finally { await browser.close(); }
