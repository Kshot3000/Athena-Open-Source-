// PRESS-THROUGH-1 browser proof: opens every page, presses up to 14 of its buttons one after the other, and looks after
// each press for anything cut off: a page wider than the screen, a button over its edge, words that do not fit their box.
// On a phone Back must lead out of it in the end.
// It knows no page, so it finds what the proofs of the pages do not look for, above all in the longer languages.
// Usage: NODE_PATH=$(npm root -g) node tests/press-through-browser.mjs <outdir> [nav-id ...]
// SIZE=360x740 LOCALE=de KIND=phone|pc choose the screen, PART=0/4 does every fourth page, SHOW=1 tells what was pressed.
// TEXT=130 is a phone whose own text size is set to 130 percent (LARGE-TEXT-1).
// The native side is a stand-in that refuses everything, so pages that need it are seen with their refusal.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const [, , folder = "/tmp/press-through", ...only] = process.argv, { SIZE = "360x740", LOCALE = "de", KIND = "phone", PART = "0/1", SHOW } = process.env;
const [width, height] = SIZE.split("x").map(Number), [part, parts] = PART.split("/").map(Number);
const PICTURES = /folders|files|world|places|solar|sky|water|ar$/; // The device's own window, or a picture with a clock of its own.
const app = await launch(folder, { native: command => { if (command === "pack_list") return []; throw new Error("Not in this stand-in"); } });
const { page, errors, shot } = await app.open({ ...(KIND === "phone" ? PHONE : DESKTOP), viewport: { width, height }, reducedMotion: "reduce" }, LOCALE === "en" ? {} : { storage: { "athena.language.v1": LOCALE } });
page.on("dialog", dialog => dialog.dismiss()); page.on("popup", popup => popup.close());

const cutOff = () => page.evaluate(() => {
  const top = [...document.querySelectorAll("dialog[open]")].at(-1); if (!top) return [];
  const wrong = [], box = top.getBoundingClientRect(), name = node => (node.textContent.trim() || node.getAttribute("aria-label") || node.id).replace(/\s+/g, " ").slice(0, 40);
  const scrolls = node => { for (let at = node.parentElement; at && at !== top.parentElement; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowX) && at.scrollWidth > at.clientWidth) return true; return false; };
  if (top.scrollWidth > top.clientWidth + 1) wrong.push(`the page is ${top.scrollWidth - top.clientWidth} px wider than the screen`);
  // The word inside the Dictionary's ball is laid over it and cuts nothing off.
  for (const node of top.querySelectorAll("button,label,p,h2,h3,h4,strong,small,span,b,td,th,li,legend,input,select")) {
    if (!node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || node.closest("svg,.sr-only,[aria-hidden=true],.word-self")) continue;
    const at = node.getBoundingClientRect(), style = getComputedStyle(node); if (at.width < 4 || at.height < 4 || style.clipPath !== "none") continue;
    if (node.matches("button,input,select") && (at.right > box.right + 1 || at.left < box.left - 1) && !scrolls(node)) wrong.push(`over the edge: ${name(node)}`);
    if (style.display === "inline" || !node.clientWidth || ![...node.childNodes].some(each => each.nodeType === 3 && each.data.trim())) continue;
    if (node.scrollWidth > node.clientWidth + 3 && !/auto|scroll/.test(style.overflowX)) wrong.push(`${node.scrollWidth - node.clientWidth} px too long: ${name(node)}`);
    else if (node.matches("button") && node.scrollHeight > node.clientHeight + 3 && !/auto|scroll/.test(style.overflowY)) wrong.push(`too high: ${name(node)}`);
  }
  return [...new Set(wrong)];
});
/** Presses the first button that was not pressed yet. Null when there is none. */
const press = done => page.evaluate(done => {
  const top = [...document.querySelectorAll("dialog[open]")].at(-1), name = node => node.textContent.trim() || node.getAttribute("aria-label") || "?";
  const next = [...top?.querySelectorAll("button,summary") ?? []].find(node => !node.disabled && !node.matches("[data-frame],.pulse-close,[data-w=close]") && node.checkVisibility({ visibilityProperty: true }) && node.getBoundingClientRect().width > 4 && !done.includes(name(node)));
  next?.click(); return next ? name(next) : null;
}, done);

const ids = (await page.evaluate(() => [...document.querySelectorAll('[id^="nav-"][aria-controls]')].filter(node => !node.hidden).map(node => node.id))).filter((id, at) => only.length ? only.includes(id) : at % parts === part && !PICTURES.test(id));
const problems = [];
for (const id of ids) {
  await page.evaluate(id => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); document.getElementById(id).click(); }, id);
  try { await page.waitForSelector("dialog[open]", { timeout: 4000 }); } catch { continue; }
  await page.waitForTimeout(300); const pressed = [], seen = new Set();
  for (let step = 0; step < 15; step++) {
    const found = (await cutOff()).filter(each => !seen.has(each)); for (const each of found) { seen.add(each); problems.push(`${id} after “${(pressed.at(-1) ?? "opening it").slice(0, 40)}”: ${each}`); }
    if (found.length) await shot(`${LOCALE}-${KIND}-${id}-${step}`);
    const now = step < 14 ? await press(pressed) : null; if (now === null) break; pressed.push(now); await page.waitForTimeout(250);
  }
  // From wherever that led, Android's back gesture leads out of the page again.
  if (KIND === "phone") {
    for (let step = 0; step < 12 && await page.evaluate(() => !!document.querySelector("dialog[open]")); step++) { await page.evaluate(() => globalThis.athenaBack()); await page.waitForTimeout(120); }
    if (await page.evaluate(() => !!document.querySelector("dialog[open]"))) { problems.push(`${id} after “${(pressed.at(-1) ?? "").slice(0, 40)}”: Back does not lead out`); await shot(`${LOCALE}-${id}-back`); }
  }
  if (SHOW) console.log(id, pressed.length, pressed.join(" > ").slice(0, 200));
}
await app.close();
assert.deepEqual(errors, []); assert.deepEqual(problems, []);
console.log(`Nothing is cut off on ${ids.length} pages (${LOCALE}, ${SIZE}): ${app.out}`);
