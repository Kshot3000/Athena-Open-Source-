// SMOOTH-3 browser proof: every full-screen 3D view opens from the chat at PC
// and phone size without an error, fits the window, draws, stops drawing when
// it is closed and later gives its graphics memory back. Prints how much work
// one picture is.
// Usage: NODE_PATH=$(npm root -g) node tests/views-browser.mjs <outdir> [view ...]
// On a phone it also holds still when untouched and lives through a fold.
// SIZES=fold-closed,fold-open tries the two screens of a folding phone.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const FOLD = { ...PHONE, deviceScaleFactor: 2.625 }, SIZES = { pc: DESKTOP, phone: PHONE, "fold-closed": { ...FOLD, viewport: { width: 411, height: 960 } }, "fold-open": { ...FOLD, viewport: { width: 832, height: 750 } } };
const VIEWS = {
  sky: ["show me the night sky"], molecules: ["show me the caffeine molecule"], graphs: ["plot sin(x)*cos(y) in 3d", "plot sin(x)"],
  chess: ["play chess"], solar: ["open the solar system"], "body-view": ["show me the heart"], water: ["open living water"],
  physics: ["open the physics playground"], instruments: ["open the piano"], places: ["open real places"], pulse: ["nav-pulse"], music: ["play some music"],
};
const [, , folder = "/tmp/views-browser", ...only] = process.argv;
const app = await launch(folder, { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });

/** Counts what each canvas is asked to draw. */
function count() {
  const drawn = globalThis.drawn = new Map(), P = WebGL2RenderingContext.prototype;
  const add = (gl, corners, copies) => { const c = gl.canvas, d = drawn.get(c) ?? drawn.set(c, { calls: 0, triangles: 0, frames: 0, at: -1 }).get(c), now = document.timeline.currentTime; d.calls++; d.triangles += corners / 3 * copies; if (d.at !== now) { d.at = now; d.frames++; } };
  for (const [name, corners, copies] of [["drawArrays", 2], ["drawElements", 1], ["drawArraysInstanced", 2, 3], ["drawElementsInstanced", 1, 4]]) {
    const real = P[name]; P[name] = function (...a) { add(this, a[0] === 4 ? a[corners] : 0, copies ? a[copies] : 1); return real.apply(this, a); };
  }
}
const work = (page, id) => page.evaluate(id => { let calls = 0, triangles = 0, frames = 0, pixels = 0; for (const c of document.getElementById(id).querySelectorAll("canvas")) { const d = globalThis.drawn.get(c); if (!d) continue; calls += d.calls; triangles += d.triangles; frames = Math.max(frames, d.frames); pixels = Math.max(pixels, c.width * c.height); } return { calls, triangles, frames, pixels }; }, id);

