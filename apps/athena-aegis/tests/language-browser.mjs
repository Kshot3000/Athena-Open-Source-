// LANG-1 browser proof. Opens every screen in one language and lists visible
// texts that still look English. Fails on a page error, or where a longer
// translation makes a screen wider than the same screen in English or runs out of its button.
//   NODE_PATH=$(npm root -g) node tests/language-browser.mjs es-ES [screenshot folder]
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const [chosen = "es-ES", shots] = process.argv.slice(2);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const ours = new Set(Object.values((await import(`../ui/lang/${chosen.slice(0, 2)}.mjs`)).default));
const html = await readFile(join(ui, "index.html"), "utf8");
// PART=1/3 takes every third screen, so that three runs beside each other are done in a minute.
const [part, parts] = (process.env.PART ?? "1/1").split("/").map(Number);
const screens = ["", ...[...html.matchAll(/id="([\w-]+)" class="ability" aria-haspopup="dialog"/g)].map(m => m[1])].filter((_, at) => at % parts === part - 1);
const browser = await chromium.launch(), faults = [], english = new Map(), widths = new Map();
// The two sizes run side by side. English comes first in each, to compare with.
await Promise.all([{ width: 1380, height: 860 }, { width: 390, height: 844 }].map(async viewport => {
for (const locale of ["en-US", chosen]) {
  const code = locale.slice(0, 2);
  const page = await browser.newPage({ reducedMotion: "reduce", locale, viewport });
  page.on("pageerror", error => faults.push(String(error)));
  await page.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); }
    catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await page.goto("http://localhost/"); await page.waitForTimeout(900);
  if (await page.evaluate(() => document.documentElement.lang) !== code) faults.push(`the page did not start in ${code}`);
  for (const screen of screens) {
    await page.evaluate(id => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); if (id) document.getElementById(id).click(); }, screen);
    await page.waitForTimeout(400);
    if (shots) await page.screenshot({ path: join(shots, `${locale}-${viewport.width}-${screen || "main"}.png`) });
    const { over, texts, width } = await page.evaluate(() => {
      const root = document.querySelector("dialog[open]") ?? document.body, walk = document.createTreeWalker(root, 4), texts = [];
      while (walk.nextNode()) {
        const node = walk.currentNode, parent = node.parentElement;
        if (parent.checkVisibility() && !parent.closest("script,style,[translate=no]")) texts.push(node.data.replace(/\s+/g, " ").trim());
      }
      // The example in a field and its name are words of the app too.
      for (const field of root.querySelectorAll("input,textarea")) if (field.checkVisibility()) texts.push(...["placeholder", "aria-label"].map(name => (field.getAttribute(name) ?? "").replace(/\s+/g, " ").trim()));
      // A word that runs out of its button lies over the next one, or is cut off. Names that end in dots on purpose do not.
      const over = [...root.querySelectorAll("button")].filter(button => button.checkVisibility({ visibilityProperty: true, opacityProperty: true })).flatMap(button => {
        const box = button.getBoundingClientRect(); return [button, ...button.querySelectorAll("*")].filter(each => !each.closest("svg,.sr-only") && getComputedStyle(each).textOverflow !== "ellipsis" && getComputedStyle(each).overflow !== "hidden").flatMap(each => [...each.childNodes]).filter(node => {
          if (node.nodeType !== 3 || !node.data.trim()) return false; const range = document.createRange(); range.selectNodeContents(node); const words = range.getBoundingClientRect(); return words.width && box.width > 4 && (words.right > box.right + 2 || words.left < box.left - 2);
        }).map(node => node.data.trim().slice(0, 40));
      });
      return { over, texts, width: Math.max(document.documentElement.scrollWidth, root.scrollWidth) };
    });
    const key = `${screen || "main"} at ${viewport.width}`;
    if (code === "en") { widths.set(key, width); continue; }
    if (width > Math.max(viewport.width, widths.get(key)) + 1) faults.push(`${key} is ${width} wide, ${widths.get(key)} in English`);
    if (over.length) faults.push(`${key}: out of its button: ${[...new Set(over)].join(", ")}`);
    for (const text of texts) if (/\b(the|and|to|of|is|your|for|this|are|with|open|show|her|she|by|it)\b/i.test(text) && !ours.has(text)) english.set(text, screen);
  }
  await page.close();
}
}));
await browser.close();
console.log(`${chosen}: ${screens.length} screens at two sizes, ${english.size} texts still look English`);
if (process.env.LIST) for (const [text, screen] of english) console.log(`  ${screen || "main"}: ${text.slice(0, 160)}`);
if (faults.length) { console.error([...new Set(faults)].join("\n")); process.exit(1); }
