// PHONE-PAGES-1 browser proof: every page the phone's menu offers opens on both
// screens of a folding phone, fits across, keeps its buttons within reach, and
// Android's back gesture leads out of it again.
// Usage: NODE_PATH=$(npm root -g) node tests/phone-pages-browser.mjs <outdir> [nav-id ...]
// The native side is a stand-in; this proves layout and wiring, not a phone.
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const [, , folder = "/tmp/phone-pages", ...only] = process.argv;
const SIZES = { folded: { width: 411, height: 900 }, open: { width: 750, height: 790 }, german: { width: 360, height: 740, lang: "de" }, spanish: { width: 360, height: 740, lang: "es" } };
const app = await launch(folder, { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"], native: command => {
  if (command === "pack_list") return [];
  throw new Error("Not in this stand-in");
} });
const problems = [];

/** What sticks out sideways, and buttons nobody can reach by scrolling. */
const misfits = page => page.evaluate(() => {
  const top = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body, wrong = [];
  const name = node => node.id || node.getAttribute("aria-label") || node.className || node.textContent.trim().slice(0, 30);
  if (document.scrollingElement.scrollWidth > innerWidth || top.scrollWidth > top.clientWidth + 1) wrong.push("the whole page slides sideways");
  // LONG-NAME-1: the name stands beside the arrow, in two lines when it is long.
  const back = top.querySelector(".pulse-bar [data-frame=back]")?.getBoundingClientRect(), title = top.querySelector(".pulse-bar h2")?.getBoundingClientRect();
  if (back?.width && title?.width && (title.top > back.bottom - 4 || title.right > innerWidth)) wrong.push("the name of the page has no room beside the arrow");
  const held = (node, way) => { for (let at = node.parentElement; at; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at)[way])) return true; return false; };
  for (const node of top.querySelectorAll("button,input,select,textarea,a[href]")) {
    if (!node.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const box = node.getBoundingClientRect();
    if (box.width < 2 || box.height < 2 || node.matches(".skip-link")) continue;
    if ((box.left < -1 || box.right > innerWidth + 1) && !held(node, "overflowX")) wrong.push(`${name(node)} is cut off at the side`);
    if ((box.top < -1 || box.bottom > innerHeight + 1) && !held(node, "overflowY")) wrong.push(`${name(node)} is out of reach`);
  }
  return wrong;
});

async function tour(label, { lang, ...viewport }) {
  const { page, errors, shot, context } = await app.open({ ...PHONE, viewport, reducedMotion: "reduce" }, lang ? { storage: { "athena.language.v1": lang } } : {});
  const back = () => page.evaluate(() => globalThis.athenaBack());
  const check = async name => { for (const wrong of await misfits(page)) problems.push(`${label} ${name}: ${wrong}`); await shot(`${label}-${name}`); };
  await check("home");
  await page.locator("#mobile-menu").click(); await page.waitForTimeout(400); await check("menu"); await back();
  const pages = await page.evaluate(() => [...document.querySelectorAll('[id^="nav-"][aria-controls]')].filter(node => !node.hidden).map(node => node.id));
  for (const id of pages) {
    if (only.length && !only.includes(id)) continue;
    const said = errors.length;
    await page.evaluate(id => document.getElementById(id).click(), id);
    try { await page.waitForFunction(() => document.querySelector("dialog[open]"), null, { timeout: 5000 }); }
    catch { problems.push(`${label} ${id}: nothing opened`); continue; }
    await page.waitForTimeout(900);
    await check(id.slice(4));
    for (let tries = 0; tries < 6 && await page.locator("dialog[open]").count(); tries++) { await back(); await page.waitForTimeout(350); }
    if (await page.locator("dialog[open]").count()) { problems.push(`${label} ${id}: back does not lead out`); await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close())); }
    for (const error of errors.slice(said)) problems.push(`${label} ${id}: ${error}`);
  }
  await context.close();
}
await Promise.all(Object.entries(SIZES).map(([label, viewport]) => tour(label, viewport)));
await app.close();
assert.deepEqual(problems, []);
console.log("Every page fits both screens and back leads out:", app.out);