const problems = [];
async function tour(size, options) {
  const view = await app.open(options, { init: count }), { page } = view, rested = [];
  for (const [id, asks] of Object.entries(VIEWS)) {
    if (only.length && !only.includes(id) || size !== "pc" && id === "places") continue;
    const wrong = words => problems.push(`${size} ${id}: ${words}`);
    for (const [n, ask] of asks.entries()) {
      const errors = view.errors.length;
      if (ask.startsWith("nav-")) await page.evaluate(id => document.getElementById(id).click(), ask); else await view.say(ask);
      try { await page.waitForFunction(id => document.getElementById(id).open, id, { timeout: 12000 }); } catch { wrong(`"${ask}" did not open it: ${await view.lastReply()}`); await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close())); continue; }
      await page.waitForFunction(id => [...document.getElementById(id).querySelectorAll("canvas")].some(c => globalThis.drawn.get(c)?.frames > 0) || document.querySelector("#graphs[open] svg"), id, { timeout: 40000 }).catch(() => wrong("drew nothing"));
      if (id === "sky" && size !== "pc") await page.locator("#sky button", { hasText: /^Stop$/ }).click(); // she is showing the owner around
      await page.waitForTimeout(size === "pc" ? 3500 : 6000);
      const before = await work(page, id), from = Date.now(); await page.waitForTimeout(2000); const after = await work(page, id), spent = (Date.now() - from) / 1000;
      const frames = after.frames - before.frames, one = frames || after.frames || 1, share = frames ? [after.calls - before.calls, after.triangles - before.triangles] : [after.calls, after.triangles];
      console.log(`${size} ${id}${n ? " 2" : ""}: ${(frames / spent).toFixed(1)} pictures a second here, each ${Math.round(share[0] / one)} draws, ${Math.round(share[1] / one / 1000)}k triangles, ${(after.pixels / 1e6).toFixed(2)} megapixels`);
      await view.shot(`${size}-${id}${n ? "-2" : ""}`);
      if (size !== "pc") {
        // Untouched, a phone draws nothing more. These three move by themselves.
        if (!/water|physics|music/.test(id) && frames > 3) wrong(`draws ${frames} pictures though nothing moves`);
        if (frames / spent > 33) wrong("more than 30 pictures a second");
        // The phone is folded or opened while the view is on screen.
        const other = SIZES[size === "fold-open" ? "fold-closed" : "fold-open"].viewport;
        await page.setViewportSize(other); await page.waitForTimeout(900);
        const over = await tooWide(page, `#${id} > :not(.pulse-foot, [data-quiet])`); if (over.length) wrong(`wider than the window after folding: ${over}`);
        if (!n && after.frames && (await work(page, id)).frames <= after.frames) wrong("not drawn again after folding");
        await page.setViewportSize(options.viewport); await page.waitForTimeout(500);
      }
      const wide = await tooWide(page, `#${id} > :not(.pulse-foot, [data-quiet])`); if (wide.length) wrong(`wider than the window: ${wide}`);
      const cramped = await page.evaluate(id => [...document.getElementById(id).querySelectorAll("button")].filter(e => e.checkVisibility() && e.clientWidth && e.scrollWidth > e.clientWidth + 2).map(e => e.id || e.textContent.trim().slice(0, 24)), id); if (cramped.length) wrong(`words wider than their button: ${cramped.join(", ")}`);
      const lost = await page.evaluate(id => [...document.getElementById(id).querySelectorAll("button,input,select")].filter(e => { if (!e.checkVisibility()) return false; const b = e.getBoundingClientRect(); if (b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1) return false; for (let up = e.parentElement; up; up = up.parentElement) if (/auto|scroll/.test(getComputedStyle(up).overflow)) return false; return true; }).map(e => e.id || e.textContent.trim() || e.className), id);
      if (lost.length) wrong(`out of reach: ${lost.join(", ")}`);
      if (view.errors.length > errors) wrong(view.errors.slice(errors).join(" | "));
      await page.evaluate(id => document.getElementById(id).close(), id); await page.waitForTimeout(700);
      const closed = await work(page, id); await page.waitForTimeout(800); const later = await work(page, id);
      if (later.calls > closed.calls) wrong(`still draws after it is closed, ${later.calls - closed.calls} draws`);
      if (after.calls) rested.push(id);
    }
  }
  await page.waitForTimeout(size === "pc" ? 21500 : 1500);
  for (const id of new Set(rested)) { const { pixels } = await work(page, id); if (pixels > 1) problems.push(`${size} ${id}: kept ${(pixels / 1e6).toFixed(2)} megapixels after closing`); }
  // Opened again, each one draws as before.
  for (const id of new Set(rested)) {
    const was = (await work(page, id)).frames, ask = VIEWS[id][0];
    if (ask.startsWith("nav-")) await page.evaluate(id => document.getElementById(id).click(), ask); else await view.say(ask);
    await page.waitForFunction(([id, was]) => [...document.getElementById(id).querySelectorAll("canvas")].some(c => globalThis.drawn.get(c)?.frames > was && c.width > 1), [id, was], { timeout: 30000 }).catch(() => problems.push(`${size} ${id}: stayed dark when it was opened again`));
    await page.evaluate(id => document.getElementById(id).close(), id); await page.waitForTimeout(300);
  }
  if (view.errors.length) problems.push(`${size}: ${view.errors.join(" | ")}`);
  await view.context.close();
}
await Promise.all((process.env.SIZES ?? "pc,phone").split(",").map(size => tour(size, SIZES[size])));
await app.close();
assert.deepEqual(problems, []);
console.log("Every view opened, drew, fitted, stopped when closed and gave its memory back");
