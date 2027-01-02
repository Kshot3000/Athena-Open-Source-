// HOVER-1 browser proof: the words on every button stay readable while it is
// pointed at. axe-core only sees buttons at rest, and a shared hover colour
// once took the gold from under dark words ("Download and wake her").
// Usage: NODE_PATH=$(npm root -g) node tests/hover-browser.mjs
// The browser itself puts every button and link in its pointed-at state, also
// those that are hidden or scrolled away, so none is skipped.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const views = ["", ...[...(await readFile(join(ui, "index.html"), "utf8")).matchAll(/id="([\w-]+)" class="ability" aria-haspopup="dialog"/g)].map(m => m[1]), "tour-start"];
const BUTTONS = "button:not(:disabled),a[href],summary";
const browser = await chromium.launch(), faint = new Map(), broken = [];

// Runs in the page: the contrast of the words on every button, as it looks now.
function readable(selector) {
  const colour = text => { const n = (text.match(/[\d.]+/g) ?? [0, 0, 0, 0]).map(Number), k = text.startsWith("color(srgb") ? 255 : 1; return [n[0] * k, n[1] * k, n[2] * k, n[3] ?? 1]; };
  const over = (top, under) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3]));
  const light = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const ground = element => {
    const layers = [];
    for (let up = element; up; up = up.parentElement) {
      const style = getComputedStyle(up), painted = style.backgroundImage.match(/rgba?\([^)]*\)|color\(srgb[^)]*\)/);
      if (painted) layers.push(colour(painted[0]));
      layers.push(colour(style.backgroundColor));
    }
    return layers.reverse().reduce((under, top) => over(top, under), [5, 11, 24]);
  };
  return [...document.querySelectorAll(selector)].flatMap(button => {
    const words = [button, ...button.querySelectorAll("*")].filter(e => !e.closest("svg") && !/text/.test(getComputedStyle(e).backgroundClip) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()));
    if (!words.length) return [];
    return [{
      pointed: button.matches(":hover"), name: `${button.id || button.className || button.parentElement.className}: ${button.textContent.trim().replace(/\s+/g, " ").slice(0, 40)}`,
      contrast: Math.min(...words.map(e => { const under = ground(e), [a, b] = [light(over(colour(getComputedStyle(e).color), under)), light(under)].sort((x, y) => y - x); return (a + .05) / (b + .05); })),
    }];
  });
}

async function look(contrast) {
  const page = await browser.newPage({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" });
  page.on("pageerror", error => broken.push(String(error)));
  await page.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  // Colours do not need the moving pictures.
  await page.addInitScript(() => { for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) if (kind.prototype[name]) kind.prototype[name] = () => {}; });
  await page.goto("http://localhost/"); await page.waitForTimeout(800);
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  if (contrast) await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  const tools = await page.context().newCDPSession(page); await tools.send("DOM.enable"); await tools.send("CSS.enable");
  let seen = 0;
  for (const view of views) {
    await page.evaluate(id => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); if (id) document.getElementById(id).click(); }, view); await page.waitForTimeout(250);
    let buttons, missed;
    // A list that is drawn again in between has new buttons, so it is pointed at again.
    for (let turn = 0; turn < 6 && (!turn || missed.length); turn += 1) {
      const { root } = await tools.send("DOM.getDocument", { depth: 0 }), { nodeIds } = await tools.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: BUTTONS });
      await Promise.all(nodeIds.map(nodeId => tools.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["hover"] }).catch(() => {})));
      buttons = await page.evaluate(readable, BUTTONS); missed = buttons.filter(b => !b.pointed);
    }
    seen = Math.max(seen, buttons.length);
    // One that was not in that state would pass without being looked at.
    assert.deepEqual(missed.map(b => b.name), [], `${view || "main"}: not pointed at`);
    for (const b of buttons) if (b.contrast < 4.5) faint.set(`${contrast ? "more contrast, " : ""}${b.name}`, b.contrast);
  }
  await page.close();
  console.log(`${contrast ? "more contrast" : "normal"}: ${views.length} screens, up to ${seen} buttons at once`);
}
await Promise.all([look(false), look(true)]);
await browser.close();
assert.deepEqual(broken, [], "the app itself did not run");
assert.deepEqual([...faint].map(([name, contrast]) => `${contrast.toFixed(2)} ${name}`), [], "hard to read while pointed at");
console.log("Hover proof passed.");
